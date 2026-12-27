/**
 * a-body-rests-by-line — A TEXT BODY RESTS ONE SCALAR A LINE, A PAGE'S AND A DRAFT'S ALIKE (merge-grain).
 *
 * An engine pays for every character a text body's history ever held, at every opening. So a body rests by the line, never by the
 * letter, and a save writes the lines it moved.
 *
 *   W1  a birth, an append, an in-place edit and a rewrite each leave a one-line body whole, at a scalar's few operations
 *   W2  two saves made apart, no word goes missing: lines apart merge, one line moved twice surfaces as parallel drafts, and a field one hand alone moved stands
 *   W3  the same two saves over a body an older house left as characters: it reads as ever, and no word goes missing
 *   W4  a structure's text keeps its container; a draft of one rests as its author typed it, half-typed or not
 */
import { describe, expect, test } from "vitest";
import * as A from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const hand = { kind: "tw-local", instanceId: "test" } as const;
const PAGE = { title: "lar:///ha.ka.ba/probe/body" };
const DRAFT = { title: `Draft of '${PAGE.title}'`, "draft.of": PAGE.title, "draft.title": PAGE.title };
type Fields = { readonly title: string; readonly [field: string]: string };

async function rig(of: Fields) {
  const handle = await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc());
  const store = new AutomergeDocStore(handle, "lar:///ha.ka.ba/bags/probe");
  const tiddlers = () => handle.doc()!.tiddlers as unknown as Record<string, { tiddler: Record<string, unknown> }>;
  return {
    handle, store, raw: () => tiddlers()[of.title]!.tiddler["text"],
    put: (text: string, base?: readonly string[], more: Record<string, string> = {}) =>
      store.put({ tiddler: { ...of, ...more, text } }, hand, base ? { base } : undefined),
    read: async () => (await store.get(of.title))!.tiddler,
    /** Each text the title still holds: the one that reads live and every parallel draft, each counted once. */
    held: async () => [...new Set([(await store.get(of.title))!, ...store.parallelDrafts(of.title)].map((r) => r.tiddler.text))],
  };
}

const APART: ReadonlyArray<readonly [string, string, string, string, (readonly string[])?]> = [
  ["two places", "Milk\nEggs\n", "Milk\nEggs\nBread\n", "Tea\nMilk\nEggs\n", ["Tea\nMilk\nEggs\nBread\n"]],
  ["an edit in place against a rewrite", "call Ann about the boat today\n", "call Ann about the red boat today\n", "nothing left of it"],
];

describe.each([["a page", PAGE as Fields], ["a draft", DRAFT as Fields]])("%s", (_name, of) => {
  test("W1 — every write leaves the body whole", async () => {
    const { handle, raw, put, read } = await rig(of);
    const body = "the house reads a record. ".repeat(160);
    for (const next of ["", body, `${body}and one line more.`, `THE${body.slice(3)}`, "a different body, whole"]) {
      await put(next);
      expect((await read()).text).toBe(next);
      expect(A.isImmutableString(raw())).toBe(true);
    }
    expect(A.stats(handle.doc()!).numOps).toBeLessThan(40);
  });

  test.each(APART.map(([name, birth, first, second, merged]) => ({ name, birth, first, second, merged })))("W2 — two saves made apart lose no word: $name", async ({ birth, first, second, merged }) => {
    const { store, put, read, held } = await rig(of);
    await put(birth);
    const base = store.headsNow()!;
    await put(first, base, { note: "gate 4417" });
    await put(second, base);
    expect((await held()).sort()).toEqual([...merged ?? [first, second]].sort());
    expect((await read())["note"]).toBe("gate 4417");
  });

  test.each(APART.map(([name, birth, first, second]) => ({ name, birth, first, second })))("W3 — over a body left as characters: $name", async ({ birth, first, second }) => {
    const { handle, store, raw, put, read, held } = await rig(of);
    handle.change((d) => {
      const fields = Object.fromEntries(Object.entries(of).map(([k, v]) => [k, new A.ImmutableString(v)]));
      (d.tiddlers as unknown as Record<string, unknown>)[of.title] = { tiddler: { ...fields, text: birth } };
    });
    expect(typeof raw()).toBe("string");
    expect((await read()).text).toBe(birth);
    const base = store.headsNow()!;
    await put(first, base);
    await put(second, base);
    expect(typeof raw(), "no body rests as characters past its next save").toBe("object");
    expect((await held()).sort()).toEqual([first, second].sort());
  });
});

test("W4 — a structure's text keeps its container; a draft of one rests whole", async () => {
  const data = await rig({ ...PAGE, type: "application/json" });
  await data.put("{\"a\":1}");
  expect(typeof data.raw()).toBe("object");
  expect(A.isImmutableString(data.raw())).toBe(false);
  const draft = await rig({ ...DRAFT, type: "application/json" });
  for (const text of ["{\"a\":1}", "{\"a\":"]) {
    await draft.put(text);
    expect(A.isImmutableString(draft.raw())).toBe(true);
    expect((await draft.read()).text).toBe(text);
  }
});
