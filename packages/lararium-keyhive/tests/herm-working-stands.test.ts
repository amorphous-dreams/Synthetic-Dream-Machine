/**
 * herm-working — THE HERM'S REALM STANDS ITS WORKING LAYER.
 *
 * Operator, 2026-12-02: "The herm has a realm, so it should have a working layer." The daemon wiki's working layer
 * (`wikis/daemon/working`) stands on the vessel's own grant, whatever realm seats the worn face: a device slot the vessel
 * names before its first byte, mirrored under the face root, laid back from disk after a re-found. The herm wiki (the work
 * floor's judge, `HERM_WIKI_SLUG`) takes the same road at the place: its working layer (`wikis/herm/working`) rests in the
 * place's own floor document (`floor/slot/herm/working`), named to the vessel's sealed map before its first byte, and stands
 * under every face and under none. No realm seat gates it, no face's personal layer stands in for it, and no seat's lift
 * carries it off the place. Its mirror rides the realm's working layer grant (`realms/<pet name>/wikis/herm`, keyed on the bag);
 * a re-found re-mints the floor document and the seed lays that folder back, since the herm's write layer reads `working`.
 *
 *   H1 — a seated face no realm seats for the herm still stands the herm's working layer: the place's floor document,
 *        stood by the vessel; the face writes it (`writeSlot` reads `working`, never `personal`)
 *   H2 — a face that could found a working layer founds none for the herm: the ledger stays empty, one working per place
 *   H3 — a seat's lift leaves the herm's working layer at the place
 *   H4 — a floor whose key stays shut still stands the herm's working layer: the herm wakes without a key, and every other
 *        wiki's floor layer waits for the unlock
 *   H5 — THE HERM'S WIKI PERSISTS (F4): a herm derives no floor key (`floor-unkeyed`) and still stands the herm wiki's
 *        working layer, the composition's writable top; it rests clear in the vessel replica (the one clear class sprites
 *        write); every other floor entry still refuses `floor-unkeyed`
 *   H8 — THE CROSSROADS STAND BESIDE IT (operator ruling 2026-12-24): the working layer reads the Nexus document the catalog names,
 *        one for every face, for none, and under a shut or absent floor key; the floor registry names none (a floor entry would
 *        cut the pages off from the Nexus), and a vessel whose catalog names no Nexus stands none
 *   H9 — the herm's draft and personal layers rest beside it at the place, at addresses the place's key derives
 *   H7 — a face that brings its own daemon document mounts the place's layer and mints none of its own
 */
