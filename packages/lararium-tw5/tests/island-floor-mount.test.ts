import { describe, expect, test, vi } from "vitest";
import { layIslandComposition } from "../src/island-recipe.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { FLOOR_BAG, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type DocHandle } from "@lararium/mesh/automerge";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { seatHouseCanon } from "@lararium/mesh/kahu-canon-reach";
import { LARARIUM_DOC_URI } from "@lararium/mesh/lar-uris";
import { floorBagOfTiddlers, floorHold } from "@lararium/mesh/floor-bag";

const title = "lar:///ha.ka.ba/lares/api/floor-carrier";
const floorRecords: Readonly<Record<string, LarTiddlerRecord>> = {
  [title]: { tiddler: { title, text: "floor carrier" } },
};

function fakeHandle(tiddlers: Record<string, unknown> = {}): DocHandle<LarDoc> {
  // A change hands the handle a new document object, as Automerge's does: a store keeps what it read with the object it read.
  let doc = { tiddlers } as unknown as LarDoc;
  return {
    url: "automerge:floor-mount-test",
    doc: () => doc,
    heads: () => [],
    view: () => ({ doc: () => doc }),
    on: () => {},
    change: (fn: (d: LarDoc) => void) => { fn(doc); doc = { ...doc }; },
  } as unknown as DocHandle<LarDoc>;
}

