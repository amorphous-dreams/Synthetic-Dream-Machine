#!/usr/bin/env node
// prefix-bisect — finds where one stored document's wasm high water climbs. Reads a COPY of its automerge-repo storage dir.
//   node tools/idle-replay/prefix-bisect.mjs apply <docDir> [step]     applyChanges in causal order on a fresh doc, step changes per
//                                                                        segment; prints each segment that grows wasm memory
//   node tools/idle-replay/prefix-bisect.mjs prefix <docDir> <n> <out>  writes save() of the first n changes to <out>
//   node tools/idle-replay/prefix-bisect.mjs load <file>                A.load in this (fresh) process; prints the high water
//   node tools/idle-replay/prefix-bisect.mjs decode <docDir> <from> <to>  decodes changes [from, to): actor, deps, ops by kind, keys, value sizes
// AUTOMERGE_ENTRY overrides the engine entry (default: the checkout's installed split-capacity build).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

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

function allChanges(dir) {
  const bufs = [];
  for (const k of ["snapshot", "incremental"]) for (const f of readdirSync(join(dir, k)).sort()) bufs.push(readFileSync(join(dir, k, f)));
  const doc = A.loadIncremental(A.init(), new Uint8Array(Buffer.concat(bufs)));
  const ch = A.getAllChanges(doc);   // causal order
  A.free(doc);
  return ch;
}

const [cmd, a1, a2, a3] = process.argv.slice(2);
if (cmd === "apply") {
  const ch = allChanges(a1); const step = Number(a2 ?? 100);
  // allChanges loaded the whole doc, so this process already sits at the load's high water; the apply road reads in a CHILD-free way
  // only when run from a fresh doc in a fresh engine: report the base first.
  console.log(JSON.stringify({ changes: ch.length, baseAfterLoadMiB: MiB(wasm()) }));
} else if (cmd === "apply-file") {
  // changes read from a file of length-prefixed change bytes (written by `dump`), so the engine starts cold.
  const buf = readFileSync(a1); const ch = []; for (let o = 0; o < buf.length;) { const n = buf.readUInt32LE(o); ch.push(new Uint8Array(buf.subarray(o + 4, o + 4 + n))); o += 4 + n; }
  const step = Number(a2 ?? 100);
  let doc = A.init(); let prev = wasm(); const t0 = performance.now();
  console.log(JSON.stringify({ changes: ch.length, startMiB: MiB(prev) }));
  for (let i = 0; i < ch.length; i += step) {
    [doc] = A.applyChanges(doc, ch.slice(i, i + step));
    const w = wasm();
    if (w !== prev) console.log(JSON.stringify({ seg: [i, Math.min(i + step, ch.length)], wasmMiB: MiB(w), deltaMiB: MiB(w - prev), ms: Math.round(performance.now() - t0) }));
    prev = w;
  }
  console.log(JSON.stringify({ endMiB: MiB(wasm()), ms: Math.round(performance.now() - t0) }));
} else if (cmd === "dump") {
  const ch = allChanges(a1); const parts = [];
  for (const c of ch) { const h = Buffer.alloc(4); h.writeUInt32LE(c.byteLength); parts.push(h, Buffer.from(c)); }
  writeFileSync(a2, Buffer.concat(parts)); console.log(JSON.stringify({ changes: ch.length }));
} else if (cmd === "prefix") {
  const buf = readFileSync(a1); const ch = []; for (let o = 0; o < buf.length;) { const n = buf.readUInt32LE(o); ch.push(new Uint8Array(buf.subarray(o + 4, o + 4 + n))); o += 4 + n; }
  const [doc] = A.applyChanges(A.init(), ch.slice(0, Number(a2)));
  writeFileSync(a3, A.save(doc));
} else if (cmd === "load") {
  const bytes = new Uint8Array(readFileSync(a1)); const b = wasm(); const t = performance.now();
  const doc = A.load(bytes);
  console.log(JSON.stringify({ bytes: bytes.byteLength, ops: A.stats(doc).numOps, changes: A.stats(doc).numChanges, beforeMiB: MiB(b), highWaterMiB: MiB(wasm()), ms: Math.round(performance.now() - t) }));
} else if (cmd === "decode") {
  const buf = readFileSync(a1); const ch = []; for (let o = 0; o < buf.length;) { const n = buf.readUInt32LE(o); ch.push(new Uint8Array(buf.subarray(o + 4, o + 4 + n))); o += 4 + n; }
  for (let i = Number(a2); i < Number(a3); i++) {
    const c = A.decodeChange(ch[i]); const kinds = {}; const keys = {}; let valBytes = 0, maxVal = 0, inserts = 0; const objs = new Set();
    for (const o of c.ops) {
      const k = o.action + (o.datatype ? ":" + o.datatype : ""); kinds[k] = (kinds[k] ?? 0) + 1; objs.add(o.obj);
      if (o.insert) inserts++;
      if (typeof o.key === "string") keys[o.key] = (keys[o.key] ?? 0) + 1;
      const v = typeof o.value === "string" ? Buffer.byteLength(o.value) : o.value instanceof Uint8Array ? o.value.byteLength : 0; valBytes += v; maxVal = Math.max(maxVal, v);
    }
    const topKeys = Object.entries(keys).sort((x, y) => y[1] - x[1]).slice(0, 6);
    console.log(JSON.stringify({ i, bytes: ch[i].byteLength, actor: c.actor.slice(0, 12), seq: c.seq, startOp: c.startOp, deps: c.deps.length, time: c.time, message: c.message?.slice(0, 80) ?? null, ops: c.ops.length, kinds, inserts, objs: objs.size, distinctKeys: Object.keys(keys).length, topKeys, valBytes, maxVal }));
  }
} else if (cmd !== "roads") { console.error("usage: prefix-bisect.mjs dump|apply-file|prefix|load|decode|roads …"); process.exit(2); }
if (cmd === "roads") {
  // One history, three roads into a cold engine (run each road in its own process): doc = A.load(save bytes);
  // changes = A.load(concatenated change bytes); apply = applyChanges(init, all); fresh = load(save(from(toJS(view)))).
  const buf = readFileSync(a1); const ch = []; for (let o = 0; o < buf.length;) { const n = buf.readUInt32LE(o); ch.push(new Uint8Array(buf.subarray(o + 4, o + 4 + n))); o += 4 + n; }
  const t = performance.now(); let doc;
  if (a2 === "doc") doc = A.load(new Uint8Array(readFileSync(a3)));
  else if (a2 === "changes") doc = A.load(new Uint8Array(Buffer.concat(ch.map((c) => Buffer.from(c)))));
  else if (a2 === "apply") [doc] = A.applyChanges(A.init(), ch);
  else if (a2 === "fresh") { const v = A.toJS(A.load(new Uint8Array(readFileSync(a3)))); const fresh = A.save(A.from(v)); const w = MiB(wasm()); console.log(JSON.stringify({ note: "builder", wasmMiB: w, freshBytes: fresh.byteLength })); writeFileSync(a3 + ".fresh", fresh); process.exit(0); }
  console.log(JSON.stringify({ road: a2, highWaterMiB: MiB(wasm()), ms: Math.round(performance.now() - t), ops: A.stats(doc).numOps }));
}
