/**
 * ONE DRAFT RESOLVER, FLOOR-FALLING — operator ruling: "One doc -> fleet IF a PersonaGroup
 * sync-fleet cap available, ELSE this is a 'private device so far'. Our caps stack 'falls back to
 * the floor' never fails/reds in production."
 *
 *   S1 — seated  → the PersonaGroup × fingerprint binding (the daemon-doc record, `face-reach: face`)
 *   S2 — unseated → the device floor doc keyed by the vessel DID in the catalog (`face-reach: vessel-only`),
 *        and the call never throws for want of a group
 *   S3 — THE WELD: the same slug on the same vessel resolves to ONE doc from every call site — the
 *        island's slot grant (`bindings`), the host mount's read (`draft`), `prune-stale`'s read, and `wiki init`'s report;
 *        a put names its wiki (one shore per island), so a bare draft-slot bag reaches no doc from this island
 *   S4 — personal binds on the vessel's key when unseated, and says so
 *   S5 — THE ONE PATH (cabal-realm#/the-working-layer): a wiki's working slot rests in its REALM WORKING LAYER. The first stand
 *        founds a private cabal of one and the ledger notes it; the slot answers the realm's fixed address; a second
 *        resolver over the same ledger finds the same document; a replay founds nothing new
 *   S6 — a vessel that wears no face stands no working layer: the slot refuses `no-face`, and a read answers none
 *   S6b — the faceless floor's mount still binds its wiki: `bindings` answers its draft and personal with no working url, so the
 *        floor's own wiki boots on its canon with no default writable (the herm's floor never breaks over the working layer law)
 */
