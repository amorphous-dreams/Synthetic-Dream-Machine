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
 *        announced as the vessel's own; the face writes it (`writeSlot` reads `working`, never `personal`)
 *   H2 — a face that could found a working layer founds none for the herm: the ledger stays empty, one working per place
 *   H3 — a seat's lift leaves the herm's working layer at the place
 *   H4 — a floor whose key stays shut stands no herm working layer, and a mint refuses by name with its cure
 *   H5 — THE HERM'S WIKI PERSISTS (F4): a herm derives no floor key (`floor-unkeyed`) and still stands the herm wiki's
 *        working layer, the composition's writable top; it rests clear in the vessel replica (the one clear class sprites
 *        write); every other floor entry still refuses `floor-unkeyed`
 *   H7 — a face that brings its own daemon document names the place's layer, and a layer it once named alone lays its words
 *        beside the place's: nothing overwrites, nothing burns, and it lays once
 */
import { describe, test, expect } from "vitest";
import { makeIslandRepo } from "@lararium/mesh/island-repo-door";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { computeRecipeFingerprint, wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { didFromVerifyingKey } from "@lararium/mesh/lar-did";
import { emptyLarDoc, mutableLarRecord, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { floorSlotTitle } from "@lararium/mesh/device-daemon-docs";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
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
  const repo = makeIslandRepo({ syncPort: new MessageChannel().port1 });
  const catalogHandle = repo.create<LarDoc>(emptyLarDoc());
  const wikiHandle = repo.create<LarDoc>(emptyLarDoc());
  catalogHandle.change((d) => { (d.tiddlers as Record<string, LarTiddlerRecord>)[wikiBagUri(HERM)] = mutableLarRecord(wikiBagUri(HERM), { text: wikiHandle.url, kind: "registry" }, "test"); });
  const daemon = new CompositeStore();
  daemon.addLayer({ bagId: DAEMON_BAG_ID, store: new MemoryTiddlerStore(DAEMON_BAG_ID), writable: true });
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
  const faced = makeSlotDocResolver({
    ...base, personaGroupId: group.groupId, faceSeated: async () => true,
    faceDoor: makeFaceBagDoor({ face: kh, groupId: group.groupId }) as never, workingLayerRealm,
    workingLayerFounds: async () => opts.realmSeats !== false, workingLayerWrites: async () => opts.realmSeats !== false,
    announceWorking: (slug: string, url: string) => { order.push(`bench:${slug}:${url}`); },
    workingLayerDoc: (url: string) => materializeSharedLarDoc(repo, url as never, "board:working-layer"),
  });
  const faceless = makeSlotDocResolver({ ...base, faceSeated: async () => false });
  const trace = { wikiDocId: wikiHandle.url, libraryBagDocIds: [] as readonly string[] };
  const fingerprint = await computeRecipeFingerprint(trace);
  const done = async () => { await kh.dispose(); await repo.shutdown(); };
  return { base, repo, daemon, ledger, faced, faceless, trace, fingerprint, order, done };
}

describe("★ the herm's realm stands its working layer at the place, as the daemon face stands its own ★", () => {
  test("RED H1 — a seated face no realm seats for the herm mounts the place's herm working layer and writes it", async () => {
    const h = await house({ realmSeats: false });
    const out = await h.faced.bindings(h.fingerprint, h.trace, HERM);
    expect(out.workingUrl, "the herm stands its working layer under a face no realm seats").toMatch(/^automerge:/);
    expect(out.writeSlot, "the herm's saves land in its working layer, never a face's personal layer").toBeUndefined();
    const entry = await h.daemon.get(floorSlotTitle(HERM, "working"));
    expect(tiddlerText(entry), "the place's floor registry names the herm's working document").toBe(out.workingUrl);
    expect(h.order, "named to the vessel's sealed map as the vessel's own, before its first byte")
      .toContain(`floor:${HERM}:working:${out.workingUrl!.replace(/^automerge:/, "")}`);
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

  test("RED H4 — a shut floor stands no herm working layer; a mint refuses by name and names the cure", async () => {
    const h = await house({ floorKey: VESSEL_LOCKED });
    expect((await h.faced.bindings(h.fingerprint, h.trace, HERM)).workingUrl).toBeNull();
    expect(await h.faced.writeSlot(HERM)).toBeNull();
    await expect(h.faced.slotDoc(HERM, "working")).rejects.toMatchObject({ name: "WorkingSlotRefusal", reason: "herm-floor-shut" });
    await expect(h.faced.slotDoc(HERM, "working")).rejects.toThrow(/lares wear/);
    expect(ledgerWorkingLayers(h.ledger.doc()), "a shut floor founds no working layer in its stead").toEqual([]);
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

  test("H7 — a second face with its own daemon document mounts the place's herm layer, and its old copy's words join once", async () => {
    const h = await house(), title = floorSlotTitle(HERM, "working");
    const own = () => { const store = new CompositeStore(); store.addLayer({ bagId: DAEMON_BAG_ID, store: new MemoryTiddlerStore(DAEMON_BAG_ID), writable: true }); return store; };
    const face = (daemonStore: CompositeStore) => makeSlotDocResolver({ ...h.base, daemonStore, faceSeated: async () => false }).bindings(h.fingerprint, h.trace, HERM);
    const write = (url: string, words: Record<string, string>) => h.repo.find<LarDoc>(url as never).then((doc) => doc.change((d) => { for (const [t, text] of Object.entries(words)) (d.tiddlers as Record<string, LarTiddlerRecord>)[t] = mutableLarRecord(t, { text }, "test"); }));
    const words = async (url: string) => { const doc = await h.repo.find<LarDoc>(url as never), said = new CompositeStore(); said.addLayer({ bagId: "read", store: new AutomergeDocStore(doc as never, "read"), writable: false });
      return Object.fromEntries(await Promise.all((await said.listVisible()).sort().map(async (t) => [t, tiddlerText(await said.get(t))]))); };
    // An old copy where the place names no layer yet: the place takes it, and no word moves.
    const alone = h.repo.create<LarDoc>(emptyLarDoc());
    await write(alone.url, { Board: "first" });
    const first = own();
    await first.put(mutableLarRecord(title, { text: alone.url, kind: "registry" }, "test"), { kind: "local" } as never, { bag: DAEMON_BAG_ID });
    expect((await face(first)).workingUrl).toBe(alone.url);
    // A second old copy: its own words land beside the place's, and a title both speak keeps the place's words.
    const copy = h.repo.create<LarDoc>(emptyLarDoc());
    await write(copy.url, { Board: "second", Proposal: "restand" });
    const second = own();
    await second.put(mutableLarRecord(title, { text: copy.url, kind: "registry" }, "test"), { kind: "local" } as never, { bag: DAEMON_BAG_ID });
    expect((await face(second)).workingUrl).toBe(alone.url);
    expect(await words(alone.url)).toEqual({ Board: "first", Proposal: "restand" });
    expect(await words(copy.url), "the old copy stands whole").toEqual({ Board: "second", Proposal: "restand" });
    // A record that later left the place never comes back from the old copy.
    await h.repo.find<LarDoc>(alone.url as never).then((doc) => doc.change((d) => { delete (d.tiddlers as Record<string, unknown>)["Proposal"]; }));
    expect((await face(second)).workingUrl).toBe(alone.url);
    expect(await words(alone.url)).toEqual({ Board: "first" });
    // CONTROL: a face with nothing of its own mounts the same layer.
    expect((await face(own())).workingUrl).toBe(alone.url);
    await h.done();
  });

  for (const [floor, floorKey] of [["a floor whose key stands", null], ["a relay that derives no floor key", FLOOR_UNKEYED]] as const) {
    test(`H6 — no worn face reads as a steady state (${floor}): a read's wake mints nothing, and no hive event names the opened herm as moved`, async () => {
      const h = await house({ floorKey });
      const entries = async () => (await h.daemon.storeForBag(DAEMON_BAG_ID)!.listVisible()).sort();
      const before = await entries();
      expect(await h.faceless.bindings(h.fingerprint, h.trace, HERM, { mint: false })).toEqual({ personalUrl: null, draftUrl: null, workingUrl: null });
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
