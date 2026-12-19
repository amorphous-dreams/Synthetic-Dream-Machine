#!/usr/bin/env node
// tail-probe — does each small change cost load memory in proportion to the ops already in the document?
// Builds: one base change holding `big` ops (text inserts or map puts), then K one-op changes in a sequential chain
// (each from a NEW actor, or all from one actor), saves, and loads the bytes in a fresh child process.
//   node tools/idle-replay/tail-probe.mjs <outDir>
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const memories = [];
const OI = WebAssembly.Instance;
WebAssembly.Instance = class extends OI { constructor(m, i) { super(m, i); if (this.exports.memory instanceof WebAssembly.Memory) memories.push(this.exports.memory); } };
const ENTRY = process.env.AUTOMERGE_ENTRY ?? "/home/joshu/Synthetic-Dream-Machine/node_modules/.pnpm/@automerge+automerge@file+third-party+automerge+automerge-3.5.0-split-capacity.tgz/node_modules/@automerge/automerge/dist/mjs/entrypoints/fullfat_node.js";
const A = await import(ENTRY);
const MiB = (n) => +(n / 1048576).toFixed(1);
const wasm = () => memories.reduce((s, m) => s + m.buffer.byteLength, 0);
const hex = (k) => k.toString(16).padStart(32, "0");
const [arg, file] = process.argv.slice(2);
if (arg === "--load") {
  const bytes = new Uint8Array(readFileSync(file)); const t = performance.now(); const d = A.load(bytes);
  console.log(JSON.stringify({ hw: MiB(wasm()), ms: Math.round(performance.now() - t), ops: A.stats(d).numOps, changes: A.stats(d).numChanges, actors: A.stats(d).numActors }));
  process.exit(0);
}
function build({ big, kind, K, newActors, op }) {
  let doc = A.change(A.init({ actor: hex(0xfffff) }), (d) => {
    d.m = {}; for (let i = 0; i < 64; i++) d.m[`k${i}`] = "v";
    if (kind === "text") { d.t = ""; A.splice(d, ["t"], 0, 0, "x".repeat(big)); }
    else if (kind === "records") { d.r = {}; for (let i = 0; i < big / 30; i++) { d.r[`t${i}`] = { text: "", deleted: false }; A.splice(d, ["r", `t${i}`, "text"], 0, 0, "x".repeat(30)); } }
    else { d.p = {}; for (let i = 0; i < big; i++) d.p[`p${i}`] = i; }
  });
  for (let k = 0; k < K; k++) {
    if (newActors) { const c = A.clone(doc, { actor: hex(k + 1) }); A.free(doc); doc = c; }
    doc = A.change(doc, (d) => { if (op === "recdel") delete d.r[`t${k}`]; else if (op === "recnew") { d.r[`n${k}`] = { text: "", deleted: false }; A.splice(d, ["r", `n${k}`, "text"], 0, 0, "y".repeat(600)); } else if (op === "del") { const key = `k${k % 64}`; if (key in d.m) delete d.m[key]; else d.m[key] = "v"; } else d.m[`k${k % 64}`] = `v${k}`; });
  }
  const b = A.save(doc); A.free(doc); return b;
}
const out = arg; mkdirSync(out, { recursive: true });
const self = fileURLToPath(import.meta.url);
const rows = [];
for (const p of [
  { big: 300_000, kind: "records", K: 0, newActors: 1, op: "set" },
  { big: 300_000, kind: "records", K: 500, newActors: 1, op: "recdel" },
  { big: 300_000, kind: "records", K: 500, newActors: 1, op: "recnew" },
  { big: 30_000, kind: "records", K: 500, newActors: 1, op: "recnew" },
]) {
  const f = join(out, `tail-${p.kind}${p.big}-K${p.K}-new${p.newActors}-${p.op}.am`);
  const t = performance.now(); writeFileSync(f, build(p)); const buildMs = Math.round(performance.now() - t);
  rows.push({ ...p, buildMs, ...JSON.parse(execFileSync(process.execPath, [self, "--load", f], { encoding: "utf8" })) });
  console.log(JSON.stringify(rows.at(-1)));
}
console.table(rows);
