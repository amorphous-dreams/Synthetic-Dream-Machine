/**
 * household-reads-live-canon (operator ruling 2026-11-28, disk as replica, fork 5:
 * "A household's own recipes read live canon; the cut stays for DreamNet publication"). Face h1 stands outside the Kahu cabal,
 * and every one of its wikis read house canon off the frozen floor (cut 2026-11-20, 174 canon changes behind). In a household:
 *
 *   · the herm composes the live house-canon documents (`canonFloorOf`) above the oracle, so a recipe reads
 *     the live canon wherever the vessel holds it;
 *   · the oracle read face lays the floor snapshot beneath each bag the stack reads live: the live document holds only what
 *     someone changed, and a read falls through it to the floor (floor-design §1);
 *   · a disk wave (INGEST) lands the household's canon whoever's hand carries it: the checkout follows head at every raise.
 *
 * CONTROLS: a vessel seated off no checkout (a shared tier, the browser, DreamNet) keeps the floor and the cabal's gate.
 */
import { afterEach, describe, expect, test } from "vitest";
import { seatHouseCanon, requireKahuReach } from "../src/kahu-canon-reach.js";
import { DAEMON_WIKI_SLUG, FLOOR_BAG, expandRecipe, recipeFloorStack } from "../src/wiki-recipe.js";
import { LARARIUM_DOC_URI } from "../src/lar-uris.js";
import { FLOOR_MANIFEST_FORMAT, floorBagsFor, type ResolvedFloor } from "../src/floor-manifest.js";
import { floorBagOfTiddlers } from "../src/floor-bag.js";
import { householdHand, strangerHand } from "./kahu-reach-fixture.js";

afterEach(() => { seatHouseCanon([]); });

const recipe = (wikiSlug: string) => ({ wikiSlug }) as Parameters<typeof expandRecipe>[0];
const floor: Pick<ResolvedFloor, "manifest" | "indexes" | "bags"> = {
  manifest: { format: FLOOR_MANIFEST_FORMAT, engine: "e".repeat(64), plugins: "p".repeat(64), records: { lararium: "1".repeat(64) } },
  indexes: {},
  bags: {
    lararium: floorBagOfTiddlers("lararium", { "lar:///ha.ka.ba/lararium/x": { tiddler: { title: "lar:///ha.ka.ba/lararium/x" } } }),
  },
};

describe("a household's herm reads live canon", () => {
  test("RED: the herm composes the live house canon just above the oracle; every other wiki leaves it to the herm", () => {
    seatHouseCanon([], { household: true });
    expect(expandRecipe(recipe("herm")).slice(-2)).toEqual([LARARIUM_DOC_URI, FLOOR_BAG]);
    for (const slug of ["engineer", DAEMON_WIKI_SLUG]) expect(expandRecipe(recipe(slug)), slug).not.toContain(LARARIUM_DOC_URI);
    // The lararium wiki's own canon keeps its higher seat, laid once.
    expect(recipeFloorStack(recipe("lararium")).filter((s) => s === LARARIUM_DOC_URI)).toHaveLength(1);
  });

  test("the floor stands beneath the live document: the herm's oracle face lays the canon snapshot, live or not", () => {
    for (const household of [true, false]) {
      seatHouseCanon([], { household });
      expect(floorBagsFor(floor, "herm")).toEqual([floor.bags["lararium"]]);
      expect(floorBagsFor(floor, "engineer")).toEqual([]);
    }
  });

  // EDIT PARTS FROM PUBLISH (work/edit-not-publish): the household edit cap carries the checkout wave the seat's INGEST bridge once
  // carried alone, on any tier; a hand outside the household refuses on both, and a household face's shape act still refuses.
  test("a household face's disk wave lands its canon from outside the cabal; CONTROL: a stranger refuses on both tiers, and a shape act refuses", async () => {
    const stranger = await strangerHand("joined-without-admission");
    const household = await householdHand();
    try {
      seatHouseCanon([], { household: true });
      await expect(requireKahuReach(LARARIUM_DOC_URI, household, "INGEST", { asker: "cli" })).rejects.toMatchObject({ reason: "canon-rests-in-git" });
      await expect(requireKahuReach(LARARIUM_DOC_URI, household, "DROP", { asker: "cli" })).rejects.toMatchObject({ reason: "kahu-reach" });
      await expect(requireKahuReach(LARARIUM_DOC_URI, stranger, "INGEST", { asker: "cli" })).rejects.toMatchObject({ reason: "kahu-reach" });
      seatHouseCanon([]);
      await expect(requireKahuReach(LARARIUM_DOC_URI, stranger, "INGEST", { asker: "cli" })).rejects.toMatchObject({ reason: "kahu-reach" });
    } finally { seatHouseCanon([]); }
  });
});
