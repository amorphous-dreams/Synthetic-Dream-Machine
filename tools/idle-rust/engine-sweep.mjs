#!/usr/bin/env node
// engine-sweep — loads every automerge-repo document under a COPIED store root under one engine and prints, per doc:
// heads, save() sha, getAllChanges bytes sha, toJS view sha, and the wasm high water of the load (fresh process per doc).
//   node tools/idle-rust/engine-sweep.mjs <storeRoot> > out.jsonl         (AUTOMERGE_ENTRY picks the engine)
//   node tools/idle-rust/engine-sweep.mjs one <docDir>                    (child)
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
const [cmd, arg] = process.argv.slice(2);
if (cmd !== "one") {
  for (const p of readdirSync(cmd)) for (const id of readdirSync(join(cmd, p))) {
    const dir = join(cmd, p, id);
    if (!statSync(dir).isDirectory()) continue;
    try { process.stdout.write(execFileSync(process.execPath, [process.argv[1], "one", dir], { maxBuffer: 1 << 26 })); }
    catch (e) { console.log(JSON.stringify({ id: p + id, error: String(e.stderr ?? e).split("\n").find((l) => /Error/.test(l)) ?? "fail" })); }
  }
  process.exit(0);
}
const memories = [];
const OrigInstance = WebAssembly.Instance;
WebAssembly.Instance = class extends OrigInstance {
  constructor(m, i) { super(m, i); if (this.exports.memory instanceof WebAssembly.Memory) memories.push(this.exports.memory); }
};
const A = await import(process.env.AUTOMERGE_ENTRY);
const wasm = () => memories.reduce((s, m) => s + m.buffer.byteLength, 0);
const h = (b) => createHash("sha256").update(b).digest("hex").slice(0, 16);
const bufs = [];
for (const k of ["snapshot", "incremental"]) { const d = join(arg, k); if (existsSync(d)) for (const f of readdirSync(d).sort()) bufs.push(readFileSync(join(d, f))); }
const bytes = new Uint8Array(Buffer.concat(bufs));
const parts = arg.split("/"); const id = parts.at(-2) + parts.at(-1);
const t0 = performance.now();
const doc = A.loadIncremental(A.init(), bytes);
const ms = Math.round(performance.now() - t0); const peak = +(wasm() / 1048576).toFixed(1);
const ch = A.getAllChanges(doc);
console.log(JSON.stringify({ id, bytes: bytes.length, chunks: bufs.length, peakMiB: peak, ms, changes: ch.length,
  heads: h(A.getHeads(doc).sort().join(",")), save: h(A.save(doc)), changeBytes: h(Buffer.concat(ch.map((c) => Buffer.from(c)))),
  view: h(JSON.stringify(A.toJS(doc))) }));
