/**
 * THE RECIPE RECORD AND THE MOUNT STRUCT CONVERGE. A recipe record (`bag-stack` + `writable-bag`)
 * drives `lares put recipe=<slug>`, recipe-watch's library membership and the residency pins; the
 * `WikiRecipe` struct drives the mount. One name, one shape: the record a minter writes and the
 * layers `expandRecipe` lays name the SAME bags in the SAME order, and `writable-bag` names the
 * working slot the mount makes the default writable.
 */
import { describe, test, expect } from "vitest";
import {
  expandRecipe, recipeFromRecord, carriedFromMaking, recipeRecordFields, wikiSlotUri,
  FLOOR_BAG, LARARIUM_BAG, bagUri, designatedBagOf, bagStackFromRec,
} from "../src/index.js";
import { buildGenesisSeed } from "../src/genesis-doc.js";
import { houseCanonBagsSeated } from "../src/kahu-canon-reach.js";
import { recipeFloorStack, SHELF_FLOOR_PLUGINS } from "../src/wiki-recipe.js";
import { recipeUri } from "../src/lar-uris.js";
import { deriveWikiRecipe } from "../src/surface-recipe.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const INSTANCE = (slug: string) => new Set(["temp", "personal", "working"].map((k) => wikiSlotUri(slug, k as never)));

/** The record a minter writes for `recipe`, as a LarTiddlerRecord. */
const minted = (slug: string, libraryBags: readonly string[]): LarTiddlerRecord => ({
  tiddler: { title: recipeUri("catalog", slug), ...recipeRecordFields({ wikiSlug: slug, libraryBags }) },
});

describe("★ the recipe record ↔ the mount struct ★", () => {
  test("the record's bag-stack IS the expanded cascade, bottom-up, minus the instance slots the grants mint", () => {
    for (const [slug, libs] of [["sdm", [LARARIUM_BAG, bagUri("ftls")]], ["lararium", [bagUri("ftls")]], ["solo", []]] as const) {
      const rec = minted(slug, libs);
      const laid = expandRecipe({ wikiSlug: slug, libraryBags: libs }).filter((s) => !INSTANCE(slug).has(s));
      expect([...bagStackFromRec(rec)].reverse(), `${slug}: the record and the mount disagree`).toEqual(laid);
    }
  });

  test("a record round-trips through recipeFromRecord: the same libraries in the same order", () => {
    const libs = [LARARIUM_BAG, bagUri("ftls")];
    const rec = minted("sdm", libs);
    expect(recipeFromRecord(rec, "sdm").libraryBags).toEqual(libs);
    expect(expandRecipe(recipeFromRecord(rec, "sdm"))).toEqual(expandRecipe({ wikiSlug: "sdm", libraryBags: libs }));
  });

  test("writable-bag names the working slot — the mount's default writable — and is the designated bag", () => {
    const rec = minted("sdm", [LARARIUM_BAG]);
    expect(rec.tiddler["writable-bag"]).toBe(wikiSlotUri("sdm", "working"));
    expect(designatedBagOf(rec)).toBe(wikiSlotUri("sdm", "working"));
    expect(expandRecipe({ wikiSlug: "sdm" })).toContain(designatedBagOf(rec));
  });

  test("the catalog registry never rides a bag-stack (access ≠ load)", () => {
    expect(bagStackFromRec(minted("sdm", [LARARIUM_BAG]))).not.toContain(bagUri("catalog"));
  });

  test("the genesis system recipes obey the same law", () => {
    const seed = buildGenesisSeed({
      actorSeed: "00".repeat(32), coreBlob: new Uint8Array([1, 2, 3]), coreVersion: "0.0.0-test",
      plugins: [],
    });
    for (const [slug, libs] of [["lararium", []]] as const) {
      const rec = seed.tiddlers[recipeUri("floor", slug)] as LarTiddlerRecord | undefined;
      expect(rec, `genesis carries no recipe for ${slug}`).toBeDefined();
      const laid = expandRecipe({ wikiSlug: slug, libraryBags: libs }).filter((s) => !INSTANCE(slug).has(s));
      expect([...bagStackFromRec(rec!)].reverse()).toEqual(laid);
      expect(rec!.tiddler["writable-bag"]).toBe(wikiSlotUri(slug, "working"));
      expect(recipeFromRecord(rec!, slug).libraryBags ?? []).toEqual(libs);
    }
    expect(expandRecipe({ wikiSlug: "lararium", libraryBags: [bagUri("ftls")] })).toEqual(
      [wikiSlotUri("lararium", "temp"), wikiSlotUri("lararium", "personal"), wikiSlotUri("lararium", "working"), LARARIUM_BAG, bagUri("ftls"), FLOOR_BAG],
    );
  });
});

