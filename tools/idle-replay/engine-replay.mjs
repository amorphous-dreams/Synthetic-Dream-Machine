#!/usr/bin/env node
// engine-replay — replays one stored automerge-repo document (a COPY of its storage dir) in a scratch process and reads
// the automerge wasm linear memory (memory.buffer.byteLength) and process.memoryUsage() after each step.
// Off the live house: it reads only the copied chunk files it gets handed.
//
//   node --expose-gc tools/idle-replay/engine-replay.mjs <mode> <docDir>
//   mode: steps        load (repo storage road: loadIncremental(init(), snapshot+incrementals)) -> getAllChanges -> free -> reload -> save
//         seed         Automerge.load(bytes) (Repo.import road, seedOne), bytes = one save() of the doc
//         shore        refuseChunk over every chunk, as shoreStorage does (prototype-key-shore.ts), and nothing else
//         shore-split  the shore's snapshot read, split by sub-step (load, view walk, getAllChanges, decodeChange loop)
//   AUTOMERGE_ENTRY overrides the engine entry (default: the checkout's installed split-capacity build).
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const memories = [];
const OrigInstance = WebAssembly.Instance;
WebAssembly.Instance = class extends OrigInstance {
  constructor(m, i) { super(m, i); if (this.exports.memory instanceof WebAssembly.Memory) memories.push(this.exports.memory); }
};

const ENTRY = process.env.AUTOMERGE_ENTRY ??
  "/home/joshu/Synthetic-Dream-Machine/node_modules/.pnpm/@automerge+automerge@file+third-party+automerge+automerge-3.5.0-split-capacity.tgz/node_modules/@automerge/automerge/dist/mjs/entrypoints/fullfat_node.js";
const A = await import(ENTRY);

const [mode = "steps", docDir] = process.argv.slice(2);
if (!docDir || !existsSync(docDir)) { console.error("usage: engine-replay.mjs <mode> <docDir>"); process.exit(2); }

const MiB = (n) => (n / 1048576).toFixed(1);
let prev = null;
const rows = [];
function mark(step) {
  globalThis.gc?.();
  const wasm = memories.reduce((s, m) => s + m.buffer.byteLength, 0);
  const u = process.memoryUsage();
  rows.push({ step, wasmMiB: MiB(wasm), deltaMiB: prev === null ? "-" : MiB(wasm - prev), rssMiB: MiB(u.rss), heapMiB: MiB(u.heapUsed), externalMiB: MiB(u.external), abMiB: MiB(u.arrayBuffers) });
  prev = wasm;
}
const t = (fn) => { const s = performance.now(); const r = fn(); return [r, Math.round(performance.now() - s)]; };

// The chunks as automerge-repo's StorageSubsystem.loadDocData reads them: snapshots first, then incrementals.
const chunks = [];
for (const kind of ["snapshot", "incremental"]) {
  const d = join(docDir, kind);
  if (!existsSync(d)) continue;
  for (const f of readdirSync(d).sort()) chunks.push({ key: ["doc", kind, f], data: new Uint8Array(readFileSync(join(d, f))) });
}
const merged = (() => { const n = chunks.reduce((s, c) => s + c.data.byteLength, 0); const out = new Uint8Array(n); let o = 0; for (const c of chunks) { out.set(c.data, o); o += c.data.byteLength; } return out; })();
console.log(`chunks=${chunks.length} bytes=${merged.byteLength} engine=${ENTRY.split("/node_modules/").pop()}`);

