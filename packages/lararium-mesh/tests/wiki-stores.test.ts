/** Two devices begin one wiki apart: their catalogs meet, and both stores stay named in one order. */
import { expect, test } from "vitest";
import { MemoryBackend } from "../src/document-backend.js";
import { openRepo } from "../src/automerge-repo.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { catalogEntryHalf } from "../src/catalog-view.js";
import { nameWikiStore, ownWikiStores, sharedWikiStores } from "../src/wiki-stores.js";
import { change, clone, merge } from "@automerge/automerge";

const stand = () => openRepo({ backend: new MemoryBackend() });
const fresh = async (repo: ReturnType<typeof stand>) => repo.create<LarDoc>(emptyLarDoc());

test("catalogs met in either order name both stores, and every device puts the same one on top", async () => {
  const repo = stand(), base = await fresh(repo), phone = await fresh(repo), laptop = await fresh(repo);
  // Each device holds the same catalog's history and writes apart: a document made from a plain copy would share none.
  const device = () => { let held = clone(base.doc()!); return { doc: () => held, change: async (fn: (d: LarDoc) => void) => { held = change(held, fn); } }; };
  const a = device(), b = device();
  await nameWikiStore(a, "recipes", phone.url, "test"); await nameWikiStore(b, "recipes", laptop.url, "test");
  const ids = [phone.documentId, laptop.documentId].map(String).sort();
  for (const doc of [merge(clone(a.doc()), clone(b.doc())), merge(clone(b.doc()), clone(a.doc()))]) {
    expect(ownWikiStores(doc, "recipes").map((store) => store.documentId)).toEqual(ids);
  }
  expect(await nameWikiStore(a, "recipes", phone.url, "test"), "a name already true takes no write").toBe(false);
});

test("a wiki shared under a name this face already uses stands apart from its own", async () => {
  const repo = stand(), catalog = await fresh(repo), mine = await fresh(repo), theirs = await fresh(repo), owner = "ab".repeat(32);
  await nameWikiStore(catalog, "recipes", mine.url, "test");
  await nameWikiStore(catalog, "recipes", theirs.url, "test", { owner, locks: ["cd".repeat(32), "ef".repeat(32)] });
  await nameWikiStore(catalog, "recipes-2", theirs.url, "test");
  expect(ownWikiStores(catalog.doc(), "recipes").map((s) => s.url)).toEqual([mine.url]);
  expect([...sharedWikiStores(catalog.doc(), "recipes")].map(([by, stores]) => [by, stores.map((s) => [s.url, s.locks])])).toEqual([[owner, [[theirs.url, ["cd".repeat(32), "ef".repeat(32)]]]]]);
});

test("a store's name rests on the face's half; one whose title and address disagree counts for nothing", async () => {
  const repo = stand(), catalog = await fresh(repo), doc = await fresh(repo), other = await fresh(repo);
  await nameWikiStore(catalog, "recipes", doc.url, "test");
  const [title] = Object.keys(catalog.doc()!.tiddlers).filter((t) => t.includes("/stores/"));
  expect(catalogEntryHalf(title!)).toBe("face");
  await catalog.change((d) => { (d.tiddlers[title!] as { tiddler: { text: string } }).tiddler.text = other.url; });
  expect(ownWikiStores(catalog.doc(), "recipes")).toEqual([]);
  await expect(nameWikiStore(catalog, "recipes", "not an address", "test")).rejects.toThrow(/wiki-store-malformed/);
});
