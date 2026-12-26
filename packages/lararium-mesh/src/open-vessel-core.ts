/**
 * open-vessel-core — the ONE composable vessel, in code (mesh-resident).
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/open-vessel. A vessel IS a composition:
 * a keel naming which sovereign pieces it carries + the few substrate values each
 * resolves native-first. Node and browser differ ONLY in capabilities, never in
 * structure (Ink & Switch): both walk this ONE protocol sequence.
 *
 * VM-FREE by design — this owns the substrate-level keel (composite cascade,
 * genesis island layer, social plane, daemon doc, wiki-slot layers), so it lives in
 * mesh, NOT tw5. The VM-focused pieces (daemon-VM spawn, primary-wiki mount, island
 * pool) stay in the platform keel / tw5. The one tw5-class the keel needs — the
 * volatile temp store — injects as `tempStore`, so mesh holds zero tw5 dep.
 *
 * NO `if (platform)` enters here. A capability the keel omits simply does not run.
 * The shore for every capability stays open on both substrates so the browser SHALL
 * grow into init/PersonaGroup/genesis/corpus/residency.
 */

import { wearOf } from "./repo-wear.js";
import type { Repo, DocHandle, AutomergeUrl, DocumentId } from "@automerge/automerge-repo";
import type { LarOpenPhase } from "./lararium-vessel.js";
import { CompositeStore } from "./composite-store.js";
import type { LarTiddlerStore } from "./tiddler-store.js";
import { AutomergeDocStore, markStandIn, releaseStandIn, sealedUnopened } from "./automerge-doc-store.js";
import { nameDocumentFor, sealedLoadEnding } from "./wait-handle.js";
import { findOrThrow, WorkingDocumentUnavailableRefusal } from "./find-or-throw.js";
import { emptyLarDoc, tiddlerText, type LarDoc } from "./base-doc.js";
import { personaSiblingBagIds } from "./persona-scope.js";
import { BAG_IDS, DAEMON_BAG_ID, FLOOR_DOC_URI } from "./lar-uris.js";
import type { PersonaPlaneRef } from "./persona-planes.js";
import { isPlaceWiki, slotLayerFlags, wikiBagUri, wikiSlotUri } from "./wiki-recipe.js";
import { resolveBootDoc, isStillJoining } from "./boot-resolver.js";
import { isCondemned, isSealedVerdict, isUnresolved, type DocLoadProbe, type ProbeResult } from "./doc-load-probe-contract.js";
import { storedLarRecord } from "./stored-record.js";
import { resolveCatalogEntry } from "./catalog-entry.js";
import { floorCanonAddress } from "./house-canon-doc.js";
import { isHouseCanonBag } from "./kahu-canon-reach.js";
import { PLANE_LABELS } from "./plane-labels.js";
import { ownEntry } from "./stored-value.js";
import type { EndableWait } from "./nalu/waits.js";
import { documentIdOfUrl } from "./document-id.js";

/** The race mark a plane's query reads while no source holds its bytes (`unsyncedOf`). */
const UNSYNCED: unique symbol = Symbol("unsynced");

/**
 * The doc URLs a vessel's bootstrap resolves.
 *
 * ONLY `daemonUrl` stands required. A founding stands a PLACE first — the daemon bag, the vessel's own Keyhive
 * individual, the hearth-true-name — and the FACE lands later by an operator act, so a vessel that carries
 * and serves while holding no persona names NO social plane here. Absence reads as the waking floor, never
 * as a torn founding: the boot path refuses a HALF face (some pins standing, others absent) exactly as
 * `bootDaemonKeyhive` does, so fewer caps never buys a softened gate.
 */
export interface VesselBootstrap {
  identitiesUrl?: string;
  circlesUrl?:   string;
  sessionsUrl?:  string;
  intentsUrl?:   string;
  daemonUrl:      string;
  /** The mounted PersonaGroup plane's doc URL — founded alongside the daemon bag. */
  personaUrl?:    string;
  /**
   * The mounted plane's BAG ID, derived from that PersonaGroup's own doc id (`personaBagIdFor`).
   *
   * It travels beside the url rather than being recomputed here, because a vessel resolves "the plane I
   * stand in" ONCE — at the boot path that reads its own sentinels — and everything downstream carries the
   * absolute name (persona-planes, and canon at persona-circle#the-plane-name).
   */
  personaBagId?:  string;
  /**
   * EVERY PersonaGroup plane this vessel carries — the one it mounts among them, and the rest it merely
   * holds. Registration walks all of them; the mount takes exactly one (`persona-planes`).
   */
  personaPlanes:  readonly PersonaPlaneRef[];
}

/**
 * VesselKeel — the composition a vessel supplies. NOT a host port: a record of the
 * substrate atoms each sovereign piece resolves native-first + the capability pieces
 * the vessel currently holds. Closures own their substrate; the core never branches.
 */
