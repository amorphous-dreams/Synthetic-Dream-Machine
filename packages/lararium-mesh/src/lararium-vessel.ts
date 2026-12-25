import type { FloorWikiRefusal } from "./catalog-view.js";
import type { LarTiddlerStore } from "./tiddler-store.js";
import type { Repo } from "@automerge/automerge-repo";
import type { CompositeStore } from "./composite-store.js";

/**
 * LarOpenPhase — canonical vessel boot sequence shared by all platform runtimes.
 * Phase order is monotonic — never goes backward.
 */
export type LarOpenPhase =
  | "boot"           // factory called; repo not yet open
  | "repo-open"      // Repo + adapters initialized
  | "catalog-ready"  // catalog DocHandle resolved
  | "bootstrap-kept" // founding bootstrap persisted before genesis opens
  | "island-ready"   // island (system bag) resolved — may arrive async
  | "wiki-ready"     // wiki DocHandle resolved
  | "draft-ready"    // wiki-drafts DocHandle resolved
  | "vessel-ready"   // the vessel's island record composed, CompositeStore wired
  | "tw5-booted"     // TW5Engine.boot() resolved
  | "corpus-ready"   // corpus bags attached (fires once all initial corpora loaded)
  | "live"           // island pool attached, vessel sovereign
  | IslandFaultPhase; // an island faulted before its ea (`islandFaultPhase`)

/** The phase word an island's fault rides: the wiki, then the fault's first line. */
export type IslandFaultPhase = `island-fault ${string}`;
export const ISLAND_FAULT_PHASE = "island-fault ";
export const islandFaultPhase = (wikiId: string, error: string): IslandFaultPhase => `${ISLAND_FAULT_PHASE}${wikiId}: ${error.split("\n")[0]!.slice(0, 300)}`;
/** Read a phase word back: the wiki and the fault's first line, or null where the word names no fault. */
export function readIslandFaultPhase(phase: string): { readonly wiki: string; readonly error: string } | null {
  if (!phase.startsWith(ISLAND_FAULT_PHASE)) return null;
  const rest = phase.slice(ISLAND_FAULT_PHASE.length), at = rest.indexOf(": ");
  return at < 0 ? { wiki: rest, error: "" } : { wiki: rest.slice(0, at), error: rest.slice(at + 2) };
}

/**
 * LarariumVesselOptions — shared browser/node vessel open inputs.
 */
export interface LarariumVesselOptions {
  hostId: string;
  wikiId: string;
  onPhase?: (phase: LarOpenPhase) => void;
}

/**
 * LarariumVesselResult — shared runtime output for any vessel open surface.
 *
 * Runtime-specific factories may extend this with edge adaptors or UI mounts, but the
 * common vessel/runtime/store/pool surface lives here so every vessel open reads alike.
 */
export interface LarariumVesselResult<
  TVessel = unknown,
  TPool = unknown,
  TRepo = unknown,
  TStore extends LarTiddlerStore = LarTiddlerStore,
> {
  /** Optional. The ISLAND POOL is the live surface; a platform that also constructs a main-thread wrapper
   *  hands it here, and one that does not simply omits it. Nothing reads this to decide behaviour. */
  vessel?: TVessel;
  pool: TPool;
  repo: TRepo;
  store: TStore;
  catalogHandleUrl: string;
  floorDocUrl: string | null;
  larariumDocUrl: string | null;
  phase: LarOpenPhase;
}

/**
 * VesselResult — the ONE shared vessel-open result (no vessel-by-type). Both node and
 * browser return this; only the substrate type-params differ (TPool = the platform island
 * pool, TDaemon = the platform daemon VM). Substrate extras (node's eventBus/stopTick,
 * browser's engineUpdated) extend this — never a fork of the common surface. The surface names the pool,
 * the repo, the store and the daemon; no main-thread wrapper occupies a slot.
 */
export interface VesselResult<TPool, TDaemon> {
  pool:             TPool;
  repo:             Repo;
  store:            CompositeStore;
  daemon:           TDaemon;
  activeWikiId:     string;
  /** Who chose the mounted wiki: the boot's own ask, the lit face's home preference, or the floor (`FLOOR_WIKI`, standing in for a wiki that waits). */
  activeWikiSource: "boot-arg" | "home-preference" | "floor";
  /** The wiki this composition refused by name and stands in for on its floor wiki, waiting on a face (`wiki-awaits-face`); null where none waits. */
  wikiAwaitsFace:   FloorWikiRefusal | null;
  /** The wiki canon document this vessel mounted; null where a house canon wiki stands on the floor alone. */
  wikiDocUrl:       string | null;
  catalogHandleUrl: string;
  /**
   * This vessel's OWN daemon doc — the plane a caller writes a verb SUMMONS onto.
   *
   * Every other url here names something a vessel reads; this one names where it is ASKED. The composite
   * store reads and never writes, so a summons rides the repo and this handle: the dispatcher relays it into
   * a volatile invocation and lands the outcome back on the same plane. Without it a host surface can render
   * a vessel and never call it.
   *
   * The daemon bag stays SOVEREIGN-PER-VESSEL — it never fleet-syncs, because it is the PLACE's own control plane
   * and two places sharing one would stand a global now across the fleet. A caller therefore knocks on the
   * door of the vessel it means to summon, by that vessel's own url here; the persona plane is what crosses between
   * a face's vessels, and the circles doc what syncs across one operator's devices.
   */
  daemonDocUrl:     string;
  /** The HEARTH's daemon doc — where THIS vessel asks for its seat. Null when it founded its own face and so
   *  IS the hearth, knocking on no one. Distinct from `daemonDocUrl`, which names this vessel's own plane. */
  hearthDaemonUrl:  string | null;
  floorDocUrl:     string | null;
  larariumDocUrl:   string | null;
  phase:            LarOpenPhase;
}