// ── the shore, replicated from packages/lararium-mesh/src/prototype-key-shore.ts + stored-value.ts (develop 8858370) ──
const isPrototypeKey = (k) => k === "__proto__";
function isClassPrototype(proto) { const c = proto.constructor; return typeof c === "function" && c.prototype === proto; }
function prototypeKeyFault(value, path = "doc", depth = 0) {
  if (typeof value !== "object" || value === null || depth > 64) return null;
  if (Array.isArray(value)) { for (let i = 0; i < value.length; i++) { const f = prototypeKeyFault(value[i], `${path}[${i}]`, depth + 1); if (f) return f; } return null; }
  const proto = Object.getPrototypeOf(value);
  if (proto !== null && proto !== Object.prototype) return isClassPrototype(proto) ? null : `${path} carries a \`__proto__\` key`;
  for (const key of Object.keys(value)) { if (isPrototypeKey(key)) return `${path} carries a \`${key}\` key`; const f = prototypeKeyFault(value[key], `${path}.${key}`, depth + 1); if (f) return f; }
  return null;
}
function docPrototypeKeyFault(doc) {
  const view = prototypeKeyFault(doc); if (view) return view;
  let changes; try { changes = A.getAllChanges(doc); } catch { return null; }
  for (const bytes of changes) { const f = chunkPrototypeKey(bytes); if (f) return f; }
  return null;
}
function chunkPrototypeKey(bytes) {
  try { const change = A.decodeChange(bytes); const op = change.ops.find((o) => typeof o.key === "string" && isPrototypeKey(o.key)); return op ? `change ${change.hash} writes \`${op.key}\`` : null; } catch { /* a document chunk */ }
  try { return docPrototypeKeyFault(A.load(bytes)); } catch { return null; }
}
function refuseChunk(key, data) {
  if (!data || key[1] === "sync-state") return;
  const fault = chunkPrototypeKey(data);
  if (fault) throw new Error(`prototype-key: ${key.join("/")}: ${fault}`);
}

mark("1 before anything");
if (mode === "steps") {
  let [doc, ms] = t(() => A.loadIncremental(A.init(), merged)); mark(`2 loadIncremental(init, all chunks) ${ms}ms`);
  console.log("stats", A.stats(doc));
  let [ch, ms3] = t(() => A.getAllChanges(doc)); mark(`3 getAllChanges (${ch.length}) ${ms3}ms`);
  ch = null; mark("3b drop changes array");
  A.free(doc); doc = null; mark("4 free");
  [doc, ms] = t(() => A.loadIncremental(A.init(), merged)); mark(`5 second load ${ms}ms`);
  const [saved, ms6] = t(() => A.save(doc)); mark(`6 save (${saved.byteLength} B) ${ms6}ms`);
  A.free(doc); doc = null;
  [doc, ms] = t(() => A.load(saved)); mark(`7 load(saved) ${ms}ms`);
} else if (mode === "seed") {
  const one = (() => { const d = A.loadIncremental(A.init(), merged); const s = A.save(d); A.free(d); return s; })();
  mark(`1b prepared save() bytes (${one.byteLength} B)`);
  const [doc, ms] = t(() => A.load(one)); mark(`2 load(save bytes) ${ms}ms`);
} else if (mode === "hold") {
  // Retained vs transient: hold each loaded copy live. Copy 1 raises the high water to its transient peak; each further
  // copy grows the memory by roughly what the copies before it RETAIN, since the freed transient space gets reused.
  const held = [];
  for (let i = 1; i <= 3; i++) { const [d, ms] = t(() => A.load(merged)); held.push(d); mark(`hold copy ${i} (A.load) ${ms}ms`); }
} else if (mode === "shore") {
  for (const c of chunks) { const [, ms] = t(() => refuseChunk(c.key, c.data)); mark(`refuseChunk ${c.key[1]}/${c.key[2].slice(0, 8)} (${c.data.byteLength} B) ${ms}ms`); }
} else if (mode === "shore-split") {
  const snap = chunks.find((c) => c.key[1] === "snapshot").data;
  let threw = false; try { A.decodeChange(snap); } catch { threw = true; } mark(`a decodeChange(snapshot) threw=${threw}`);
  const [doc, ms] = t(() => A.load(snap)); mark(`b load(snapshot) ${ms}ms`);
  const [vf, msv] = t(() => prototypeKeyFault(doc)); mark(`c view walk fault=${vf} ${msv}ms`);
  const [ch, msc] = t(() => A.getAllChanges(doc)); mark(`d getAllChanges (${ch.length}) ${msc}ms`);
  const [, msd] = t(() => { for (const b of ch) chunkPrototypeKey(b); }); mark(`e decodeChange x${ch.length} ${msd}ms`);
}
console.table(rows);