export interface VesselKeel {
  // ── substrate atoms (resolved native-first by each piece) ──
  repo:          Repo;
  catalogHandle: DocHandle<LarDoc>;
  /** Resolve the requested document through its source.
   *
   *  ⚠ NOT `allowableStates` — that option carries an upstream deprecation tag and takes no effect in the
   *  pinned automerge-repo, so a strategy resting on it rests on nothing. Progress reads through
   *  `findWithProgress`, which reports per-source state rather than one collapsed verdict.
   *
   *  `bagId` names the bag the document belongs to where the caller knows it: the map before the bytes
   *  (`waitHandle`'s own `bagId`), so a sealed bag's document the map names nothing for yet never rests clear. */
  waitHandle:    <T>(url: AutomergeUrl, bagId: string) => Promise<DocHandle<T>>;
  /** Genesis island piece → handle + coreHash + the social-plane bootstrap it carries.
   *  Genesis REQUIRED (coreless boot deleted) — the vessel derives bootstrap from the
   *  island (or the init JSON) here, so it resolves together with genesis, not before. */
  loadGenesis:   () => Promise<{ islandHandle: DocHandle<LarDoc>; coreHash: string; bootstrap: VesselBootstrap }>;
  /** The volatile temp store (a LarTiddlerStore — node/browser pass MemoryTiddlerStore). */
  tempStore:     () => LarTiddlerStore;

  // ── capability pieces (absent = not-yet-held; the shore stays open) ──
  loadCorpora?:  (composite: CompositeStore) => Promise<void>;
  /** L1/L2: probe a social-plane doc's load in a disposable boundary AHEAD of the live
   *  repo materializing it. Absent = skip the probe (the doc resolves straight through —
   *  the pre-hardening path). The node injects a child_process probe; a browser a Worker. */
  docLoadProbe?: DocLoadProbe;
  /** The refusal a sealed document's latest keyed load ended on (`SealedDocumentStore#refusalOf`). A sealed plane whose load
   *  ends quarantines only on integrity evidence (`isIntegrityRefusal`); any other ending, or none named (absent port),
   *  leaves it pending: read-only, no bytes moved, nothing held. */
  sealedRefusalOf?: (documentId: string) => string | null;
  /** L2: quarantine a condemned doc — the platform MOVES its bytes aside (nodefs rename /
   *  IndexedDB key-drop). Fires only when the probe condemns; names the plane it mounted as, so the record can tell a
   *  plane a sibling device carries. */
  quarantineDoc?: (result: ProbeResult, bagId: string) => void;
  /** L3: attempt a clean-tail recovery of a condemned doc AHEAD of quarantine — the platform
   *  verifies the doc's clean record-prefix loads in isolation, MOVES only the torn tail aside
   *  (keeping the verified prefix), and returns the re-verified `status:"ok"` verdict. Returns
   *  null when the base itself is torn (unrecoverable — the whole-doc quarantine still fires).
   *  Absent = no recovery; every condemn falls straight to quarantine, as before. */
  recoverCleanTail?: (result: ProbeResult) => Promise<ProbeResult | null>;

  /**
   * THE SYSTEM CANON THE SHORE NAMES: the live `lararium` document url this vessel holds, from the Kahu
   * realm's standing registrations (road `W26`). A shore that names none mounts no layer, so a vessel outside the
   * Kahu cabal holds no such document and reads the floor through `@floor`. The keel reads no catalog entry for it.
   * REQUIRED (T22, test-recut-road): the node's keel stands its protected-canon holder here, so a keel that omitted it
   * would leave that holder unstood for good; a keel that holds no canon says so by name, `async () => ({})`.
   */
  systemCanon:   () => Promise<{ readonly lararium?: string }>;

  // ── opts ──
  onPhase?:      (p: LarOpenPhase) => void;
}

/** One social-plane doc's boot outcome — mounted live, promoted from a clean-tail recovery,
 *  or mounted degraded (read-only blank). */
export interface MountEntry {
  readonly bagId: string;
  readonly documentId: string;
  /** `pending` (H2) — the probe (or its clean-tail recovery) answered with NO verdict (its own
   *  patience spent, or a signal-less boundary death): the plane mounts read-only blank, no
   *  bytes move, and a later re-probe (doctor, or an operator receipt) decides. Distinct from
   *  `degraded`, which only ever follows real integrity evidence.
   *  `sealed` — the probe read sound sealed envelopes and no inner byte: the plane mounts read-only over its OWN id until
   *  the keyed load opens it (the entry then reads `mounted`, the plane writable over the same handle), refuses on
   *  integrity evidence (the entry then reads `degraded`, the document quarantined), or ends on liveness or a foreign
   *  face (the entry then reads `pending`, no bytes moved). Never a writable blank. */
  readonly status: "mounted" | "promoted" | "degraded" | "pending" | "sealed";
  /** names the condemnation when status=degraded, the clean-tail cut when status=promoted, or
   *  the unresolved reason when status=pending. */
  readonly reason?: string;
}

