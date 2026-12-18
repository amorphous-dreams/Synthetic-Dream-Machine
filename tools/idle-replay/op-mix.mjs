import { readdirSync, readFileSync } from "node:fs"; import { join } from "node:path";
const A = await import("/home/joshu/Synthetic-Dream-Machine/node_modules/.pnpm/@automerge+automerge@file+third-party+automerge+automerge-3.5.0-split-capacity.tgz/node_modules/@automerge/automerge/dist/mjs/entrypoints/fullfat_node.js");
const dir = process.argv[2]; const bufs = [];
for (const k of ["snapshot","incremental"]) for (const f of readdirSync(join(dir,k)).sort()) bufs.push(readFileSync(join(dir,k,f)));
const doc = A.loadIncremental(A.init(), new Uint8Array(Buffer.concat(bufs)));
const acts = {}; let strBytes = 0, maxStr = 0, ops = 0, bigOps = 0;
for (const b of A.getAllChanges(doc)) for (const o of A.decodeChange(b).ops) {
  ops++; const key = o.action + (o.datatype ? ":" + o.datatype : ""); acts[key] = (acts[key] ?? 0) + 1;
  if (typeof o.value === "string") { strBytes += Buffer.byteLength(o.value); maxStr = Math.max(maxStr, o.value.length); if (o.value.length > 16384) bigOps++; }
}
console.log(JSON.stringify({ ops, acts, strValueMiB: +(strBytes/1048576).toFixed(1), maxStr, opsOver16k: bigOps }));
