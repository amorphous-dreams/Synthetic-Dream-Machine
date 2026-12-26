import { describe, expect, test, vi } from "vitest";
import { layIslandComposition } from "../src/island-recipe.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { FLOOR_BAG, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type DocHandle } from "@lararium/mesh/automerge";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { seatHouseCanon } from "@lararium/mesh/kahu-canon-reach";
import { LARARIUM_DOC_URI } from "@lararium/mesh/lar-uris";
import { ARRIVING_PREFIX, floorBagOfTiddlers, floorHold } from "@lararium/mesh/floor-bag";
import { cutFloor, floorCutMembers, resolveFloor } from "@lararium/mesh/floor-manifest";
import { floorEnvelopeCid } from "@lararium/mesh/floor-envelope";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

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
    change: async (fn: (d: LarDoc) => void) => { fn(doc); doc = { ...doc }; },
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

  test.each(["laid as the wiki wakes", "laid once the wiki stands"])("an edit saved in the herm's layer, %s, meets the floor that rewrites its page: both stand, and it leaves once canon carries it", async (road) => {
    const repo = openRepo({ backend: new MemoryBackend() });
    try {
      const at = (text: string) => ({ [title]: { tiddler: { title, text } } });
      const page = "middle\n\nthe old closing", released = page.replace("the old closing", "a new closing");
      const first = floorBagOfTiddlers("lararium", at(page)), hold = floorHold([first]);
      // A later cut of the bag opens an older page through the CAS, as a mounted floor does.
      const later = (records: Record<string, LarTiddlerRecord>) => ({ ...floorBagOfTiddlers("lararium", records), openCid: first.openCid });
      const composite = new CompositeStore(), slot = wikiSlotUri("herm", "working");
      const handle = await repo.create(emptyLarDoc()) as never, late = road.endsWith("stands");
      const laid = layIslandComposition({
        composite, recipe: { wikiSlug: "herm" }, floorBags: hold,
        ready: [{ slot: FLOOR_BAG, handle: fakeHandle() }, ...(late ? [] : [{ slot, handle }])],
      });
      if (late) expect(await laid.stand([{ slot, handle }])).toHaveLength(1);
      // The start runs again and changes nothing: no layer moves, no document takes a change, no listener hears one.
      const heads = (): unknown => (handle as { heads(): unknown }).heads(), before = heads(), layers = [...composite.layerIds], heard: unknown[] = [];
      const stop = composite.subscribe((change) => { heard.push(change); });
      expect(await laid.stand([{ slot: FLOOR_BAG, handle: fakeHandle() }, { slot, handle }])).toEqual([]);
      stop();
      expect([[...composite.layerIds], heads(), heard]).toEqual([layers, before, []]);
      const layer = composite.storeForBag(slot)!;
      await composite.put({ tiddler: { title, text: page, caption: "mine" } }, { kind: "tw-local", instanceId: "floor-mount-test" });
      // The save itself names the canon version it began from, by the id the floor's index gives it.
      expect((await layer.get(title))?.meta?.["floorBase"]).toBe(hold.bags()[0]!.cidOf(title));
      hold.swap([later(at(released))]);
      await vi.waitFor(async () => expect((await composite.get(title))?.tiddler).toMatchObject({ text: released, caption: "mine" }));
      hold.swap([floorBagOfTiddlers("lararium", { [title]: { tiddler: { title, text: released, caption: "mine" } } })]);
      await vi.waitFor(async () => expect(await layer.get(title)).toBeNull());
      expect(await layer.listVisible()).toEqual([]);
    } finally { await repo.shutdown(); }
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
        composite, recipe: { wikiSlug: "herm" },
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
        composite: new CompositeStore(), recipe: { wikiSlug: "herm" },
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
        composite: new CompositeStore(), recipe: { wikiSlug: "herm" },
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
  test.each(["records", "index"] as const)("with a bag's %s still away, a live edit keeps its base and a set-aside mark stays", async (away) => {
    seatHouseCanon([], { household: true });
    try {
      const edited = "lar:///ha.ka.ba/lares/api/floor-edited", hidden = "lar:///ha.ka.ba/lares/api/floor-hidden";
      const records = Object.fromEntries([edited, hidden].map((t) => [t, { tiddler: { title: t, text: `canon of ${t}` } }])) as Record<string, LarTiddlerRecord>;
      const cut = cutFloor({ bags: { lararium: records }, engine: "engine", plugins: "f".repeat(64) });
      const shore = new Map(floorCutMembers(cut).mount.map((m) => [m.cid, m.bytes] as const));
      if (away === "index") shore.delete(cut.manifest.records["lararium"]!);
      const floor = await resolveFloor(cut.manifestCid, async (cid) => shore.get(cid) ?? null, { partial: true });
      if ("refusal" in floor) throw new Error(floor.reason);
      const base = floorEnvelopeCid({ tiddler: { title: edited, text: "older canon" } } as LarTiddlerRecord);
      const live: Record<string, unknown> = {
        [edited]: { tiddler: { title: edited, text: "live edit" }, meta: { floorBase: base } },
        [hidden]: { tiddler: { title: hidden }, meta: { deleted: true } },
      };
      const before = structuredClone(live), handle = fakeHandle(live);
      layIslandComposition({
        composite: new CompositeStore(), recipe: { wikiSlug: "lararium" },
        ready: [{ slot: FLOOR_BAG, handle: fakeHandle() }, { slot: LARARIUM_DOC_URI, handle }, { slot: wikiSlotUri("lararium", "working"), handle: fakeHandle() }],
        floorBags: floorHold([floor.bags["lararium"]!]),
      });
      for (let turn = 0; turn < 5; turn++) await new Promise((resolve) => setImmediate(resolve));
      expect(live).toEqual(before);
    } finally { seatHouseCanon([]); }
  });
  test("a page still travelling: its bag's tiddler lists it, no live word moves, and on arrival a save made meanwhile stands as a draft beside canon", async () => {
    seatHouseCanon([], { household: true });
    try {
      const edited = "lar:///ha.ka.ba/lares/api/floor-edited", hidden = "lar:///ha.ka.ba/lares/api/floor-hidden";
      const records = Object.fromEntries([title, edited, hidden].map((t) => [t, { tiddler: { title: t, text: `canon of ${t}` } }])) as Record<string, LarTiddlerRecord>;
      const cut = cutFloor({ bags: { lararium: records }, engine: "engine", plugins: "f".repeat(64) });
      const { mount, envelopes } = floorCutMembers(cut);
      const shore = new Map(mount.map((m) => [m.cid, m.bytes] as const));
      const bagsNow = async () => {
        const floor = await resolveFloor(cut.manifestCid, async (cid) => shore.get(cid) ?? null, { partial: true });
        if ("refusal" in floor) throw new Error(floor.reason);
        return [floor.bags["lararium"]!];
      };
      const hold = floorHold(await bagsNow());
      const live: Record<string, unknown> = {
        [edited]: { tiddler: { title: edited, text: "live edit" }, meta: { floorBase: floorEnvelopeCid(records[edited]!) } },
        [hidden]: { tiddler: { title: hidden }, meta: { deleted: true } },
      };
      const working: Record<string, unknown> = {};
      const { composite, stores } = layIslandComposition({
        composite: new CompositeStore(), recipe: { wikiSlug: "lararium" },
        ready: [{ slot: FLOOR_BAG, handle: fakeHandle() }, { slot: LARARIUM_DOC_URI, handle: fakeHandle(live) }, { slot: wikiSlotUri("lararium", "working"), handle: fakeHandle(working) }],
        floorBags: hold,
      });
      const arriving = `${ARRIVING_PREFIX}${LARARIUM_DOC_URI}`, before = structuredClone(live);
      expect((await composite.get(arriving))?.tiddler["list"]).toEqual([title, edited, hidden].sort());
      expect(await composite.get(title)).toBeNull();
      await new Promise((resolve) => setImmediate(resolve));
      expect(live, "an edit keeps its base and a set-aside mark stays while canon travels").toEqual(before);
      // A save over the travelling page captures no base: its writer never read canon.
      await stores.find(({ slot }) => slot === LARARIUM_DOC_URI)!.store.put({ tiddler: { title, text: "written meanwhile" } }, { kind: "tw-local", instanceId: "floor-mount-test" });
      for (const { cid, bytes } of envelopes) shore.set(cid, bytes);
      hold.swap(await bagsNow());
      const draft = `Draft of '${title}' by live`;
      await vi.waitFor(() => expect(Object.hasOwn(working, draft)).toBe(true));
      await vi.waitFor(async () => expect((await composite.get(title))?.tiddler.text).toBe(`canon of ${title}`));
      expect((await composite.get(edited))?.tiddler.text).toBe("live edit");
      expect(await composite.get(arriving)).toBeNull();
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
