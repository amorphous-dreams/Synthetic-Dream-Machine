/**
 * core-caps — THE vessel keel as a GRANULAR #has-cap-stack (one keel, both substrates).
 *
 * Canon: lar:///ha.ka.ba/lararium/api/composable-keel + …/mesh/open-vessel +
 * …/api/lararium-canonical-model.
 *
 * The vessel sequence lives here as cap-MODULES a vessel HAS, each declaring only the deps it routes
 * (POLA), `composeVessel` topologically WIRING them. Ordering is DERIVED from those declarations, so
 * the guarantees hold without any list restating them: the daemon-first sovereignty gate (the primary
 * wiki mounts on the slot bindings, which the daemon island answers only once its Binding Gate clears and
 * the face's seat stands) rides the binding ask itself, never the daemon's whole `ea`, and each cap emits
 * its own phases as it builds — the substrate cap island-ready/corpus-ready, the wiki cap
 * wiki-ready/vessel-ready, the mount cap tw5-booted/live.
 *
 * The caps this file declares are the ones a FACE lifts — the wiki slot, the wiki, the pool, the
 * mount — over substrate and daemon, which every vessel carries. A vessel with no face composes the
 * substrate and the daemon and none of the rest, blind to sovereign content by structure. The daemon
 * cap OPTIONALLY routes the wiki slot, so it builds with `slot` undefined where no wiki stands (the
 * daemon decouple) and with `slot` present where one does.
 */

import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { Repo, DocHandle } from "@lararium/mesh/automerge";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { LarOpenPhase } from "@lararium/mesh/lararium-vessel";
import type { VesselKeel, VesselCoreAssembly } from "@lararium/mesh/open-vessel-core";
import { assembleVessel, mountWikiSlot } from "@lararium/mesh/open-vessel-core";
import { LARES_DOC_URI, LARARIUM_DOC_URI } from "@lararium/mesh/lar-uris";
import { composeVessel, type CapModule } from "@lararium/mesh/cap-compose";
import { recipeFromRecord } from "@lararium/mesh/wiki-recipe";
import { mountPrimaryWiki, recipeRecordOf, resolveSlotDocs, type PrimaryMountPool, type BindingResolver } from "./vessel-steps.js";
import { VerbTable } from "./verb-dispatcher.js";

// ── core surface types (what a platform supplies + the result it hands back) ─────────────────────

/** The daemon VM surface the orchestrator drives (node + browser both satisfy it). */
export interface VesselDaemonVm {
  workerEa:       Promise<void>;
  /** The vessel's answer store (`answer-home`): the verdict records and effect records its island hands across, in memory. */
  answers:        CompositeStore;
  mountMainVerbs: (registry: VerbTable) => void;
  resolveBinding: BindingResolver;
}

/** The active-wiki slot identity the opener resolves (projected from the wiki's
 *  slug via `recipeHostFacets` — the isomorphic core, one minter set host + island). */
export interface VesselWikiSlot {
  activeWikiId: string;
  wikiSlug:     string;
  wikiKey:      string;
  wikiBagId:    string;
  draftBagId:   string;
  workingBagId: string;
}

/**
 * VesselOrchestration — everything a platform supplies to the shared keel. The mesh `keel`
 * carries the substrate atoms (repo, catalog, bootstrap, waitHandle, loadGenesis,
 * tempStore, loadCorpora); the closures below carry the VM-focused + capability pieces.
 */
export interface VesselOrchestration<TPool extends PrimaryMountPool> {
  keel:        VesselKeel;
  /** Resolve the active-wiki slot AFTER the keel assembles — the slug derives from the
   *  daemon-doc marker (post-genesis), so it cannot precede assembleVessel. */
  wikiSlot:     (assembly: VesselCoreAssembly) => VesselWikiSlot | Promise<VesselWikiSlot>;
  /** Open the platform daemon VM once the keel + slot resolved (daemonAuth registers the
   *  slot's wiki/draft bags; sentinels read from the assembled daemon doc). */
  openDaemon:    (a: { assembly: VesselCoreAssembly; slot: VesselWikiSlot }) => Promise<VesselDaemonVm>;
  /** Wire the vessel's verb plane (capability piece; relay holds more). */
  wireVerbs?:   (registry: VerbTable, assembly: VesselCoreAssembly) => void;
  /** Capability hook AFTER daemon VM lives (node: arm the inbound gate). */
  afterDaemon?:  (daemon: VesselDaemonVm, assembly: VesselCoreAssembly) => void;
  /** Build the island pool (platform: VesselIslandPool ↔ BrowserVesselIslandPool). */
  makePool:     (daemon: VesselDaemonVm, assembly: VesselCoreAssembly) => TPool | Promise<TPool>;
  /** Capability hook AFTER `live` (browser: broadcast presence). */
  afterLive?:   (ctx: { pool: TPool; assembly: VesselCoreAssembly; wikiHandle: DocHandle<LarDoc> | null }) => void;
}

