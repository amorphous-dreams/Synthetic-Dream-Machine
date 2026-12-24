import { describe, expect, test } from "vitest";
import { deriveWikiRecipe, wikiSlugOfBag } from "../src/surface-recipe.js";
import { expandRecipe, recipeUri, wikiBagUri, wikiSlotUri, type LarTiddlerRecord } from "../src/index.js";
import {
  HEARTH_WIKI_SLUG, canonFloorOf, foreignDocsOf, isHearthWiki, recipeFloorStack, recipeFromRecord, recipeRecordFields,
} from "../src/wiki-recipe.js";
import { floorBagsFor, type IndexedFloor } from "../src/floor-manifest.js";
import { floorBagOfTiddlers } from "../src/floor-bag.js";
import { CANON_FLOOR_VECTOR, LARARIUM, LARES, FLOOR, TW5_DEV, TW5_DOCS } from "./canon-floor-vector.js";

const record = (slug: string, fields: Record<string, unknown> = {}): LarTiddlerRecord => ({ tiddler: { title: recipeUri("catalog", slug), ...fields } } as LarTiddlerRecord);

describe("wiki recipe derivation", () => {
  test("absence and tombstones read the floor; a standing record reads its stack", () => {
    expect(deriveWikiRecipe({ slug: "x", record: null, canonUrl: "automerge:canon" })).toEqual({ ok: true, recipe: { wikiSlug: "x" }, source: "floor" });
    expect(deriveWikiRecipe({ slug: "x", record: record("x", { "bag-stack": `${wikiBagUri("x")} lar:///ha.ka.ba/bags/extra` }), canonUrl: "automerge:canon" })).toMatchObject({ ok: true, source: "record", recipe: { wikiSlug: "x", libraryBags: ["lar:///ha.ka.ba/bags/extra"] } });
    expect(deriveWikiRecipe({ slug: "x", record: { ...record("x", { "bag-stack": "torn" }), meta: { deleted: true } }, canonUrl: "automerge:canon" })).toEqual({ ok: true, recipe: { wikiSlug: "x" }, source: "floor" });
  });

  test("a torn stack and absent canon refuse by cause", () => {
    expect(deriveWikiRecipe({ slug: "x", record: record("x", { "bag-stack": 42 }), canonUrl: "automerge:canon" })).toMatchObject({ ok: false, cause: "record-unparsable" });
    expect(deriveWikiRecipe({ slug: "x", record: record("x", { "bag-stack": "anything" }), canonUrl: null })).toMatchObject({ ok: false, cause: "no-such-bag" });
    expect(deriveWikiRecipe({ slug: "x", record: null, canonUrl: null })).toMatchObject({ ok: false, cause: "no-such-bag" });
  });

  test("a torn plugin field carries its fault through derivation", () => {
    expect(deriveWikiRecipe({
      slug: "x",
      record: record("x", { "bag-stack": `${wikiBagUri("x")} lar:///ha.ka.ba/bags/extra`, "plugin-offerings": 42 }),
      canonUrl: "automerge:canon",
    })).toMatchObject({
      ok: true,
      source: "record",
      recipe: {
        wikiSlug: "x",
        libraryBags: ["lar:///ha.ka.ba/bags/extra"],
        pluginOfferingsFault: expect.stringContaining("plugin-offerings field"),
      },
    });
  });

  test("bag addresses resolve only their owning wiki", () => {
    expect(wikiSlugOfBag(wikiSlotUri("x", "working"))).toBe("x");
    expect(wikiSlugOfBag(wikiBagUri("x"))).toBe("x");
    for (const uri of ["lar:///ha.ka.ba/@floor", "lar:///ha.ka.ba/catalog", "lar:///ha.ka.ba/crossroads"]) expect(wikiSlugOfBag(uri)).toBeNull();
  });

  test("CONTROL: the floor lays the six standing slots", () => {
    expect(expandRecipe({ wikiSlug: "x" })).toEqual([wikiSlotUri("x", "temp"), wikiSlotUri("x", "draft"), wikiSlotUri("x", "personal"), wikiSlotUri("x", "working"), wikiBagUri("x"), "lar:///ha.ka.ba/bags/floor"]);
  });
});

