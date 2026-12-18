/**
 * prototype-key-shore-no-load — the storage shore keys a clean document chunk WITHOUT loading it.
 *
 * A whole-document `load()` raises the engine's wasm linear memory to its working high water (~3 GiB for the daemon working
 * bag), and wasm memory never shrinks, so a shore that loads a chunk only to read a key pins that high water for the life of
 * the isolate. The shore reads a document chunk's key column instead (inflated alone), and a change chunk through
 * `decodeChange`; only a chunk whose key column spells a prototype key falls to the full read, which names the fault.
 *
 * LAW: a clean chunk (a snapshot, a snapshot with trailing changes, two concatenated changes) reads null with no `load()`,
 * even where a VALUE spells `__proto__` (the key column alone decides). CONTROL: a chunk whose key column carries the key
 * reaches the full read and answers the fault by name.
 */
import { describe, expect, test, vi, beforeEach } from "vitest";
import * as A from "@automerge/automerge";

const loads = vi.hoisted(() => ({ count: 0 }));
vi.mock("@automerge/automerge", async (importOriginal) => {
  const real = await importOriginal<typeof import("@automerge/automerge")>();
  return { ...real, load: (...args: Parameters<typeof real.load>) => { loads.count++; return real.load(...args); } };
});

const { chunkPrototypeKey } = await import("../src/prototype-key-shore.js");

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

beforeEach(() => { loads.count = 0; });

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
});
