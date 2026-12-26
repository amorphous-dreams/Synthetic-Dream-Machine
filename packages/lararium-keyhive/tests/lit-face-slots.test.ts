/**
 * lit-face-slots — THE LIT SET ON THE DAEMON ISLAND (sealed-store#/the-lit-set): every lit face resolves its own instance slots
 * under its OWN group, hive and door, and a face-named INGEST's target lands in THAT face's own document, the owner read off
 * the control document.
 *
 *   L1 — each face's working slot stands at the address its own private name computes. The daemon wiki's device slots stand under
 *        each face's own group in the control document
 *   L2 — a named sibling's daemon slot opens at its own wear alone: under another face's wear the target resolves nothing and
 *        names no document for it (the island seals under the worn face's session alone)
 *   L3 — the worn face (or no face named) resolves the composite's own layer, owner the worn face
 *   L4 — a face outside the lit set resolves nothing; a canon bag resolves by the face's relation alone, never another's
 *   L5 — a sibling's daemon CANON resolves off the control document and posts no slot notice, and a wave naming the sibling's
 *        daemon slot posts none either. CONTROL: the worn face's own resolver names its slot unmarked
 *   L6 — EACH HAT REACHED BY NAME: a sibling's daemon slot its OWN wear already named in the control document opens as that
 *        face's own (owner the sibling); a kind its wear never named still resolves nothing and mints no entry
 *   L8 — RED: a hat's mount names that hat's own layers alone, and a layer its wear never made stays null; nothing mints
 */
import { memoryRepo } from "./memory-repo.js";
import { describe, expect, test } from "vitest";
import { didFromVerifyingKey } from "@lararium/mesh/lar-did";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { VESSEL_STATE_HOME } from "@lararium/mesh/vessel-state";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { daemonFaceCanonBag, wikiSlotUri, computeRecipeFingerprint } from "@lararium/mesh/wiki-recipe";
import { emptyLarDoc, mutableLarRecord, type LarDoc } from "@lararium/mesh/base-doc";
import { MemoryTiddlerStore } from "@lararium/tw5";
import { makeSlotDocResolver, type SlotDocResolverArgs } from "../src/slot-doc-resolver.js";
import type { HeldLayer } from "../src/layer-standing.js";
import { ownLayer, ownLayerUrl } from "./own-layer.js";
import { hatLayersOf, makeLitFaceDocs, makeLitFaceTarget, namedWorkingOver, type LitFace } from "../src/lit-face-target.js";
import { slotAnnouncer } from "../src/slot-announcer.js";

const WORKING = wikiSlotUri("daemon", "working");
const R0 = "11111111-1111-4111-8111-111111111110", R1 = "11111111-1111-4111-8111-111111111111";