import { memoryRepo } from "./memory-repo.js";
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { computeRecipeFingerprint, wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { didFromVerifyingKey } from "@lararium/mesh/lar-did";
import { emptyLarDoc, mutableLarRecord, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { floorSlotTitle } from "@lararium/mesh/device-daemon-docs";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { standHermLayers } from "@lararium/mesh/herm-layers";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { ledgerWorkingLayers } from "@lararium/mesh/working-layer";
import { VESSEL_LOCKED } from "@lararium/mesh/answer-home";
import { floorRegistryOf, FLOOR_UNKEYED, type FloorKeyRefusal } from "@lararium/mesh/floor-registry";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { MemoryTiddlerStore, makeCatalogAccessor } from "@lararium/tw5";
import { KeyhiveProvider } from "../src/keyhive-provider.js";
import { makeSlotDocResolver } from "../src/slot-doc-resolver.js";
import { makeFaceBagDoor } from "../src/face-bag-door.js";
import { watchWikiSeats } from "../src/wiki-seat-watch.js";
import { faceWorkingLayerRealm } from "../src/working-layer-realm.js";

const noopStore = { put: async () => {}, list: async () => [] };
const VERIFYING_KEY = "cd".repeat(32);
const DID = didFromVerifyingKey(VERIFYING_KEY);
/** The herm wiki's slug, the work floor's judge (`HERM_WIKI_SLUG`). */
const HERM = "herm";

async function house(opts: { floorKey?: FloorKeyRefusal | null; realmSeats?: boolean } = {}) {
  const kh = new KeyhiveProvider();
  await kh.init({ seed: new Uint8Array(32).fill(7), eventStore: noopStore });
  const group = await kh.createGroup();
  const repo = memoryRepo();
  const catalogHandle = await repo.create<LarDoc>(emptyLarDoc());
  const wikiHandle = await repo.create<LarDoc>(emptyLarDoc());
  await catalogHandle.change((d) => { (d.tiddlers as Record<string, LarTiddlerRecord>)[wikiBagUri(HERM)] = mutableLarRecord(wikiBagUri(HERM), { text: wikiHandle.url, kind: "registry" }, "test"); });
  const place = await repo.create<LarDoc>(emptyLarDoc());
  const placeStore = new AutomergeDocStore(place, DAEMON_BAG_ID);
  const daemon = new CompositeStore();
  daemon.addLayer({ bagId: DAEMON_BAG_ID, store: placeStore, writable: true });
  placeStore.markSyncComplete();
  // The vessel alone makes the herm's layers, ahead of every island.
  const stood = await standHermLayers(repo, place, VERIFYING_KEY);
  const floor = floorRegistryOf(daemon, () => opts.floorKey ?? null);
  const d = { tiddlers: {} } as LarDoc;
  const ledger = { doc: () => d, change: (fn: (d: LarDoc) => void) => fn(d) };
  // `realmSeats: false` reads as another face of the vessel holding the herm's realm: no realm answers this face.
  const workingLayerRealm = (slug: string, mint: boolean): Promise<string | null> =>
    opts.realmSeats === false ? Promise.resolve(null) : faceWorkingLayerRealm(kh, ledger, slug, group.groupId, mint);
  const order: string[] = [];
  const base = {
    repo, daemonStore: daemon, floor, keyhive: kh, deviceScoped: (slug: string) => slug === "daemon",
    catalog: makeCatalogAccessor(repo, catalogHandle.url), vesselDid: () => DID, mintedByHex: () => VERIFYING_KEY,
    announceFloor: (slug: string, kind: string, documentId: string) => { order.push(`floor:${slug}:${kind}:${documentId}`); },
  };
  const facedArgs = {
    ...base, personaGroupId: group.groupId, faceSeated: async () => true,
    faceDoor: makeFaceBagDoor({ face: kh, groupId: group.groupId }) as never, workingLayerRealm,
    workingLayerFounds: async () => opts.realmSeats !== false, workingLayerWrites: async () => opts.realmSeats !== false,
    announceWorking: (slug: string, url: string) => { order.push(`bench:${slug}:${url}`); },
    workingLayerDoc: (url: string) => materializeSharedLarDoc(repo, url as never, "board:working-layer"),
  };
  const faced = makeSlotDocResolver(facedArgs);
  const faceless = makeSlotDocResolver({ ...base, faceSeated: async () => false });
  const trace = { wikiDocId: wikiHandle.url, libraryBagDocIds: [] as readonly string[] };
  const fingerprint = await computeRecipeFingerprint(trace);
  const done = async () => { await kh.dispose(); await repo.shutdown(); };
  return { stood, base, facedArgs, catalogUrl: catalogHandle.url, repo, daemon, ledger, faced, faceless, trace, fingerprint, order, done };
}

describe("★ the herm's realm stands its working layer at the place, as the daemon face stands its own ★", () => {
  test("RED H1 — a seated face no realm seats for the herm mounts the place's herm working layer and writes it", async () => {
    const h = await house({ realmSeats: false });
    const out = await h.faced.bindings(h.fingerprint, h.trace, HERM);
    expect(out.workingUrl, "the herm stands its working layer under a face no realm seats").toMatch(/^automerge:/);
    expect(out.writeSlot, "the herm's saves land in its working layer, never a face's personal layer").toBeUndefined();
    const entry = await h.daemon.get(floorSlotTitle(HERM, "working"));
    expect(tiddlerText(entry), "the place's floor registry names the herm's working document").toBe(out.workingUrl);
    expect(await h.faced.writeSlot(HERM)).toBe("working");
    expect((await h.faced.slotDoc(HERM, "working", { mint: false }))?.url, "a read answers the same document").toBe(out.workingUrl);
    expect((await h.faceless.bindings(h.fingerprint, h.trace, HERM)).workingUrl, "the faceless floor mounts the same one").toBe(out.workingUrl);
    await h.done();
  });

  test("RED H2 — a face that could found a working layer founds none for the herm: one working layer per place", async () => {
    const h = await house();
    const out = await h.faced.bindings(h.fingerprint, h.trace, HERM);
    expect(tiddlerText(await h.daemon.get(floorSlotTitle(HERM, "working")))).toBe(out.workingUrl);
    expect(ledgerWorkingLayers(h.ledger.doc()), "the herm's working layer founds no realm working layer").toEqual([]);
    expect(h.order.filter((o) => o.startsWith("bench:")), "no working layer names itself").toEqual([]);
    // CONTROL: any other wiki still rests its working layer in its realm.
    await h.faced.slotDoc("garden", "working");
    expect(ledgerWorkingLayers(h.ledger.doc()).map((b) => b.slug)).toEqual(["garden"]);
    await h.done();
  });

  test("RED H3 — a seat's lift leaves the herm's working layer at the place", async () => {
    const h = await house();
    const at = await h.faceless.bindings(h.fingerprint, h.trace, HERM);
    const lifted = await h.faced.liftFloor();
    expect(lifted.moved).not.toContain(floorSlotTitle(HERM, "working"));
    expect(tiddlerText(await h.daemon.get(floorSlotTitle(HERM, "working"))), "the floor entry stays").toBe(at.workingUrl);
    expect((await h.faced.bindings(h.fingerprint, h.trace, HERM)).workingUrl).toBe(at.workingUrl);
    expect(ledgerWorkingLayers(h.ledger.doc())).toEqual([]);
    await h.done();
  });

  test("H9 — the draft and the personal layer stand at the place too: one of each under every face, at the documents the vessel stood, and no lift carries them", async () => {
    const h = await house();
    const at = await h.faceless.bindings(h.fingerprint, h.trace, HERM);
    expect(at).toEqual({ workingUrl: h.stood.workingUrl, draftUrl: h.stood.draftUrl, personalUrl: h.stood.personalUrl });
    expect((await h.faced.liftFloor()).moved).toEqual([]);
    expect(await h.faced.bindings(h.fingerprint, h.trace, HERM)).toEqual(at);
    expect((await h.faced.draft(HERM)).url).toBe(at.draftUrl);
    // CONTROL: any other wiki's draft belongs to the face.
    expect((await h.faced.bindings(h.fingerprint, h.trace, "garden").catch(() => null))?.draftUrl).not.toBe(at.draftUrl);
    await h.done();
  });

  test("H4 — a shut floor still stands the herm's working layer, and keeps every other wiki's shut", async () => {
    const h = await house({ floorKey: VESSEL_LOCKED });
    const at = await h.faceless.slotDoc(HERM, "working");
    expect(at?.url).toBeTruthy();
    expect(await h.faceless.writeSlot(HERM)).toBe("working");
    expect((await h.faceless.bindings(h.fingerprint, h.trace, "garden")).workingUrl).toBeNull();
    expect(ledgerWorkingLayers(h.ledger.doc()), "no realm founds for the herm").toEqual([]);
    await h.done();
  });

  test("RED H5 — a herm (floor-unkeyed) stands the herm wiki's working layer and writes it; every other floor entry still refuses", async () => {
    const h = await house({ floorKey: FLOOR_UNKEYED });
    const at = await h.faceless.bindings(h.fingerprint, h.trace, HERM);
    expect(at.workingUrl, "the herm composition's writable top stands").not.toBeNull();
    expect(await h.faceless.writeSlot(HERM)).toBe("working");
    expect(tiddlerText(await h.daemon.get(floorSlotTitle(HERM, "working"))), "the entry names the clear document").toBe(at.workingUrl);
    // a second stand reads the same document: it persists, never re-minted
    expect((await h.faceless.bindings(h.fingerprint, h.trace, HERM)).workingUrl).toBe(at.workingUrl);
    // CONTROL: every other wiki's floor slot still refuses on a herm
    expect((await h.faceless.bindings(h.fingerprint, h.trace, "garden")).workingUrl).toBeNull();
    expect(await h.daemon.get(floorSlotTitle("garden", "working"))).toBeNull();
    await h.done();
  });

  test("H7 — a face with its own daemon document mounts the place's herm layer and mints none", async () => {
    const h = await house();
    const place = (await h.faceless.bindings(h.fingerprint, h.trace, HERM)).workingUrl!;
    const own = new CompositeStore();
    own.addLayer({ bagId: DAEMON_BAG_ID, store: new MemoryTiddlerStore(DAEMON_BAG_ID), writable: true });
    const out = await makeSlotDocResolver({ ...h.facedArgs, daemonStore: own }).bindings(h.fingerprint, h.trace, HERM);
    expect(out.workingUrl, "every face mounts the one shared layer").toBe(place);
    expect(await own.get(floorSlotTitle(HERM, "working")), "the face's own document names no herm layer").toBeNull();
    await h.done();
  });

  test("H8 — every face, no face, and a floor without its key open the one crossroads document the catalog names", async () => {
    const SLUG = "crossroads", nexus = "automerge:2akvofn6L1o4RMUEMQi7qzwRjKWZ";
    for (const floorKey of [null, VESSEL_LOCKED, FLOOR_UNKEYED] as const) {
      const h = await house({ floorKey });
      expect((await h.faceless.bindings(h.fingerprint, h.trace, SLUG)).workingUrl, "no Nexus named, no pages").toBeNull();
      expect(await h.faceless.writeSlot(SLUG)).toBeNull();
      const handle = await h.repo.find<LarDoc>(h.catalogUrl);
      await handle.change((d) => { (d.tiddlers as Record<string, LarTiddlerRecord>)[wikiBagUri(SLUG)] = mutableLarRecord(wikiBagUri(SLUG), { text: nexus, kind: "registry" }, "test"); });
      for (const hand of [h.faced, h.faceless]) {
        expect((await hand.bindings(h.fingerprint, h.trace, SLUG)).workingUrl).toBe(nexus);
        expect((await hand.slotDoc(SLUG, "working", { mint: false }))?.url).toBe(nexus);
        expect(await hand.writeSlot(SLUG)).toBe("working");
      }
      expect(await h.daemon.get(floorSlotTitle(SLUG, "working")), "the floor registry names none").toBeNull();
      expect(ledgerWorkingLayers(h.ledger.doc()), "no realm founds for the crossroads").toEqual([]);
      await h.done();
    }
  });

  for (const [floor, floorKey] of [["a floor whose key stands", null], ["a relay that derives no floor key", FLOOR_UNKEYED]] as const) {
    test(`H6 — no worn face reads as a steady state (${floor}): a read mints nothing, and no hive event names the opened herm as moved`, async () => {
      const h = await house({ floorKey });
      const entries = async () => (await h.daemon.storeForBag(DAEMON_BAG_ID)!.listVisible()).sort();
      const before = await entries();
      expect(await h.faceless.bindings(h.fingerprint, h.trace, HERM, { mint: false })).toEqual({ personalUrl: h.stood.personalUrl, draftUrl: h.stood.draftUrl, workingUrl: h.stood.workingUrl });
      expect(await entries()).toEqual(before);
      const posts: string[] = [];
      const watch = watchWikiSeats({ read: (slug) => h.faceless.bindings(h.fingerprint, h.trace, slug, { mint: false }), post: (slugs) => { posts.push(...slugs); } });
      const opened = await watch.answer(HERM, () => h.faceless.bindings(h.fingerprint, h.trace, HERM, { mint: true }));
      expect(opened.workingUrl).toMatch(/^automerge:/);
      // A face lights above the place and founds, writes and leaves: each act raises its event, and the herm's own reading holds.
      await h.faced.slotDoc("garden", "working");
      await h.faced.bindings(h.fingerprint, h.trace, HERM);
      watch.moved();
      await watch.settled();
      expect(posts, "the herm's spec holds").toEqual([]);
      await h.done();
    });
  }
});
