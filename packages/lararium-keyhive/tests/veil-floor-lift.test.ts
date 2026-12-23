/**
 * THE VEIL FLOOR AND ITS LIFT (the-veil-ladder#/the-base-model; lararium-identity#/the-veil; operator ruling 2026-10-22).
 *
 *   V2 — a vessel that wears no face and whose FLOOR KEY stands stands a wiki's working layer in a floor document the floor
 *        registry names (`floor/slot/<slug>/working` in the place's daemon document), announced as the vessel's own BEFORE
 *        the floor entry lands; no control document stands or gets asked
 *   V2b — a floor whose key stays shut (a locked floor) stands none: the mount answers no working url
 *   V3 — a seat that lands lifts the floor's entries into the face's realm working layer at its derived address; the floor document
 *        and its control entry leave; the personal layer lifts under the face beside it
 *   V4 — a replayed lift moves nothing
 *   V5 — a title the working layer already holds otherwise stays at the floor and gets named; a replay still moves nothing
 */
import { describe, test, expect } from "vitest";
import { makeIslandRepo } from "@lararium/mesh/island-repo-door";
import { liftFaceCatalogEntries, catalogEntryHalf } from "@lararium/mesh/catalog-view";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID, DRAFT_BINDINGS_PREFIX, PERSONAL_BINDINGS_PREFIX, slotBindingKey } from "@lararium/mesh/lar-uris";
import { computeRecipeFingerprint, wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { didFromVerifyingKey } from "@lararium/mesh/lar-did";
import { emptyLarDoc, mutableLarRecord, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { floorSlotTitle, floorDaemonSlotTitle } from "@lararium/mesh/device-daemon-docs";
import { realmWorkingLayerDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { privateCabalRealmId, ledgerWorkingLayers } from "@lararium/mesh/working-layer";
import { VESSEL_LOCKED } from "@lararium/mesh/answer-home";
import { VESSEL_STATE_HOME } from "@lararium/mesh/vessel-state";
import { floorRegistryOf, FLOOR_UNKEYED, type FloorKeyRefusal } from "@lararium/mesh/floor-registry";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { MemoryTiddlerStore, makeCatalogAccessor } from "@lararium/tw5";
import { KeyhiveProvider } from "../src/keyhive-provider.js";
import { makeSlotDocResolver } from "../src/slot-doc-resolver.js";
import { makeFaceBagDoor } from "../src/face-bag-door.js";
import { faceWorkingLayerRealm } from "../src/working-layer-realm.js";

const noopStore = { put: async () => {}, list: async () => [] };
const VERIFYING_KEY = "ab".repeat(32);
const DID = didFromVerifyingKey(VERIFYING_KEY);
type Ledger = { d: LarDoc; doc(): LarDoc; change(fn: (d: LarDoc) => void): void };

async function house(opts: { state?: CompositeStore | null; floorKey?: FloorKeyRefusal | null; daemon?: CompositeStore } = {}) {
  const kh = new KeyhiveProvider();
  await kh.init({ seed: new Uint8Array(32).fill(5), eventStore: noopStore });
  const group = await kh.createGroup();
  const repo = makeIslandRepo({ syncPort: new MessageChannel().port1 });
  const catalogHandle = repo.create<LarDoc>(emptyLarDoc());
  const wikiHandle = repo.create<LarDoc>(emptyLarDoc());
  catalogHandle.change((d) => { (d.tiddlers as Record<string, LarTiddlerRecord>)[wikiBagUri("garden")] = mutableLarRecord(wikiBagUri("garden"), { text: wikiHandle.url, kind: "registry" }, "test"); });
  const daemon = opts.daemon ?? new CompositeStore();
  if (!opts.daemon) daemon.addLayer({ bagId: DAEMON_BAG_ID, store: new MemoryTiddlerStore(DAEMON_BAG_ID), writable: true });
  // The floor's registry over the daemon composite, gated on the floor's rest key (it stands unless a test says otherwise).
  const floorRegistry = floorRegistryOf(daemon, () => opts.floorKey ?? null);
  // The vessel's fixed-title state (its secret home); `null`, a place that opened none (a faceless or locked floor).
  const control = opts.state === null ? null : opts.state ?? (() => { const s = new CompositeStore(); s.addLayer({ bagId: VESSEL_STATE_HOME, store: new MemoryTiddlerStore(VESSEL_STATE_HOME), writable: true, defaultWritable: true }); return s; })();
  const d = { tiddlers: {} } as LarDoc;
  const ledger: Ledger = { d, doc: () => d, change: (fn) => fn(d) };
  const workingLayerRealm = (slug: string, mint: boolean): Promise<string | null> => faceWorkingLayerRealm(kh, ledger, slug, group.groupId, mint);
  const order: string[] = [];
  const base = { repo, daemonStore: daemon, ...(control ? { state: control } : {}), floor: floorRegistry, keyhive: kh, deviceScoped: (slug: string) => slug === "daemon", catalog: makeCatalogAccessor(repo, catalogHandle.url), vesselDid: () => DID, mintedByHex: () => VERIFYING_KEY };
  // The veil floor: no face.
  const floor = makeSlotDocResolver({ ...base, faceSeated: async () => false,
    announceFloor: (slug, kind, documentId) => { order.push(`announce:${slug}:${kind}:${documentId}`); } });
  const lifted: string[] = [];
  // The same vessel once a face's seat lands.
  const faced = () => makeSlotDocResolver({ ...base, personaGroupId: group.groupId, faceSeated: async () => true,
    faceDoor: makeFaceBagDoor({ face: kh, groupId: group.groupId }) as never, workingLayerRealm,
    announceLifted: (slug: string, documentId: string) => { lifted.push(`${slug}:${documentId}`); },
    workingLayerDoc: (url: string) => materializeSharedLarDoc(repo, url as never, "board:working-layer") });
  // The same vessel with a face pinned (its join landed) and not yet seated (no seat grant read): leaf-fleet.
  const pinned = () => makeSlotDocResolver({ ...base, personaGroupId: group.groupId, faceSeated: async () => false,
    faceDoor: makeFaceBagDoor({ face: kh, groupId: group.groupId }) as never, workingLayerRealm,
    workingLayerDoc: (url: string) => materializeSharedLarDoc(repo, url as never, "board:working-layer") });
  const trace = { wikiDocId: wikiHandle.url, libraryBagDocIds: [] as readonly string[] };
  const fingerprint = await computeRecipeFingerprint(trace);
  const write = async (url: string, title: string, text: string) => { const h = await repo.find<LarDoc>(url as never); await h.whenReady(); h.change((doc) => { doc.tiddlers[title] = mutableLarRecord(title, { text }, "test"); }); };
  const read = async (url: string, title: string) => { const h = await repo.find<LarDoc>(url as never); await h.whenReady(); const r = h.doc()?.tiddlers[title]; return r ? tiddlerText(r) : null; };
  const done = async () => { await kh.dispose(); await repo.shutdown(); };
  return { kh, group, repo, control, daemon, ledger, floor, faced, pinned, trace, fingerprint, order, write, read, done, catalogHandle, lifted };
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
    expect(h.order.length, "the floor's three documents each announce once (working, draft, personal: F1)").toBe(3);
    expect((await h.floor.bindings(h.fingerprint, h.trace, "garden")).workingUrl, "one floor document per wiki").toBe(out.workingUrl);
    expect((await h.floor.slotDoc("garden", "working", { mint: false }))?.reach).toBe("vessel-only");
    expect(ledgerWorkingLayers(h.ledger.doc()), "a floor founds no realm").toEqual([]);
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
    await expect(h.floor.slotDoc("daemon", "working"), "its daemon wiki's floor slot refuses by the floor's own name").rejects.toMatchObject({ name: "FloorUnavailable", refusal: FLOOR_UNKEYED });
    await h.done();
  });

  test("RED V2d — only the floor key's own refusal reads as no floor; any other fault of the registry's store surfaces", async () => {
    const broken = new CompositeStore();
    broken.addLayer({ bagId: DAEMON_BAG_ID, writable: true, store: Object.assign(Object.create(new MemoryTiddlerStore(DAEMON_BAG_ID)), { get: async (title: string) => { if (title.includes("/floor/")) throw new Error("disk-torn"); return null; } }) as never });
    const h = await house({ daemon: broken });
    await expect(h.floor.bindings(h.fingerprint, h.trace, "garden")).rejects.toThrow(/disk-torn/);
    await h.done();
  });

  test("RED V3 · V4 — the seat's landing lifts the floor's entries into the face's realm working layer, once", async () => {
    const h = await house();
    const at = await h.floor.bindings(h.fingerprint, h.trace, "garden");
    await h.write(at.workingUrl!, "Tabs", "C F G7");
    await h.write(at.personalUrl, "$:/StoryList", "Tabs");
    const faced = h.faced();
    const lifted = await faced.liftFloor();
    expect(lifted.moved).toContain(floorSlotTitle("garden", "working"));
    expect(lifted.kept ?? []).toEqual([]);
    // The address every device of the face derives.
    const bench = realmWorkingLayerDocUrl(privateCabalRealmId(h.group.groupId, "garden"), "garden");
    expect((await faced.slotDoc("garden", "working"))?.url).toBe(bench);
    expect(await h.read(bench, "Tabs")).toBe("C F G7");
    expect(await h.daemon.get(floorSlotTitle("garden", "working")), "the floor's entry leaves the registry").toBeNull();
    // The personal layer lifted under the face beside it.
    const personal = await h.daemon.get(slotBindingKey(PERSONAL_BINDINGS_PREFIX, h.fingerprint, h.group.groupId));
    expect(personal?.tiddler["face-reach"]).toBe("face");
    expect(await h.read(tiddlerText(personal)!, "$:/StoryList")).toBe("Tabs");
    // V4: a replay moves nothing.
    const again = await faced.liftFloor();
    expect(again.moved).toEqual([]);
    expect(again.finished).toEqual([]);
    expect(await h.read(bench, "Tabs")).toBe("C F G7");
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

  test("RED V6 — the daemon wiki's floor memory lifts into the face's own daemon working slot (face-private), once", async () => {
    const h = await house();
    const floorSlot = floorDaemonSlotTitle("working");
    const at = (await h.floor.slotDoc("daemon", "working"))!;
    expect(tiddlerText(await h.daemon.get(floorSlot))).toBe(at.url);
    await h.write(at.url, "Memory", "the veil remembers");
    const faced = h.faced();
    const lifted = await faced.liftFloor();
    expect(lifted.moved).toContain(floorSlot);
    // The face's daemon slot stays a device slot of that face: the control document names it under the face's group, and no realm founds.
    const faceSlot = (await faced.slotDoc("daemon", "working"))!;
    expect(tiddlerText(await h.control!.get(`${VESSEL_STATE_HOME}/daemon-slot/working/${encodeURIComponent(h.group.groupId)}`))).toBe(faceSlot.url);
    expect(faceSlot.url).not.toBe(at.url);
    expect(await h.read(faceSlot.url, "Memory")).toBe("the veil remembers");
    expect(await h.daemon.get(floorSlot), "the floor's daemon slot entry leaves").toBeNull();
    expect(ledgerWorkingLayers(h.ledger.doc()).filter((b) => b.slug === "daemon"), "the daemon wiki never rests in a working layer").toEqual([]);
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
    const daemonAt = (await pinned.slotDoc("daemon", "working"))!;
    expect(tiddlerText(await h.daemon.get(floorDaemonSlotTitle("working"))), "the daemon wiki keeps the floor's slot").toBe(daemonAt.url);
    expect(await h.control!.get(`${VESSEL_STATE_HOME}/daemon-slot/working/${encodeURIComponent(h.group.groupId)}`), "no slot of the face mints").toBeNull();
    const out = await pinned.bindings(h.fingerprint, h.trace, "garden");
    expect(out.workingUrl, "the wiki's working layer stands at the floor").toBe(tiddlerText(await h.daemon.get(floorSlotTitle("garden", "working"))));
    expect(ledgerWorkingLayers(h.ledger.doc()), "no working layer realm founds while the face stands unseated").toEqual([]);
    await h.write(daemonAt.url, "Memory", "pinned words");
    await h.write(out.workingUrl!, "Note", "written while pinned");
    const faced = h.faced();
    const lifted = await faced.liftFloor();
    expect(lifted.skipped).toEqual([]);
    const bench = (await faced.slotDoc("garden", "working"))!.url;
    expect(await h.read(bench, "Note"), "the seat lifts the pinned wiki words into the face's working layer").toBe("written while pinned");
    expect(await h.read((await faced.slotDoc("daemon", "working"))!.url, "Memory")).toBe("pinned words");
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
    const canon = h.repo.create<LarDoc>(emptyLarDoc());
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
    expect(String(lifted["keyhive-doc-id"] ?? "")).not.toBe("");
    expect(h.kh.docIdOfBag(key), "the face holds the canon bag's cap").not.toBeNull();
    // THE ENTRY LIFTS WITH THE SAME URL (`liftFaceCatalogEntries`): it now classes to the face's half.
    expect(catalogEntryHalf(key, entry as never)).toBe("face");
    const faceCatalog = h.repo.create<LarDoc>(emptyLarDoc());
    expect(liftFaceCatalogEntries(h.catalogHandle as never, faceCatalog as never)).toContain(key);
    expect(tiddlerText(faceCatalog.doc()!.tiddlers[key]!)).toBe(canon.url);
    // THE SEAL'S RE-FILE GETS NAMED ONCE, after the control entry left.
    expect(await h.daemon.get(floorSlotTitle("tabs", "canon"))).toBeFalsy();
    expect(h.lifted).toEqual([`tabs:${canon.documentId}`]);
    // DRAFT AND PERSONAL STILL RESOLVE under the same fingerprint, and the working entries rest in the face's working layer.
    const after = await faced.bindings(await computeRecipeFingerprint({ wikiDocId: tiddlerText(entry)!, libraryBagDocIds: [] }), trace, "tabs");
    expect(after.personalUrl).toMatch(/^automerge:/);
    expect(after.draftUrl).toMatch(/^automerge:/);
    expect(await h.read(after.workingUrl!, "Working Note")).toBe("written at the floor");
    // A REPLAY RE-FILES NOTHING.
    const again = await faced.liftFloor();
    expect(again.moved).toEqual([]);
    expect(h.lifted).toEqual([`tabs:${canon.documentId}`]);
    await h.done();
  }, 30_000);
  test("RED F1 — a keyed floor names a wiki's DRAFT and PERSONAL documents in its own registry, each announced before its entry; the catalog and the daemon's binding entries name neither", async () => {
    const h = await house({ state: null });
    const out = await h.floor.bindings(h.fingerprint, h.trace, "garden");
    for (const kind of ["draft", "personal"] as const) {
      const url = kind === "draft" ? out.draftUrl : out.personalUrl;
      const entry = await h.daemon.get(floorSlotTitle("garden", kind));
      expect(tiddlerText(entry), `the floor registry names the ${kind} document`).toBe(url);
      expect(entry?.tiddler["face-reach"]).toBe("vessel-only");
      expect(entry?.tiddler["minted-by"]).toBe(VERIFYING_KEY);
      expect(h.order, `the ${kind} document announces as the floor's own`).toContain(`announce:garden:${kind}:${url.replace(/^automerge:/, "")}`);
    }
    expect(Object.keys(h.catalogHandle.doc()?.tiddlers ?? {}).filter((k) => k.includes("/drafts/")), "the catalog names no floor draft").toEqual([]);
    expect((await h.daemon.listVisible()).filter((t) => t.startsWith(`${PERSONAL_BINDINGS_PREFIX}/`)), "no vessel-only binding entry stands").toEqual([]);
    const again = await h.floor.bindings(h.fingerprint, h.trace, "garden");
    expect([again.draftUrl, again.personalUrl], "one floor document per kind").toEqual([out.draftUrl, out.personalUrl]);
    expect((await h.floor.slotDoc("garden", "draft", { mint: false }))?.url).toBe(out.draftUrl);
    expect((await h.floor.slotDoc("garden", "personal", { mint: false }))?.url).toBe(out.personalUrl);
    await h.done();
  });

  test("RED F2 — the seat's landing lifts the floor's draft and personal entries under the face, once; entries another face's pinned label minted stand apart", async () => {
    const h = await house();
    const at = await h.floor.bindings(h.fingerprint, h.trace, "garden");
    await h.write(at.draftUrl, "Draft Song", "Am Dm");
    await h.write(at.personalUrl, "$:/StoryList", "Draft Song");
    const faced = h.faced();
    const lifted = await faced.liftFloor();
    expect(lifted.moved).toEqual(expect.arrayContaining([floorSlotTitle("garden", "draft"), floorSlotTitle("garden", "personal")]));
    for (const kind of ["draft", "personal"] as const) expect(await h.daemon.get(floorSlotTitle("garden", kind)), `the floor's ${kind} entry leaves`).toBeNull();
    const under = await faced.bindings(h.fingerprint, h.trace, "garden");
    expect([under.draftUrl, under.personalUrl]).not.toEqual([at.draftUrl, at.personalUrl]);
    expect(await h.read(under.draftUrl, "Draft Song")).toBe("Am Dm");
    expect(await h.read(under.personalUrl, "$:/StoryList")).toBe("Draft Song");
    expect((await faced.slotDoc("garden", "draft", { mint: false }))?.reach).toBe("face");
    expect((await faced.liftFloor()).moved, "a replay moves nothing").toEqual([]);
    // A SECOND FACE, pinned on this browser and not yet seated, stands floor entries under its own label. The first face's
    // lift never carries them: they wait for their own face's seat.
    const OTHER = "cd".repeat(32);
    const other = makeSlotDocResolver({ repo: h.repo, daemonStore: h.daemon, ...(h.control ? { state: h.control } : {}), floor: floorRegistryOf(h.daemon, () => null), keyhive: h.kh,
      catalog: makeCatalogAccessor(h.repo, h.catalogHandle.url), vesselDid: () => didFromVerifyingKey(OTHER), mintedByHex: () => OTHER, personaGroupId: "ef".repeat(16), faceSeated: async () => false });
    const theirs = await other.bindings(h.fingerprint, h.trace, "garden");
    await h.write(theirs.draftUrl, "Their Draft", "E7");
    expect((await faced.liftFloor()).moved, "the first face lifts nothing of the second's").toEqual([]);
    expect(tiddlerText(await h.daemon.get(floorSlotTitle("garden", "draft"))), "the second face's floor entry stands").toBe(theirs.draftUrl);
    expect(await h.read(under.draftUrl, "Their Draft"), "and its words never reach the first face's draft").toBeNull();
    await h.done();
  });

  /** Resolves when `act` settles, or once it plainly waits on something the test holds: the bound names a wait, never an outcome. */
  const settledOrWaiting = (act: Promise<unknown>) => Promise.race([act.catch(() => {}), new Promise((r) => setTimeout(r, 1_000))]);

  test("a rebind that read before the lift and writes after it ends on the lift's document, records and all", async () => {
    const h = await house();
    const at = await h.floor.bindings(h.fingerprint, h.trace, "garden");
    await h.write(at.personalUrl, "$:/StoryList", "Draft Song");
    const faced = h.faced(), key = slotBindingKey(PERSONAL_BINDINGS_PREFIX, h.fingerprint, h.group.groupId);
    // The rebind mints first and its binding entry waits; the lift runs whole meanwhile, or waits on the rebind's mint.
    const put = h.daemon.put.bind(h.daemon);
    let open!: () => void, reached!: () => void, first = true;
    const gate = new Promise<void>((r) => { open = r; }), atGate = new Promise<void>((r) => { reached = r; });
    h.daemon.put = (async (...a: Parameters<typeof put>) => {
      if (first && a[0].tiddler.title === key) { first = false; reached(); await gate; }
      return put(...a);
    }) as typeof put;
    const rebind = faced.bindings(h.fingerprint, h.trace, "garden");
    await atGate;
    const lift = faced.liftFloor();
    await settledOrWaiting(lift);
    open();
    const [bound] = await Promise.all([rebind, lift]);
    const under = await faced.bindings(h.fingerprint, h.trace, "garden");
    expect(await h.read(under.personalUrl, "$:/StoryList"), "the binding names the document that holds the records").toBe("Draft Song");
    expect(bound.personalUrl, "both callers end on one document").toBe(under.personalUrl);
    await h.done();
  });

  test("a rebind that reads the face's entry before the lift writes it, and the floor's after the lift drops it, mints nothing", async () => {
    const h = await house({ floorKey: VESSEL_LOCKED });   // no floor key: the faceless layers rest under the floor's binding entries
    const at = await h.floor.slotDoc("garden", "personal");
    await h.write(at!.url, "$:/StoryList", "Draft Song");
    const faced = h.faced(), floorKey = slotBindingKey(PERSONAL_BINDINGS_PREFIX, h.fingerprint);
    const get = h.daemon.get.bind(h.daemon);
    let open!: () => void, reached!: () => void, first = true;
    const gate = new Promise<void>((r) => { open = r; }), atGate = new Promise<void>((r) => { reached = r; });
    h.daemon.get = (async (...a: Parameters<typeof get>) => {
      if (first && a[0] === floorKey) { first = false; reached(); await gate; }
      return get(...a);
    }) as typeof get;
    const rebind = faced.slotDoc("garden", "personal");
    await atGate;
    const lift = faced.liftFloor();
    await settledOrWaiting(lift);
    open();
    const [bound] = await Promise.all([rebind, lift]);
    const under = await faced.slotDoc("garden", "personal");
    expect(await h.read(under!.url, "$:/StoryList")).toBe("Draft Song");
    expect([at!.url, under!.url], "the rebind names the floor's own document or the lift's, never a third").toContain(bound!.url);
    await h.done();
  });

  test("a floor document that never arrives holds the lift alone; a mount reads the slot meanwhile", async () => {
    const h = await house({ floorKey: VESSEL_LOCKED });
    const at = await h.floor.slotDoc("garden", "personal");
    const find = h.repo.find.bind(h.repo);
    let asked!: () => void;
    const reached = new Promise<void>((r) => { asked = r; });
    h.repo.find = ((url: string, ...rest: unknown[]) => url === at!.url ? (asked(), new Promise(() => {})) : (find as (...a: unknown[]) => unknown)(url, ...rest)) as never;
    const faced = h.faced();
    void faced.liftFloor();
    await reached;
    expect((await faced.slotDoc("garden", "personal"))?.url).toBe(at!.url);
    await h.done();
  });

  test("a rebind mid-mint and the lift of a catalog floor draft end on one document", async () => {
    const h = await house({ floorKey: VESSEL_LOCKED });
    const at = await h.floor.slotDoc("garden", "draft");
    await h.write(at!.url, "Draft Song", "Am Dm");
    const faced = h.faced(), key = slotBindingKey(DRAFT_BINDINGS_PREFIX, h.fingerprint, h.group.groupId);
    const put = h.daemon.put.bind(h.daemon);
    let open!: () => void, reached!: () => void, first = true;
    const gate = new Promise<void>((r) => { open = r; }), atGate = new Promise<void>((r) => { reached = r; });
    h.daemon.put = (async (...a: Parameters<typeof put>) => {
      if (first && a[0].tiddler.title === key) { first = false; reached(); await gate; }
      return put(...a);
    }) as typeof put;
    const rebind = faced.slotDoc("garden", "draft");
    await atGate;
    const lift = faced.liftFloor();
    await settledOrWaiting(lift);
    open();
    await Promise.all([rebind, lift]);
    const under = await faced.slotDoc("garden", "draft");
    expect(await h.read(under!.url, "Draft Song")).toBe("Am Dm");
    expect((await rebind)!.url).toBe(under!.url);
    await h.done();
  });

  const LEGS = [["the binding leg", VESSEL_LOCKED], ["the floor-registry leg", null]] as const;
  /** A house whose floor holds `early`, with `late` run each time the lift clears a look at the floor document. */
  const floorHouse = async (floorKey: FloorKeyRefusal | null) => {
    const h = await house({ floorKey });
    const at = (await h.floor.slotDoc("garden", "personal"))!.url;
    await h.write(at, "Song", "early");
    const faced = h.faced();
    const face = async () => (await faced.slotDoc("garden", "personal"))!.url;
    const burned = async () => { try { return (await h.repo.find<LarDoc>(at as never)).doc() === undefined; } catch { return true; } };
    const at_ = await h.repo.find<LarDoc>(at as never);
    /** Write at the floor as each flush of another document ends: a word that lands between a copy and the next look. */
    const onFlush = (late: (n: number) => Promise<void> | void) => {
      const flush = h.repo.flush.bind(h.repo); let n = 0;
      h.repo.flush = (async (ids?: string[]) => { await flush(ids as never); if (!ids?.includes(at_.documentId)) await late(n++); }) as never;
      return () => { h.repo.flush = flush; };
    };
    return { h, at, faced, face, burned, onFlush };
  };

  test.each(LEGS)("RED — %s: a new word, an edit and a deletion that land after the copy reach the face before the burn", async (_leg, floorKey) => {
    const f = await floorHouse(floorKey);
    await f.h.write(f.at, "Scrap", "torn");
    f.onFlush(async (n) => {
      if (n > 1) return;
      await f.h.write(f.at, `Late ${n}`, "words"); await f.h.write(f.at, "Song", `edited ${n}`);
      if (n === 1) (await f.h.repo.find<LarDoc>(f.at as never)).change((d) => { delete d.tiddlers["Scrap"]; });
    });
    const lifted = await f.faced.liftFloor();
    expect([lifted.moved.length, lifted.skipped, lifted.kept ?? []]).toEqual([1, [], []]);
    const url = await f.face();
    expect(await Promise.all(["Song", "Late 0", "Late 1", "Scrap"].map((t) => f.h.read(url, t)))).toEqual(["edited 1", "words", "words", null]);
    expect(await f.burned()).toBe(true);
    await f.h.done();
  });

  test.each(LEGS)("RED — %s: words without end leave the burn to a later pass, which loses none", async (_leg, floorKey) => {
    const f = await floorHouse(floorKey);
    const still = f.onFlush((n) => f.h.write(f.at, "Song", `line ${n}`));
    const first = await f.faced.liftFloor();
    expect(first.moved).toEqual([]);
    expect(first.skippedDocs).toEqual([{ url: f.at, waits: "rest" }]);
    expect(await f.burned(), "a floor document that still moves stands").toBe(false);
    still();
    await f.h.write(f.at, "Last", "word");
    const second = await f.faced.liftFloor();
    expect(second.skipped).toEqual([]);
    expect(second.kept ?? [], "the edits carried under the heads the first pass kept").toEqual([]);
    const url = await f.face(), old = "Last";
    expect(await f.h.read(url, old)).toBe("word");
    expect(await f.h.read(url, "Song")).toMatch(/^line \d+$/);
    expect(await f.burned()).toBe(true);
    expect([...(await f.faced.liftFloor()).moved, ...(await f.faced.liftFloor()).finished], "a replay moves nothing").toEqual([]);
    await f.h.done();
  });

  test.each(LEGS)("RED — %s: a late edit over the face's own edit stays at the floor, named, and nothing burns", async (_leg, floorKey) => {
    const f = await floorHouse(floorKey);
    let faceUrl = "";
    const create = f.h.repo.create.bind(f.h.repo);
    f.h.repo.create = ((v: unknown) => { const made = create(v as never); faceUrl = made.url; return made; }) as never;
    f.onFlush(async (n) => { if (n > 1 || (await f.h.read(faceUrl, "Song")) === null) return; await f.h.write(faceUrl, "Song", "the face's"); await f.h.write(f.at, "Song", "the floor's"); });
    const lifted = await f.faced.liftFloor();
    expect(lifted.kept?.map((k) => k.titles)).toEqual([["Song"]]);
    expect(await f.h.read(await f.face(), "Song")).toBe("the face's");
    expect(await f.h.read(f.at, "Song")).toBe("the floor's");
    expect((await f.faced.liftFloor()).kept?.map((k) => k.titles), "a later pass names it again").toEqual([["Song"]]);
    await f.h.write(f.at, "Song", "the face's");
    await f.faced.liftFloor();
    expect(await f.burned(), "once both read alike, it burns").toBe(true);
    await f.h.done();
  });

  test("RED — a lift that fell between the binding and the burn carries what the floor gained since", async () => {
    const f = await floorHouse(VESSEL_LOCKED);
    const del = f.h.repo.delete.bind(f.h.repo);
    f.h.repo.delete = (() => { throw new Error("the disk faulted"); }) as never;
    await expect(f.faced.liftFloor()).rejects.toThrow(/the disk faulted/);
    f.h.repo.delete = del as never;
    await f.h.write(f.at, "Song", "after the fall");
    expect((await f.faced.liftFloor()).finished).toHaveLength(1);
    expect(await f.h.read(await f.face(), "Song")).toBe("after the fall");
    expect(await f.burned()).toBe(true);
    await f.h.done();
  });

  test.each(LEGS)("RED — %s: no word lands between the last look and the burn: each reaches the face, or comes after the burn", async (_leg, floorKey) => {
    const outcomes: string[] = [];
    for (let k = 0; k < 4; k++) {   // one word, a microtask behind the k-th look
      const f = await floorHouse(floorKey);
      const handle = await f.h.repo.find<LarDoc>(f.at as never), read = handle.doc.bind(handle), find = f.h.repo.find.bind(f.h.repo);
      let looks = 0, outcome = "unsaid";
      handle.doc = (() => {
        const now = read();
        if (looks++ === k) queueMicrotask(() => { outcome = handle.isDeleted() ? "after the burn" : "landed"; if (outcome === "landed") handle.change((d) => { d.tiddlers["Word"] = mutableLarRecord("Word", { text: "said" }, "test"); }); });
        return now;
      }) as never;
      f.h.repo.find = (async (url: string) => url === f.at ? handle : find(url as never)) as never;
      await f.faced.liftFloor();
      const reached = (await f.h.read(await f.face(), "Word")) === "said";
      outcomes.push(outcome === "landed" && reached ? "carried" : outcome === "landed" ? "LOST" : outcome);
      await f.h.done();
    }
    expect(outcomes).toContain("carried");
    expect(outcomes).toContain("after the burn");
    expect(outcomes).not.toContain("LOST");
  });
});
