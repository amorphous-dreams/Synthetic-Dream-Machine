#!/usr/bin/env node
// engine-bites — how far wasm memory climbs when an engine loads one document's changes as a store hands them over: every chunk
// joined, missing changes allowed (`tools/engine-retention-witness.mjs`, its `bites` reading). Prints one JSON line.
//
// Usage: node tools/engine-bites.mjs <engine entry>
import { isDeepStrictEqual } from "node:util";
import { importEngine, wasmMB } from "./engine-load.mjs";

const CHANGES = 400, WORDS = 1600;
const A = await importEngine(process.argv[2]);
let seed = 7;
const words = () => Array.from({ length: WORDS }, () => (seed = (seed * 48271) % 2147483647).toString(36)).join(" ");
let doc = A.change(A.init(), (d) => { d.t = {}; });
for (let i = 0; i < CHANGES; i++) doc = A.change(doc, (d) => { d.t[`k${i}`] = { text: words() }; });
const bytes = new Uint8Array(Buffer.concat(A.getAllChanges(doc)));
const before = wasmMB();
const loaded = A.load(bytes, { allowMissingChanges: true });
console.log(JSON.stringify({
  mb: +(bytes.length / 1048576).toFixed(1), before: Math.round(before), peak: Math.round(wasmMB()),
  same: A.getHeads(loaded).join() === A.getHeads(doc).join() && isDeepStrictEqual(A.toJS(loaded), A.toJS(doc)),
}));
