/**
 * THE STATE THE PROJECTOR'S MODULES SHARE. `LarDiskProjector` holds every field named here, and each module function
 * takes the projector as this one shape (`core`), so the modules read and move the very state the instance holds. The
 * instance methods named at the foot stay on the instance: a module calls them through `core`, so a caller that reseats
 * one on an instance (a test's write counter, a stub reconcile) still answers every internal call.
 * Heleuma ha: see lararium/mesh/disk-projector-core.
 */

import type { CoalesceSeat } from "@lararium/mesh/nalu";
import type { ReadinessMap } from "@lararium/mesh/readiness";
import type { VesselJournal } from "@lararium/mesh/vessel-journal";
import type { TW5Engine, CarrierFile } from "@lararium/tw5";
import type { BagMirrorConfig } from "../bag-paths.js";
import type { SyncedTree } from "../synced-tree.js";
import type { BaseFromGit } from "../pool-head.js";
import type { CarrierTracking } from "../checkout-carriers.js";
import type { LarDiskProjectorOptions } from "./options.js";
import type { StandingCarrier } from "./reconcile.js";
import type { SettleInbox, ReconcileWatch, MovedFile, CaptureOutcome } from "./entries.js";
import type { PendingRemoval } from "./pending.js";

export interface ProjectorCore {
  // ── wiring ──
  readonly writing: Set<string>;
  gate: CoalesceSeat<string> | null;
  _firstFlushDone: boolean;
  ownScan: Promise<void>;
  /** Hear each mirrored bag that stands and was not heard yet. */
  hearBags: () => void;
  _tw5: TW5Engine | null;
  readonly sited: Map<string, string>;
  /** Each file a wave found a page in, by bag, page and path (`siting.foundAt`): the house may weigh it as a home of that page. */
  readonly found: Set<string>;
  readonly measure: { changeEvents: number; lastChangeAt: number; holdsSinceChange: number; wroteSinceChange: boolean; writes: number };
  stopping: boolean;
  readonly fragments: Map<string, Set<string>>;
  readonly orphanSuspects: Set<string>;
  readonly projectedBags: Set<string>;
  /** The disk hash each refused capture last named, by bag, carrier and path: the same bytes refuse silently once named. */
  readonly refusedAt: Map<string, string>;
  /** The bytes whose words the house took in and has not drawn over yet, by file (`fileKey`). Memory alone: a restart asks again. */
  readonly wordsHeldAt: Map<string, string>;

  // ── ports (construction options) ──
  readonly mirrors: readonly BagMirrorConfig[];
  readonly wave: LarDiskProjectorOptions["wave"];
  readonly bagStore: LarDiskProjectorOptions["bagStore"];
  readonly composition: LarDiskProjectorOptions["composition"];
  readonly recordFileFn: LarDiskProjectorOptions["recordFileFn"];
  readonly topRecordFn: LarDiskProjectorOptions["topRecordFn"];
  readonly carrierFileFn: (tiddlerUri: string) => Promise<CarrierFile | null>;
  readonly resolveByCid: ((cid: string) => Promise<Uint8Array | null>) | undefined;
  readonly bagsHolding: ((tiddlerUri: string) => Promise<readonly string[]>) | undefined;
  readonly layerIndexOf: ((bagId: string) => number) | undefined;
  readonly viewHeads: LarDiskProjectorOptions["viewHeads"];
  readonly beside: LarDiskProjectorOptions["beside"];
  readonly viewHolds: ((bagId: string, uri: string, heads: readonly string[]) => boolean) | undefined;
  readonly farSideClosed: ((bagId: string) => { readonly promise: Promise<void>; readonly cancel: () => void }) | undefined;
  readonly docHolds: ((bagId: string, heads: readonly string[]) => boolean) | undefined;
  readonly replicaHeads: LarDiskProjectorOptions["replicaHeads"];
  readonly docMoved: LarDiskProjectorOptions["docMoved"];
  readonly pipelineQuiet: LarDiskProjectorOptions["pipelineQuiet"];
  readonly onRefusal: ((info: { bagId: string; uri: string; reason: string }) => void) | undefined;
  readonly capture: ((moved: MovedFile) => Promise<CaptureOutcome>) | undefined;
  readonly onPendingRemoval: LarDiskProjectorOptions["onPendingRemoval"];
  readonly onPendingRemovalResolved: LarDiskProjectorOptions["onPendingRemovalResolved"];
  readonly removeCarrier: LarDiskProjectorOptions["removeCarrier"];
  readonly removeCarrierGuarded: LarDiskProjectorOptions["removeCarrierGuarded"];
  readonly layersBeneath: LarDiskProjectorOptions["layersBeneath"];
  readonly readinessMap: ReadinessMap | undefined;
  readonly debugJson: boolean;
  readonly syncedTree: SyncedTree;
  readonly baseFromGit: BaseFromGit | undefined;
  readonly renderDigest: LarDiskProjectorOptions["renderDigest"];
  readonly canonFloor: LarDiskProjectorOptions["canonFloor"];
  /** The render digest this sitting started under: a close names its marks while it still reads. */
  drawnBy: string | null;
  readonly movedSince: LarDiskProjectorOptions["movedSince"];
  readonly untrackedAt: CarrierTracking | undefined;
  readonly documentOf: LarDiskProjectorOptions["documentOf"];
  readonly lineageOf: LarDiskProjectorOptions["lineageOf"];
  readonly journal: VesselJournal | undefined;
  readonly onBagProjected: ((info: { bagId: string; path: string }) => void) | undefined;

  // ── pending removals ──
  readonly pending: Map<string, { readonly bagId: string; readonly uri: string; readonly path: string }>;
  readonly restoreAsked: Set<string>;
  readonly pendingSurfaced: Map<string, string>;
  pendingMoved: boolean;

  // ── settle words and reconcile watches ──
  readonly settleWakes: Set<() => void>;
  readonly settleInboxes: Set<SettleInbox>;
  readonly reconcileWatches: Map<string, Set<ReconcileWatch>>;
  readonly failedRoots: Set<string>;

  // ── instance methods the modules call through the instance ──
  flush(bagId: string, tiddlerUri: string, ownRecord?: boolean, signal?: AbortSignal, stands?: StandingCarrier): Promise<void>;
  reconcile(rootUri: string, signal?: AbortSignal): Promise<void>;
  atomicWrite(candidate: string, body: string | Buffer, still?: () => boolean): Promise<boolean>;
  idle(): Promise<void>;
  sense(uris?: readonly string[]): Promise<void>;
  stop(): Promise<void>;
  projects(bagId: string): boolean;
  pendingRemovals(): PendingRemoval[];
}