/** The degraded-boot manifest — what mounted live, what came up read-only after a condemn. */
export interface MountManifest {
  readonly entries: readonly MountEntry[];
  /** true once any plane mounts degraded — a live-but-not-write-ready vessel. */
  readonly degraded: boolean;
}

/** What the keel assembles before the wiki recipe mounts daemon + wiki. */
/** The urls of one face's planes, as the bootstrap names them; a place that wears none names none. */
export type FacePlaneUrls = Pick<VesselBootstrap, "personaBagId" | "personaUrl" | "identitiesUrl" | "circlesUrl" | "sessionsUrl" | "intentsUrl">;

export interface VesselCoreAssembly {
  repo:          Repo;
  composite:     CompositeStore;
  catalogHandle: DocHandle<LarDoc>;
  islandHandle:  DocHandle<LarDoc>;
  /** The live lararium canon, its own doc apart from the oracle: null on a vessel outside the Kahu cabal, which reads the floor
   *  through `@floor`. The keel never mints; the Kahu realm's registrations name the document (`keel.systemCanon`). */
  larariumHandle: DocHandle<LarDoc> | null;
  coreHash:      string;
  /** L2: which social planes mounted live vs degraded (read-only after a condemn). A `sealed` entry moves later, in place,
   *  to `mounted`, `degraded` (and `degraded` turns true) or `pending` as its keyed load opens, refuses on integrity
   *  evidence, or ends with none. */
  mountManifest: MountManifest;
  /** Settles once every `sealed` plane's keyed load opened or refused. A load waiting on a session that never stands
   *  keeps it open; nothing in the boot awaits it. */
  sealedMounts: Promise<void>;
  /** THE PLANES STANDING UNSYNCED (`mountUnsynced`), each a wait the person may end: the wait board's `plane/<bag>` road. */
  planeWaits: () => readonly EndableWait[];
  /** THE WORN FACE'S PLANES TURN: the standing face's layers leave this composite whole, then the named face's mount in their seat.
   *  A bootstrap that names no face leaves none mounted. */
  turnFace: (face: FacePlaneUrls) => Promise<void>;
  /** Hears each move of `planeWaits` (a plane's bytes land, or a wait ends); answers its unsubscribe. */
  onPlaneWaitsMoved: (listener: () => void) => () => void;
}

/** Strip the `automerge:` scheme, leaving the documentId the storage path shards on. */
function documentIdFromUrl(url: string): string {
  return documentIdOfUrl(url) ?? url;
}

const blankDoc = (repo: Repo): DocHandle<LarDoc> => repo.create<LarDoc>(emptyLarDoc());
/** A degraded or pending doc's read-only blank: it reads empty and stands in, unread, so a delete above it raises a kāpae. */
/** A blank document minted for `bagId`, named for that bag before its first byte moves (`nameDocumentFor`). */
const blankDocFor = (repo: Repo, bagId: string): DocHandle<LarDoc> => { const handle = blankDoc(repo); nameDocumentFor(repo, handle.documentId, bagId); return handle; };
const standIn = (repo: Repo): DocHandle<LarDoc> => { const handle = blankDoc(repo); markStandIn(handle); return handle; };

/** Canon layer (the lararium bag): writable, defaultWritable:false. */
function addSubstrateLayer(composite: CompositeStore, bagId: string, handle: DocHandle<LarDoc>, repo: Repo): void {
  composite.addLayer({ bagId, store: new AutomergeDocStore(handle, bagId, wearOf(repo)), writable: true, defaultWritable: false });
}
/** Read-only layer (catalog registry, corpus bags). */
function addReadOnlyLayer(composite: CompositeStore, bagId: string, handle: DocHandle<LarDoc>, repo: Repo): void {
  composite.addLayer({ bagId, store: new AutomergeDocStore(handle, bagId, wearOf(repo)), writable: false });
}

/**
 * Assemble the shared vessel keel: catalog floor, genesis island canon layer,
 * the lararium canon bag, social plane, daemon doc — plus the corpus capability piece when held.
 * The phase sequence holds invariant; each piece resolves its substrate via the keel.
 */
