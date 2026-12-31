/**
 * THE VEIL FLOOR AND ITS LIFT (the-veil-ladder#/the-base-model; lararium-identity#/the-veil; operator ruling 2026-10-22).
 *
 *   V2 — a vessel that wears no face and whose FLOOR KEY stands stands a wiki's working layer in a floor document the floor
 *        registry names (`floor/slot/<slug>/working` in the place's daemon document), announced as the vessel's own BEFORE
 *        the floor entry lands; no control document stands or gets asked
 *   V2b — a floor whose key stays shut (a locked floor) stands none: the mount answers no working url
 *   V3 — a seat that lands lifts the floor's entries into the face's working layer at its derived address; the floor document
 *        and its control entry leave; the personal layer lifts under the face beside it
 *   V4 — a replayed lift moves nothing
 *   V5 — a title the working layer already holds otherwise stays at the floor and gets named; a replay still moves nothing
 */
import * as Automerge from "@automerge/automerge";
import { ownFaceLayer, ownFaceLayerUrl, ownLayer, ownLayerUrl } from "./own-layer.js";
import { memoryRepo } from "./memory-repo.js";
import { describe, test, expect } from "vitest";
import { liftFaceCatalogEntries, catalogEntryHalf } from "@lararium/mesh/catalog-view";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID, PERSONAL_BINDINGS_PREFIX, slotBindingKey } from "@lararium/mesh/lar-uris";
import { computeRecipeFingerprint, wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { emptyLarDoc, mutableLarRecord, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { setFields, storedLarRecord } from "@lararium/mesh/stored-record";
import { plainRecordOrNull } from "@lararium/mesh/stored-value";
import { floorSlotTitle, FLOOR_LIFTED_ROOT } from "@lararium/mesh/device-daemon-docs";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { VESSEL_LOCKED } from "@lararium/mesh/answer-home";
import { VESSEL_STATE_HOME } from "@lararium/mesh/vessel-state";
import { floorRegistryOf, FLOOR_UNKEYED, type FloorKeyRefusal } from "@lararium/mesh/floor-registry";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { MemoryTiddlerStore, makeCatalogAccessor } from "@lararium/tw5";
import { makeSlotDocResolver } from "../src/slot-doc-resolver.js";
import { lateWords } from "../src/anon-lift.js";
import { WorkingLayerRefusal } from "@lararium/mesh/working-layer";

const VERIFYING_KEY = "ab".repeat(32);

async function house(opts: { state?: CompositeStore | null; floorKey?: FloorKeyRefusal | null; daemon?: CompositeStore } = {}) {
  const group = { groupId: `0x${"5a".repeat(32)}` };
  const repo = memoryRepo();
  const catalogHandle = await repo.create<LarDoc>(emptyLarDoc());
  const wikiHandle = await repo.create<LarDoc>(emptyLarDoc());
  catalogHandle.change((d) => { (d.tiddlers as Record<string, LarTiddlerRecord>)[wikiBagUri("garden")] = mutableLarRecord(wikiBagUri("garden"), { text: wikiHandle.url, kind: "registry" }, "test"); });
  const daemon = opts.daemon ?? new CompositeStore();
  if (!opts.daemon) daemon.addLayer({ bagId: DAEMON_BAG_ID, store: new MemoryTiddlerStore(DAEMON_BAG_ID), writable: true });
  // The floor's registry over the daemon composite, gated on the floor's rest key (it stands unless a test says otherwise).
  const floorRegistry = floorRegistryOf(daemon, () => opts.floorKey ?? null);
  // The vessel's fixed-title state (its secret home); `null`, a place that opened none (a faceless or locked floor).
  const control = opts.state === null ? null : opts.state ?? (() => { const s = new CompositeStore(); s.addLayer({ bagId: VESSEL_STATE_HOME, store: new MemoryTiddlerStore(VESSEL_STATE_HOME), writable: true, defaultWritable: true }); return s; })();
  const order: string[] = [];
  const base = { repo, daemonStore: daemon, ...(control ? { state: control } : {}), floor: floorRegistry, catalog: makeCatalogAccessor(repo, catalogHandle.url), mintedByHex: () => VERIFYING_KEY };
  // The veil floor: no face.
  const floor = makeSlotDocResolver({ ...base, faceSeated: async () => false,
    announceFloor: (slug, kind, documentId) => { order.push(`announce:${slug}:${kind}:${documentId}`); } });
  const lifted: string[] = [];
  // The same vessel once a face's seat lands.
  const faced = (stand = "stand-one", workingLayer = ownLayer()) => makeSlotDocResolver({ ...base, stand, personaGroupId: group.groupId, faceSeated: async () => true,
    faceLayer: ownFaceLayer(), workingLayer,
    announceLifted: (slug: string, documentId: string) => { lifted.push(`${slug}:${documentId}`); },
    workingLayerDoc: (url: string) => materializeSharedLarDoc(repo, url as never, "board:working-layer") });
  // The same vessel with a face pinned (its join landed) and not yet seated (no seat grant read): leaf-fleet.
  const pinned = () => makeSlotDocResolver({ ...base, personaGroupId: group.groupId, faceSeated: async () => false,
    faceLayer: ownFaceLayer(), workingLayer: ownLayer(),
    workingLayerDoc: (url: string) => materializeSharedLarDoc(repo, url as never, "board:working-layer") });
  const trace = { wikiDocId: wikiHandle.url, libraryBagDocIds: [] as readonly string[] };
  const fingerprint = await computeRecipeFingerprint(trace);
  const write = async (url: string, title: string, text: string) => { const h = await repo.find<LarDoc>(url as never); await h.change((doc) => { doc.tiddlers[title] = mutableLarRecord(title, { text }, "test"); }); };
  const read = async (url: string, title: string) => { const h = await repo.find<LarDoc>(url as never); const r = h.doc()?.tiddlers[title]; return r ? tiddlerText(r) : null; };
  const done = async () => { await repo.shutdown(); };
  return { group, repo, control, daemon, floor, faced, pinned, trace, fingerprint, order, write, read, done, catalogHandle, lifted };
}

describe("★ the veil floor stands its own wiki content, and a seat's landing lifts it ★", () => {
  test("RED V2 — no face, NO control document, the floor key standing: the working layer rests in a floor document the daemon document names", async () => {
    // The very store a faceless place's daemon island holds: no control document stands, and every control fact refuses.
    const h = await house({ state: null });
    const out = await h.floor.bindings(h.fingerprint, h.trace, "garden");
    expect(out.workingUrl, "the floor stands its own working layer").toMatch(/^automerge:/);
    const entry = await h.daemon.get(floorSlotTitle("garden", "working"));
    expect(tiddlerText(entry)).toBe(out.workingUrl);
    expect(entry?.tiddler["face-reach"]).toBe("vessel-only");
    expect(entry?.tiddler["minted-by"]).toBe(VERIFYING_KEY);
    // Named to the vessel's sealed map as the vessel's own, once, before any entry could land in it.
    expect(h.order.filter((o) => o.startsWith("announce:garden:working:"))).toEqual([`announce:garden:working:${out.workingUrl!.replace(/^automerge:/, "")}`]);
    expect(h.order.length, "the floor's two documents each announce once (working, personal: F1)").toBe(2);
    expect((await h.floor.bindings(h.fingerprint, h.trace, "garden")).workingUrl, "one floor document per wiki").toBe(out.workingUrl);
    expect((await h.floor.slotDoc("garden", "working", { mint: false }))?.reach).toBe("vessel-only");
    await h.done();
  });

  test("RED V2b — a locked floor (its key stays shut) refuses the floor key: no floor working layer stands", async () => {
    const h = await house({ floorKey: VESSEL_LOCKED });
    const out = await h.floor.bindings(h.fingerprint, h.trace, "garden");
    expect(out.workingUrl).toBeNull();
    expect(h.order).toEqual([]);
    await h.done();
  });

  test("RED V2c — a HERM derives no floor key: its composition stands no floor working slot, registers no floor entry, and nothing mints", async () => {
    // A herm never unlocks, so its vessel grants no floor key (`floor-unkeyed`); its control stand-in refuses beside it.
    const h = await house({ floorKey: FLOOR_UNKEYED, state: null });
    const out = await h.floor.bindings(h.fingerprint, h.trace, "garden");
    expect(out.workingUrl, "a herm gains no writable layer").toBeNull();
    expect(h.order, "nothing announces").toEqual([]);
    expect(await h.floor.slotDoc("garden", "working", { mint: false })).toBeNull();
    await expect(h.floor.slotDoc("garden", "working")).rejects.toThrow(/no-face/);
    expect((await h.daemon.listVisible()).filter((t) => t.includes("/floor/")), "a herm registers no floor entry").toEqual([]);
    await expect(h.floor.slotDoc("daemon", "working"), "its daemon wiki stands no layer of its own").rejects.toMatchObject({ name: "FloorUnavailable", refusal: FLOOR_UNKEYED });
    await h.done();
  });

  test("RED V2d — only the floor key's own refusal reads as no floor; any other fault of the registry's store surfaces", async () => {
    const broken = new CompositeStore();
    broken.addLayer({ bagId: DAEMON_BAG_ID, writable: true, store: Object.assign(Object.create(new MemoryTiddlerStore(DAEMON_BAG_ID)), { get: async (title: string) => { if (title.includes("/floor/")) throw new Error("disk-torn"); return null; } }) as never });
    const h = await house({ daemon: broken });
    await expect(h.floor.bindings(h.fingerprint, h.trace, "garden")).rejects.toThrow(/disk-torn/);
    await h.done();
  });

  test("RED V3 · V4 — the seat's landing lifts the floor's entries into the face's working layer, once", async () => {
    const h = await house();
    const at = await h.floor.bindings(h.fingerprint, h.trace, "garden");
    await h.write(at.workingUrl!, "Tabs", "C F G7");
    await h.write(at.personalUrl, "$:/StoryList", "Tabs");
    const faced = h.faced();
    const lifted = await faced.liftFloor();
    expect(lifted.moved).toContain(floorSlotTitle("garden", "working"));
    expect(lifted.kept ?? []).toEqual([]);
    // The address every device of the face derives.
    const bench = ownLayerUrl("garden");
    expect((await faced.slotDoc("garden", "working"))?.url).toBe(bench);
    expect(await h.read(bench, "Tabs")).toBe("C F G7");
    expect(await h.daemon.get(floorSlotTitle("garden", "working")), "the floor's entry leaves the registry").toBeNull();
    // The personal layer lifted under the face beside it.
    expect(await h.daemon.get(slotBindingKey(PERSONAL_BINDINGS_PREFIX, h.fingerprint, h.group.groupId)), "no binding entry names the face's layer").toBeNull();
    expect((await faced.slotDoc("garden", "personal"))?.url).toBe(ownFaceLayerUrl("garden", "personal"));
    expect(await h.read(ownFaceLayerUrl("garden", "personal"), "$:/StoryList")).toBe("Tabs");
    // V4: a replay moves nothing.
    const again = await faced.liftFloor();
    expect(again.moved).toEqual([]);
    expect(again.finished).toEqual([]);
    expect(await h.read(bench, "Tabs")).toBe("C F G7");
    await h.done();
  });

  test("RED V4b — a phone tags a page in the working layer while the laptop lifts the same page out of the floor again: both stand after the merge, and a field the floor dropped leaves", async () => {
    const h = await house();
    const at = await h.floor.bindings(h.fingerprint, h.trace, "garden");
    const floorDoc = await h.repo.find<LarDoc>(at.workingUrl! as never);
    await floorDoc.change((d) => { d.tiddlers["Page"] = storedLarRecord("Page", { text: "first", caption: "old", rating: "3" }, "test"); });
    const faced = h.faced();
    await faced.liftFloor();
    const bench = await h.repo.find<LarDoc>(ownLayerUrl("garden") as never);
    // THE PHONE, offline: a fresh load of the layer as it stood, and a tag.
    const phone = Automerge.change(Automerge.load<LarDoc>(Automerge.save(bench.doc() as never)), (d) => { setFields(d, "Page", { tags: ["seen"] }); });
    // THE LAPTOP: one more edit lands in the floor copy, and the next pass lifts it.
    await floorDoc.change((d) => { setFields(d, "Page", { text: "second" }); delete (d.tiddlers["Page"] as unknown as { tiddler: Record<string, unknown> }).tiddler["caption"]; });
    await faced.liftFloor();
    expect(await h.read(bench.url, "Page"), "CONTROL: the laptop's lift carried the floor's late words").toBe("second");
    const one = Automerge.save(phone), two = Automerge.save(bench.doc() as never);
    for (const [a, b] of [[one, two], [two, one]]) {
      const met = Automerge.merge(Automerge.load<LarDoc>(a!), Automerge.load<LarDoc>(b!));
      const page = plainRecordOrNull(met.tiddlers["Page"])!.tiddler as Record<string, unknown>;
      expect(page).toMatchObject({ text: "second", tags: ["seen"], rating: "3" });
      expect(page["caption"], "a field the floor dropped leaves the layer too").toBeUndefined();
    }
    await h.done();
  });

  test("RED V5 — a title the face's working layer holds otherwise stays at the floor, named; an absent one moves", async () => {
    const h = await house();
    const at = await h.floor.bindings(h.fingerprint, h.trace, "garden");
    await h.write(at.workingUrl!, "Tabs", "the floor's own");
    await h.write(at.workingUrl!, "Chords", "Am Dm");
    const faced = h.faced();
    const bench = (await faced.slotDoc("garden", "working"))!.url;
    await h.write(bench, "Tabs", "the face's own");
    const lifted = await faced.liftFloor();
    expect(lifted.kept).toEqual([{ slug: "garden", titles: ["Tabs"] }]);
    expect(await h.read(bench, "Tabs"), "the face's entry stands").toBe("the face's own");
    expect(await h.read(bench, "Chords")).toBe("Am Dm");
    expect(await h.read(at.workingUrl!, "Tabs"), "the floor keeps its own").toBe("the floor's own");
    expect(await h.read(at.workingUrl!, "Chords"), "the moved entry left the floor").toBeNull();
    const again = await faced.liftFloor();
    expect(again.moved).toEqual([]);
    expect(again.kept).toEqual([{ slug: "garden", titles: ["Tabs"] }]);
    await h.done();
  });

  test("RED V6 — the daemon wiki's floor memory lifts into the face's own daemon layer, at the address every device of the face computes, once", async () => {
    const h = await house();
    const floorSlot = floorSlotTitle("daemon", "personal");
    const at = (await h.floor.slotDoc("daemon", "personal"))!;
    expect(tiddlerText(await h.daemon.get(floorSlot))).toBe(at.url);
    await h.write(at.url, "Memory", "the veil remembers");
    const faced = h.faced();
    const lifted = await faced.liftFloor();
    expect(lifted.moved).toContain(floorSlot);
    const faceSlot = (await faced.slotDoc("daemon", "personal"))!;
    expect(faceSlot.url).toBe(ownFaceLayerUrl("daemon", "personal"));
    expect(faceSlot.url).not.toBe(at.url);
    expect(await h.read(faceSlot.url, "Memory")).toBe("the veil remembers");
    expect(await h.daemon.get(floorSlot), "the floor's daemon slot entry leaves").toBeNull();
    const again = await faced.liftFloor();
    expect(again.moved).toEqual([]);
    expect(await h.read(faceSlot.url, "Memory")).toBe("the veil remembers");
    await h.done();
  });

  test("RED V8 — a face pinned and not yet seated keeps the floor's slots, so nothing waits on a session; its seat lifts them, once", async () => {
    // leaf-fleet: a joined leaf with no road wears its face pinned until the carried seat grant lands. A slot of the face's
    // own would seal under a session that stands only once the face seats, so its bytes would wait in memory and a reload
    // would lose them (smoke: the daemon working layer read unavailable after the reload).
    const h = await house();
    const pinned = h.pinned();
    const daemonAt = (await pinned.slotDoc("daemon", "personal"))!;
    expect(tiddlerText(await h.daemon.get(floorSlotTitle("daemon", "personal"))), "the daemon wiki keeps the floor's slot").toBe(daemonAt.url);
    expect(daemonAt.url, "and stands no layer of the face").not.toBe(ownFaceLayerUrl("daemon", "personal"));
    const out = await pinned.bindings(h.fingerprint, h.trace, "garden");
    expect(out.workingUrl, "the wiki's working layer stands at the floor").toBe(tiddlerText(await h.daemon.get(floorSlotTitle("garden", "working"))));
    await h.write(daemonAt.url, "Memory", "pinned words");
    await h.write(out.workingUrl!, "Note", "written while pinned");
    const faced = h.faced();
    const lifted = await faced.liftFloor();
    expect(lifted.skipped).toEqual([]);
    const bench = (await faced.slotDoc("garden", "working"))!.url;
    expect(await h.read(bench, "Note"), "the seat lifts the pinned wiki words into the face's working layer").toBe("written while pinned");
    expect(await h.read((await faced.slotDoc("daemon", "personal"))!.url, "Memory")).toBe("pinned words");
    const again = await faced.liftFloor();
    expect(again.moved, "a replay moves nothing").toEqual([]);
    await h.done();
  });

  test("V7 — a seated lift over a floor whose key stays shut skips its floor legs and still lifts the bindings", async () => {
    const h = await house({ floorKey: VESSEL_LOCKED });
    const lifted = await h.faced().liftFloor();
    expect(lifted.moved.filter((t) => t.includes("/floor/"))).toEqual([]);
    await h.done();
  });

  test("RED V8 — a wiki the veil minted: its CANON stays where it stands (same URL), its entry's mark leaves, its seal's release gets named once; draft and personal still resolve", async () => {
    const h = await house();
    // THE VEIL'S MINT (`init-wiki` at the floor): a canon document, its marked catalog entry, and the control entry that files it.
    const canon = await h.repo.create<LarDoc>(emptyLarDoc());
    const key = wikiBagUri("tabs");
    const mark = { "face-reach": "vessel-only", "minted-by": VERIFYING_KEY };
    h.catalogHandle.change((d) => { (d.tiddlers as Record<string, LarTiddlerRecord>)[key] = mutableLarRecord(key, { text: canon.url, kind: "registry", "mirror-root": "wikis/tabs", ...mark }, "test"); });
    await h.daemon.put(mutableLarRecord(floorSlotTitle("tabs", "canon"), { text: canon.url, kind: "registry", ...mark }, "test"), { kind: "lares-verb", requestId: "t" }, { bag: DAEMON_BAG_ID });
    await h.write(canon.url, "Canon Note", "minted at the floor");
    const trace = { wikiDocId: canon.url, libraryBagDocIds: [] as readonly string[] };
    const fingerprint = await computeRecipeFingerprint(trace);
    const atFloor = await h.floor.bindings(fingerprint, trace, "tabs");
    await h.write(atFloor.workingUrl!, "Working Note", "written at the floor");
    expect(catalogEntryHalf(key, h.catalogHandle.doc()!.tiddlers[key] as never), "the setup took: the entry rests on the floor's half").toBe("floor");

    const faced = h.faced();
    const out = await faced.liftFloor();
    expect(out.moved).toContain(floorSlotTitle("tabs", "canon"));
    // THE CANON DID NOT MOVE: the entry names the same URL, the document reads, and the recipe fingerprint stays.
    const entry = h.catalogHandle.doc()!.tiddlers[key]!;
    expect(tiddlerText(entry)).toBe(canon.url);
    expect(await h.read(canon.url, "Canon Note")).toBe("minted at the floor");
    const lifted = (entry as unknown as LarTiddlerRecord).tiddler as Record<string, unknown>;
    expect(String(lifted["face-reach"])).toBe("face");
    expect(lifted["keyhive-doc-id"], "the lift mints no cap: the face's hive answers for its own bags").toBeUndefined();
    // THE ENTRY LIFTS WITH THE SAME URL (`liftFaceCatalogEntries`): it now classes to the face's half.
    expect(catalogEntryHalf(key, entry as never)).toBe("face");
    const faceCatalog = await h.repo.create<LarDoc>(emptyLarDoc());
    expect(await liftFaceCatalogEntries(h.catalogHandle as never, faceCatalog as never)).toContain(key);
    expect(tiddlerText(faceCatalog.doc()!.tiddlers[key]!)).toBe(canon.url);
    // THE SEAL'S RE-FILE GETS NAMED ONCE, after the control entry left.
    expect(await h.daemon.get(floorSlotTitle("tabs", "canon"))).toBeFalsy();
    expect(h.lifted).toEqual([`tabs:${canon.documentId}`]);
    // PERSONAL STILL RESOLVES under the same fingerprint, and the working entries rest in the face's working layer.
    const after = await faced.bindings(await computeRecipeFingerprint({ wikiDocId: tiddlerText(entry)!, libraryBagDocIds: [] }), trace, "tabs");
    expect(after.personalUrl).toMatch(/^automerge:/);
    expect(await h.read(after.workingUrl!, "Working Note")).toBe("written at the floor");
    // A REPLAY RE-FILES NOTHING.
    const again = await faced.liftFloor();
    expect(again.moved).toEqual([]);
    expect(h.lifted).toEqual([`tabs:${canon.documentId}`]);
    await h.done();
  });
  test("RED F1 — a keyed floor names a wiki's PERSONAL document in its own registry, announced before its entry; the daemon's binding entries never name it", async () => {
    const h = await house({ state: null });
    const out = await h.floor.bindings(h.fingerprint, h.trace, "garden");
    for (const kind of ["personal"] as const) {
      const url = out.personalUrl;
      const entry = await h.daemon.get(floorSlotTitle("garden", kind));
      expect(tiddlerText(entry), `the floor registry names the ${kind} document`).toBe(url);
      expect(entry?.tiddler["face-reach"]).toBe("vessel-only");
      expect(entry?.tiddler["minted-by"]).toBe(VERIFYING_KEY);
      expect(h.order, `the ${kind} document announces as the floor's own`).toContain(`announce:garden:${kind}:${url.replace(/^automerge:/, "")}`);
    }
    expect((await h.daemon.listVisible()).filter((t) => t.startsWith(`${PERSONAL_BINDINGS_PREFIX}/`)), "no vessel-only binding entry stands").toEqual([]);
    const again = await h.floor.bindings(h.fingerprint, h.trace, "garden");
    expect(again.personalUrl, "one floor document").toBe(out.personalUrl);
    expect((await h.floor.slotDoc("garden", "personal", { mint: false }))?.url).toBe(out.personalUrl);
    await h.done();
  });

  test("RED F2 — the seat's landing lifts the floor's personal entry under the face, once; entries another face's pinned label minted stand apart", async () => {
    const h = await house();
    const at = await h.floor.bindings(h.fingerprint, h.trace, "garden");
    await h.write(at.personalUrl, "Kept Song", "Am Dm");
    await h.write(at.personalUrl, "$:/StoryList", "Draft Song");
    const faced = h.faced();
    const lifted = await faced.liftFloor();
    expect(lifted.moved).toEqual(expect.arrayContaining([floorSlotTitle("garden", "personal")]));
    expect(await h.daemon.get(floorSlotTitle("garden", "personal")), "the floor's entry leaves").toBeNull();
    const under = await faced.bindings(h.fingerprint, h.trace, "garden");
    expect(under.personalUrl).not.toBe(at.personalUrl);
    expect(await h.read(under.personalUrl, "Kept Song")).toBe("Am Dm");
    expect(await h.read(under.personalUrl, "$:/StoryList")).toBe("Draft Song");
    expect((await faced.slotDoc("garden", "personal", { mint: false }))?.reach).toBe("face");
    expect((await faced.liftFloor()).moved, "a replay moves nothing").toEqual([]);
    // A SECOND FACE, pinned on this browser and not yet seated, stands floor entries under its own label. The first face's
    // lift never carries them: they wait for their own face's seat.
    const OTHER = "cd".repeat(32);
    const other = makeSlotDocResolver({ repo: h.repo, daemonStore: h.daemon, ...(h.control ? { state: h.control } : {}), floor: floorRegistryOf(h.daemon, () => null),
      catalog: makeCatalogAccessor(h.repo, h.catalogHandle.url), mintedByHex: () => OTHER, personaGroupId: "ef".repeat(16), faceSeated: async () => false });
    const theirs = await other.bindings(h.fingerprint, h.trace, "garden");
    await h.write(theirs.personalUrl, "Their Words", "E7");
    expect((await faced.liftFloor()).moved, "the first face lifts nothing of the second's").toEqual([]);
    expect(tiddlerText(await h.daemon.get(floorSlotTitle("garden", "personal"))), "the second face's floor entry stands").toBe(theirs.personalUrl);
    expect(await h.read(under.personalUrl, "Their Words"), "and its words never reach the first face's layer").toBeNull();
    await h.done();
  });

  test("RED: a shared wiki whose right to read still travels keeps its own floor words and holds no other wiki's; the next pass after it lands lifts them", async () => {
    const h = await house();
    const pinned = h.pinned(), garden = (await pinned.bindings(h.fingerprint, h.trace, "garden")).workingUrl!, orchard = (await pinned.slotDoc("orchard", "working"))!.url;
    await h.write(garden, "Note", "mine, for her garden");
    await h.write(orchard, "Pear", "ripe");
    const own = ownLayer();
    let landed = false;
    const faced = h.faced("stand-one", async (slug) => { if (slug === "garden" && !landed) throw new WorkingLayerRefusal("not-here-yet", "on its way"); return own(slug); });
    const first = await faced.liftFloor();
    expect(await h.read((await faced.slotDoc("orchard", "working"))!.url, "Pear")).toBe("ripe");
    expect(first.skipped).toEqual([floorSlotTitle("garden", "working")]);
    expect(first.unshared, "the lift says a share wakes it").toEqual(first.skipped);
    expect(first.skippedDocs, "no document's arrival wakes it, so none gets named").toEqual([]);
    expect(await h.read(garden, "Note"), "the floor keeps the words").toBe("mine, for her garden");
    landed = true;
    expect(await faced.liftFloor()).toMatchObject({ skipped: [] });
    expect(await h.read((await faced.slotDoc("garden", "working"))!.url, "Note")).toBe("mine, for her garden");
    await h.done();
  });

  test("a floor document that never arrives holds the lift alone: the seated face's slot answers its own computed layer meanwhile, and the floor's entry stays named", async () => {
    const h = await house({ floorKey: VESSEL_LOCKED });   // no floor key: the faceless layers rest under the floor's binding entries
    const at = await h.floor.slotDoc("garden", "personal");
    const find = h.repo.find.bind(h.repo);
    let asked!: () => void;
    const reached = new Promise<void>((r) => { asked = r; });
    h.repo.find = ((url: string, ...rest: unknown[]) => url === at!.url ? (asked(), new Promise(() => {})) : (find as (...a: unknown[]) => unknown)(url, ...rest)) as never;
    const faced = h.faced();
    await faced.bindings(h.fingerprint, h.trace, "garden");   // the mount names the wiki of this canon
    void faced.liftFloor();
    await reached;
    expect((await faced.slotDoc("garden", "personal"))?.url).toBe(ownFaceLayerUrl("garden", "personal"));
    expect(tiddlerText(await h.daemon.get(slotBindingKey(PERSONAL_BINDINGS_PREFIX, h.fingerprint))), "the floor's words stay named until the lift carries them").toBe(at!.url);
    await h.done();
  });

  test("a floor binding whose wiki neither a mount nor the catalog names stays at the floor, named, and the pass says so", async () => {
    const h = await house({ floorKey: VESSEL_LOCKED });
    const at = await h.floor.slotDoc("garden", "personal");
    await h.write(at!.url, "$:/StoryList", "Draft Song");
    await h.catalogHandle.change((d) => { delete (d.tiddlers as Record<string, unknown>)[wikiBagUri("garden")]; });
    const out = await h.faced().liftFloor();
    const floorKey = slotBindingKey(PERSONAL_BINDINGS_PREFIX, h.fingerprint);
    expect(out.moved).toEqual([]);
    expect(out.skipped).toContain(floorKey);
    expect(tiddlerText(await h.daemon.get(floorKey))).toBe(at!.url);
    expect(await h.read(at!.url, "$:/StoryList")).toBe("Draft Song");
    await h.done();
  });

  const LEGS = [["the binding leg", VESSEL_LOCKED, "personal"], ["the floor-registry leg", null, "personal"]] as const;
  /** A house whose floor holds `Song`. Each `stand` answers a resolver as one life of the vessel holds it. */
  const floorHouse = async (floorKey: FloorKeyRefusal | null, kind: "personal") => {
    const h = await house({ floorKey });
    const at = (await h.floor.slotDoc("garden", kind))!.url;
    await h.write(at, "Song", "early");
    const faced = h.faced(), later = h.faced("stand-two"), handle = await h.repo.find<LarDoc>(at as never);
    const deletes: string[] = [], del = h.repo.delete.bind(h.repo);
    h.repo.delete = ((url: string) => { deletes.push(url); return del(url as never); }) as never;
    const drop = (title: string) => { handle.change((d) => { delete d.tiddlers[title]; }); };
    /** Write at the floor as each flush of another document ends: a word that lands between a copy and the next look. */
    const onFlush = (late: (n: number) => Promise<void> | void) => {
      const flush = h.repo.flush.bind(h.repo); let n = 0;
      h.repo.flush = (async (ids?: string[]) => { await flush(ids as never); if (!ids?.includes(handle.documentId)) await late(n++); }) as never;
      return () => { h.repo.flush = flush; };
    };
    const entry = async () => (await h.daemon.entries()).find((e) => e.title.startsWith(FLOOR_LIFTED_ROOT))?.record.tiddler as Record<string, string> | undefined;
    return { h, at, faced, later, handle, deletes, drop, onFlush, entry, face: async () => (await faced.slotDoc("garden", kind))!.url,
      says: async (...titles: string[]) => { const url = (await faced.slotDoc("garden", kind))!.url; return Promise.all(titles.map((t) => h.read(url, t))); } };
  };

  test.each(LEGS)("RED — %s: words that land during the lift and after it reach the face; the stand that lifted burns nothing, the next one burns", async (_leg, floorKey, kind) => {
    const f = await floorHouse(floorKey, kind);
    await f.h.write(f.at, "Scrap", "torn");
    const still = f.onFlush(async (n) => { if (n > 0) return; await f.h.write(f.at, "During", "words"); await f.h.write(f.at, "Song", "edited"); f.drop("Scrap"); });
    const first = await f.faced.liftFloor();
    still();
    expect([first.moved.length, first.finished, first.skipped, first.kept ?? []]).toEqual([1, [], [], []]);
    expect(await f.says("Song", "During", "Scrap")).toEqual(["edited", "words", null]);
    expect(first.waiting.map((w) => w.url), "the old document waits, named").toEqual([f.at]);
    // An island that has not moved yet writes after the lift.
    const word = lateWords(f.h.repo as never, first.waiting[0]!);
    await f.h.write(f.at, "After", "words"); await f.h.write(f.at, "Song", "edited again");
    await word;
    const second = await f.faced.liftFloor();
    expect([second.moved, second.finished, second.skipped]).toEqual([[], [], []]);
    expect(await f.says("Song", "After")).toEqual(["edited again", "words"]);
    expect(f.deletes, "the stand that carried burns nothing").toEqual([]);
    // The stand ended with one more word at rest.
    await f.h.write(f.at, "Last", "word");
    const next = await f.later.liftFloor();
    expect([next.finished.length, next.waiting]).toEqual([1, []]);
    expect(await f.says("Last")).toEqual(["word"]);
    expect(f.deletes).toEqual([f.at]);
    expect(await f.entry(), "its name leaves with it").toBeUndefined();
    expect((await f.later.liftFloor()).finished, "a replay burns nothing").toEqual([]);
    await f.h.done();
  });

  test.each(LEGS)("RED — %s: words without end leave the pass, which keeps what it carried; a later one ends", async (_leg, floorKey, kind) => {
    const f = await floorHouse(floorKey, kind);
    await f.faced.liftFloor();
    await f.h.write(f.at, "Song", "line");
    const still = f.onFlush((n) => f.h.write(f.at, "Song", `line ${n}`));
    const first = await f.later.liftFloor();
    expect(first.skippedDocs).toEqual([{ url: f.at, waits: "rest" }]);
    expect(f.deletes).toEqual([]);
    still();
    const second = await f.later.liftFloor();
    expect([second.skipped, second.kept ?? [], second.finished.length]).toEqual([[], [], 1]);
    expect((await f.says("Song"))[0]).toMatch(/^line \d+$/);
    await f.h.done();
  });

  test.each(LEGS)("RED — %s: a title both sides changed stays at the floor, named; a failed read deletes nothing, and once both read alike it burns", async (_leg, floorKey, kind) => {
    const f = await floorHouse(floorKey, kind);
    await f.faced.liftFloor();
    await f.h.write(await f.face(), "Song", "the face's"); await f.h.write(f.at, "Song", "the floor's");
    for (const stand of [f.faced, f.later, f.h.faced("stand-three")]) expect((await stand.liftFloor()).kept?.map((k) => k.titles)).toEqual([["Song"]]);
    expect(await f.says("Song")).toEqual(["the face's"]);
    expect(await f.h.read(f.at, "Song")).toBe("the floor's");
    const find = f.h.repo.find.bind(f.h.repo);
    f.h.repo.find = (async (url: string) => { if (url === f.at) throw new Error("unavailable"); return find(url as never); }) as never;
    const dark = await f.later.liftFloor();
    expect(dark.skippedDocs).toEqual([{ url: f.at, waits: "arrival" }]);
    expect(f.deletes, "a document no read answered deletes nothing").toEqual([]);
    expect((await f.entry())?.["text"], "and keeps its name").toBe(f.at);
    f.h.repo.find = find as never;
    await f.h.write(f.at, "Song", "the face's");
    expect((await f.later.liftFloor()).finished).toHaveLength(1);
    expect(f.deletes).toEqual([f.at]);
    await f.h.done();
  });

  test.each(LEGS)("RED — %s: a burn that fell before its entry left settles with no second delete", async (_leg, floorKey, kind) => {
    const f = await floorHouse(floorKey, kind);
    await f.faced.liftFloor();
    const remove = f.h.daemon.removeInBag.bind(f.h.daemon);
    f.h.daemon.removeInBag = (async () => { throw new Error("the disk faulted"); }) as never;
    await expect(f.later.liftFloor()).rejects.toThrow(/the disk faulted/);
    f.h.daemon.removeInBag = remove as never;
    expect(f.deletes).toEqual([f.at]);
    expect((await f.h.faced("stand-three").liftFloor()).finished).toHaveLength(1);
    expect(f.deletes, "nothing deletes twice").toEqual([f.at]);
    expect(await f.entry()).toBeUndefined();
    await f.h.done();
  });

  test.each(LEGS)("RED — %s: a lift that fell before the floor's name left mints no second document, and its old one waits a stand more", async (_leg, floorKey, kind) => {
    const f = await floorHouse(floorKey, kind);
    // Everything lands but the floor's own name for the document: what a fall just before that act leaves.
    const before = floorKey === null ? await f.h.daemon.get(floorSlotTitle("garden", kind)) : await f.h.daemon.get(slotBindingKey(PERSONAL_BINDINGS_PREFIX, f.h.fingerprint));
    await f.faced.liftFloor();
    const url = await f.face();
    await f.h.daemon.put(before!, { kind: "lares-verb", requestId: "t" }, { bag: DAEMON_BAG_ID });
    // A stand that finds the name standing may have mounted the document by it.
    const next = await f.later.liftFloor();
    expect([next.finished, f.deletes]).toEqual([[], []]);
    expect(await f.face(), "the same document answers").toBe(url);
    expect((await f.h.faced("stand-three").liftFloor()).finished).toHaveLength(1);
    await f.h.done();
  });

  test("RED — while the old document waits, a faceless stand mints its own floor document and a second face lifts nothing of the first's", async () => {
    const f = await floorHouse(null, "personal");
    await f.faced.liftFloor();
    const group = { groupId: `0x${"6b".repeat(32)}` };
    const second = makeSlotDocResolver({ repo: f.h.repo, daemonStore: f.h.daemon, ...(f.h.control ? { state: f.h.control } : {}), floor: floorRegistryOf(f.h.daemon, () => null), stand: "stand-two",
      catalog: makeCatalogAccessor(f.h.repo, f.h.catalogHandle.url), mintedByHex: () => VERIFYING_KEY, personaGroupId: group.groupId, faceSeated: async () => true, faceLayer: ownFaceLayer(9), workingLayerDoc: (url: string) => materializeSharedLarDoc(f.h.repo, url as never, "board:working-layer") });
    const out = await second.liftFloor();
    expect([out.moved, out.finished, out.waiting]).toEqual([[], [], []]);
    expect(f.deletes).toEqual([]);
    const fresh = (await f.h.floor.slotDoc("garden", "personal"))!.url;
    expect(fresh).not.toBe(f.at);
    expect(await f.h.read(fresh, "Song")).toBeNull();
    await f.h.done();
  });

  test.each(LEGS)("RED — %s: no word lands between the last look and the burn: each reaches the face, or comes after the burn", async (_leg, floorKey, kind) => {
    const outcomes: string[] = [];
    for (let k = 0; k < 6; k++) {   // one word, a microtask behind the k-th look of the stand that burns
      const f = await floorHouse(floorKey, kind);
      await f.faced.liftFloor();
      const { handle } = f, read = handle.doc.bind(handle), find = f.h.repo.find.bind(f.h.repo);
      let looks = 0, outcome = "unsaid";
      handle.doc = (() => {
        const now = read();
        if (looks++ === k) queueMicrotask(() => { outcome = handle.isDeleted() ? "after the burn" : "landed"; if (outcome === "landed") handle.change((d) => { d.tiddlers["Word"] = mutableLarRecord("Word", { text: "said" }, "test"); }); });
        return now;
      }) as never;
      f.h.repo.find = (async (url: string) => url === f.at ? handle : find(url as never)) as never;
      await f.later.liftFloor();
      outcomes.push(outcome === "landed" ? (await f.says("Word"))[0] === "said" ? "carried" : "LOST" : outcome);
      await f.h.done();
    }
    expect(outcomes).toContain("carried");
    expect(outcomes).toContain("after the burn");
    expect(outcomes).not.toContain("LOST");
  });
});