const faceDoor = { mint: async () => ({ docId: `0x${"d".repeat(64)}` }) } as never;
/** One seated face's resolver over the vessel's shared stores. */
const faceSlots = (repo: ReturnType<typeof memoryRepo>, home: CompositeStore, group: string, fill: number, more: Partial<SlotDocResolverArgs> = {}) => makeSlotDocResolver({
  repo, daemonStore: home, state: home, catalog: null, deviceScoped: (slug) => slug === "daemon", personaGroupId: group, faceDoor,
  mintedByHex: () => "a0".repeat(32), vesselDid: () => didFromVerifyingKey("ab".repeat(32)), faceSeated: async () => true, workingLayer: ownLayer(fill), ...more,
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

  test("L1 — each face's working slot stands at its own address; device slots stand under each group", async () => {
    const { repo, control } = stand();
    const worn = faceSlots(repo, control, "group-h0", 1), sibling = faceSlots(repo, control, "group-h1", 2);
    expect((await worn.slotDoc("garden", "working"))?.url).toBe(ownLayerUrl("garden", 1));
    expect((await sibling.slotDoc("garden", "working"))?.url).toBe(ownLayerUrl("garden", 2));
    const d0 = await worn.slotDoc("daemon", "working"), d1 = await sibling.slotDoc("daemon", "working");
    expect(d1?.url).not.toBe(d0?.url);
    expect((await control.get(`${VESSEL_STATE_HOME}/daemon-slot/working/group-h0`))?.tiddler.text).toBe(d0?.url);
    expect((await control.get(`${VESSEL_STATE_HOME}/daemon-slot/working/group-h1`))?.tiddler.text).toBe(d1?.url);
  });

  async function targetRig() {
    const { repo, control } = stand();
    const worn: LitFace = { handleIndex: 0, group: "group-h0", relation: R0 };
    const sib: LitFace = { handleIndex: 1, group: "group-h1", relation: R1 };
    const wornHandle = await repo.create<LarDoc>(emptyLarDoc());
    const wornStore = new AutomergeDocStore(wornHandle, WORKING);
    const target = makeLitFaceTarget({
      worn: () => worn, siblings: () => [sib], state: () => control,
      wornStore: (bag) => (bag === WORKING ? wornStore : null),
      storeOf: async (url, bag) => new AutomergeDocStore(await repo.find<LarDoc>(url as never), bag),
    });
    return { repo, control, worn, sib, wornHandle, wornStore, target };
  }

  // MEASURED (a kept rite-walk hearth, re-founded, three faces): a sibling slot minted under another face's wear refused its seal
  // `session-face-foreign`, left unsealed at the next composition, and its control entry named a document no store held, so the
  // sibling's own wear refused `WorkingLayerAttachRefusal` (`document-unavailable`).
  test("L2 — a named sibling's daemon slot opens at its own wear alone: under another face's wear it resolves nothing and names no document", async () => {
    const r = await targetRig();
    await r.control.put(mutableLarRecord(`${VESSEL_STATE_HOME}/daemon-slot/working/group-h0`, { text: r.wornHandle.url }, "test"), { kind: "lares-verb", requestId: "t" });
    for (const kind of ["working", "personal", "draft"] as const) {
      expect(await r.target(1, wikiSlotUri("daemon", kind)), `the sibling's ${kind} slot resolves nothing under h0's wear`).toBeNull();
      expect(await r.control.get(`${VESSEL_STATE_HOME}/daemon-slot/${kind}/group-h1`), `no control entry names a ${kind} document for the sibling`).toBeNull();
    }
    expect((await r.target(0, WORKING))!.store, "CONTROL: the worn face's own slot resolves").toBe(r.wornStore);
  });

  test("L3 — the worn face, named or not, resolves the composite's layer and reads as its owner", async () => {
    const r = await targetRig();
    await r.control.put(mutableLarRecord(`${VESSEL_STATE_HOME}/daemon-slot/working/group-h0`, { text: r.wornHandle.url }, "test"), { kind: "lares-verb", requestId: "t" });
    for (const face of [null, 0]) {
      const out = await r.target(face, WORKING);
      expect(out!.store).toBe(r.wornStore);
      expect(out!.owner).toBe(0);
    }
  });

  test("L4 — a face outside the set resolves nothing; a canon bag resolves by the face's own relation alone", async () => {
    const r = await targetRig();
    expect(await r.target(2, WORKING)).toBeNull();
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
      worn: () => worn, siblings: () => [sib], state: () => control,
      wornStore: () => null,
      storeOf: async (url, bag) => new AutomergeDocStore(await repo.find<LarDoc>(url as never), bag),
    });
    // The face-canon wave: the sibling's canon reads its document off the control document, and names no slot.
    const canon = await repo.create<LarDoc>(emptyLarDoc());
    await control.put(mutableLarRecord(`${VESSEL_STATE_HOME}/daemon-canon/${R1}`, { text: canon.url }, "test"), { kind: "lares-verb", requestId: "t" });
    expect((await target(1, daemonFaceCanonBag(R1)))!.owner, "the setup took: the sibling's canon resolves").toBe(1);
    // The face-named working wave opens nothing of the sibling's.
    expect(await target(1, WORKING)).toBeNull();
    expect(notices, "neither wave posts a slot notice").toEqual([]);
    // CONTROL: the worn face's own resolver names its slot unmarked.
    notices.length = 0;
    const own = await wornNotices.announcing(faceSlots(repo, control, "group-h0", 1, { announceDevice: wornNotices.device })).slotDoc("daemon", "working");
    expect(notices.length).toBeGreaterThan(0);
    for (const n of notices) { expect(n.bagId).toBe(WORKING); expect(n.sibling, "the worn face's slot rides unmarked").toBeUndefined(); }
    expect(notices.some((n) => `automerge:${n.documentId}` === own!.url)).toBe(true);
  });

  test("L7 — a named wiki's working layer resolves through the one opener for a lit, unmounted face, owned by that face; a face that holds no seat, and the personal and draft layers, resolve nothing", async () => {
    const { repo, control } = stand();
    const worn: LitFace = { handleIndex: 0, group: "group-h0", relation: R0 };
    const sib: LitFace = { handleIndex: 1, group: "group-h1", relation: R1 };
    const layer = await repo.create<LarDoc>(emptyLarDoc());
    const opened: Array<[number, string, string]> = [];
    const target = makeLitFaceTarget({
      worn: () => worn, siblings: () => [sib], state: () => control, wornStore: () => null,
      storeOf: async (url, bag) => new AutomergeDocStore(await repo.find<LarDoc>(url as never), bag),
      namedWorking: async (face, slug, bag) => { opened.push([face, slug, bag]); return slug === "mine" ? new AutomergeDocStore(layer, bag) : null; },
    });
    const bag = wikiSlotUri("mine", "working");
    const got = await target(1, bag);
    expect(got, "the sibling's named working layer resolves").not.toBeNull();
    expect(got!.owner, "its owner reads as that face").toBe(1);
    expect((got!.store as unknown as { documentId: string }).documentId).toBe(layer.documentId);
    expect(opened).toEqual([[1, "mine", bag]]);
    expect(await target(1, wikiSlotUri("theirs", "working")), "a face that holds no seat in the wiki resolves nothing").toBeNull();
    expect(await target(1, wikiSlotUri("mine", "personal")), "the personal layer stays out of reach").toBeNull();
    expect(await target(1, wikiSlotUri("mine", "draft")), "the draft layer stays out of reach").toBeNull();
  });

  test("L8 — a leave opens a named layer for a writer's seat alone: a reader's seat, a shut face, no seat and an unreadable roster each keep their own words, and nothing opens", async () => {
    const { VerbRefusal } = await import("@lararium/mesh/verb-refusal");
    const bag = wikiSlotUri("mine", "working");
    const opened: string[] = [];
    const store = new MemoryTiddlerStore(bag);
    const over = (seat: () => Promise<{ layer: HeldLayer }>) => namedWorkingOver({ seat, open: async (_f, slug) => { opened.push(slug); return store; } });
    const seated = (writes: boolean) => async () => ({ layer: { url: ownLayerUrl("mine"), owner: null, writes } });
    expect(await over(seated(true))(1, "mine", bag), "a writer's seat opens the layer").toBe(store);
    await expect(over(seated(false))(1, "mine", bag)).rejects.toMatchObject({ reason: "leave-seat-reads-only" });
    for (const reason of ["face-not-open", "cross-face-wiki-unseated", "cross-face-wiki-unreached"]) {
      await expect(over(async () => { throw new VerbRefusal(reason, `${reason}: named`); })(1, "mine", bag), reason).rejects.toMatchObject({ reason });
    }
    expect(opened, "only the writer's seat opened a layer").toEqual(["mine"]);
  });

  test("L6 — a sibling's daemon slot its own wear named opens as its own; a kind it never named resolves nothing and mints nothing", async () => {
    const r = await targetRig();
    // The sibling's own wear (earlier) minted its working slot and named it under its group.
    const own = await r.repo.create<LarDoc>(emptyLarDoc());
    await r.control.put(mutableLarRecord(`${VESSEL_STATE_HOME}/daemon-slot/working/group-h1`, { text: own.url }, "test"), { kind: "lares-verb", requestId: "t" });
    const out = await r.target(1, WORKING);
    expect(out, "the sibling's named working slot resolves").not.toBeNull();
    expect((out!.store as unknown as { documentId: string }).documentId).toBe(own.documentId);
    expect(out!.owner, "its owner reads as the sibling").toBe(1);
    expect(await r.target(1, wikiSlotUri("daemon", "draft")), "a kind its wear never named resolves nothing").toBeNull();
    expect(await r.control.get(`${VESSEL_STATE_HOME}/daemon-slot/draft/group-h1`), "and no entry mints for it").toBeNull();
    expect((await r.target(0, WORKING))?.store ?? null, "CONTROL: the worn face's slot still reads the composite alone").toBe(r.wornStore);
  });
});

