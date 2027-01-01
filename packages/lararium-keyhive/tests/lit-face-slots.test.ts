/**
 * lit-face-slots — THE LIT SET ON THE DAEMON ISLAND (sealed-store#/the-lit-set): every lit face resolves its own instance slots
 * under its OWN group, hive and door, and a face-named INGEST's target lands in THAT face's own document, the owner read off
 * each face's computed addresses.
 *
 *   L1 — each face's layers, the daemon wiki's among them, stand at the addresses its own private name computes
 *   L2 — a sibling's daemon layer its home on this device keeps no word of resolves nothing, and nothing mints
 *   L3 — the worn face (or no face named) resolves the composite's own layer, owner the worn face
 *   L4 — a face outside the lit set resolves nothing; a canon bag resolves by the face's relation alone, never another's
 *   L5 — a sibling's daemon CANON resolves off the control document and posts no slot notice, and a wave naming the sibling's
 *        daemon layer posts none either. CONTROL: the worn face's own resolver names its slot unmarked
 *   L6 — EACH HAT REACHED BY NAME: a sibling's daemon layer its home here keeps opens as that face's own (owner the sibling)
 *   L8 — RED: a hat's mount names that hat's own layers alone, and a layer its home here keeps no word of stays null; nothing mints
 */
import { memoryRepo } from "./memory-repo.js";
import { describe, expect, test } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { VESSEL_STATE_HOME } from "@lararium/mesh/vessel-state";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { daemonFaceCanonBag, wikiSlotUri, computeRecipeFingerprint } from "@lararium/mesh/wiki-recipe";
import { emptyLarDoc, mutableLarRecord, type LarDoc } from "@lararium/mesh/base-doc";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { MemoryTiddlerStore } from "@lararium/tw5";
import { makeSlotDocResolver, type SlotDocResolverArgs } from "../src/slot-doc-resolver.js";
import type { HeldLayer } from "../src/layer-standing.js";
import { ownFaceLayer, ownFaceLayerUrl, ownLayer, ownLayerUrl } from "./own-layer.js";
import { hatLayersOf, makeLitFaceDocs, makeLitFaceTarget, namedWorkingOver, type LitFace } from "../src/lit-face-target.js";
import { slotAnnouncer } from "../src/slot-announcer.js";

const SAVES = wikiSlotUri("daemon", "working");
/** Each lit face's own daemon layers, at the addresses its private name computes: h0 holds name 1, h1 name 2, h2 name 3. */
const layer = (face: number, kind: "working" | "personal"): string => (kind === "working" ? ownLayerUrl("daemon", face + 1) : ownFaceLayerUrl("daemon", kind, face + 1));
const R0 = "11111111-1111-4111-8111-111111111110", R1 = "11111111-1111-4111-8111-111111111111";

/** One seated face's resolver over the vessel's shared stores. */
const faceSlots = (repo: ReturnType<typeof memoryRepo>, home: CompositeStore, group: string, fill: number, more: Partial<SlotDocResolverArgs> = {}) => makeSlotDocResolver({
  repo, daemonStore: home, catalog: null, personaGroupId: group, faceLayer: ownFaceLayer(fill),
  mintedByHex: () => "a0".repeat(32), faceSeated: async () => true, workingLayer: ownLayer(fill), ...more,
});

function stand() {
  const repo = memoryRepo();
  const control = new CompositeStore();
  control.addLayer({ bagId: VESSEL_STATE_HOME, store: new MemoryTiddlerStore(VESSEL_STATE_HOME), writable: true, defaultWritable: true });
  return { repo, control };
}

