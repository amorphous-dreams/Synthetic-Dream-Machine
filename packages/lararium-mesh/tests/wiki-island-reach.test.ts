/**
 * wiki-island-reach — A WIKI ISLAND REACHES THE DOCUMENTS ITS OWN MOUNT NAMES, NEVER ANOTHER WIKI'S OR A FACE'S PRIVATE ONES.
 *
 * The vessel asks this reach ahead of every act on an island's port. A document it files under no bag (the engine, the
 * catalog, the oracle) stays in reach.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/owed
 */
import { expect, it } from "vitest";
import { vesselDocBags, wikiIslandReach } from "../src/wiki-island-reach.js";
import { expandRecipe, wikiBagUri, wikiSlotUri } from "../src/wiki-recipe.js";
import { DAEMON_BAG_ID } from "../src/lar-uris.js";
import { personaScopedBagIds } from "../src/persona-scope.js";
import { emptyLarDoc } from "../src/base-doc.js";
import { storedLarRecord } from "../src/stored-record.js";

const LIBRARY = wikiBagUri("library-garden"), PLANE = personaScopedBagIds("a".repeat(64)).persona;
const mount = { slug: "lararium", bags: expandRecipe({ wikiSlug: "lararium", libraryBags: [LIBRARY] } as never) };
const catalog = emptyLarDoc();
for (const [bag, id] of [[DAEMON_BAG_ID, "daemon"], [PLANE, "plane"], [LIBRARY, "library"]] as const) catalog.tiddlers[bag] = storedLarRecord(bag, { text: `automerge:${id}` }, "test");
const slot = (slug: string, kind: "personal" | "working"): string => wikiSlotUri(slug, kind);
const books = { vesselOnly: (id: string) => ["key-home", "my-pages", "their-pages"].includes(id), bagOf: vesselDocBags({
  slotDocs: new Map([[slot("lararium", "personal"), new Set(["own-personal"])], [slot("lararium", "working"), new Set(["my-pages", "their-pages"])], [slot("notes", "personal"), new Set(["notes-personal"])], [slot("notes", "working"), new Set(["notes-pages"])]]),
  catalog: () => catalog,
}) };

it("an island opens and stores what its mount names, and nothing filed under another wiki, the daemon or a face", () => {
  const may = wikiIslandReach(mount, books);
  const all = ["own-personal", "library", "engine", "key-home", "notes-personal", "notes-pages", "daemon", "plane"];
  for (const act of ["open", "store", "flush"] as const) expect(all.filter((id) => may(act, id)), act).toEqual(["own-personal", "library", "engine"]);
  expect(may("create", null), "a fresh document").toBe(true);
  expect(may("create", "plane"), "a document under an address another owner holds").toBe(false);
  expect(all.filter((id) => may("delete", id)), "a wiki's island removes nothing").toEqual([]);
});

it("two hats each hold a wiki of one name, and each hat's island reaches its own layers alone", () => {
  const may = wikiIslandReach({ ...mount, own: new Set(["my-pages"]) }, books);
  expect(["my-pages", "their-pages", "library"].filter((id) => may("open", id))).toEqual(["my-pages", "library"]);
});

it("one shared document stands under two faces' words for it, and each face's island reaches it by the grant that names it", () => {
  const shared = { vesselOnly: () => false, bagOf: vesselDocBags({ slotDocs: new Map([[slot("notes", "working"), new Set(["shared-pages"])], [slot("notes-by-gecko", "working"), new Set(["shared-pages"])]]) }) };
  const theirs = { slug: "notes-by-gecko", bags: expandRecipe({ wikiSlug: "notes-by-gecko" } as never) };
  expect(wikiIslandReach({ ...theirs, granted: new Set(["shared-pages"]) }, shared)("open", "shared-pages")).toBe(true);
  expect(wikiIslandReach(theirs, shared)("open", "shared-pages"), "a document no grant names stays by its first word").toBe(false);
});