export interface VesselCoreResult<TPool extends PrimaryMountPool> {
  repo:         Repo;
  assembly:     VesselCoreAssembly;
  pool:         TPool;
  daemon:        VesselDaemonVm;
  /** The wiki's canon document; null where a house canon wiki stands on the floor alone (`mountWikiSlot`). */
  wikiHandle:   DocHandle<LarDoc> | null;
  draftHandle:  DocHandle<LarDoc>;
}

/** The wiki-slot layers the wiki cap exposes (the write + draft handles). */
export interface WikiSlotComponent {
  /** The wiki's canon document; null where a house canon wiki stands on the floor alone (`mountWikiSlot`). */
  readonly wikiHandle:  DocHandle<LarDoc> | null;
  /** The address the slot bindings key on: the canon document's url, or the bag's floor address (`floorCanonAddress`). */
  readonly canonAddress: string;
  readonly draftHandle: DocHandle<LarDoc>;
}

/** The cap-ids that name a core cap-module in a vessel's #has-cap-stack (shared by node + browser). */
export const CORE_CAP = {
  substrate: "substrate",
  wikislot:  "wikislot",
  daemon:    "daemon",
  wiki:      "wiki",
  pool:      "pool",
  mount:     "mount",
} as const;

// ── the SHARED floor caps (both the full vessel and the Herm compose over these two) ─────────────

/** substrate — the shared keel floor: assembleVessel (composite cascade → genesis oracle island →
 *  lares/lararium canon → social plane identities/groups/sessions/daemon/persona + corpora).
 *  Emits island-ready/corpus-ready INSIDE assembleVessel. */
export function substrateCap(keel: VesselKeel): CapModule {
  return { id: CORE_CAP.substrate, build: () => assembleVessel(keel) };
}

export interface DaemonCapDeps {
  /** Open the platform daemon VM. `slot` ABSENT (herm) → the builder omits the user-wiki bags from
   *  daemonAuth.registerBags (the decouple); the daemon's own bag (bootstrap.daemonUrl) stays. */
  readonly openDaemon:   (a: { assembly: VesselCoreAssembly; slot?: VesselWikiSlot }) => Promise<VesselDaemonVm>;
  readonly wireVerbs?:   (registry: VerbTable, assembly: VesselCoreAssembly) => void;
  readonly afterDaemon?: (daemon: VesselDaemonVm, assembly: VesselCoreAssembly) => void;
}

/** daemon — the IMMUNE CORE, present in BOTH stacks. Requires substrate; OPTIONALLY routes the wiki
 *  slot (absent in herm → `slot` resolves undefined, the decouple). Wires the main verb plane + the
 *  after-daemon capability hook in place. */
export function daemonCap(deps: DaemonCapDeps): CapModule {
  return {
    id: CORE_CAP.daemon, requires: [CORE_CAP.substrate], optional: [CORE_CAP.wikislot],
    build: async (resolve) => {
      const assembly = resolve<VesselCoreAssembly>(CORE_CAP.substrate);
      const slot     = resolve<VesselWikiSlot | undefined>(CORE_CAP.wikislot);  // undefined in the herm stack
      const daemon   = await deps.openDaemon(slot ? { assembly, slot } : { assembly });
      const registry = new VerbTable();
      deps.wireVerbs?.(registry, assembly);
      daemon.mountMainVerbs(registry);
      deps.afterDaemon?.(daemon, assembly);
      return daemon;
    },
  };
}

// ── the full-vessel-only caps (the wiki-slot tail the Herm never declares) ───────────────────────

/** wikislot — resolve the active-wiki slot identity AFTER the keel assembles (post-genesis slug from
 *  the daemon-doc marker). Requires substrate. */
export function wikiSlotCap<TPool extends PrimaryMountPool>(o: VesselOrchestration<TPool>): CapModule {
  return {
    id: CORE_CAP.wikislot, requires: [CORE_CAP.substrate],
    build: async (resolve) => {
      const assembly = resolve<VesselCoreAssembly>(CORE_CAP.substrate);
      return o.wikiSlot(assembly);
    },
  };
}