export async function assembleVessel(keel: VesselKeel): Promise<VesselCoreAssembly> {
  const { repo, catalogHandle, waitHandle, loadGenesis } = keel;
  const emit = (p: LarOpenPhase) => keel.onPhase?.(p);

  const composite = new CompositeStore();
  addReadOnlyLayer(composite, BAG_IDS.catalog, catalogHandle, repo);

  // ── genesis island (REQUIRED — coreless boot deleted) + the bootstrap it carries ──
  const { islandHandle, coreHash, bootstrap } = await loadGenesis();
  addSubstrateLayer(composite, BAG_IDS.floor, islandHandle, repo);
  // The lararium bag — the LIVE system document, mounted only from what the shore names (`keel.systemCanon`):
  // the Kahu realm's standing registrations on a vessel whose cabal admitted its group. No catalog entry names the bag.
  // The named document resolves through the tideline resolver, never the blank-mint fallback: a document that has not
  // reached this vessel yet surfaces a typed StillJoining and the layer is skipped, never a ghost minted over it.
  const named = await keel.systemCanon();
  let larariumHandle: DocHandle<LarDoc> | null = null;
  if (named.lararium) {
    const resolved = await resolveBootDoc<LarDoc>(repo, named.lararium as AutomergeUrl, {
      tideline: "mesh-shared", scale: "dreamnet", label: `${PLANE_LABELS.lararium} (the Kahu realm's live canon)`,
    });
    if (isStillJoining(resolved)) {
      void resolved.ready.then(handle => { larariumHandle = handle as DocHandle<LarDoc>; addSubstrateLayer(composite, BAG_IDS.lararium, larariumHandle, repo); }, error => console.warn(String(error)));
    } else {
      larariumHandle = resolved;
      addSubstrateLayer(composite, BAG_IDS.lararium, larariumHandle, repo);
    }
  }
  const existingRef = tiddlerText(ownEntry(catalogHandle.doc()?.tiddlers, FLOOR_DOC_URI)) ?? null;
  if (existingRef !== islandHandle.url) {
    catalogHandle.change((doc) => {
      doc.tiddlers[FLOOR_DOC_URI] = storedLarRecord(FLOOR_DOC_URI, { text: islandHandle.url }, "vessel-boot");
    });
  }
  // The live house canon rests in the Kahu realm, never in the catalog registry. The catalog registry serves USER bag
  // oracles (ocap grants); the realm's registrations serve the cabal's live documents; the crossroads plane serves
  // public/infrastructure answers. Each registry has its one owner.
  emit("island-ready");

  // ── social plane (resolveHandle encodes the seed policy) + daemon doc ──
  // Route symmetry: the base-canon docs above resolve through the graceful tideline
  // resolver; the social plane earns the same discipline here. A `docLoadProbe` (when the
  // keel holds one) materializes each doc in a disposable boundary FIRST — a condemned
  // doc gets quarantined and mounts as a read-only blank (writable:false, so no write forks
  // into the placeholder), and the manifest marks the vessel degraded. Absent a probe, the
  // doc resolves straight through, as before.
  const resolve = (url: AutomergeUrl, bagId: string) => waitHandle<LarDoc>(url, bagId);
  const entries: MountEntry[] = [];
  const manifest: { entries: MountEntry[]; degraded: boolean } = { entries, degraded: false };
  /** One plane's line in the manifest: `set` moves it in place, and a plane that left the composite (`turnFace`) moves nothing more. */
  interface PlaneSeat { readonly set: (entry: MountEntry) => void; readonly here: () => boolean }
  const seatEntry = (entry: MountEntry): PlaneSeat => {
    let now = entry;
    entries.push(entry);
    return { here: () => entries.includes(now), set: (next) => { const i = entries.indexOf(now); if (i !== -1) entries[i] = now = next; } };
  };
  const sealedSettling: Promise<void>[] = [];
  /** The planes standing unsynced, by bag (`mountUnsynced`): the wait board's `plane/<bag>` road. */
  const planeWaiting = new Map<string, EndableWait>();
  const planeWaitListeners = new Set<() => void>();
  const planeWaitsMoved = (): void => { for (const listener of [...planeWaitListeners]) listener(); };
  /**
   * A SEALED PLANE WAITS FOR ITS KEY, NEVER FOR A WINDOW. The probe read sound envelopes and no inner byte, so nothing
   * vouches that the document opens. The plane mounts read-only over its own id (the handle the keyed load fills), never
   * through the blank writable fallback: a stand-in under a fresh id would take the late merge and write it under an id
   * the bag map does not name. The keyed load that opens re-mounts the plane writable over the same handle; one that
   * refuses on integrity evidence (a value the holder does not hold, a sequence cut short) takes the condemn path: the
   * quarantine, held across boots, and the read-only stand-in; a load that ends on liveness or a foreign face settles
   * `pending`. The clean-tail cut is skipped there: its framing walk reads no byte inside
   * a sealed record, so it would keep the very record the key refused.
   */
  const mountSealed = (bagId: string, documentId: string, url: string, reason: string): void => {
    const progress = repo.findWithProgress<LarDoc>(url as AutomergeUrl);
    const own = (repo.handles as Record<DocumentId, DocHandle<LarDoc> | undefined>)[documentId as DocumentId];
    const reading = own ?? standIn(repo);
    markStandIn(reading);
    const at = seatEntry({ bagId, documentId, status: "sealed", reason });
    let mounted = new AutomergeDocStore(reading, bagId, wearOf(repo));
    composite.addLayer({ bagId, store: mounted, writable: false });
    const mountWritable = (store: AutomergeDocStore): void => {
      const index = composite.layerIds.indexOf(bagId);
      composite.removeLayer(bagId);
      mounted.dispose();
      mounted = store;
      composite.addLayer({ bagId, store, writable: true, defaultWritable: false }, index);
    };
    sealedSettling.push(sealedLoadEnding(progress, documentId, keel.sealedRefusalOf).then((ending) => {
      if (!at.here()) return;
      if (ending.status === "opened") {
        releaseStandIn(reading);
        mountWritable(new AutomergeDocStore(ending.handle, bagId, wearOf(repo)));
        at.set({ bagId, documentId, status: "mounted" });
      } else if (ending.status === "refused") {
        // ONLY INTEGRITY EVIDENCE MOVES BYTES (`sealedLoadEnding`): the quarantine, held across boots, and the read-only layer
        // over the real handle stays as it stands, still reading unknown, so no write reaches it.
        const verdict = { documentId, status: "load-error" as const, reason: `sealed: the keyed load refused (${ending.why})` };
        keel.quarantineDoc?.(verdict, bagId);
        at.set({ bagId, documentId, status: "degraded", reason: `${verdict.status}: ${verdict.reason}` });
        manifest.degraded = true;
      } else {
        // Liveness (no session yet, the rest standing down at a stop), a foreign face, custody, or no named refusal: read-only,
        // nothing moved, nothing held, nothing minted at a stop, and the next boot probes it fresh.
        at.set({ bagId, documentId, status: "pending", reason: `sealed: the keyed load ended with no integrity evidence (${ending.why}); no bytes moved, the next boot probes it again` });
      }
    }));
  };
  const mountSocial = async (bagId: string, url: string): Promise<void> => {
    const documentId = documentIdFromUrl(url);
    if (keel.docLoadProbe) {
      const verdict = await keel.docLoadProbe.probe(documentId);
      if (verdict.held) {
        // AN ID ALREADY IN QUARANTINE STAYS HELD. Its bytes rest aside from an earlier condemn, so the store holds none
        // under this id, and a load would read a fresh blank and mount writable over an orphan no pointer names. No
        // recovery, no second move: the degraded stand-in, read-only, until a hand act restores or releases the id.
        manifest.degraded = true;
        entries.push({ bagId, documentId, status: "degraded", reason: `${verdict.status}: ${verdict.reason ?? ""}`.trim() });
        composite.addLayer({ bagId, store: new AutomergeDocStore(standIn(repo), bagId, wearOf(repo)), writable: false });
        return;
      }
      if (isSealedVerdict(verdict)) {
        mountSealed(bagId, documentId, url, `sealed: ${verdict.sealed ?? "?"} record(s) rest sealed; the keyed load decides`);
        return;
      }
      if (isCondemned(verdict)) {
        // L3 — before condemning the whole doc, try a clean-tail recovery: verify the doc's
        // clean record-prefix loads in isolation, then drop only the torn tail. A promoted
        // doc mounts WRITABLE from its verified prefix (a suffix of edits lost, never a tear
        // kept), and the vessel stays whole. Only a VERIFIED `status:"ok"` promotion counts —
        // the recovery attempt itself answering `unresolved` (H2: its own patience spent, or
        // a signal-less death) is NOT a promotion, and falls straight through to the ORIGINAL
        // condemn's quarantine (real integrity evidence already stands on the base verdict).
        const promoted = keel.recoverCleanTail ? await keel.recoverCleanTail(verdict) : null;
        if (promoted && isSealedVerdict(promoted)) {
          const cut = promoted.cleanTail;
          mountSealed(bagId, documentId, url, `clean-tail: kept ${cut?.kept ?? "?"}, moved ${cut?.movedAside.length ?? "?"} aside; the kept records rest sealed, so the keyed load decides`);
          return;
        }
        if (promoted && promoted.status === "ok") {
          composite.addLayer({ bagId, store: new AutomergeDocStore(await resolve(url as AutomergeUrl, bagId), bagId, wearOf(repo)), writable: true, defaultWritable: false });
          const cut = promoted.cleanTail;
          entries.push({ bagId, documentId, status: "promoted", reason: cut ? `clean-tail: kept ${cut.kept}, moved ${cut.movedAside.length} aside` : "clean-tail recovery" });
          return;
        }
        keel.quarantineDoc?.(verdict, bagId);
        manifest.degraded = true;
        entries.push({ bagId, documentId, status: "degraded", reason: `${verdict.status}: ${verdict.reason ?? ""}`.trim() });
        // Read-only blank stands in — the plane reads empty until L4 rematerializes it,
        // and no write forks a placeholder the real doc will later reconcile against.
        composite.addLayer({ bagId, store: new AutomergeDocStore(standIn(repo), bagId, wearOf(repo)), writable: false });
        return;
      }
      if (isUnresolved(verdict)) {
        // H2 — a probe TIMEOUT (or a signal-less boundary death) is LIVENESS, never a safety
        // verdict: this door never learned whether the doc is sound. Neither quarantine (no
        // bytes move) nor the writable floor (no write forks a stand-in the real doc will
        // later reconcile against) — a read-only blank, named `pending`, until a later
        // re-probe (doctor, or an operator receipt) actually decides.
        entries.push({ bagId, documentId, status: "pending", reason: `${verdict.status}: ${verdict.reason ?? ""}`.trim() });
        composite.addLayer({ bagId, store: new AutomergeDocStore(standIn(repo), bagId, wearOf(repo)), writable: false });
        return;
      }
    }
    const resolving = resolve(url as AutomergeUrl, bagId);
    const first = await Promise.race([resolving, unsyncedOf(url, resolving)]);
    if (first === UNSYNCED) { mountUnsynced(bagId, documentId, url, resolving); return; }
    mountResolved(bagId, documentId, url, first);
  };
  /**
   * A PLANE NO SOURCE HOLDS YET NEVER HOLDS THE BOOT. A joined leaf names its face's shared planes off the admit before any
   * byte of them rests here, and its own crossing opens them to the hearth only after the face proof, which runs after this
   * assembly (an unsynced plane proves from the admit's acts). A boot that awaited the bytes here would wait on a fetch its
   * own gate withholds until the boot passes. So the plane mounts read-only over its own id, its entry reads `pending`, and
   * it stands on the wait board (`planeWaits`) until a peer's sync lands it; the landing re-mounts it writable over the same
   * handle, in the same layer seat. The person's word ends the wait: the plane stays read-only and the next boot reads it again.
   */
  const unsyncedOf = (url: string, settled: Promise<unknown>): Promise<typeof UNSYNCED> => new Promise((heard) => {
    const progress = repo.findWithProgress<LarDoc>(url as AutomergeUrl);
    let off: () => void = () => {};
    let done = false;
    const read = (state: { state: string }): void => {
      if (done || state.state !== "unavailable") return;
      done = true; off(); heard(UNSYNCED);
    };
    off = progress.subscribe(read);
    read(progress.peek());
    if (done) off();
    void settled.then(() => { done = true; off(); }, () => { done = true; off(); });
  });
  const mountUnsynced = (bagId: string, documentId: string, url: string, resolving: Promise<DocHandle<LarDoc>>): void => {
    const own = (repo.handles as Record<DocumentId, DocHandle<LarDoc> | undefined>)[documentId as DocumentId];
    const reading = own ?? standIn(repo);
    markStandIn(reading);
    const at = seatEntry({ bagId, documentId, status: "pending", reason: "unsynced: no source holds it yet; it mounts writable once a peer's sync lands it" });
    const store = new AutomergeDocStore(reading, bagId, wearOf(repo));
    composite.addLayer({ bagId, store, writable: false });
    let ended = false;
    planeWaiting.set(bagId, {
      wait: `plane/${bagId}`,
      waitsOn: `the ${bagId} plane's bytes (${documentId}), which no source has synced here yet`,
      blocker: null,
      ends: "the plane stays read-only for this boot and the next boot reads it again",
      end: (why: string) => {
        ended = true;
        planeWaiting.delete(bagId);
        at.set({ bagId, documentId, status: "pending", reason: `unsynced: the person ended its wait (${why}); it stays read-only, and the next boot reads it again` });
        planeWaitsMoved();
        return { plane: bagId, readOnly: true };
      },
    });
    planeWaitsMoved();
    void resolving.then((handle) => {
      if (ended) return;
      planeWaiting.delete(bagId);
      if (handle === reading && sealedUnopened(handle) === undefined) releaseStandIn(handle);
      const index = composite.layerIds.indexOf(bagId);
      composite.removeLayer(bagId);
      store.dispose();
      mountResolved(bagId, documentId, url, handle, at, index);
      planeWaitsMoved();
    }, (error: unknown) => {
      if (ended) return;
      planeWaiting.delete(bagId);
      at.set({ bagId, documentId, status: "pending", reason: `unsynced: its load failed (${error instanceof Error ? error.message : String(error)}); no bytes moved, the next boot reads it again` });
      planeWaitsMoved();
    });
  };
  const mountResolved = (bagId: string, documentId: string, url: string, handle: DocHandle<LarDoc>, seat?: PlaneSeat, index?: number): void => {
    const put = (entry: MountEntry): PlaneSeat => { if (seat === undefined) return seatEntry(entry); seat.set(entry); return seat; };
    composite.addLayer({ bagId, store: new AutomergeDocStore(handle, bagId, wearOf(repo)), writable: true, defaultWritable: false }, index !== undefined && index >= 0 ? index : undefined);
    if (sealedUnopened(handle) === undefined) { put({ bagId, documentId, status: "mounted" }); return; }
    // A SEALED PLANE STILL LOADING, WITH NO PROBE AHEAD OF IT: `waitHandle` held it read-only over its own id (a write
    // refuses by name until the keyed load opens it, and its door moves the bytes aside on integrity evidence). The entry
    // reads `sealed` and moves, in place, as the load ends.
    const at = put({ bagId, documentId, status: "sealed", reason: "sealed: read-only over its own id while its keyed load waits" });
    sealedSettling.push(sealedLoadEnding(repo.findWithProgress<LarDoc>(url as AutomergeUrl), documentId, keel.sealedRefusalOf).then((ending) => {
      if (!at.here()) return;
      if (ending.status === "opened") { at.set({ bagId, documentId, status: "mounted" }); return; }
      if (ending.status === "refused") {
        at.set({ bagId, documentId, status: "degraded", reason: `load-error: sealed: the keyed load refused (${ending.why})` });
        manifest.degraded = true;
        return;
      }
      at.set({ bagId, documentId, status: "pending", reason: `sealed: the keyed load ended with no integrity evidence (${ending.why}); no bytes moved, the next boot reads it again` });
    }));
  };
  // A PLACE names no social plane, so each mount rides its own url standing. A faceless vessel carries
  // and serves with these absent — the waking floor, reached by founding rather than by falling.
  //
  // THE NAME IS THE INDEX. The four sibling planes that travel with a face answer to names derived off the SAME
  // tag as the persona plane already mounted here, so the plane id in hand yields its own siblings and
  // nothing stores a second copy to drift from. A vessel that names no persona plane names none of them.
  let facePlanes: readonly string[] = [];
  const mountFaceSiblings = async (planes: FacePlaneUrls): Promise<void> => {
    const face = planes.personaBagId ? personaSiblingBagIds(planes.personaBagId) : null;
    if (!face) return;
    facePlanes = [face.identities, face.circles, face.sessions, face.intents, planes.personaBagId!];
    if (planes.identitiesUrl) await mountSocial(face.identities, planes.identitiesUrl);
    if (planes.circlesUrl)    await mountSocial(face.circles,    planes.circlesUrl);
    if (planes.sessionsUrl)   await mountSocial(face.sessions,   planes.sessionsUrl);
    if (planes.intentsUrl)    await mountSocial(face.intents,    planes.intentsUrl);
  };
  await mountFaceSiblings(bootstrap);
  await mountSocial(DAEMON_BAG_ID,      bootstrap.daemonUrl);
  // The PersonaGroup plane this vessel stands in, mounted under its own derived name. Exactly one face
  // mounts: the composite resolves a title by walking layers, so a second writable plane would answer
  // reads meant for the first, in load order — and one face's circles would answer for another's.
  const mountPersona = async (planes: FacePlaneUrls): Promise<void> => {
    if (planes.personaBagId && planes.personaUrl) await mountSocial(planes.personaBagId, planes.personaUrl);
  };
  await mountPersona(bootstrap);
  const turnFace = async (planes: FacePlaneUrls): Promise<void> => {
    for (const bagId of facePlanes) {
      planeWaiting.get(bagId)?.end("another face took its seat");
      await composite.removeLayerLive(bagId);
      const at = entries.findIndex((entry) => entry.bagId === bagId);
      if (at !== -1) entries.splice(at, 1);
    }
    facePlanes = [];
    await mountFaceSiblings(planes);
    await mountPersona(planes);
  };
  const mountManifest: MountManifest = manifest;
  const sealedMounts = Promise.all(sealedSettling).then(() => undefined);

  if (keel.loadCorpora) {
    await keel.loadCorpora(composite);
    emit("corpus-ready");
  }

  const planeWaits = (): readonly EndableWait[] => [...planeWaiting.values()];
  const onPlaneWaitsMoved = (listener: () => void): (() => void) => { planeWaitListeners.add(listener); return () => { planeWaitListeners.delete(listener); }; };
  return { repo, composite, catalogHandle, islandHandle, larariumHandle, coreHash, mountManifest, sealedMounts, planeWaits, onPlaneWaitsMoved, turnFace };
}