describe("every lit face resolves its own slots", () => {
  test("L0 — a face that only reads the shared layer it stands in writes its own personal layer, and its mount hears so", async () => {
    // The binding entries rest in the daemon document: this rig lays that bag beside the control home.
    const repo = memoryRepo();
    const home = new CompositeStore();
    home.addLayer({ bagId: VESSEL_STATE_HOME, store: new MemoryTiddlerStore(VESSEL_STATE_HOME), writable: true, defaultWritable: false });
    home.addLayer({ bagId: bagUri("daemon"), store: new MemoryTiddlerStore(bagUri("daemon")), writable: true, defaultWritable: true });
    const writer = faceSlots(repo, home, "group-h0", 1);
    const reader = faceSlots(repo, home, "group-h1", 2, { workingLayer: async (slug) => ({ url: ownLayerUrl(slug, 1), owner: "group-h0", writes: false }) });
    expect(await writer.writeSlot("garden"), "CONTROL: a face writes its own working layer").toBe("working");
    expect(await reader.writeSlot("garden"), "a reader writes personal").toBe("personal");
    const trace = { wikiDocId: "automerge:2ZcLTyZGscnNvcFcXGyuAuuXVpd6", libraryBagDocIds: [] as readonly string[] };
    const fingerprint = await computeRecipeFingerprint(trace);
    const w = await writer.bindings(fingerprint, trace, "garden"), r = await reader.bindings(fingerprint, trace, "garden");
    expect(w.writeSlot, "CONTROL: a writer's mount names no other write slot").toBeUndefined();
    expect(r.writeSlot).toBe("personal");
    expect([w.workingUrl, r.workingUrl], "both mount the one layer").toEqual([ownLayerUrl("garden", 1), ownLayerUrl("garden", 1)]);
    expect(r.personalUrl, "each face binds its own personal document").not.toBe(w.personalUrl);
  });

  test("L0b RED: a guest names its home for no layer another face shared, and a wiki whose share ended takes its words in personal", async () => {
    const { repo, control } = stand(), begun: string[] = [];
    const more: Partial<SlotDocResolverArgs> = {
      faceHome: { begins: async (id: string) => { begun.push(id); } } as never,
      workingLayerDoc: (url) => materializeSharedLarDoc(repo, url as never, "test:working"),
    };
    const maker = faceSlots(repo, control, "group-h0", 1, more);
    const guest = faceSlots(repo, control, "group-h1", 2, { ...more, workingLayer: async (slug) => ({ url: ownLayerUrl(slug, 1), owner: "group-h0", writes: true }) });
    expect((await guest.slotDoc("garden", "working"))?.url).toBe(ownLayerUrl("garden", 1));
    expect(begun, "the maker's layer stays with the maker's home").toEqual([]);
    await maker.slotDoc("garden", "working");
    expect(begun, "CONTROL: a face names its home for its own layer").toEqual([documentIdOfUrl(ownLayerUrl("garden", 1))]);
    const ended = faceSlots(repo, control, "group-h1", 2, { workingLayer: async (slug) => ({ url: ownLayerUrl(slug, 2), owner: null, writes: true, ended: true }) });
    expect(await ended.writeSlot("garden")).toBe("personal");
  });

  test("L1 — each face's layers stand at its own addresses, the daemon wiki's among them, and the vessel state names none", async () => {
    const { repo, control } = stand();
    const worn = faceSlots(repo, control, "group-h0", 1), sibling = faceSlots(repo, control, "group-h1", 2);
    expect((await worn.slotDoc("garden", "working"))?.url).toBe(ownLayerUrl("garden", 1));
    expect((await sibling.slotDoc("garden", "working"))?.url).toBe(ownLayerUrl("garden", 2));
    for (const kind of ["personal", "working"] as const) {
      expect([(await worn.slotDoc("daemon", kind))?.url, (await sibling.slotDoc("daemon", kind))?.url], kind).toEqual([layer(0, kind), layer(1, kind)]);
    }
    expect(await control.listVisible()).toEqual([]);
  });

  async function targetRig() {
    const { repo, control } = stand();
    const worn: LitFace = { handleIndex: 0, group: "group-h0", relation: R0 };
    const sib: LitFace = { handleIndex: 1, group: "group-h1", relation: R1 };
    const wornHandle = await materializeSharedLarDoc(repo, layer(0, "working") as never, "board:layer");
    const kept = new Set<string>();   // the layers a sibling's home on this device keeps
    const wornStore = new AutomergeDocStore(wornHandle, SAVES);
    const target = makeLitFaceTarget({
      worn: () => worn, siblings: () => [sib], state: () => control, layer, rests: async (_face, url) => kept.has(url),
      wornStore: (bag) => (bag === SAVES ? wornStore : null),
      storeOf: async (url, bag) => new AutomergeDocStore(await repo.find<LarDoc>(url as never), bag),
    });
    return { repo, kept, control, worn, sib, wornHandle, wornStore, target };
  }

  test("L2 — a sibling's daemon layer its home here keeps no word of resolves nothing, and nothing mints", async () => {
    const r = await targetRig();
    for (const kind of ["working", "personal"] as const) {
      expect(await r.target(1, wikiSlotUri("daemon", kind)), `the sibling's ${kind} slot resolves nothing`).toBeNull();
    }
    expect(Object.keys(r.repo.handles), "no document opened for the sibling").toEqual([r.wornHandle.documentId]);
    expect((await r.target(0, SAVES))!.store, "CONTROL: the worn face's own slot resolves").toBe(r.wornStore);
  });

  test("L3 — the worn face, named or not, resolves the composite's layer and reads as its owner", async () => {
    const r = await targetRig();
    for (const face of [null, 0]) {
      const out = await r.target(face, SAVES);
      expect(out!.store).toBe(r.wornStore);
      expect(out!.owner).toBe(0);
    }
  });

  test("L4 — a face outside the set resolves nothing; a canon bag resolves by the face's own relation alone", async () => {
    const r = await targetRig();
    expect(await r.target(2, SAVES)).toBeNull();
    expect(await r.target(1, "lar:///ha.ka.ba/bags/sdm")).toBeNull();
    const canon = await r.repo.create<LarDoc>(emptyLarDoc());
    await r.control.put(mutableLarRecord(`${VESSEL_STATE_HOME}/daemon-canon/${R1}`, { text: canon.url }, "test"), { kind: "lares-verb", requestId: "t" });
    const own = await r.target(1, daemonFaceCanonBag(R1));
    expect(own!.owner).toBe(1);
    expect(await r.target(1, daemonFaceCanonBag(R0))).toBeNull();
  });

  test("L5 — a sibling's canon and a wave naming a sibling's daemon slot post no slot notice; CONTROL: the worn face's names itself unmarked", async () => {
    const { repo, control } = stand();
    const notices: Array<{ bagId: string; documentId: string; sibling?: true }> = [];
    const door = { post: (msg: unknown) => { notices.push(msg as never); } };
    const wornNotices = slotAnnouncer(door, "worn");
    const worn: LitFace = { handleIndex: 0, group: "group-h0", relation: R0 };
    const sib: LitFace = { handleIndex: 1, group: "group-h1", relation: R1 };
    const target = makeLitFaceTarget({
      worn: () => worn, siblings: () => [sib], state: () => control, layer, rests: async () => false,
      wornStore: () => null,
      storeOf: async (url, bag) => new AutomergeDocStore(await repo.find<LarDoc>(url as never), bag),
    });
    // The face-canon wave: the sibling's canon reads its document off the control document, and names no slot.
    const canon = await repo.create<LarDoc>(emptyLarDoc());
    await control.put(mutableLarRecord(`${VESSEL_STATE_HOME}/daemon-canon/${R1}`, { text: canon.url }, "test"), { kind: "lares-verb", requestId: "t" });
    expect((await target(1, daemonFaceCanonBag(R1)))!.owner, "the setup took: the sibling's canon resolves").toBe(1);
    // The face-named working wave opens nothing of the sibling's.
    expect(await target(1, SAVES)).toBeNull();
    expect(notices, "neither wave posts a slot notice").toEqual([]);
    // CONTROL: the worn face's own resolver names its slot unmarked.
    notices.length = 0;
    const own = await wornNotices.announcing(faceSlots(repo, control, "group-h0", 1)).slotDoc("daemon", "working");
    expect(notices.length).toBeGreaterThan(0);
    for (const n of notices) { expect(n.bagId).toBe(SAVES); expect(n.sibling, "the worn face's slot rides unmarked").toBeUndefined(); }
    expect(notices.some((n) => `automerge:${n.documentId}` === own!.url)).toBe(true);
  });

  test("L7 — a named wiki's working layer resolves through the one opener for a lit, unmounted face, owned by that face; a face that holds no seat, and the personal layer, resolve nothing", async () => {
    const { repo, control } = stand();
    const worn: LitFace = { handleIndex: 0, group: "group-h0", relation: R0 };
    const sib: LitFace = { handleIndex: 1, group: "group-h1", relation: R1 };
    const named = await repo.create<LarDoc>(emptyLarDoc());
    const opened: Array<[number, string, string]> = [];
    const target = makeLitFaceTarget({
      worn: () => worn, siblings: () => [sib], state: () => control, layer, rests: async () => false, wornStore: () => null,
      storeOf: async (url, bag) => new AutomergeDocStore(await repo.find<LarDoc>(url as never), bag),
      namedWorking: async (face, slug, bag) => { opened.push([face, slug, bag]); return slug === "mine" ? new AutomergeDocStore(named, bag) : null; },
    });
    const bag = wikiSlotUri("mine", "working");
    const got = await target(1, bag);
    expect(got, "the sibling's named working layer resolves").not.toBeNull();
    expect(got!.owner, "its owner reads as that face").toBe(1);
    expect((got!.store as unknown as { documentId: string }).documentId).toBe(named.documentId);
    expect(opened).toEqual([[1, "mine", bag]]);
    expect(await target(1, wikiSlotUri("theirs", "working")), "a face that holds no seat in the wiki resolves nothing").toBeNull();
    expect(await target(1, wikiSlotUri("mine", "personal")), "the personal layer stays out of reach").toBeNull();
  });

  test("L8 — a leave opens a named layer for a writer's seat alone: a reader's seat, a shut face, no seat and an unreadable roster each keep their own words, and nothing opens", async () => {
    const { VerbRefusal } = await import("@lararium/mesh/verb-refusal");
    const bag = wikiSlotUri("mine", "working");
    const opened: string[] = [];
    const store = new MemoryTiddlerStore(bag);
    const over = (seat: () => Promise<{ layer: HeldLayer; slug: string }>) => namedWorkingOver({ seat, open: async (_f, slug) => { opened.push(slug); return store; } });
    const seated = (writes: boolean) => async () => ({ slug: "id-of-mine", layer: { url: ownLayerUrl("mine"), owner: null, writes } });
    expect(await over(seated(true))(1, "mine", bag), "a writer's seat opens the layer").toBe(store);
    await expect(over(seated(false))(1, "mine", bag)).rejects.toMatchObject({ reason: "leave-seat-reads-only" });
    for (const reason of ["face-not-open", "cross-face-wiki-unseated", "cross-face-wiki-unreached"]) {
      await expect(over(async () => { throw new VerbRefusal(reason, `${reason}: named`); })(1, "mine", bag), reason).rejects.toMatchObject({ reason });
    }
    expect(opened, "only the writer's seat opened a layer, under the id its own house runs the wiki by").toEqual(["id-of-mine"]);
  });

  test("L6 — a sibling's daemon layer its home here keeps opens as its own; a kind it keeps no word of resolves nothing and mints nothing", async () => {
    const r = await targetRig();
    const own = await materializeSharedLarDoc(r.repo, layer(1, "working") as never, "board:layer");
    r.kept.add(layer(1, "working"));
    const out = await r.target(1, SAVES);
    expect((out!.store as unknown as { documentId: string }).documentId).toBe(own.documentId);
    expect(out!.owner, "its owner reads as the sibling").toBe(1);
    expect(await r.target(1, wikiSlotUri("daemon", "personal")), "a kind its home keeps no word of").toBeNull();
    expect((await r.target(0, SAVES))?.store ?? null, "CONTROL: the worn face's slot still reads the composite alone").toBe(r.wornStore);
  });
});