/** wiki — mount the wiki-slot layers. The lares-as-wiki quine: when the active slug opens the
 *  invariant bag itself, seat the operator-minted doc as the write layer. The draft doc resolves
 *  through the daemon's slot-doc resolver (the ONE draft resolver — a face binding when seated, the
 *  device floor when not). The daemon island answers a binding only once its keyhive and the face's
 *  seat stand (`operatorDaemonOptions`, the seat reading): the ask waits on that event inside the
 *  island, so this cap asks at once and waits on nothing else of the daemon. Requires substrate +
 *  wikislot + daemon. Emits wiki-ready/vessel-ready. */
export function wikiCap<TPool extends PrimaryMountPool>(o: VesselOrchestration<TPool>): CapModule {
  return {
    id: CORE_CAP.wiki, requires: [CORE_CAP.substrate, CORE_CAP.wikislot, CORE_CAP.daemon],
    build: async (resolve): Promise<WikiSlotComponent> => {
      const emit     = (p: LarOpenPhase) => o.keel.onPhase?.(p);
      const assembly = resolve<VesselCoreAssembly>(CORE_CAP.substrate);
      const slot     = resolve<VesselWikiSlot>(CORE_CAP.wikislot);
      const daemon   = resolve<VesselDaemonVm>(CORE_CAP.daemon);
      // A house canon wiki seats the Kahu realm's live document where the keel holds it; where it holds none, the mount lays
      // no canon layer and keys the slot bindings on the bag's floor address (`mountWikiSlot`).
      const presetWiki = (slot.wikiBagId === LARES_DOC_URI ? assembly.laresHandle : slot.wikiBagId === LARARIUM_DOC_URI ? assembly.larariumHandle : null) ?? undefined;
      let slotDocs: ReturnType<typeof resolveSlotDocs> | undefined;
      const resolveSlots = (canonAddress: string) => slotDocs ??= resolveSlotDocs(daemon.resolveBinding, { wikiSlug: slot.wikiSlug, wikiUrl: canonAddress });
      const resolveDraft = async (canonAddress: string): Promise<string> =>
        (await resolveSlots(canonAddress)).draftUrl;
      const resolveWorking = async (canonAddress: string): Promise<string | null> =>
        (await resolveSlots(canonAddress)).workingUrl;
      const resolveWriteSlot = async (canonAddress: string): Promise<"personal" | undefined> =>
        (await resolveSlots(canonAddress)).writeSlot;
      const { wikiHandle, canonAddress, draftHandle } = await mountWikiSlot(o.keel, assembly.composite, slot, resolveDraft, resolveWorking, presetWiki, resolveWriteSlot);
      emit("wiki-ready");
      emit("vessel-ready");
      return { wikiHandle, canonAddress, draftHandle };
    },
  };
}

/** pool — build the platform island pool (VesselIslandPool ↔ BrowserVesselIslandPool). Requires
 *  substrate + daemon (the pool drives the daemon-resolved bindings); OPTIONALLY routes the wiki slot.
 *  THE WIKI BODY BOOTS BESIDE THE DAEMON: the primary wiki island's manifest needs the slot bindings,
 *  which the daemon island answers only once its keyhive and the face's seat stand; the island's spawn, bundle
 *  and engine need none of them. So where a slot stands, the pool spawns that body here, while the
 *  daemon still boots, and the mount cap's manifest reaches a body already loaded. */
export function poolCap<TPool extends PrimaryMountPool>(o: VesselOrchestration<TPool>): CapModule {
  return {
    id: CORE_CAP.pool, requires: [CORE_CAP.substrate, CORE_CAP.daemon], optional: [CORE_CAP.wikislot],
    build: async (resolve): Promise<TPool> => {
      const assembly = resolve<VesselCoreAssembly>(CORE_CAP.substrate);
      const daemon   = resolve<VesselDaemonVm>(CORE_CAP.daemon);
      const slot     = resolve<VesselWikiSlot | undefined>(CORE_CAP.wikislot);
      const pool     = await o.makePool(daemon, assembly);
      if (slot) pool.prewarmWiki?.(slot.activeWikiId);
      return pool;
    },
  };
}

/** mount — the daemon-first sovereignty gate → primary-wiki mount → live. Requires the whole keel
 *  (substrate, wikislot, daemon, wiki, pool) so the topo-sort builds it LAST. The gate rides the
 *  binding ask inside mountPrimaryWiki: the daemon island answers it only once its Binding Gate clears
 *  and the face's seat stands, so the wiki island's manifest names no binding the daemon has not
 *  read. Emits tw5-booted/live, then the after-live capability hook. */