/**
 * ★ THE LARARIUM WIKI MOUNTS ITS OWN LIVE CANON; THE DAEMON WIKI MOUNTS NONE (operator rulings 2026-11-23 and
 * the-herm-answers-for-canon) ★
 *
 * The `lararium` system recipe the genesis carries lays its own canon live above the oracle floor. The daemon wiki stacks no
 * house canon, live or cut: the herm answers for it. Which vessel holds the live documents rides the cabal's admission (register-bags.test).
 */
describe("★ the lararium wiki mounts its own live canon above the floor; the daemon wiki mounts no canon ★", () => {
  const genesisLararium = () => {
    const seed = buildGenesisSeed({ actorSeed: "00".repeat(32), coreBlob: new Uint8Array([1, 2, 3]), coreVersion: "0.0.0-test", plugins: [] });
    const rec = seed.tiddlers[recipeUri("floor", "lararium")] as LarTiddlerRecord | undefined;
    expect(rec, "genesis carries no lararium recipe").toBeDefined();
    return recipeFromRecord(rec!, "lararium");
  };

  test("the lararium wiki lays its own canon live above the oracle floor, its working slot writable on top", () => {
    const slots = expandRecipe(genesisLararium());
    const floorAt = slots.indexOf(FLOOR_BAG);
    expect(floorAt, "the lararium wiki lost its floor").toBe(slots.length - 1);
    expect(houseCanonBagsSeated()).toContain(LARARIUM_BAG);
    expect(slots, "the lararium wiki lays no live canon").toContain(LARARIUM_BAG);
    expect(slots.indexOf(LARARIUM_BAG)).toBeLessThan(floorAt);
    expect(slots.indexOf(LARARIUM_BAG)).toBeGreaterThan(slots.indexOf(wikiSlotUri("lararium", "working")));
    expect(recipeFloorStack(genesisLararium()).filter((s) => s === LARARIUM_BAG)).toHaveLength(1);
  });

  test("the daemon wiki, as the daemon VM composes it, lays no house canon bag: the herm answers for canon", () => {
    const slots = expandRecipe({ wikiSlug: "daemon" });
    // The floor closes the stack, the engine and grammar alone.
    expect(slots.at(-1)).toBe(FLOOR_BAG);
    for (const bag of houseCanonBagsSeated()) expect(slots, `the daemon wiki mounts live ${bag}`).not.toContain(bag);
  });
});

test("floor plugin titles round-trip as a TW5 list and torn fields refuse selection", () => {
  const titles = ["$:/plugins/lares/forge", "$:/plugins/example/with spaces"];
  const fields = recipeRecordFields({ wikiSlug: "sdm", floorPlugins: titles });
  const record = { tiddler: { title: recipeUri("catalog", "sdm"), ...fields } } as never;
  expect(recipeFromRecord(record, "sdm").floorPlugins).toEqual(titles);
  const torn = { tiddler: { title: recipeUri("catalog", "sdm"), ...fields, "floor-plugins": 42 } } as never;
  expect(recipeFromRecord(torn, "sdm").floorPluginsFault).toBeTruthy();
  const odd = { tiddler: { title: recipeUri("catalog", "sdm"), ...fields, "floor-plugins": "[[a ] b]] c" } } as never;
  expect(recipeFromRecord(odd, "sdm").floorPlugins).toEqual(["a ] b", "c"]);
});

test("a wiki's own record says what it carries, whatever id it runs under; a recipe that names no plugin takes the shelf's alone", () => {
  const plugin = "lar:///ha.ka.ba/lararium/plugins/lares/lararium-forge", id = `id-${"a".repeat(26)}`;
  const made = (word: string, slug: string) => ({ tiddler: { title: recipeUri("catalog", slug), ...recipeRecordFields({ wikiSlug: slug, ...carriedFromMaking(word) }) } }) as never;
  expect(recipeFromRecord(made("forge", id), id).floorPlugins).toEqual([plugin, ...SHELF_FLOOR_PLUGINS]);
  expect([recipeFromRecord(made("library", id), id).laysShelves, recipeFromRecord(made("forge", id), id).laysShelves]).toEqual([true, undefined]);
  expect(carriedFromMaking("garden")).toEqual({});
  const forge = minted("forge", []);
  expect(recipeFromRecord(forge, "forge").floorPlugins, "a slug grants nothing").toEqual(SHELF_FLOOR_PLUGINS);
  // A record that names an empty list names none of its own; the selection still adds what every wiki takes (`floor-flip.test.ts`).
  expect(recipeFromRecord({ tiddler: { ...forge.tiddler, "floor-plugins": "" } }, "forge").floorPlugins).toBeUndefined();
});

test("a wiki with no record of its own takes the shelf plugins alone", () => {
  const canonUrl = "automerge:any";
  const read = (slug: string) => { const d = deriveWikiRecipe({ slug, record: null, canonUrl }); return d.ok ? d.recipe.floorPlugins : d; };
  for (const slug of ["forge", "other", "herm"]) expect(read(slug), slug).toEqual(SHELF_FLOOR_PLUGINS);
});