describe("L8 what an unworn hat's island mounts", () => {
  test("each hat's own layers answer, a layer its home here keeps no word of stays null, and nothing mints", async () => {
    const { repo, control } = stand();
    const canon1 = (await repo.create({ tiddlers: {} } as never)).url;
    await control.put(mutableLarRecord(`${VESSEL_STATE_HOME}/daemon-canon/${R1}`, { text: canon1 }, "test"), { kind: "lares-verb", requestId: "t" });
    const face1: LitFace = { handleIndex: 1, group: "group-h1", relation: R1 }, face2: LitFace = { handleIndex: 2, group: "group-h2", relation: null };
    const kept = new Set([layer(1, "personal"), layer(2, "personal")]);
    const docs = makeLitFaceDocs({ worn: () => ({ handleIndex: 0, group: "group-h0", relation: R0 }), siblings: () => [face1, face2], state: () => control as never, layer, rests: async (_face, url) => kept.has(url) });
    const folder = { bagId: SAVES, mirrorRoot: "/h1", scope: "working" }, before = Object.keys(repo.handles).length;
    expect(await hatLayersOf({ face: face1, docs, diskMirrors: [folder], hearth: "one" })).toEqual({ personalUrl: layer(1, "personal"), workingUrl: null, hat: { hearth: "one", diskMirrors: [folder], canonBag: daemonFaceCanonBag(R1), canonUrl: canon1 } });
    expect(await hatLayersOf({ face: face2, docs, hearth: null })).toEqual({ personalUrl: layer(2, "personal"), workingUrl: null, hat: { hearth: null } });
    expect(Object.keys(repo.handles).length).toBe(before);
  });
});