describe("THE CANON FLOOR BY PLACE (ruling 2026-11-26-canon-floor-by-place)", () => {
  test("every tiddler of the one vector: the floor a recipe stacks, and what it never stacks", () => {
    for (const tiddler of CANON_FLOOR_VECTOR) {
      const stack = recipeFloorStack(tiddler.recipe);
      expect(stack.slice(-tiddler.floorTail.length), tiddler.name).toEqual(tiddler.floorTail);
      for (const bag of tiddler.never) expect(stack, `${tiddler.name} never stacks ${bag}`).not.toContain(bag);
    }
  });

  test("a plain wiki's derived recipe holds lares and not lararium; the hearth wiki's holds both", () => {
    expect(canonFloorOf("plain")).toEqual([LARES]);
    expect(recipeFloorStack({ wikiSlug: "plain" })).toContain(LARES);
    expect(recipeFloorStack({ wikiSlug: "plain" })).not.toContain(LARARIUM);
    expect(isHearthWiki(HEARTH_WIKI_SLUG)).toBe(true);
    expect(canonFloorOf(HEARTH_WIKI_SLUG)).toEqual([LARARIUM, LARES]);
    const hearth = recipeFloorStack({ wikiSlug: HEARTH_WIKI_SLUG });
    expect(hearth).toEqual(expect.arrayContaining([LARES, LARARIUM]));
  });

  test("the hearth recipe holds TiddlyWiki5's two docs bags beneath lararium and lares; a plain wiki holds neither", () => {
    const hearth = recipeFloorStack({ wikiSlug: HEARTH_WIKI_SLUG });
    for (const docs of [TW5_DOCS, TW5_DEV]) {
      expect(hearth.indexOf(docs), docs).toBeGreaterThan(hearth.indexOf(LARES));
      expect(hearth.indexOf(docs), docs).toBeGreaterThan(hearth.indexOf(LARARIUM));
      expect(expandRecipe({ wikiSlug: "plain" })).not.toContain(docs);
    }
    expect(foreignDocsOf(HEARTH_WIKI_SLUG)).toEqual([TW5_DOCS, TW5_DEV]);
    // A record never names the docs: the table derives them on every read.
    expect(recipeRecordFields({ wikiSlug: HEARTH_WIKI_SLUG })["bag-stack"]).not.toContain(TW5_DOCS);
    expect(recipeFromRecord({ tiddler: { title: recipeUri("catalog", HEARTH_WIKI_SLUG), "bag-stack": `${FLOOR} ${TW5_DOCS}` } } as LarTiddlerRecord, HEARTH_WIKI_SLUG).libraryBags).toBeUndefined();
  });

  test("the oracle read-face lays lararium and TiddlyWiki's manual only under the hearth", () => {
    const snap = (title: string) => ({ [title]: { tiddler: { title } } });
    const floor = {
      manifest: { format: "lararium-floor-manifest", engine: "e", plugins: "p", records: { lararium: "a".repeat(64), lares: "b".repeat(64), sdm: "c".repeat(64) } },
      indexes: {},
      bags: { lararium: floorBagOfTiddlers("lararium", snap("ll")), lares: floorBagOfTiddlers("lares", snap("ls")), sdm: floorBagOfTiddlers("sdm", snap("sd")), "tw5-docs": floorBagOfTiddlers("tw5-docs", snap("td")) },
    } as unknown as IndexedFloor;
    const titles = (slug: string) => floorBagsFor(floor, slug).flatMap((bag) => [...bag.titles()]).sort();
    expect(titles("plain")).toEqual(["ls", "sd"]);
    expect(titles(HEARTH_WIKI_SLUG)).toEqual(["ll", "ls", "sd", "td"]);
    expect(titles("herm")).toEqual(["ll", "ls", "sd", "td"]);
    expect(titles("lararium")).toEqual(["ls", "sd"]);
    expect(titles("lares")).toEqual(["ls", "sd"]);
  });

});
