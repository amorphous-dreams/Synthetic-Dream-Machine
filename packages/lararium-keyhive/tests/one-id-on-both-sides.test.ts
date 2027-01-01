/**
 * ONE ID ON BOTH SIDES. A shared wiki goes by the id its maker gave it, in the maker's catalog and in each reader's. A share that
 * claims an id a reader already holds lands where it brings the same document or comes from the same maker. It lands nothing, seats
 * nobody and gets named where both differ, or where the reader made the wiki standing there.
 */
import { describe, expect, test } from "vitest";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { storedLarRecord, storedRecord } from "@lararium/mesh/stored-record";
import { plainRecordOrNull } from "@lararium/mesh/stored-value";
import { applyShares, handedEntry } from "../src/share-apply.js";

const ID = "id-aaaaaaaaaaaaaaaaaaaaaaaaaa", BAG = bagUri(ID), RECIPE = recipeUri("catalog", ID);
const entryAt = (title: string, text: string) => storedLarRecord(title, { text, kind: title === BAG ? "registry" : "recipe" }, "test");
const half = (entries: Record<string, unknown> = {}) => {
  const doc = emptyLarDoc() as LarDoc;
  for (const [title, entry] of Object.entries(entries)) doc.tiddlers[title] = entry as never;
  return { doc: () => doc, change: (fn: (d: LarDoc) => void) => fn(doc) };
};
const made = (url: string) => ({ [BAG]: entryAt(BAG, url), [RECIPE]: entryAt(RECIPE, "{\"bags\":[]}") });
const handed = (url: string, maker: string) => Object.fromEntries(Object.entries(made(url)).map(([title, entry]) =>
  [title, storedRecord(handedEntry(plainRecordOrNull(entry as never)!, title === BAG ? ["lock"] : undefined, maker))]));

/** Ana shares the wiki at `url` with Ben, whose catalog already holds `held`. */
async function share(url: string, held: Record<string, unknown> = {}) {
  const ana = half(made(url)), ben = half(held), grants: unknown[] = [];
  const out = await applyShares({
    entries: async () => [{ slug: ID, kind: "wiki", read: "ben", write: "" }], salt: "salt",
    faces: [{ handleIndex: 0, key: "ana", petname: "Ana", group: "g0", catalog: async () => ana }, { handleIndex: 1, key: "ben", petname: "Ben", group: "g1", catalog: async () => ben }],
    grant: async (g) => { grants.push(g); return { fresh: true, locks: ["lock"] }; }, flag: { set: async () => {}, clear: async () => {} },
  });
  const doc = ben.doc().tiddlers[BAG];
  return { out: out as typeof out & { claimed?: unknown }, grants, titles: Object.keys(ben.doc().tiddlers).sort(), at: doc ? plainRecordOrNull(doc as never)?.tiddler["text"] : undefined };
}

describe("one id on both sides", () => {
  test("a reader's catalog names the wiki by the id its maker gave it, and by nothing else", async () => {
    const r = await share("automerge:one");
    expect(r.titles).toEqual([BAG, RECIPE].sort());
    expect(r.at).toBe("automerge:one");
  });
  test("the same document lands from a maker who came back on a new card", async () => {
    const r = await share("automerge:one", handed("automerge:one", "ana-before"));
    expect(r.titles).toEqual([BAG, RECIPE].sort());
    expect(r.out.claimed).toBeUndefined();
    expect(r.grants).toHaveLength(1);
  });
  test("the same maker lands a document that moved", async () => {
    const r = await share("automerge:two", handed("automerge:one", "ana"));
    expect(r.at).toBe("automerge:two");
    expect(r.out.claimed).toBeUndefined();
  });
  test("another maker's other document lands nothing, seats nobody, and gets named", async () => {
    const r = await share("automerge:two", handed("automerge:one", "mara"));
    expect(r.at).toBe("automerge:one");
    expect(r.titles).toEqual([BAG, RECIPE].sort());
    expect(r.grants).toEqual([]);
    expect(r.out.claimed).toEqual([{ slug: ID, grantee: 1 }]);
  });
  test("a wiki the reader made keeps its id against another's share", async () => {
    const r = await share("automerge:two", made("automerge:bens"));
    expect(r.at).toBe("automerge:bens");
    expect(r.titles).toEqual([BAG, RECIPE].sort());
    expect(r.grants).toEqual([]);
    expect(r.out.claimed).toEqual([{ slug: ID, grantee: 1 }]);
  });
  test("a share that ended and came again after its document moved opens on the document its maker shares now", async () => {
    const before = Object.fromEntries(Object.entries(handed("automerge:one", "ana")).map(([title, entry]) => {
      const plain = plainRecordOrNull(entry as never)! as unknown as { tiddler: Record<string, unknown>; meta: Record<string, unknown> }, { shareHanded: _stamp, shareLocks: _locks, ...meta } = plain.meta;
      return [title, title === BAG ? storedRecord({ tiddler: { ...plain.tiddler, text: "automerge:bens-own" }, meta: { ...meta, shareEnded: "yes" } } as never) : storedRecord({ ...plain, meta: { ...plain.meta, shareEnded: "yes" } } as never)];
    }));
    const r = await share("automerge:two", before);
    expect(r.at).toBe("automerge:two");
    expect(r.out.claimed).toBeUndefined();
    expect(r.titles).toEqual([BAG, RECIPE].sort());
  });
});
