// body-form-weight — island-hunt#19's measure: a record body resting as an immutable scalar against the same body as
// Automerge text, for two shapes the house holds. Reads saved bytes, load time, and resident growth per loaded copy.
//   written-once   240 records of 4 KiB, each written once (genesis, canon, most of a store)
//   append-grown   one record grown by 120 appends of 256 B onto 2 KiB (held-out-map's shape)
// Run each pair in its own process (resident memory reads as a high-water mark):
//   node --expose-gc packages/lararium-mesh/scripts/body-form-weight.mjs <written-once|append-grown> <scalar|text>
import * as A from "@automerge/automerge";

const [shape, form] = process.argv.slice(2);
if (!["written-once", "append-grown"].includes(shape) || !["scalar", "text"].includes(form)) {
  console.error("usage: body-form-weight.mjs <written-once|append-grown> <scalar|text>");
  process.exit(2);
}

let seed = 7;
const words = ["the", "house", "reads", "a", "record", "and", "lands", "its", "span", "where", "each", "write", "moves"];
const prose = (n) => { let s = ""; while (s.length < n) { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; s += words[(seed >>> 16) % words.length] + " "; } return s.slice(0, n); };

let doc = A.from({ tiddlers: {} });
const put = (title, body) => {
  doc = A.change(doc, (d) => {
    const cur = d.tiddlers[title];
    if (form === "scalar") { d.tiddlers[title] = { title: new A.ImmutableString(title), text: new A.ImmutableString(body) }; return; }
    if (cur && typeof cur.text === "string") A.updateText(d, ["tiddlers", title, "text"], body);
    else d.tiddlers[title] = { title: new A.ImmutableString(title), text: body };
  });
};
if (shape === "written-once") for (let i = 0; i < 240; i++) put(`t${i}`, prose(4096));
else { let b = prose(2048); for (let i = 0; i < 120; i++) { b += prose(256); put("held-out-map", b); } }

const bytes = A.save(doc);
globalThis.gc?.();
const before = process.memoryUsage().rss;
const t0 = performance.now();
const held = [];
for (let i = 0; i < 10; i++) held.push(A.load(bytes));
const ms = (performance.now() - t0) / 10;
globalThis.gc?.();
const per = (process.memoryUsage().rss - before) / 10;
console.log(`${shape.padEnd(13)} ${form.padEnd(6)} saved=${bytes.byteLength} loadMs=${ms.toFixed(1)} rssPerLoadedCopy~${Math.round(per)}`);
held.forEach((d) => A.free(d));
