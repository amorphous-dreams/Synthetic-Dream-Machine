/**
 * THE LARES CANON READS ONLY AT THE FOOT OF A WIKI (operator ruling 2026-12-04, the elyncia realm: "All wikis also get a
 * read-only lares Canon bag/layer at the bottom"). A household composes the live `lares` canon above its oracle
 * (`householdCanonOf`); beneath any wiki but its own and the hearth wiki, that layer mounts read-only, so an edit there copies
 * up into the wiki's working layer and never lands in house canon through a sibling wiki's stack.
 *
 * CONTROLS: the `lares` wiki writes its own canon; the hearth wiki keeps its household edit road over `lares` and `lararium`.
 */
import { afterEach, describe, expect, test } from "vitest";
import { seatHouseCanon } from "../src/kahu-canon-reach.js";
import { CompositeStore } from "../src/composite-store.js";
import { DAEMON_WIKI_SLUG, expandRecipe, slotLayerFlags, wikiBagUri, wikiSlotUri } from "../src/wiki-recipe.js";
import { LARES_DOC_URI, LARARIUM_DOC_URI } from "../src/lar-uris.js";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";

afterEach(() => { seatHouseCanon([]); });

const origin = { kind: "tw-local", instanceId: "house-canon-floor-reads-only" } as const;

describe("the lares canon reads only at the foot of a realm wiki", () => {
  test("RED: each elyncia realm wiki mounts its live lares layer read-only", () => {
    seatHouseCanon(["sdm", "elyncia", "elyncia-referee"], { household: true });
    for (const slug of ["sdm", "elyncia", "elyncia-referee"]) {
      expect(expandRecipe({ wikiSlug: slug })).toContain(LARES_DOC_URI);
      expect(slotLayerFlags(LARES_DOC_URI, slug), slug).toEqual({ writable: false, defaultWritable: false });
      // The wiki's own canon keeps its flags.
      expect(slotLayerFlags(wikiBagUri(slug), slug).writable, slug).toBe(true);
    }
  });

  test("RED: an edit of a lares title through the sdm wiki copies up into working; the lares layer stays as it stood", async () => {
    seatHouseCanon(["sdm"], { household: true });
    const slug = "sdm";
    const title = "lar:///ha.ka.ba/lares/api/probe";
    const lares = new MemoryTiddlerStore();
    await lares.put({ tiddler: { title, text: "canon" } }, origin);
    const working = new MemoryTiddlerStore();
    const composite = new CompositeStore();
    for (const slot of [...expandRecipe({ wikiSlug: slug })].reverse()) {
      const store = slot === LARES_DOC_URI ? lares : slot === wikiSlotUri(slug, "working") ? working : new MemoryTiddlerStore();
      composite.addLayer({ bagId: slot, store, ...slotLayerFlags(slot, slug) });
    }
    expect(composite.writableStoreForBag(LARES_DOC_URI)).toBeNull();
    await composite.put({ tiddler: { title, text: "wiki edit" } }, origin);
    expect((await working.get(title))?.tiddler.text).toBe("wiki edit");
    expect((await lares.get(title))?.tiddler.text).toBe("canon");
  });

  test("CONTROL: the lares wiki writes its own canon, and the hearth wiki keeps its household edit road", () => {
    seatHouseCanon([], { household: true });
    expect(slotLayerFlags(LARES_DOC_URI, "lares").writable).toBe(true);
    expect(slotLayerFlags(LARES_DOC_URI, DAEMON_WIKI_SLUG).writable).toBe(true);
    expect(slotLayerFlags(LARARIUM_DOC_URI, DAEMON_WIKI_SLUG).writable).toBe(true);
  });
});
