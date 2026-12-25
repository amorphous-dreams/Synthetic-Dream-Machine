/**
 * HOUSE CANON READS ONLY, EVERYWHERE BUT ITS OWN WIKI (operator ruling 2026-12-04: "a read-only lares Canon bag/layer at the bottom").
 * The herm composes the live `lararium` canon above its oracle (`householdCanonOf`), and an edit there copies up into the herm's
 * working layer, where every face sees it and the Kahu steward lifts it. No wiki's stack writes canon in passing.
 *
 * CONTROL: the `lararium` wiki writes its own canon.
 */
import { afterEach, describe, expect, test } from "vitest";
import { seatHouseCanon } from "../src/kahu-canon-reach.js";
import { CompositeStore } from "../src/composite-store.js";
import { DAEMON_WIKI_SLUG, expandRecipe, slotLayerFlags, wikiBagUri, wikiSlotUri } from "../src/wiki-recipe.js";
import { LARARIUM_DOC_URI } from "../src/lar-uris.js";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";

afterEach(() => { seatHouseCanon([]); });

const origin = { kind: "tw-local", instanceId: "house-canon-floor-reads-only" } as const;

describe("the house canon reads only", () => {
  test("RED: the place's wikis mount the live canon read-only; a realm's wiki and the daemon wiki mount none", () => {
    seatHouseCanon(["sdm"], { household: true });
    for (const slug of ["herm", "crossroads"]) expect(slotLayerFlags(LARARIUM_DOC_URI, slug), slug).toEqual({ writable: false, defaultWritable: false });
    for (const slug of ["sdm", DAEMON_WIKI_SLUG]) {
      expect(expandRecipe({ wikiSlug: slug }), slug).not.toContain(LARARIUM_DOC_URI);
      expect(slotLayerFlags(wikiBagUri(slug), slug).writable, slug).toBe(true);
    }
  });

  test("RED: an edit of a lares title through the herm copies up into working; the lararium layer stays as it stood", async () => {
    seatHouseCanon([], { household: true });
    const slug = "herm";
    const title = "lar:///ha.ka.ba/lares/api/probe";
    const lares = new MemoryTiddlerStore();
    await lares.put({ tiddler: { title, text: "canon" } }, origin);
    const working = new MemoryTiddlerStore();
    const composite = new CompositeStore();
    for (const slot of [...expandRecipe({ wikiSlug: slug })].reverse()) {
      const store = slot === LARARIUM_DOC_URI ? lares : slot === wikiSlotUri(slug, "working") ? working : new MemoryTiddlerStore();
      composite.addLayer({ bagId: slot, store, ...slotLayerFlags(slot, slug) });
    }
    expect(composite.writableStoreForBag(LARARIUM_DOC_URI)).toBeNull();
    await composite.put({ tiddler: { title, text: "wiki edit" } }, origin);
    expect((await working.get(title))?.tiddler.text).toBe("wiki edit");
    expect((await lares.get(title))?.tiddler.text).toBe("canon");
  });

  test("CONTROL: the lararium wiki writes its own canon", () => {
    seatHouseCanon([], { household: true });
    expect(slotLayerFlags(LARARIUM_DOC_URI, "lararium").writable).toBe(true);
  });
});