import { describe, test, expect } from "vitest";
import { makeIslandRepo } from "@lararium/mesh/island-repo-door";
import { type Repo } from "@lararium/mesh/automerge";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID, DRAFT_BINDINGS_PREFIX, slotBindingKey } from "@lararium/mesh/lar-uris";
import { computeRecipeFingerprint, wikiBagUri, wikiDraftDocKey, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { didFromVerifyingKey } from "@lararium/mesh/lar-did";
import { emptyLarDoc, mutableLarRecord, type LarDoc } from "@lararium/mesh/base-doc";
import { realmWorkingLayerDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { ledgerWorkingLayers, workingLayerKeyDocs } from "@lararium/mesh/working-layer";
import { VESSEL_LOCKED } from "@lararium/mesh/answer-home";
import { VESSEL_STATE_HOME } from "@lararium/mesh/vessel-state";
import { floorRegistryOf } from "@lararium/mesh/floor-registry";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { MemoryTiddlerStore, makeCatalogAccessor, makeInitWikiReactor, makePruneStaleReactor } from "@lararium/tw5";
import { KeyhiveProvider } from "../src/keyhive-provider.js";
import { makeSlotDocResolver, type SlotDocResolver } from "../src/slot-doc-resolver.js";
import { makeFaceBagDoor } from "../src/face-bag-door.js";
import { faceWorkingLayerRealm } from "../src/working-layer-realm.js";

const noopStore = { put: async () => {}, list: async () => [] };
const VERIFYING_KEY = "ab".repeat(32);
const DID = didFromVerifyingKey(VERIFYING_KEY);

/** The vessel ledger the working layer port reads: one plain document per rig, shared by every resolver a test stands over it. */
type Ledger = { d: LarDoc; doc(): LarDoc; change(fn: (d: LarDoc) => void): void };
const ledgerDoc = (): Ledger => { const d = { tiddlers: {} } as LarDoc; return { d, doc: () => d, change: (fn) => fn(d) }; };

/** The working layer port as the daemon composes it (`faceWorkingLayerRealm`): the realm that seats this face's hive, founded on mint. */
const workingLayerPort = (kh: KeyhiveProvider, ledger: Ledger, face: string) => (slug: string, mint: boolean): Promise<string | null> => faceWorkingLayerRealm(kh, ledger, slug, face, mint);

async function rig(opts: { seated: boolean | (() => boolean); faceless?: boolean; ledger?: Ledger; doorMints?: string[]; order?: string[] }): Promise<{ resolver: SlotDocResolver; repo: Repo; catalogUrl: string; daemon: CompositeStore; kh: KeyhiveProvider; wikiUrl: string; ledger: Ledger; group: string }> {
  const kh = new KeyhiveProvider();
  await kh.init({ seed: new Uint8Array(32).fill(3), eventStore: noopStore });
  const group = await kh.createGroup();
  const repo = makeIslandRepo({ syncPort: new MessageChannel().port1 });
  const catalogHandle = repo.create<LarDoc>(emptyLarDoc());
  const wikiHandle = repo.create<LarDoc>(emptyLarDoc());
  catalogHandle.change((d) => {
    (d.tiddlers as Record<string, LarTiddlerRecord>)[wikiBagUri("garden")] = mutableLarRecord(wikiBagUri("garden"), { text: wikiHandle.url, kind: "registry" }, "test");
  });
  const daemon = new CompositeStore();
  daemon.addLayer({ bagId: DAEMON_BAG_ID, store: new MemoryTiddlerStore(DAEMON_BAG_ID), writable: true });
  const ledger = opts.ledger ?? ledgerDoc();
  const resolver = makeSlotDocResolver({
    repo, daemonStore: daemon, keyhive: kh,
    catalog: makeCatalogAccessor(repo, catalogHandle.url),
    vesselDid: () => DID, mintedByHex: () => "0x" + "a".repeat(64),
    faceSeated: async () => (typeof opts.seated === "function" ? opts.seated() : opts.seated),
    ...(opts.faceless ? {} : {
      personaGroupId: group.groupId,
      faceDoor: ((door) => (opts.doorMints ? { ...door, mint: async (url: string, level: never) => { opts.doorMints!.push(url); return door.mint(url, level); } } : door))(makeFaceBagDoor({ face: kh, groupId: group.groupId })) as never,
      workingLayerRealm: workingLayerPort(kh, ledger, group.groupId),
      workingLayerDoc: (url: string) => { opts.order?.push(`materialize:${url}`); return materializeSharedLarDoc(repo, url as never, "board:working-layer"); },
      announceWorking: (slug: string, url: string) => { opts.order?.push(`announce:${slug}:${url}`); },
    }),
  });
  return { resolver, repo, catalogUrl: catalogHandle.url, daemon, kh, wikiUrl: wikiHandle.url, ledger, group: group.groupId };
}

describe("★ the ONE slot-doc resolver, floor-falling ★", () => {
  test("device-scoped slots stay in each vessel state with a seated face", async () => {
    const repo = makeIslandRepo({ syncPort: new MessageChannel().port1 });
    const store = () => { const s = new CompositeStore(); s.addLayer({ bagId: VESSEL_STATE_HOME, store: new MemoryTiddlerStore(VESSEL_STATE_HOME), writable: true, defaultWritable: true }); return s; };
    const control = store(), otherControl = store();
    const mints: string[] = [];
    const resolver = (home: CompositeStore) => makeSlotDocResolver({ repo, daemonStore: home, state: home, catalog: null, vesselDid: () => DID, mintedByHex: () => VERIFYING_KEY, personaGroupId: "face", faceSeated: async () => true, faceDoor: { mint: async (url: string) => { mints.push(url); } } as never, deviceScoped: slug => slug === "daemon" });
    const a = resolver(control), b = resolver(otherControl);
    for (const kind of ["working", "draft", "personal"] as const) {
      const first = await a.slotDoc("daemon", kind);
      expect(first?.reach).toBe("vessel-only");
      expect((await control.get(`${VESSEL_STATE_HOME}/daemon-slot/${kind}/face`))?.tiddler.text).toBe(first?.url);
      expect((await a.slotDoc("daemon", kind))?.url).toBe(first?.url);
      expect((await b.slotDoc("daemon", kind))?.url).not.toBe(first?.url);
    }
    expect(mints).toEqual([]);
    await repo.shutdown();
  });

  test("RED: a device slot's document is named to the vessel's sealed map and in the vessel state BEFORE its first byte rests", async () => {
    const repo = makeIslandRepo({ syncPort: new MessageChannel().port1 });
    const control = new CompositeStore();
    control.addLayer({ bagId: VESSEL_STATE_HOME, store: new MemoryTiddlerStore(VESSEL_STATE_HOME), writable: true, defaultWritable: true });
    const events: string[] = [];
    const minter = {
      create: (v: never) => { events.push("create"); return repo.create(v); },
      import: (bytes: Uint8Array, args: { docId: never }) => {
        events.push(`import:${args.docId}:pointer=${Boolean(controlNamed[args.docId as string])}`);
        return repo.import(bytes, args as never);
      },
      flush: (ids?: string[]) => { events.push("flush"); return repo.flush(ids as never); },
    };
    const controlNamed: Record<string, boolean> = {};
    const resolver = makeSlotDocResolver({ repo: minter as never, daemonStore: control, state: control, catalog: null, vesselDid: () => DID, mintedByHex: () => VERIFYING_KEY,
      personaGroupId: "face", faceSeated: async () => true, faceDoor: { mint: async () => {} } as never, deviceScoped: (slug) => slug === "daemon",
      announceDevice: (kind, documentId) => { events.push(`announce:${kind}:${documentId}`); } });
    const put = control.put.bind(control);
    control.put = (async (...args: Parameters<typeof put>) => {
      const [record] = args;
      const id = (record.tiddler.text as string | undefined)?.replace(/^automerge:/, "");
      if (id) { controlNamed[id] = true; events.push(`pointer:${id}`); }
      return put(...args);
    }) as typeof put;
    const slot = await resolver.slotDoc("daemon", "working");
    const id = slot!.url.replace(/^automerge:/, "");
    expect(events).toEqual([`announce:working:${id}`, `pointer:${id}`, `import:${id}:pointer=true`, "flush"]);
    expect(events).not.toContain("create");
    await repo.shutdown();
  });

  test("RED (locked floor mints no device slot): over a locked vessel's floor (its key stays shut) the device slot refuses `vessel-locked`; no id announces, no document mints", async () => {
    const repo = makeIslandRepo({ syncPort: new MessageChannel().port1 });
    // A locked floor opened no vessel state: the resolver holds none, and the floor's registry refuses by the floor key's name.
    const control = new CompositeStore();
    const events: string[] = [];
    const minter = {
      create: (v: never) => { events.push("create"); return repo.create(v); },
      import: (bytes: Uint8Array, args: { docId: never }) => { events.push("import"); return repo.import(bytes, args as never); },
      flush: (ids?: string[]) => { events.push("flush"); return repo.flush(ids as never); },
    };
    const resolver = makeSlotDocResolver({ repo: minter as never, daemonStore: control, floor: floorRegistryOf(control, () => VESSEL_LOCKED), catalog: null, vesselDid: () => DID, mintedByHex: () => VERIFYING_KEY,
      faceSeated: async () => false, deviceScoped: (slug) => slug === "daemon", announceDevice: (kind) => { events.push(`announce:${kind}`); } });
    for (const kind of ["working", "draft", "personal"] as const) {
      await expect(resolver.slotDoc("daemon", kind)).rejects.toMatchObject({ refusal: VESSEL_LOCKED });
    }
    expect(events).toEqual([]);
    await repo.shutdown();
  });

  test("S1 — seated: the draft is the PersonaGroup × fingerprint binding, reach = face", async () => {
    const r = await rig({ seated: true });
    const doc = await r.resolver.draft("garden");
    expect(doc.reach).toBe("face");
    const fp = await computeRecipeFingerprint({ wikiDocId: r.wikiUrl, libraryBagDocIds: [] });
    const rec = await r.daemon.get(slotBindingKey(DRAFT_BINDINGS_PREFIX, fp, r.group));
    expect(rec?.tiddler["text"], "the binding record names the doc under the face's own group").toBe(doc.url);
    expect(await r.daemon.get(slotBindingKey(DRAFT_BINDINGS_PREFIX, fp)), "no entry stands at the floor's title").toBeNull();
    expect(rec?.tiddler["face-reach"]).toBe("face");
    await r.kh.dispose(); await r.repo.shutdown();
  });

  test("RED (two faces, one wiki): each seated face of one vessel binds its OWN draft and personal layer over the one daemon store", async () => {
    const a = await rig({ seated: true });
    const khB = new KeyhiveProvider();
    await khB.init({ seed: new Uint8Array(32).fill(5), eventStore: noopStore });
    const groupB = await khB.createGroup();
    const b = makeSlotDocResolver({
      repo: a.repo, daemonStore: a.daemon, keyhive: khB, catalog: makeCatalogAccessor(a.repo, a.catalogUrl),
      vesselDid: () => DID, mintedByHex: () => "0x" + "b".repeat(64), faceSeated: async () => true,
      personaGroupId: groupB.groupId, faceDoor: makeFaceBagDoor({ face: khB, groupId: groupB.groupId }) as never,
    });
    for (const kind of ["draft", "personal"] as const) {
      const first = (await a.resolver.slotDoc("garden", kind))!;
      const second = (await b.slotDoc("garden", kind))!;
      expect(second.url, `the second face mounts its own ${kind}, never the first face's sealed document`).not.toBe(first.url);
      expect(second.reach).toBe("face");
      // Idempotent on each face, and a read without a mint answers the face's own document.
      expect((await a.resolver.slotDoc("garden", kind))!.url).toBe(first.url);
      expect((await b.slotDoc("garden", kind))!.url).toBe(second.url);
      expect((await b.slotDoc("garden", kind, { mint: false }))?.url).toBe(second.url);
      expect((await a.resolver.slotDoc("garden", kind, { mint: false }))?.url).toBe(first.url);
    }
    await khB.dispose(); await a.kh.dispose(); await a.repo.shutdown();
  });

  test("S2 — unseated: the draft falls to the device floor keyed by the DID, says so, never throws", async () => {
    const r = await rig({ seated: false });
    const doc = await r.resolver.draft("garden");
    expect(doc.reach).toBe("vessel-only");
    const catalog = makeCatalogAccessor(r.repo, r.catalogUrl);
    expect(await catalog.urlOf(wikiDraftDocKey("garden", DID)), "the floor registers under the per-DID key").toBe(doc.url);
    const floorRecord = (await catalog.recordOf(wikiDraftDocKey("garden", DID)))!.tiddler;
    expect(floorRecord["face-reach"]).toBe("vessel-only");
    // The floor record names its doc, its reach and the device that minted it, and no moment.
    expect(Object.keys(floorRecord).filter((k) => k !== "title").sort()).toEqual(["face-reach", "kind", "minted-by", "text"]);
    expect(floorRecord["minted-by"]).toBe("0x" + "a".repeat(64));
    expect(floorRecord["kind"]).toBe("registry");
    // No binding record minted for the draft — the floor is the ONE truth while no seat stands.
    const fp = await computeRecipeFingerprint({ wikiDocId: r.wikiUrl, libraryBagDocIds: [] });
    expect(await r.daemon.get(`${DRAFT_BINDINGS_PREFIX}/${fp}`)).toBeNull();
    // Idempotent: a second call finds the same floor.
    expect((await r.resolver.draft("garden")).url).toBe(doc.url);
    await r.kh.dispose(); await r.repo.shutdown();
  });

  for (const seated of [true, false]) test(`a read's binding of a never-opened wiki mints, founds and binds nothing (${seated ? "seated" : "floor"}), and names the minting answer once the layers stand`, async () => {
    const doorMints: string[] = [];
    const r = await rig({ seated, doorMints });
    const trace = { wikiDocId: r.wikiUrl, libraryBagDocIds: [] as readonly string[] };
    const fp = await computeRecipeFingerprint(trace);
    const catalog = makeCatalogAccessor(r.repo, r.catalogUrl);
    const stands = async () => JSON.stringify([
      (await catalog.handle())!.doc(), r.ledger.d, (await r.daemon.storeForBag(DAEMON_BAG_ID)!.listVisible()), Object.keys(r.repo.handles).sort(), doorMints,
    ]);
    const before = await stands();
    const read = await r.resolver.bindings(fp, trace, "garden", { mint: false });
    expect(read).toMatchObject({ personalUrl: null, draftUrl: null, workingUrl: null });
    expect(await stands(), "every plane, ledger and document reads as it did").toBe(before);
    const opened = await r.resolver.bindings(fp, trace, "garden");
    expect(opened.personalUrl && opened.draftUrl, "a person's opening still mints").toBeTruthy();
    if (seated) expect(opened.workingUrl).toBeTruthy();
    expect(await r.resolver.bindings(fp, trace, "garden", { mint: false }), "one answer on both roads once the layers stand").toEqual(opened);
    await r.kh.dispose(); await r.repo.shutdown();
  });

  test("S4 — unseated, personal binds on the vessel's own key and says so", async () => {
    const r = await rig({ seated: false });
    const doc = await r.resolver.slotDoc("garden", "personal");
    expect(doc?.reach).toBe("vessel-only");
    expect((await r.resolver.slotDoc("garden", "personal", { mint: false }))?.url, "personal reads back what stands").toBe(doc?.url);
    await r.kh.dispose(); await r.repo.shutdown();
  });

  test("the working layer names itself to the vessel's map before its document materializes, on the first stand and on every later answer", async () => {
    const order: string[] = [];
    const r = await rig({ seated: true, order });
    const doc = (await r.resolver.slotDoc("garden", "working"))!;
    expect(order, "the naming leads the first byte").toEqual([`announce:garden:${doc.url}`, `materialize:${doc.url}`]);
    await r.resolver.slotDoc("garden", "working", { mint: false });
    expect(order.slice(2), "a later answer names it again and materializes nothing").toEqual([`announce:garden:${doc.url}`]);
    // CONTROL: a floor (no seat) stands no working layer, so nothing names one.
    const floor: string[] = [];
    const f = await rig({ seated: false, order: floor });
    await f.resolver.slotDoc("garden", "working", { mint: false });
    expect(floor).toEqual([]);
    await r.kh.dispose(); await r.repo.shutdown(); await f.kh.dispose(); await f.repo.shutdown();
  });

  test("K1 — a realm a mint founded while no mount stood its working layer (a cold wiki past the hold budget) answers a read with a document that stands", async () => {
    const order: string[] = [];
    const r = await rig({ seated: true, order });
    const realmId = await faceWorkingLayerRealm(r.kh, r.ledger, "garden", r.group, true);
    expect(realmId, "the mint founds the realm").not.toBeNull();
    const read = (await r.resolver.slotDoc("garden", "working", { mint: false }))!;
    expect(read.url).toBe(realmWorkingLayerDocUrl(realmId!, "garden"));
    expect(order, "the read materializes the realm's working layer document once").toEqual([`announce:garden:${read.url}`, `materialize:${read.url}`]);
    expect((await r.repo.find<LarDoc>(read.url as never)).doc(), "the document the read names stands in the repo").toBeDefined();
    await r.kh.dispose(); await r.repo.shutdown();
  });

  test("RED S5 — the one path: a wiki's working slot rests in its realm working layer, founded once on the first stand", async () => {
    const r = await rig({ seated: true });
    expect(await r.resolver.slotDoc("garden", "working", { mint: false }), "a read before the first stand founds nothing").toBeNull();
    const doc = await r.resolver.slotDoc("garden", "working");
    const entries = ledgerWorkingLayers(r.ledger.doc());
    expect(entries).toHaveLength(1);
    expect(doc).toEqual({ url: realmWorkingLayerDocUrl(entries[0]!.realmId, "garden"), reach: "face" });
    // The working bag rides this vessel's key Document for the realm: the face's own hive holds its seat there.
    expect(r.kh.docIdOfBag(wikiSlotUri("garden", "working"))).toBe(`0x${workingLayerKeyDocs(r.ledger.doc(), entries[0]!.realmId, "garden")[0]}`);
    const trace = { wikiDocId: r.wikiUrl, libraryBagDocIds: [] as readonly string[] };
    expect((await r.resolver.bindings(await computeRecipeFingerprint(trace), trace, "garden")).workingUrl).toBe(doc?.url);
    // A replay founds nothing new: the ledger still names one realm, and the slot the same document.
    expect((await r.resolver.slotDoc("garden", "working"))?.url).toBe(doc?.url);
    expect(ledgerWorkingLayers(r.ledger.doc())).toHaveLength(1);
    // No binding record names the working document: the ledger's realm and the slug alone find it.
    expect((await r.daemon.listVisible()).filter((t) => t.includes("working"))).toEqual([]);
    await r.kh.dispose(); await r.repo.shutdown();
  });

  test("RED S6 — a vessel that wears no face stands no working layer: the slot refuses `no-face`, a read answers none", async () => {
    const r = await rig({ seated: false, faceless: true });
    await expect(r.resolver.slotDoc("garden", "working")).rejects.toMatchObject({ name: "WorkingSlotRefusal", reason: "no-face" });
    expect(await r.resolver.slotDoc("garden", "working", { mint: false })).toBeNull();
    expect(ledgerWorkingLayers(r.ledger.doc()), "nothing founds").toEqual([]);
    await r.kh.dispose(); await r.repo.shutdown();
  });

  test("RED S6b — the faceless floor's mount binds its wiki with no working url, and founds nothing", async () => {
    const r = await rig({ seated: false, faceless: true });
    const trace = { wikiDocId: r.wikiUrl, libraryBagDocIds: [] as readonly string[] };
    const out = await r.resolver.bindings(await computeRecipeFingerprint(trace), trace, "garden");
    expect(out.workingUrl, "a floor stands no wiki working layer").toBeNull();
    expect(out.draftUrl).toMatch(/^automerge:/);
    expect(out.personalUrl).toMatch(/^automerge:/);
    expect(ledgerWorkingLayers(r.ledger.doc()), "nothing founds").toEqual([]);
    await r.kh.dispose(); await r.repo.shutdown();
  });

  for (const seated of [true, false]) {
    test(`★ S3 — THE WELD (${seated ? "seated" : "unseated"}): four sites, ONE draft doc ★`, async () => {
      const r = await rig({ seated });
      const catalog = makeCatalogAccessor(r.repo, r.catalogUrl);
      const sites: Record<string, string> = {};

      // ① the island's slot grant
      const trace = { wikiDocId: r.wikiUrl, libraryBagDocIds: [] as readonly string[] };
      sites["island grant"] = (await r.resolver.bindings(await computeRecipeFingerprint(trace), trace, "garden")).draftUrl;
      // ② the host mount's read (through the daemon proxy, the same call)
      sites["host mount"] = (await r.resolver.draft("garden")).url;
      // ③ wiki init reports the doc it resolves
      const init = await makeInitWikiReactor({
        repo: r.repo, catalog, rootDir: "", vesselDid: () => DID,
        resolveDraftDoc: (slug) => r.resolver.draft(slug),
      })({ slug: "garden" }, { daemon: r.daemon, invocation: { requestId: "i" } as never, cap: async () => ({ ok: true }) });
      sites["wiki init"] = String(init["draftDocUrl"]);
      // ④ prune-stale reads the same doc
      const prune = await makePruneStaleReactor({
        repo: r.repo, catalog, rootDir: "", vesselDid: () => DID, composite: r.daemon,
        resolveDraftDoc: (slug) => r.resolver.draft(slug),
      })({ slug: "garden" }, { daemon: r.daemon, invocation: { requestId: "p" } as never, cap: async () => ({ ok: true }) });
      sites["prune-stale"] = String(prune["draftDocUrl"]);

      const urls = new Set(Object.values(sites));
      expect(urls.size, `the sites disagree: ${JSON.stringify(sites, null, 2)}`).toBe(1);
      expect([...urls][0]).toMatch(/^automerge:/);
      await r.kh.dispose(); await r.repo.shutdown();
    });
  }
});
