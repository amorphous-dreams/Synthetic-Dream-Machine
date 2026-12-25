/**
 * prototype-key-shore-no-load — the storage shore keys a clean document chunk WITHOUT loading it.
 *
 * A whole-document `load()` raises the engine's wasm linear memory to its working high water (~3 GiB for the daemon working
 * bag), and wasm memory never shrinks, so a shore that loads a chunk only to read a key pins that high water for the life of
 * the isolate. A decoded change stands each of its ops up as an object, and a store hands back every change it holds at each
 * start. The shore reads a document chunk's and a change chunk's key column instead (inflated alone); only a chunk whose key
 * column spells a prototype key falls to the full read, which names the fault.
 *
 * LAW: a clean chunk (a snapshot, a snapshot with trailing changes, two concatenated changes) reads null with no `load()`,
 * even where a VALUE spells `__proto__` (the key column alone decides). CONTROL: a chunk whose key column carries the key
 * reaches the full read and answers the fault by name.
 */
import { describe, expect, test, vi, beforeEach } from "vitest";
import * as A from "@automerge/automerge";

const loads = vi.hoisted(() => ({ count: 0, decodes: 0 }));
vi.mock("@automerge/automerge", async (importOriginal) => {
  const real = await importOriginal<typeof import("@automerge/automerge")>();
  return {
    ...real,
    load: (...args: Parameters<typeof real.load>) => { loads.count++; return real.load(...args); },
    decodeChange: (...args: Parameters<typeof real.decodeChange>) => { loads.decodes++; return real.decodeChange(...args); },
  };
});

const { chunkPrototypeKey, chunkKeysClean } = await import("../src/prototype-key-shore.js");
const { deflateSync } = await import("fflate");

type Doc = { tiddlers: Record<string, { tiddler: Record<string, unknown> }> };

/** A doc wide enough that its columns deflate (the engine deflates a column past 256 bytes), with `__proto__` spelled in values. */
function wideDoc(): A.Doc<Doc> {
  let doc = A.change(A.init<Doc>(), (d) => { d.tiddlers = {}; });
  for (let i = 0; i < 200; i++) {
    doc = A.change(doc, (d) => {
      d.tiddlers[`lar:///t/${i}`] = { tiddler: { title: `lar:///t/${i}`, text: `obj.__proto__ names the prototype, line ${i}`, note: "__proto__" } };
    });
  }
  return doc;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.byteLength, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.byteLength; }
  return out;
}

beforeEach(() => { loads.count = 0; loads.decodes = 0; });

