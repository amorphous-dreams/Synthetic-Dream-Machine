/**
 * household-reads-live-canon (lar:///ha.ka.ba/kahua/memory/work/canon-flows; operator ruling 2026-11-28, disk as replica, fork 5:
 * "A household's own recipes read live canon; the cut stays for DreamNet publication"). Face h1 stands outside the Kahu cabal,
 * and every one of its wikis read house canon off the frozen floor (cut 2026-11-20, 174 canon changes behind). In a household:
 *
 *   · every wiki composes the live house-canon documents its place admits (`canonFloorOf`) above the oracle, so a recipe reads
 *     the live canon wherever the vessel holds it;
 *   · the oracle read face lays no floor snapshot for a bag the stack reads live (the frozen path burns);
 *   · a disk wave (INGEST) lands the household's canon whoever's hand carries it: the checkout follows head at every raise.
 *
 * CONTROLS: a vessel seated off no checkout (a shared tier, the browser, DreamNet) keeps the floor and the cabal's gate.
 */
import { afterEach, describe, expect, test } from "vitest";
import { seatHouseCanon, requireKahuReach } from "../src/kahu-canon-reach.js";
import { DAEMON_WIKI_SLUG, ORACLE_BAG, expandRecipe, recipeFloorStack } from "../src/wiki-recipe.js";
import { LARES_DOC_URI, LARARIUM_DOC_URI } from "../src/lar-uris.js";
import { FLOOR_MANIFEST_FORMAT, floorRecordsFor, type ResolvedFloor } from "../src/floor-manifest.js";
import { householdHand, strangerHand } from "./kahu-reach-fixture.js";

afterEach(() => { seatHouseCanon([]); });

const recipe = (wikiSlug: string) => ({ wikiSlug }) as Parameters<typeof expandRecipe>[0];
const floor: ResolvedFloor = {
  manifest: { format: FLOOR_MANIFEST_FORMAT, engine: "e".repeat(64), plugins: "p".repeat(64), snapshots: { lararium: "1".repeat(64), lares: "2".repeat(64) } },
  snapshots: { lararium: { "lar:///ha.ka.ba/lararium/x": { tiddler: { title: "lar:///ha.ka.ba/lararium/x" } } }, lares: { "lar:///ha.ka.ba/lares/x": { tiddler: { title: "lar:///ha.ka.ba/lares/x" } } } },
};

describe("a household's recipes read live canon", () => {
  test("RED: every wiki composes the live house canon its place admits, just above the oracle; the hearth wiki composes lares and lararium", () => {
    seatHouseCanon([], { household: true });
    const engineer = expandRecipe(recipe("engineer"));
    expect(engineer.slice(-2)).toEqual([LARES_DOC_URI, ORACLE_BAG]);
    expect(engineer).not.toContain(LARARIUM_DOC_URI);
    const hearth = expandRecipe(recipe(DAEMON_WIKI_SLUG));
    expect(hearth.indexOf(LARES_DOC_URI)).toBeLessThan(hearth.indexOf(ORACLE_BAG));
    expect(hearth.indexOf(LARARIUM_DOC_URI)).toBeLessThan(hearth.indexOf(ORACLE_BAG));
    // The lares wiki's own canon keeps its higher seat, laid once.
    const lares = expandRecipe(recipe("lares"));
    expect(lares.filter((s) => s === LARES_DOC_URI)).toHaveLength(1);
    expect(recipeFloorStack(recipe("engineer")).filter((s) => s === LARES_DOC_URI)).toHaveLength(1);
  });

  test("CONTROL: a vessel off any checkout (a shared tier) composes no live house canon in a plain wiki; the floor serves it", () => {
    seatHouseCanon([]);
    expect(expandRecipe(recipe("engineer"))).not.toContain(LARES_DOC_URI);
  });

  test("RED: the oracle face lays no floor snapshot for a bag the stack reads live; CONTROL: with none live, it lays the place's snapshots", () => {
    expect(floorRecordsFor(floor, DAEMON_WIKI_SLUG)).toHaveLength(2);
    expect(floorRecordsFor(floor, DAEMON_WIKI_SLUG, new Set([LARES_DOC_URI]))).toEqual([floor.snapshots["lararium"]]);
    expect(floorRecordsFor(floor, "engineer", new Set([LARES_DOC_URI]))).toEqual([]);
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