describe("L8 what an unworn hat's island mounts", () => {
  test("each hat's own layers answer, a layer its wear never made stays null, and nothing mints", async () => {
    const { repo, control } = stand();
    const url = async (n: string) => (await repo.create({ tiddlers: { n } } as never)).url;
    const h1 = await url("h1 working"), h2 = await url("h2 working"), canon1 = await url("h1 canon");
    const lay = (title: string, text: string) => control.put(mutableLarRecord(`${VESSEL_STATE_HOME}/${title}`, { text }, "test"), { kind: "lares-verb", requestId: "t" });
    await lay("daemon-slot/working/group-h1", h1);
    await lay("daemon-slot/working/group-h2", h2);
    await lay(`daemon-canon/${R1}`, canon1);
    const face1: LitFace = { handleIndex: 1, group: "group-h1", relation: R1 }, face2: LitFace = { handleIndex: 2, group: "group-h2", relation: null };
    const docs = makeLitFaceDocs({ worn: () => ({ handleIndex: 0, group: "group-h0", relation: R0 }), siblings: () => [face1, face2], state: () => control as never });
    const folder = { bagId: WORKING, mirrorRoot: "/h1", scope: "working" }, before = Object.keys(repo.handles).length;
    expect(await hatLayersOf({ face: face1, docs, diskMirrors: [folder], hearth: "one" })).toEqual({ personalUrl: null, draftUrl: null, workingUrl: h1, hat: { hearth: "one", diskMirrors: [folder], canonBag: daemonFaceCanonBag(R1), canonUrl: canon1 } });
    expect(await hatLayersOf({ face: face2, docs, hearth: null })).toEqual({ personalUrl: null, draftUrl: null, workingUrl: h2, hat: { hearth: null } });
    expect(Object.keys(repo.handles).length).toBe(before);
  });
});