/**
 * Mount the wiki-slot composite layers (every vessel carries wiki + working + draft +
 * temp; the island still owns live VM state). Returns the handles for the mount.
 * The draft doc resolves through the daemon's slot-doc resolver (`resolveSlotDoc` —
 * the face binding when a seat stands, the device floor when none does), so the host
 * and the island mount ONE draft doc for one slug.
 *
 * HOUSE CANON TAKES NO STAND-IN. A wiki that stands on a house canon bag (`isHouseCanonBag`) mounts the Kahu realm's
 * standing document where the vessel holds it (`presetWikiHandle`). Where it holds none, the mount mints no document, lays
 * no canon layer and files no catalog entry: the bag reads through the floor (`@floor`), and the slot bindings key on the
 * bag's floor address (`floorCanonAddress`), one name on every boot. A catalog entry never names house canon.
 */
export async function mountWikiSlot(
  keel: VesselKeel,
  composite: CompositeStore,
  slot: { wikiSlug: string; wikiKey: string; wikiBagId: string; draftBagId: string },
  /** The draft doc url for this wiki, given its canon address (its document url, or a house canon bag's floor address) — the daemon's resolver.
   *  Null where the herm wakes ahead of any face: its island gains the draft layer when a face stands. */
  resolveDraft: (canonAddress: string) => Promise<string | null>,
  /** The working doc url for this wiki, given its canon address; null where the vessel wears no face (`no-face`): the faceless
   *  floor lays no working layer, so the wiki stands with no default writable and its writes refuse by name. */
  resolveWorking: (canonAddress: string) => Promise<string | null>,
  /** Pre-resolved wiki doc — the lares-as-wiki quine seats the Kahu realm's live canon document as the canon layer
   *  (the realm names it, never the catalog registry — no cross-plane resolution, no second mint). */
  presetWikiHandle?: DocHandle<LarDoc>,
  /** `personal` where the worn face holds no writer's seat in the wiki's working layer: the host mounts the working layer it may read
   *  as a layer that takes no write (the island's `personal` slot takes the face's saves; the host composite lays none). */
  resolveWriteSlot?: (canonAddress: string) => Promise<"personal" | undefined>,
): Promise<{ wikiHandle: DocHandle<LarDoc> | null; canonAddress: string; draftHandle: DocHandle<LarDoc> | null }> {
  const { repo, catalogHandle, waitHandle } = keel;
  // Resolve the CANON doc by its content key (bags/{slug}) — where the mint
  // writer keys it. The wiki IDENTITY (wikis/{slug}, slot.wikiKey) is a separate
  // registry entry, not the canon-doc lookup.
  const wikiHandle = presetWikiHandle ?? (isHouseCanonBag(slot.wikiBagId) ? null : await resolveCatalogEntry(
    catalogHandle, slot.wikiBagId,
    (url) => url ? waitHandle<LarDoc>(url as AutomergeUrl, slot.wikiBagId) : blankDocFor(repo, slot.wikiBagId),
    "vessel-boot",
  ));
  // A wiki the place holds reads the house's canon as its own (`canonBagOf`) and holds none under its slug, so its draft and personal layers key on
  // its own floor address, as every unmounted read keys them (`wikiCanonAddress`). Keyed on the bag it reads, it takes that wiki's pair.
  const canonAddress = isPlaceWiki(slot.wikiSlug) ? floorCanonAddress(wikiBagUri(slot.wikiSlug)) : wikiHandle?.url ?? floorCanonAddress(slot.wikiBagId);
  // When the wiki's own bag coincides with an already-mounted substrate layer
  // (the quine), the read-only substrate layer yields to the writable one.
  if (wikiHandle && composite.hasBag(slot.wikiBagId)) composite.removeLayer(slot.wikiBagId);
  const workingUrl = await resolveWorking(canonAddress);
  const workingSlot = wikiSlotUri(slot.wikiSlug, "working");
  const workingHandle = workingUrl === null ? null : await findOrThrow(repo, workingUrl, `${workingSlot} (working layer)`, { refusal: WorkingDocumentUnavailableRefusal });
  const writeSlot = await resolveWriteSlot?.(canonAddress);
  const flags = (bagId: string) => slotLayerFlags(bagId, slot.wikiSlug, writeSlot);
  if (wikiHandle) composite.addLayer({ bagId: slot.wikiBagId, store: new AutomergeDocStore(wikiHandle, slot.wikiBagId, wearOf(repo)), ...flags(slot.wikiBagId) });
  if (workingHandle) composite.addLayer({ bagId: workingSlot, store: new AutomergeDocStore(workingHandle, workingSlot, wearOf(repo)), ...flags(workingSlot) });

  const draftUrl = await resolveDraft(canonAddress);
  const draftHandle = draftUrl === null ? null : await waitHandle<LarDoc>(draftUrl as AutomergeUrl, slot.draftBagId);
  if (draftHandle) composite.addLayer({ bagId: slot.draftBagId, store: new AutomergeDocStore(draftHandle, slot.draftBagId, wearOf(repo)), ...flags(slot.draftBagId) });

  const tempSlot = wikiSlotUri(slot.wikiSlug, "temp");
  composite.addLayer({ bagId: tempSlot, store: keel.tempStore(), ...flags(tempSlot) });

  return { wikiHandle, canonAddress, draftHandle };
}
