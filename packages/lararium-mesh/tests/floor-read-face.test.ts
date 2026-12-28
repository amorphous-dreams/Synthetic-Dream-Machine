import { describe, expect, test } from "vitest";
import { CompositeStore } from "../src/composite-store.js";
import { FLOOR_BAG, slotLayerFlags, wikiSlotUri } from "../src/wiki-recipe.js";
import { FloorWriteRefusal, floorBagOfTiddlers, floorReadFace } from "../src/floor-bag.js";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const title = "lar:///ha.ka.ba/lares/api/probe";
const ledgerTiddlers: Record<string, LarTiddlerRecord> = { [title]: { tiddler: { title, text: "floor carrier" } } };
const larariumTiddlers: Record<string, LarTiddlerRecord> = {};
/** A house-canon bag past the system canon (v2 keys one snapshot per slug): its floor tiddlers stack as a peer layer. */
const sdmTitle = "lar:///ha.ka.ba/sdm/probe";
const sdmTiddlers: Record<string, LarTiddlerRecord> = { [sdmTitle]: { tiddler: { title: sdmTitle, text: "sdm floor" } } };
const origin = { kind: "tw-local", instanceId: "floor-read-face-test" } as const;

describe("floor read-face in a wiki cascade", () => {
  test("wiki reads the floor, copies unbagged writes to working, and cannot write through the face", async () => {
    const base = new MemoryTiddlerStore();
    await base.put({ tiddler: { title: "lar:///base-only", text: "base" } }, origin);
    await base.put({ tiddler: { title, text: "base shadow" } }, origin);
    const face = floorReadFace({ bags: [floorBagOfTiddlers("lararium", larariumTiddlers), floorBagOfTiddlers("ledger", ledgerTiddlers), floorBagOfTiddlers("sdm", sdmTiddlers)], base });
    const composite = new CompositeStore();
    const slug = "floor-read-face";
    composite.addLayer({ bagId: FLOOR_BAG, store: face, ...slotLayerFlags(FLOOR_BAG, slug) });
    const canon = new MemoryTiddlerStore();
    composite.addLayer({ bagId: "lar:///ha.ka.ba/bags/floor-read-face", store: canon, ...slotLayerFlags("lar:///ha.ka.ba/bags/floor-read-face", slug) });
    const working = new MemoryTiddlerStore();
    const workingSlot = wikiSlotUri(slug, "working");
    composite.addLayer({ bagId: workingSlot, store: working, ...slotLayerFlags(workingSlot, slug) });
    expect((await composite.get(title))?.tiddler.text).toBe("floor carrier");
    await composite.put({ tiddler: { title, text: "wiki edit" } }, origin);
    expect((await working.get(title))?.tiddler.text).toBe("wiki edit");
    expect((await face.get(title))?.tiddler.text).toBe("floor carrier"); expect(ledgerTiddlers[title]?.tiddler.text).toBe("floor carrier");
    // A house-canon snapshot past ledger/lararium reads the same way: an edit copies up into working, never into the floor.
    expect((await composite.get(sdmTitle))?.tiddler.text).toBe("sdm floor");
    await composite.put({ tiddler: { title: sdmTitle, text: "sdm wiki edit" } }, origin);
    expect((await working.get(sdmTitle))?.tiddler.text).toBe("sdm wiki edit");
    expect((await face.get(sdmTitle))?.tiddler.text).toBe("sdm floor"); expect(sdmTiddlers[sdmTitle]?.tiddler.text).toBe("sdm floor");
    await expect(face.put({ tiddler: { title: sdmTitle, text: "no" } }, origin)).rejects.toBeInstanceOf(FloorWriteRefusal);
    expect(composite.writableStoreForBag(FLOOR_BAG)).toBeNull();
    await expect(face.put({ tiddler: { title, text: "no" } }, origin)).rejects.toBeInstanceOf(FloorWriteRefusal);
    await expect(face.tombstone(title, origin)).rejects.toMatchObject({ code: "floor-write" });
    await expect(face.remove(title, origin)).rejects.toMatchObject({ code: "floor-write" });
    expect((await face.get("lar:///base-only"))?.tiddler.text).toBe("base");
  });
  // lar:///engine.residency.resolves reads a mounted floor without inventing a base store.
  test("a floor with no base answers synchronously", () => {
    const face = floorReadFace({ bags: [floorBagOfTiddlers("ledger", ledgerTiddlers)] });
    const composite = new CompositeStore();
    composite.addLayer({ bagId: FLOOR_BAG, store: face, writable: false });
    expect(composite.residencyNow(title)?.map((entry) => entry.bagId)).toEqual([FLOOR_BAG]);
    expect(composite.residencyNow("absent")).toEqual([]);
  });
  test("control memory oracle does not fabricate the floor carrier", async () => {
    const composite = new CompositeStore(); const slug = "floor-control";
    const emptyFloor = new MemoryTiddlerStore();
    composite.addLayer({ bagId: FLOOR_BAG, store: emptyFloor, ...slotLayerFlags(FLOOR_BAG, slug) });
    expect(await composite.get(title)).toBeNull();
  });
});
