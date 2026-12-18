/**
 * THE LIBRARY BAG READS IN ITS OWN WIKI ALONE (lar:///ha.ka.ba/memory/forge/plans/library-rests-as-a-realm; the operator's
 * ruling, 2026-12-17): the library realm's canon bag `lar:///ha.ka.ba/bags/library` stacks only in the library realm's own
 * `library` wiki, as that wiki's canon (floor · the household canon · bags/library · working · temp). No daemon face and no
 * other wiki composes it. The kahua stage keeps its seat: each daemon face's live fleet-sync stage, leading its libraries,
 * since a daemon face's working layer never fleet-syncs.
 */
import { afterEach, describe, expect, test } from "vitest";
import { seatHouseCanon } from "../src/kahu-canon-reach.js";
import {
  DAEMON_WIKI_SLUG, FLOOR_BAG, KAHUA_BAG, LIBRARY_BAG, daemonFaceCanonBag, daemonRecipe, defaultWritableSlot, expandRecipe,
  recipeFloorStack, slotLayerFlags, wikiBagUri, wikiSlotUri, type WikiRecipe,
} from "../src/wiki-recipe.js";

afterEach(() => { seatHouseCanon([]); });

const FACE = "3f2a9c1e-7b4d-4e8a-9c21-5d6e7f8a9b0c";

describe("the library bag", () => {
  test("★ no face recipe and no other wiki stacks bags/library ★", () => {
    for (const household of [false, true]) {
      seatHouseCanon([], { household });
      const recipes: WikiRecipe[] = [
        { wikiSlug: "notes" },
        daemonRecipe({ wikiSlug: DAEMON_WIKI_SLUG, canonBag: daemonFaceCanonBag(FACE) }),
        { wikiSlug: "sdm", libraryBags: ["lar:///ha.ka.ba/bags/ftls"] },
      ];
      for (const r of recipes) {
        expect(expandRecipe(r), `${r.wikiSlug} household=${household}`).not.toContain(LIBRARY_BAG);
        expect(recipeFloorStack(r), `${r.wikiSlug} household=${household}`).not.toContain(LIBRARY_BAG);
      }
    }
  });

  test("★ the library wiki stacks it once, as its own canon, between the floor and its working layer ★", () => {
    for (const household of [false, true]) {
      seatHouseCanon([], { household });
      const library = expandRecipe({ wikiSlug: "library" });
      expect(wikiBagUri("library")).toBe(LIBRARY_BAG);
      expect(library.filter((s) => s === LIBRARY_BAG), `household=${household}`).toHaveLength(1);
      expect(library.indexOf(LIBRARY_BAG)).toBeGreaterThan(library.indexOf(wikiSlotUri("library", "working")));
      expect(library.indexOf(LIBRARY_BAG)).toBeLessThan(library.indexOf(FLOOR_BAG));
      expect(slotLayerFlags(LIBRARY_BAG, "library").writable).toBe(slotLayerFlags(wikiBagUri("notes"), "notes").writable);
      expect(defaultWritableSlot("library")).toBe(wikiSlotUri("library", "working"));
    }
  });

  test("CONTROL: the kahua stage keeps its seat, leading the daemon face's libraries above the floor", () => {
    const daemon = expandRecipe(daemonRecipe({ wikiSlug: DAEMON_WIKI_SLUG, canonBag: daemonFaceCanonBag(FACE), libraryBags: ["lar:///ha.ka.ba/bags/shared-lib"] }));
    expect(daemon.indexOf(KAHUA_BAG)).toBe(daemon.indexOf("lar:///ha.ka.ba/bags/shared-lib") - 1);
    expect(daemon.indexOf(KAHUA_BAG)).toBeGreaterThan(daemon.indexOf(daemonFaceCanonBag(FACE)));
    expect(slotLayerFlags(KAHUA_BAG, DAEMON_WIKI_SLUG).writable).toBe(false);
  });
});