describe("layIslandComposition mounts the floor under a user wiki", () => {
  test("@floor reads a carrier and rejects writes while an edit copies into working", async () => {
    const slug = "floor-mount";
    const workingSlot = wikiSlotUri(slug, "working");
    const composite = new CompositeStore();
    const { stores } = layIslandComposition({
      composite, recipe: { wikiSlug: slug },
      ready: [
        { slot: FLOOR_BAG, handle: fakeHandle() },
        { slot: workingSlot, handle: fakeHandle() },
      ],
      floorBags: [floorBagOfTiddlers("lararium", floorRecords)],
    });

    const oracle = stores.find(({ slot }) => slot === FLOOR_BAG)?.store;
    const working = stores.find(({ slot }) => slot === workingSlot)?.store;
    expect(oracle).toBeDefined();
    expect(working).toBeDefined();
    expect(composite.writableStoreForBag(FLOOR_BAG)).toBeNull();
    expect((await composite.get(title))?.tiddler.text).toBe("floor carrier");
    expect((await oracle!.get(title))?.tiddler.text).toBe("floor carrier");
    await composite.put(
      { tiddler: { title, text: "wiki edit" } },
      { kind: "tw-local", instanceId: "floor-mount-test" },
    );
    expect((await working!.get(title))?.tiddler.text).toBe("wiki edit");
    expect((await oracle!.get(title))?.tiddler.text).toBe("floor carrier");
    expect(floorRecords[title]?.tiddler.text).toBe("floor carrier");
  });

  test("without floor tiddlers, @floor cannot read the carrier", async () => {
    const composite = new CompositeStore();
    layIslandComposition({
      composite, recipe: { wikiSlug: "floor-control" },
      ready: [{ slot: FLOOR_BAG, handle: fakeHandle() }],
    });
    expect(await composite.get(title)).toBeNull();
  });

  test("a household's live canon document stands as an overlay over the floor: an untouched carrier reads the floor, an edited one the overlay", async () => {
    const other = "lar:///ha.ka.ba/lares/api/floor-other";
    seatHouseCanon([], { household: true });
    try {
      const composite = new CompositeStore();
      layIslandComposition({
        composite, recipe: { wikiSlug: "engineer" },
        ready: [
          { slot: FLOOR_BAG, handle: fakeHandle() },
          // The live canon document holds only what someone changed: the one edited carrier, nothing laid.
          { slot: LARARIUM_DOC_URI, handle: fakeHandle({ [title]: storedLarRecord(title, { text: "live edit" }, "test") }) },
        ],
        floorBags: [floorBagOfTiddlers("lararium", { ...floorRecords, [other]: { tiddler: { title: other, text: "floor only" } } })],
      });
      expect((await composite.get(title))?.tiddler.text).toBe("live edit");
      expect((await composite.get(other))?.tiddler.text).toBe("floor only");
    } finally { seatHouseCanon([]); }
  });
  test("the floor takes back what it carries whole at attach (G7): an equal entry retracts from the live document, a read-only view retracts nothing", async () => {
    seatHouseCanon([], { household: true });
    try {
      const lay = (tiddlers: Record<string, unknown>, readOnly?: true) => layIslandComposition({
        composite: new CompositeStore(), recipe: { wikiSlug: "engineer" },
        ready: [{ slot: FLOOR_BAG, handle: fakeHandle() }, { slot: LARARIUM_DOC_URI, handle: fakeHandle(tiddlers) }],
        floorBags: [floorBagOfTiddlers("lararium", floorRecords)],
        ...(readOnly ? { readOnly } : {}),
      });
      const live: Record<string, unknown> = { [title]: { tiddler: { title, text: "floor carrier" } } };
      const laid = lay(live);
      await vi.waitFor(() => expect(Object.hasOwn(live, title)).toBe(false));
      expect((await laid.composite.get(title))?.tiddler.text).toBe("floor carrier");
      const viewed: Record<string, unknown> = { [title]: { tiddler: { title, text: "floor carrier" } } };
      lay(viewed, true);
      await new Promise((resolve) => setImmediate(resolve));
      expect(Object.hasOwn(viewed, title)).toBe(true);
    } finally { seatHouseCanon([]); }
  });
  test("a live floor swap reads through the composite at once and adoption takes back what the new floor carries whole (C0b)", async () => {
    const fresh = "lar:///ha.ka.ba/lares/api/floor-fresh";
    seatHouseCanon([], { household: true });
    try {
      const hold = floorHold([floorBagOfTiddlers("lararium", floorRecords)]);
      const live: Record<string, unknown> = { [fresh]: { tiddler: { title: fresh, text: "written live" } } };
      const laid = layIslandComposition({
        composite: new CompositeStore(), recipe: { wikiSlug: "engineer" },
        ready: [{ slot: FLOOR_BAG, handle: fakeHandle() }, { slot: LARARIUM_DOC_URI, handle: fakeHandle(live) }],
        floorBags: hold,
      });
      await new Promise((resolve) => setImmediate(resolve));
      expect(Object.hasOwn(live, fresh)).toBe(true);
      const swapped = hold.swap([floorBagOfTiddlers("lararium", { [title]: { tiddler: { title, text: "floor carrier, pulled" } }, [fresh]: { tiddler: { title: fresh, text: "written live" } } })]);
      expect(swapped.moved).toEqual([title, fresh].sort());
      expect((await laid.composite.get(title))?.tiddler.text).toBe("floor carrier, pulled");
      await vi.waitFor(() => expect(Object.hasOwn(live, fresh)).toBe(false));
      expect((await laid.composite.get(fresh))?.tiddler.text).toBe("written live");
    } finally { seatHouseCanon([]); }
  });
  test("a floor conflict stands the live words as a draft in the bag's main wiki working layer; canon answers on the title (road step-5b §A)", async () => {
    seatHouseCanon([], { household: true });
    try {
      const before = floorBagOfTiddlers("lararium", floorRecords);
      const hold = floorHold([before]);
      const live: Record<string, unknown> = { [title]: { tiddler: { title, text: "live edit" }, meta: { floorBase: before.cidOf(title) } } };
      const working: Record<string, unknown> = {};
      // The `lararium` wiki names `bags/lararium` its canon: its working layer takes the draft.
      const laid = layIslandComposition({
        composite: new CompositeStore(), recipe: { wikiSlug: "lararium" },
        ready: [
          { slot: FLOOR_BAG, handle: fakeHandle() },
          { slot: LARARIUM_DOC_URI, handle: fakeHandle(live) },
          { slot: wikiSlotUri("lararium", "working"), handle: fakeHandle(working) },
        ],
        floorBags: hold,
      });
      await new Promise((resolve) => setImmediate(resolve));
      expect(Object.hasOwn(live, title)).toBe(true);
      hold.swap([floorBagOfTiddlers("lararium", { [title]: { tiddler: { title, text: "canon moved" } } })]);
      const draft = `Draft of '${title}' by live`;
      await vi.waitFor(() => expect(Object.hasOwn(working, draft)).toBe(true));
      await vi.waitFor(() => expect(Object.hasOwn(live, title)).toBe(false));
      expect((await laid.composite.get(title))?.tiddler.text).toBe("canon moved");
      expect((await laid.composite.get(draft))?.tiddler).toMatchObject({ text: "live edit", "draft.of": title, "draft.title": title });
    } finally { seatHouseCanon([]); }
  });
});