export function mountCap<TPool extends PrimaryMountPool>(o: VesselOrchestration<TPool>): CapModule {
  return {
    id: CORE_CAP.mount,
    requires: [CORE_CAP.substrate, CORE_CAP.wikislot, CORE_CAP.daemon, CORE_CAP.wiki, CORE_CAP.pool],
    build: async (resolve): Promise<void> => {
      const emit     = (p: LarOpenPhase) => o.keel.onPhase?.(p);
      const assembly = resolve<VesselCoreAssembly>(CORE_CAP.substrate);
      const slot     = resolve<VesselWikiSlot>(CORE_CAP.wikislot);
      const daemon   = resolve<VesselDaemonVm>(CORE_CAP.daemon);
      const { wikiHandle, canonAddress } = resolve<WikiSlotComponent>(CORE_CAP.wiki);
      const pool     = resolve<TPool>(CORE_CAP.pool);

      // ── daemon-first sovereignty gate (the binding ask) → primary-wiki mount ──
      // The libraries the wiki's recipe RECORD names lay at boot — the record and the mount struct
      // spell one stack (`recipeFromRecord`); recipe-watch keeps the same stack live.
      const rec = recipeRecordOf(assembly, slot.wikiSlug);
      const primaryRecipe = rec ? recipeFromRecord(rec, slot.wikiSlug) : undefined;
      const libraryBags = primaryRecipe?.libraryBags;
      // R3 — plugins load by THIS wiki's own recipe; threaded straight through to the mount spec
      // (`buildWikiMountSpec`), which the pool resolves through the selector + CAS per island.
      const pluginOfferings = primaryRecipe?.pluginOfferings;
      // M2 — a torn plugin-offerings field (`recipeFromRecord`'s `pluginOfferingsFault`) threads
      // through alongside the offerings themselves, never thrown here: the resolver refuses ONLY
      // this wiki's plugin resolution by name; the primary mount above it (libraryBags, the slots)
      // lands exactly as it would with no fault at all.
      const pluginOfferingsFault = primaryRecipe?.pluginOfferingsFault;
      await mountPrimaryWiki(pool, daemon.resolveBinding, {
        activeWikiId: slot.activeWikiId,
        wikiSlug:     slot.wikiSlug,
        coreHash:     assembly.coreHash,
        islandUrl:    assembly.islandHandle.url,
        wikiUrl:      canonAddress,
        catalogUrl:   assembly.catalogHandle.url,
        ...(libraryBags ? { libraryBags } : {}),
        ...(pluginOfferings ? { pluginOfferings } : {}),
        ...(pluginOfferingsFault !== undefined ? { pluginOfferingsFault } : {}),
      });
      emit("tw5-booted");
      emit("live");
      o.afterLive?.({ pool, assembly, wikiHandle });
    },
  };
}

/**
 * composeCoreVessel — run the one vessel boot as a GRANULAR #has-cap-stack on either substrate.
 * `composeVessel` derives the wiring order from what each cap declares; this then extracts the few
 * entry-points the boot needs and drops the broad composer authority (the powerbox guard). The
 * daemon-first gate holds inside the mount cap.
 */
export async function composeCoreVessel<TPool extends PrimaryMountPool>(
  o: VesselOrchestration<TPool>,
  extraCaps: readonly CapModule[] = [], // role caps composed ALONGSIDE the core (e.g. meshpalace+carriage → a hearth that also navigates the mesh)
): Promise<VesselCoreResult<TPool>> {
  const vessel = await composeVessel([
    substrateCap(o.keel),
    wikiSlotCap(o),
    daemonCap({
      // The full vessel ALWAYS resolves the slot first (wikislot is in the stack) → bridge the
      // shared optional-slot daemon cap to this orchestration's required-slot openDaemon.
      openDaemon: (a) => o.openDaemon({ assembly: a.assembly, slot: a.slot! }),
      ...(o.wireVerbs   ? { wireVerbs:   o.wireVerbs   } : {}),
      ...(o.afterDaemon ? { afterDaemon: o.afterDaemon } : {}),
    }),
    // The pool builds AHEAD of the wiki cap, whose binding ask waits on the daemon's seat reading: its body boots beside
    // the daemon's (`poolCap`).
    poolCap(o),
    wikiCap(o),
    mountCap(o),
    ...extraCaps, // the hearth caps above ride ON the floor every vessel stands; these add its role (carriage, WHO)
  ]);

  const assembly = vessel.get<VesselCoreAssembly>(CORE_CAP.substrate)!;
  const daemon   = vessel.get<VesselDaemonVm>(CORE_CAP.daemon)!;
  const pool     = vessel.get<TPool>(CORE_CAP.pool)!;
  const { wikiHandle, draftHandle } = vessel.get<WikiSlotComponent>(CORE_CAP.wiki)!;

  return { repo: assembly.repo, assembly, pool, daemon, wikiHandle, draftHandle };
}
