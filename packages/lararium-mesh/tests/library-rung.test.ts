/**
 * THE LIBRARY RUNG (lar:///ha.ka.ba/memory/forge/plans/library-rests-as-a-realm, L1b): the library realm's canon bag
 * `lar:///ha.ka.ba/bags/library` stacks READ-ONLY in every face's recipe directly above the oracle floor and beneath every
 * canon — the household's live `lares`/`lararium`, any content library, the wiki's own canon. Canon overrides the library;
 * the library overrides only the floor. The library wiki keeps the bag as its own canon, laid once at that higher seat.
 */
import { afterEach, describe, expect, test } from "vitest";
import { seatHouseCanon } from "../src/kahu-canon-reach.js";
import {
  DAEMON_WIKI_SLUG, FLOOR_BAG, KAHUA_BAG, LIBRARY_BAG, daemonFaceCanonBag, daemonRecipe, expandRecipe, recipeFloorStack,
  recipeFromRecord, slotLayerFlags, structuralSlots, wikiBagUri, type WikiRecipe,
} from "../src/wiki-recipe.js";
import { LARARIUM_DOC_URI, LARES_DOC_URI } from "../src/lar-uris.js";

afterEach(() => { seatHouseCanon([]); });

const FACE = "3f2a9c1e-7b4d-4e8a-9c21-5d6e7f8a9b0c";
const below = (stack: readonly string[], a: string, b: string): boolean => stack.indexOf(a) > stack.indexOf(b);

describe("the library rung", () => {
  test("★ every recipe seats bags/library directly above the oracle floor ★", () => {
    for (const household of [false, true]) {
      seatHouseCanon([], { household });
      const recipes: WikiRecipe[] = [
        { wikiSlug: "notes" },
        daemonRecipe({ wikiSlug: DAEMON_WIKI_SLUG, canonBag: daemonFaceCanonBag(FACE) }),
        { wikiSlug: "sdm", libraryBags: ["lar:///ha.ka.ba/bags/ftls"] },
      ];
      for (const r of recipes) {
        const stack = expandRecipe(r);
        expect(stack.indexOf(LIBRARY_BAG), `${r.wikiSlug} household=${household}`).toBe(stack.indexOf(FLOOR_BAG) - 1);
      }
    }
  });

  test("★ every canon overrides the library: the household canon, any content library, the kahua stage, the wiki's own ★", () => {
    seatHouseCanon([], { household: true });
    const daemon = expandRecipe(daemonRecipe({ wikiSlug: DAEMON_WIKI_SLUG, canonBag: daemonFaceCanonBag(FACE) }));
    for (const canon of [LARES_DOC_URI, LARARIUM_DOC_URI, KAHUA_BAG, daemonFaceCanonBag(FACE), wikiBagUri(DAEMON_WIKI_SLUG)]) {
      expect(below(daemon, LIBRARY_BAG, canon), canon).toBe(true);
    }
    const sdm = expandRecipe({ wikiSlug: "sdm", libraryBags: ["lar:///ha.ka.ba/bags/ftls"] });
    expect(below(sdm, LIBRARY_BAG, "lar:///ha.ka.ba/bags/ftls")).toBe(true);
    // The floor stack as a wiki reads it: the library rung sits above the floor's unfolded house canon too.
    const floorStack = recipeFloorStack({ wikiSlug: "notes" });
    expect(floorStack.slice(-2)).toEqual([LIBRARY_BAG, FLOOR_BAG]);
  });

  test("★ a face reads the rung, never writes it; the library wiki keeps it as its own canon ★", () => {
    expect(slotLayerFlags(LIBRARY_BAG, "notes").writable).toBe(false);
    expect(slotLayerFlags(LIBRARY_BAG, DAEMON_WIKI_SLUG).writable).toBe(false);
    expect(slotLayerFlags(LIBRARY_BAG, "library").writable).toBe(slotLayerFlags(wikiBagUri("notes"), "notes").writable);
    const library = expandRecipe({ wikiSlug: "library" });
    expect(library.filter((s) => s === LIBRARY_BAG)).toHaveLength(1);
    expect(library.indexOf(LIBRARY_BAG)).toBe(library.indexOf(FLOOR_BAG) - 1);
  });

  test("the rung stands structural: a recipe record never names it as a library", () => {
    expect(structuralSlots("notes").has(LIBRARY_BAG)).toBe(true);
    const rec = { tiddler: { title: "r", "bag-stack": [FLOOR_BAG, LIBRARY_BAG, "lar:///ha.ka.ba/bags/ftls", wikiBagUri("notes")].join(" ") } } as unknown as Parameters<typeof recipeFromRecord>[0];
    expect(recipeFromRecord(rec, "notes").libraryBags).toEqual(["lar:///ha.ka.ba/bags/ftls"]);
  });
});