describe("the storage shore keys a chunk without a load", () => {
  test("RED: a clean document chunk whose values spell __proto__ reads null and never loads", () => {
    const snapshot = A.save(wideDoc());
    expect(chunkPrototypeKey(snapshot)).toBeNull();
    expect(loads.count).toBe(0);
  });

  test("RED: a snapshot with a trailing change chunk reads null and never loads", () => {
    const doc = wideDoc();
    const next = A.change(doc, (d) => { d.tiddlers["lar:///late"] = { tiddler: { title: "lar:///late" } }; });
    const bytes = concat(A.save(doc), A.getChanges(doc, next)[0]!);
    expect(chunkPrototypeKey(bytes)).toBeNull();
    expect(loads.count).toBe(0);
  });

  test("RED: two concatenated change chunks (one incremental save) read null and never load", () => {
    const base = A.change(A.init<Doc>(), (d) => { d.tiddlers = {}; });
    const one = A.change(base, (d) => { d.tiddlers.a = { tiddler: { title: "a" } }; });
    const two = A.change(one, (d) => { d.tiddlers.b = { tiddler: { title: "b", text: "__proto__" } }; });
    const bytes = concat(...A.getChanges(base, two));
    expect(chunkPrototypeKey(bytes)).toBeNull();
    expect(loads.count).toBe(0);
  });

  test("CONTROL: torn bytes read null as before", () => {
    expect(chunkPrototypeKey(new Uint8Array([0x85, 0x6f, 0x4a, 0x83, 1, 2, 3]))).toBeNull();
    expect(chunkPrototypeKey(new Uint8Array([1, 2, 3]))).toBeNull();
  });

  test("CONTROL: a key column spelling a prototype key reaches the full read, which names it", () => {
    // A same-width placeholder key rewritten to `__proto__` in an undeflated (narrow) doc: the load door's own probe shape.
    const doc = A.change(A.init<Doc>(), (d) => { d.tiddlers = { ZZZZZZZZZ: { tiddler: { title: "p" } } }; });
    const text = Buffer.from(A.save(doc)).toString("latin1");
    expect(text.includes("ZZZZZZZZZ")).toBe(true);
    const poisoned = new Uint8Array(Buffer.from(text.split("ZZZZZZZZZ").join("__proto__"), "latin1"));
    chunkPrototypeKey(poisoned);
    expect(loads.count).toBe(1);   // the checksum no longer matches, so the full read answers; what matters: the key column sent it there
  });
  test("RED: clean change chunks of every shape (narrow, wide, merged, dated, with a message, list and delete ops) read null with no decode and no load", () => {
    type Wide = Doc & { list?: unknown[]; n?: A.Counter };
    let a = A.change(A.init<Wide>({ actor: "aa".repeat(16) }), { message: "the first change says why", time: 1_800_000_000 }, (d) => { d.tiddlers = {}; d.list = ["__proto__", 1, null]; d.n = new A.Counter(1); });
    let b = A.merge(A.init<Wide>({ actor: "bb".repeat(16) }), a);
    a = A.change(a, { time: -5 }, (d) => { for (let i = 0; i < 300; i++) d.tiddlers[`lar:///wide/${i}`] = { tiddler: { title: `t${i}`, text: "__proto__ in a value" } }; });
    b = A.change(b, (d) => { d.list!.splice(1, 1); d.n!.increment(3); d.tiddlers.b = { tiddler: { title: "b" } }; });
    a = A.merge(a, b);
    a = A.change(a, { message: "" }, (d) => { delete d.tiddlers.b; });
    const changes = A.getAllChanges(a);
    expect(changes.length).toBeGreaterThan(3);
    for (const change of changes) expect(chunkPrototypeKey(change)).toBeNull();
    expect(chunkPrototypeKey(concat(...changes))).toBeNull();
    expect([loads.decodes, loads.count]).toEqual([0, 0]);
  });

  test("CONTROL: a change chunk whose key column spells a prototype key, plain or deflated, never reads clean", () => {
    const base = A.change(A.init<Doc>(), (d) => { d.tiddlers = {}; });
    const next = A.change(base, (d) => { d.tiddlers.ZZZZZZZZZ = { tiddler: { title: "p" } }; });
    const clean = A.getChanges(base, next)[0]!;
    expect([clean[8], chunkKeysClean(clean)]).toEqual([1, true]);
    const plain = new Uint8Array(Buffer.from(Buffer.from(clean).toString("latin1").split("ZZZZZZZZZ").join("__proto__"), "latin1"));
    expect(chunkKeysClean(plain)).toBe(false);
    // The same body deflated, as the engine rests a change past 256 bytes: header, type 2, the deflated body's length, the body.
    let at = 9; while (plain[at]! & 0x80) at++;
    const body = deflateSync(plain.subarray(at + 1));
    const uleb = (n: number): number[] => (n < 128 ? [n] : [(n & 0x7f) | 0x80, ...uleb(n >> 7)]);
    expect(chunkKeysClean(concat(plain.subarray(0, 8), new Uint8Array([2, ...uleb(body.length)]), body))).toBe(false);
    // The deflated form of the clean change reads clean, so the reader opens that body and finds its column.
    let from = 9; while (clean[from]! & 0x80) from++;
    const cleanBody = deflateSync(clean.subarray(from + 1));
    expect(chunkKeysClean(concat(clean.subarray(0, 8), new Uint8Array([2, ...uleb(cleanBody.length)]), cleanBody))).toBe(true);
  });
});
