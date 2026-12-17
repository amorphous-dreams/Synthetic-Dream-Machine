/**
 * household-reads-live-canon (operator ruling 2026-11-28, disk as replica, fork 5:
 * "A household's own recipes read live canon; the cut stays for DreamNet publication"). Face h1 stands outside the Kahu cabal,
 * and every one of its wikis read house canon off the frozen floor (cut 2026-11-20, 174 canon changes behind). In a household:
 *
 *   · every wiki composes the live house-canon documents its place admits (`canonFloorOf`) above the oracle, so a recipe reads
 *     the live canon wherever the vessel holds it;
 *   · the oracle read face lays the floor snapshot beneath each bag the stack reads live: the live document holds only what
 *     someone changed, and a read falls through it to the floor (floor-design §1);
 *   · a disk wave (INGEST) lands the household's canon whoever's hand carries it: the checkout follows head at every raise.
 *
 * CONTROLS: a vessel seated off no checkout (a shared tier, the browser, DreamNet) keeps the floor and the cabal's gate.
 */
import { afterEach, describe, expect, test } from "vitest";
import { seatHouseCanon, requireKahuReach } from "../src/kahu-canon-reach.js";
import { DAEMON_WIKI_SLUG, FLOOR_BAG, LIBRARY_BAG, expandRecipe, recipeFloorStack } from "../src/wiki-recipe.js";
import { LARES_DOC_URI, LARARIUM_DOC_URI } from "../src/lar-uris.js";
import { FLOOR_MANIFEST_FORMAT, floorBagsFor, type IndexedFloor } from "../src/floor-manifest.js";
import { floorBagOfTiddlers } from "../src/floor-bag.js";
import { householdHand, strangerHand } from "./kahu-reach-fixture.js";

afterEach(() => { seatHouseCanon([]); });

const recipe = (wikiSlug: string) => ({ wikiSlug }) as Parameters<typeof expandRecipe>[0];
const floor: IndexedFloor = {
  manifest: { format: FLOOR_MANIFEST_FORMAT, engine: "e".repeat(64), plugins: "p".repeat(64), records: { lararium: "1".repeat(64), lares: "2".repeat(64) } },
  indexes: {},
  bags: {
    lararium: floorBagOfTiddlers("lararium", { "lar:///ha.ka.ba/lararium/x": { tiddler: { title: "lar:///ha.ka.ba/lararium/x" } } }),
    lares: floorBagOfTiddlers("lares", { "lar:///ha.ka.ba/lares/x": { tiddler: { title: "lar:///ha.ka.ba/lares/x" } } }),
  },
};

describe("a household's recipes read live canon", () => {
  test("RED: every wiki composes the live house canon its place admits, just above the oracle; the hearth wiki composes lares and lararium", () => {
    seatHouseCanon([], { household: true });
    const engineer = expandRecipe(recipe("engineer"));
    expect(engineer.slice(-3)).toEqual([LARES_DOC_URI, LIBRARY_BAG, FLOOR_BAG]);
    expect(engineer).not.toContain(LARARIUM_DOC_URI);
    const hearth = expandRecipe(recipe(DAEMON_WIKI_SLUG));
    expect(hearth.indexOf(LARES_DOC_URI)).toBeLessThan(hearth.indexOf(FLOOR_BAG));
    expect(hearth.indexOf(LARARIUM_DOC_URI)).toBeLessThan(hearth.indexOf(FLOOR_BAG));
    // The lares wiki's own canon keeps its higher seat, laid once.
    const lares = expandRecipe(recipe("lares"));
    expect(lares.filter((s) => s === LARES_DOC_URI)).toHaveLength(1);
    expect(recipeFloorStack(recipe("engineer")).filter((s) => s === LARES_DOC_URI)).toHaveLength(1);
  });

  test("CONTROL: a vessel off any checkout (a shared tier) composes no live house canon in a plain wiki; the floor serves it", () => {
    seatHouseCanon([]);
    expect(expandRecipe(recipe("engineer"))).not.toContain(LARES_DOC_URI);
  });

  test("the floor stands beneath every live document: each wiki's oracle face lays the bags its place admits, live or not", () => {
    seatHouseCanon([], { household: true });
    expect(floorBagsFor(floor, DAEMON_WIKI_SLUG)).toEqual([floor.bags["lararium"], floor.bags["lares"]]);
    expect(floorBagsFor(floor, "engineer")).toEqual([floor.bags["lares"]]);
  });

  // EDIT PARTS FROM PUBLISH (work/edit-not-publish): the household edit cap carries the checkout wave the seat's INGEST bridge once
  // carried alone, on any tier; a hand outside the household refuses on both, and a household face's shape act still refuses.
  test("a household face's disk wave lands its canon from outside the cabal; CONTROL: a stranger refuses on both tiers, and a shape act refuses", async () => {
    const stranger = await strangerHand("joined-without-admission");
    const household = await householdHand();
    try {
      seatHouseCanon([], { household: true });
      await expect(requireKahuReach(LARES_DOC_URI, household, "INGEST", "cli")).resolves.toBeUndefined();
      await expect(requireKahuReach(LARES_DOC_URI, household, "DROP", "cli")).rejects.toMatchObject({ reason: "kahu-reach" });
      await expect(requireKahuReach(LARES_DOC_URI, stranger, "INGEST", "cli")).rejects.toMatchObject({ reason: "kahu-reach" });
      seatHouseCanon([]);
      await expect(requireKahuReach(LARES_DOC_URI, stranger, "INGEST", "cli")).rejects.toMatchObject({ reason: "kahu-reach" });
    } finally { seatHouseCanon([]); }
  });
});
