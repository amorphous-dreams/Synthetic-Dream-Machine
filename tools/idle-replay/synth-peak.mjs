#!/usr/bin/env node
// synth-peak — what scales an automerge load's wasm high water. `build` writes synthetic docs (op kind x actor count x
// op count) as save() bytes; `load` reads one in a FRESH process and reports the wasm memory before and after A.load.
//   node tools/idle-replay/synth-peak.mjs build <outDir>
//   node tools/idle-replay/synth-peak.mjs load <file>          (prints one JSON line)
//   node tools/idle-replay/synth-peak.mjs run <outDir>         (builds, then loads each in its own process, prints a table)
// AUTOMERGE_ENTRY overrides the engine entry (default: the checkout's installed split-capacity build).
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const memories = [];
const OrigInstance = WebAssembly.Instance;
WebAssembly.Instance = class extends OrigInstance {
  constructor(m, i) { super(m, i); if (this.exports.memory instanceof WebAssembly.Memory) memories.push(this.exports.memory); }
};
const ENTRY = process.env.AUTOMERGE_ENTRY ??
  "/home/joshu/Synthetic-Dream-Machine/node_modules/.pnpm/@automerge+automerge@file+third-party+automerge+automerge-3.5.0-split-capacity.tgz/node_modules/@automerge/automerge/dist/mjs/entrypoints/fullfat_node.js";
const A = await import(ENTRY);
const wasmBytes = () => memories.reduce((s, m) => s + m.buffer.byteLength, 0);
const MiB = (n) => +(n / 1048576).toFixed(1);
const hex = (k) => k.toString(16).padStart(32, "0");

// Each actor writes one change of ops/actors ops, concurrent with the others (each forks from the tiny base).
function build(kind, actors, ops) {
  const base = A.change(A.init({ actor: hex(0xffff) }), (d) => { d.m = {}; d.t = ""; });
  const baseChange = A.getLastLocalChange(base);
  const per = Math.floor(ops / actors);
  const changes = [baseChange];
  for (let k = 0; k < actors; k++) {
    let [f] = A.applyChanges(A.init({ actor: hex(k + 1) }), [baseChange]);
    f = A.change(f, (d) => {
      if (kind === "map") for (let i = 0; i < per; i++) d.m[`a${k}k${i}`] = i;
      else A.splice(d, ["t"], 0, 0, "x".repeat(per));
    });
    changes.push(A.getLastLocalChange(f));
    A.free(f);
  }
  const [doc] = A.applyChanges(A.init(), changes);
  const bytes = A.save(doc);
  const s = A.stats(doc);
  A.free(doc);
  return { bytes, numOps: s.numOps, numChanges: s.numChanges, numActors: s.numActors };
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === "build") {
  mkdirSync(arg, { recursive: true });
  for (const kind of ["map", "text"]) for (const actors of [1, 1450]) for (const ops of [100_000, 300_000, 900_000]) {
    const { bytes, ...s } = build(kind, actors, ops);
    writeFileSync(join(arg, `${kind}-a${actors}-o${ops}.am`), bytes);
    console.log(kind, actors, ops, bytes.byteLength, JSON.stringify(s));
  }
} else if (cmd === "load") {
  const bytes = new Uint8Array(readFileSync(arg));
  const before = wasmBytes();
  const s0 = performance.now();
  const doc = A.load(bytes);
  const ms = Math.round(performance.now() - s0);
  const after = wasmBytes();
  const st = A.stats(doc);
  const doc2 = A.load(bytes);     // a held second copy: its growth reads what the first retains
  const retained = wasmBytes() - after;
  console.log(JSON.stringify({ file: arg.split("/").pop(), bytes: bytes.byteLength, ops: st.numOps, changes: st.numChanges, actors: st.numActors, beforeMiB: MiB(before), highWaterMiB: MiB(after), heldCopyGrowMiB: MiB(retained), ms, rssMiB: MiB(process.memoryUsage().rss) }));
  void doc2;
} else if (cmd === "run") {
  const self = fileURLToPath(import.meta.url);
  execFileSync(process.execPath, [self, "build", arg], { stdio: "inherit" });
  const rows = [];
  for (const f of readdirSync(arg).filter((f) => f.endsWith(".am")).sort())
    rows.push(JSON.parse(execFileSync(process.execPath, [self, "load", join(arg, f)], { encoding: "utf8" }).trim().split("\n").pop()));
  console.table(rows);
} else if (cmd !== "probe") { console.error("usage: synth-peak.mjs build|load|run|probe <path>"); process.exit(2); }

// ── probe: object count x actors x history shape (sequential chain vs concurrent forks) ──
// `node synth-peak.mjs probe <outDir>`: M maps each holding one text; A actors; each actor writes `per` chars into
// `touch` objects. seq=1 chains each actor's change on the prior (as a live history does); seq=0 forks all from the base.
function buildProbe({ M, actors, touch, total, seq }) {
  let doc = A.change(A.init({ actor: hex(0xffff) }), (d) => { d.o = {}; for (let i = 0; i < M; i++) d.o[`r${i}`] = { t: "" }; });
  const baseChange = A.getLastLocalChange(doc);
  const per = Math.max(1, Math.floor(total / (actors * touch)));
  const changes = [baseChange];
  for (let k = 0; k < actors; k++) {
    let f = seq ? A.clone(doc, { actor: hex(k + 1) }) : A.applyChanges(A.init({ actor: hex(k + 1) }), [baseChange])[0];
    f = A.change(f, (d) => { for (let j = 0; j < touch; j++) A.splice(d, ["o", `r${(k * touch + j) % M}`, "t"], 0, 0, "y".repeat(per)); });
    if (seq) { A.free(doc); doc = f; } else { changes.push(A.getLastLocalChange(f)); A.free(f); }
  }
  if (!seq) doc = A.applyChanges(A.init(), changes)[0];
  const bytes = A.save(doc); A.free(doc); return bytes;
}
if (cmd === "probe") {
  mkdirSync(arg, { recursive: true });
  const self = fileURLToPath(import.meta.url);
  const rows = [];
  for (const p of [
    { M: 8000, actors: 1450, touch: 6, total: 300_000, seq: 0 },
    { M: 8000, actors: 1450, touch: 6, total: 300_000, seq: 1 },
    { M: 8000, actors: 1, touch: 8000, total: 300_000, seq: 0 },
    { M: 100, actors: 1450, touch: 6, total: 300_000, seq: 1 },
  ]) {
    const f = join(arg, `probe-M${p.M}-a${p.actors}-t${p.touch}-seq${p.seq}.am`);
    writeFileSync(f, buildProbe(p));
    rows.push({ ...p, ...JSON.parse(execFileSync(process.execPath, [self, "load", f], { encoding: "utf8" }).trim().split("\n").pop()) });
  }
  console.table(rows.map(({ file, beforeMiB, ...r }) => r));
}
