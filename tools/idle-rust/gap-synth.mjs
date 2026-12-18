#!/usr/bin/env node
// gap-synth — isolates the document-chunk load's per-change slot pre-allocation (automerge 3.5.0, wasm).
// Builds one doc: K ops of base, then M one-op changes cut at an EARLY base (A.changeAt, as the doc store's stale-base
// write does), each under a fresh isolated actor whose start_op = global max_op + 1 while its dep's max_op stays small.
// A control doc carries the same M one-op changes through A.change (no gap). Each doc then loads in a FRESH process
// two ways: A.load(save bytes) [document chunk] and A.loadIncremental(A.init(), concatenated change chunks).
//   node tools/idle-rust/gap-synth.mjs <K> <M> <outDir>          build + measure (spawns the loads)
//   node tools/idle-rust/gap-synth.mjs load <file>               (child) load and print the wasm high water
//   node tools/idle-rust/gap-synth.mjs dump <docDir> <out>       write all of a stored repo doc's changes as one change-chunk file
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
const memories = [];
const OrigInstance = WebAssembly.Instance;
WebAssembly.Instance = class extends OrigInstance {
  constructor(m, i) { super(m, i); if (this.exports.memory instanceof WebAssembly.Memory) memories.push(this.exports.memory); }
};
const ENTRY = process.env.AUTOMERGE_ENTRY ??
  "/home/joshu/Synthetic-Dream-Machine/node_modules/.pnpm/@automerge+automerge@file+third-party+automerge+automerge-3.5.0-split-capacity.tgz/node_modules/@automerge/automerge/dist/mjs/entrypoints/fullfat_node.js";
const A = await import(ENTRY);
const wasm = () => memories.reduce((s, m) => s + m.buffer.byteLength, 0);
const MiB = (n) => +(n / 1048576).toFixed(1);
const [cmd, a1, a2, a3] = process.argv.slice(2);

if (cmd === "load") {
  const bytes = new Uint8Array(readFileSync(a1));
  const before = wasm(); const t0 = performance.now();
  const doc = A.loadIncremental(A.init(), bytes);   // the repo's load road; reads a doc chunk first when one leads
  console.log(JSON.stringify({ file: a1.split("/").pop(), bytes: bytes.length, startMiB: MiB(before), peakMiB: MiB(wasm()),
    ms: Math.round(performance.now() - t0), heads: A.getHeads(doc).length }));
  process.exit(0);
}
if (cmd === "dump") {
  const bufs = [];
  for (const k of ["snapshot", "incremental"]) for (const f of readdirSync(join(a1, k)).sort()) bufs.push(readFileSync(join(a1, k, f)));
  const doc = A.loadIncremental(A.init(), new Uint8Array(Buffer.concat(bufs)));
  const ch = A.getAllChanges(doc);
  writeFileSync(a2, Buffer.concat(ch.map((c) => Buffer.from(c))));
  writeFileSync(a2 + ".save", A.save(doc));
  console.log(JSON.stringify({ changes: ch.length, changeChunkBytes: ch.reduce((s, c) => s + c.length, 0), saveBytes: A.save(doc).length }));
  process.exit(0);
}

const K = Number(cmd), M = Number(a1), out = a2;
mkdirSync(out, { recursive: true });
function build(stale) {
  let doc = A.change(A.init(), (d) => { d.base = {}; d.tail = {}; });
  const h0 = A.getHeads(doc);
  for (let i = 0; i < K; i += 1000) doc = A.change(doc, (d) => { for (let j = i; j < Math.min(K, i + 1000); j++) d.base["k" + j] = j; });
  for (let i = 0; i < M; i++) {
    doc = stale ? A.changeAt(doc, h0, (d) => { d.tail["t" + i] = i; }).newDoc : A.change(doc, (d) => { d.tail["t" + i] = i; });
  }
  return doc;
}
for (const [name, stale] of [["gap", true], ["control", false]]) {
  const doc = build(stale);
  const ch = A.getAllChanges(doc);
  // the slots the doc-chunk road pre-allocates: max_op - max(deps' max_op) per change
  const maxOp = new Map(); let inferred = 0, real = 0; const actors = new Set();
  for (const c of ch) { const d = A.decodeChange(c); const mo = d.startOp + d.ops.length - 1; maxOp.set(d.hash, mo); actors.add(d.actor);
    inferred += mo - d.deps.reduce((m, h) => Math.max(m, maxOp.get(h) ?? 0), 0); real += d.ops.length; }
  writeFileSync(join(out, `${name}.doc`), A.save(doc));
  writeFileSync(join(out, `${name}.changes`), Buffer.concat(ch.map((c) => Buffer.from(c))));
  console.log(JSON.stringify({ doc: name, changes: ch.length, actors: actors.size, realSlots: real, inferredSlots: inferred }));
  for (const f of [`${name}.doc`, `${name}.changes`]) process.stdout.write(execFileSync(process.execPath, [process.argv[1], "load", join(out, f)]));
}
