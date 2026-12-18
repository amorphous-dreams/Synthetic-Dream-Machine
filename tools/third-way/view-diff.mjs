// view-diff — names the tiddlers whose materialized record differs between two saved docs:  node view-diff.mjs <a.doc> <b.doc>
import { readFileSync } from "node:fs";
const A = await import("/tmp/claude-1000/s/473914110650/scratchpad/pub/node_modules/@automerge/automerge/dist/mjs/entrypoints/fullfat_node.js");
const a = A.toJS(A.load(readFileSync(process.argv[2]))).tiddlers, b = A.toJS(A.load(readFileSync(process.argv[3]))).tiddlers;
const keys = new Set([...Object.keys(a), ...Object.keys(b)]); const diff = [];
for (const k of keys) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) diff.push(k);
console.log(keys.size, diff.length);
for (const k of diff.slice(0, 4)) { const x = a[k], y = b[k]; const f = new Set([...Object.keys(x?.tiddler ?? {}), ...Object.keys(y?.tiddler ?? {})]);
  console.log(k, JSON.stringify(x?.meta), JSON.stringify(y?.meta), [...f].filter((q) => JSON.stringify(x?.tiddler?.[q]) !== JSON.stringify(y?.tiddler?.[q])).map((q) => [q, String(JSON.stringify(x?.tiddler?.[q])).slice(0, 80), String(JSON.stringify(y?.tiddler?.[q])).slice(0, 80)])); }
