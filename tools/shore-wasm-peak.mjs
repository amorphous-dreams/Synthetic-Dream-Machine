#!/usr/bin/env node
// shore-wasm-peak — the storage shore's wasm high water over one stored automerge-repo document (a COPY of its storage dir).
// It reads the automerge wasm linear memory (memory.buffer.byteLength, which never shrinks, so the last read names the peak)
// before and after the shore keys every chunk, in a fresh process, off the live house.
//
//   node --expose-gc tools/shore-wasm-peak.mjs <mode> <docDir> [meshDir]
//   mode: shore   the built shore (`chunkPrototypeKey`, packages/lararium-mesh/dist) over every chunk, as `shoreStorage` reads them
//         load    the whole scratch `load()` of each chunk the shore's full read runs, for the comparison
//   meshDir names the @lararium/mesh package whose built dist runs (default: this checkout's, built first).
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const memories = [];
const OrigInstance = WebAssembly.Instance;
WebAssembly.Instance = class extends OrigInstance {
  constructor(m, i) { super(m, i); seat(this); }
};
const seat = (instance) => { const m = instance?.exports?.memory; if (m instanceof WebAssembly.Memory && !memories.includes(m)) memories.push(m); };
const origInstantiate = WebAssembly.instantiate;
WebAssembly.instantiate = async (...args) => { const r = await origInstantiate(...args); seat(r instanceof OrigInstance ? r : r.instance); return r; };

const [mode = "shore", docDir, meshDir] = process.argv.slice(2);
if (!docDir || !existsSync(docDir) || !["shore", "load"].includes(mode)) { console.error("usage: shore-wasm-peak.mjs <shore|load> <docDir>"); process.exit(2); }

const MESH = meshDir ? new URL(`file://${meshDir.replace(/\/?$/, "/")}`) : new URL("../packages/lararium-mesh/", import.meta.url);
const { chunkPrototypeKey } = await import(new URL("dist/prototype-key-shore.js", MESH));
const { createRequire } = await import("node:module");
const A = await import(createRequire(new URL("package.json", MESH)).resolve("@automerge/automerge"));

const MiB = (n) => (n / 1048576).toFixed(1);
const wasm = () => { globalThis.gc?.(); return memories.reduce((s, m) => s + m.buffer.byteLength, 0); };

const chunks = [];
for (const kind of ["snapshot", "incremental"]) {
  const d = join(docDir, kind);
  if (!existsSync(d)) continue;
  for (const f of readdirSync(d).sort()) chunks.push({ key: ["doc", kind, f], data: new Uint8Array(readFileSync(join(d, f))) });
}

A.free(A.init());   // seat the engine, so the floor reads its own resting memory and never the first raise
const floor = wasm();
const started = performance.now();
for (const { key, data } of chunks) {
  if (mode === "shore") {
    const fault = chunkPrototypeKey(data);
    if (fault) console.log(`fault ${key.join("/")}: ${fault}`);
  } else {
    try { A.free(A.load(data)); } catch { /* a change chunk alone may refuse a load; the shore reads it through decodeChange */ }
  }
}
const peak = wasm();
console.log(JSON.stringify({ mode, memories: memories.length, chunks: chunks.length, wasmFloorMiB: MiB(floor), wasmPeakMiB: MiB(peak), climbMiB: MiB(peak - floor), ms: Math.round(performance.now() - started), rssMiB: MiB(process.memoryUsage().rss) }));
