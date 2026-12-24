import { slotSourceAnswers, type SlotAsk } from "@lararium/mesh/island-protocol";
/**
 * daemon-vm-core — the platform-blind daemon-island vessel lifecycle.
 *
 * ONE core both vessels compose (mirror pair 2/5). Subtracts the identical
 * skeleton from open-daemon-vm.ts (node) ⇆ open-browser-daemon-vm.ts (browser):
 * composite wiring, MessageChannel sync, ea-promise + breath watchdog, the delegation
 * loop, manifest delivery, placeVerb/mountMainVerbs/dispose. The platform
 * divergence remains as a three-member host shore (spawnWorker + newSyncChannel + awaitReady);
 * the resolved daemon doc handle is passed in by the caller (the two platforms
 * resolve it with genuinely different strategies — node merge-on-late-arrival,
 * browser find-or-create — so that stays a wrapper concern, not the core's).
 *
 * Node-only capability proxies (resolveBinding) compose ON TOP via a
 * second listener on the exposed `worker` handle — they are node-ahead surface,
 * not duplication, so the core stays free of them.
 *
 * Network-adapter wiring routes through mesh (attachMessageChannelSync); the
 * core holds zero @automerge/* imports — same facade law as sovereign-kernel.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/daemon-vm-core
 */

import { inCallScope, noteCallStep, takeCallTouches } from "@lararium/mesh/call-touches";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { answerWearActor, hearRepoReach, wearOf } from "@lararium/mesh/repo-wear";
import { makePortDoor, type PortPlacement, type PortPolicy } from "@lararium/mesh/port-lease";
import { isPortKind, mkPortGone, type PortGoneReason, type PortHolderMsg, type PortIslandToVesselMsg } from "@lararium/mesh/record-port";
import { canonicalJson } from "@lararium/mesh/crypto";
import type { ShoreLogPlacement } from "@lararium/mesh/shore-log";
import { DAEMON_BAG_ID, CROSSROADS_DOC_URI, verbArgsFromPayload } from "@lararium/mesh/lar-uris";
import { NoWorkingLayerRefusal, CompositeStore } from "@lararium/mesh/composite-store";
import { WorkingDocumentUnavailableRefusal, findOrThrow } from "@lararium/mesh/find-or-throw";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { computeRecipeFingerprint, wikiSlotUri, daemonRecipe, type WikiRecipe } from "@lararium/mesh/wiki-recipe";
import { mountedDocumentId, rebindWorkingLayer } from "@lararium/mesh/sealed-rest";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { attachMessageChannelSync } from "@lararium/mesh/island-repo-door";
import { answerStore, answerRingOf, type VesselUnavailable } from "@lararium/mesh/answer-home";
import { floorRefusalOf } from "@lararium/mesh/floor-registry";
import { awaitIslandMsg, type VesselWorkerHandle } from "@lararium/mesh/vessel-host";
import {
  mkManifest,
  mkDaemonPlaceVerb,
  mkDaemonWithdrawVerb,
  mkDaemonFaceLit,
  mkDaemonFaceBags,
  mkDaemonShoreLog,
  mkDaemonFaceDrop,
  type JoinedFaceAuth,
  mkTelemetryPlaceVerb,
  mkStructurepalaceKapae,
  mkDaemonVerbResult,
  mkDaemonResolveBindingRequest,
  mkDaemonGateVerbRequest,
  mkDaemonWorldlineCompareRequest,
  mkDaemonWorldlineTrajectoryRequest,
  mkDaemonEvictResult,
  mkDaemonResidencyOpResult,
  mkTeardown,
  isIslandToVesselMsg,
  type IslandMsg_Event,
  type IslandRestGrant,
  type IslandMsg_Manifest,
  type IslandGrants,
  type DaemonMsg_DelegateVerb,
  type WikiGrant,
  type DaemonMsg_ResolveBindingResult,
  type DaemonMsg_WikiSeatsMoved,
  type DaemonMsg_GateVerbResult,
  type DaemonMsg_FloorAnswer,
  type DaemonMsg_WorldlineCompareResult,
  type DaemonMsg_WorldlineTrajectoryResult,
  type WorldlineStubWire,
  type DaemonMsg_EvictRequest,
  type DaemonMsg_ResidencyOp,
  type DaemonMsg_ReachStands,
  type DaemonMsg_WearActorRequest,
  type DaemonMsg_WikiAlert,
  type IslandMsg_Ea,
  type IslandMsg_TeardownAck,
  isTeardownFault,
} from "@lararium/mesh/island-protocol";
import { newRequestId, type BatchMode } from "@lararium/mesh/verb-tiddler";
import {
  mkLarResend,
  readLarControlResult,
  readLarFrame,
  type LarMsg_ControlEvent,
  type LarMsg_ControlResult,
  type LarMsg_Frame,
} from "@lararium/mesh/lar-camera";
import { type Repo, type DocHandle } from "@lararium/mesh/automerge";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { type WorldlineEdgeTriple, type WorldlineEdgeClose } from "@lararium/mesh/worldline-edge";
import { type ChoreReceiptMark } from "@lararium/mesh/chore-ask";
import { landBindingDocuments } from "@lararium/mesh/stood-document";
import type { Hand } from "@lararium/mesh/session-contract";
import { runLocalVerb } from "./verb-local-dispatch.js";
import type { SlotBindings } from "./vessel-steps.js";
import { hearthName } from "@lararium/mesh/hearth-roster";
import type { SessionWorn, VerbTable } from "./verb-dispatcher.js";
/** Well 1 input the host round-trips to the worker — two handles + the edge-DAG to project from. */
export interface DaemonWorldlineCompareInput {
  a: string;
  b: string;
  opens: readonly WorldlineEdgeTriple[];
  closes?: readonly WorldlineEdgeClose[];
  root?: string;
}

/** Well 3 + Well 4 input the host round-trips to the worker — a handle's turns (form-vectors shipped). */
export interface DaemonWorldlineTrajectoryInput {
  handle: string;
  stubs: readonly WorldlineStubWire[];
  joinForm?: boolean;
  includeNull?: boolean;
  seed?: number;
  window?: number;
}

/** The in-VM trajectory read result — the worldline-ordered path (+ optional null baseline). Plain
 *  objects (the worker computed; the host relays). `unknown` to keep the core free of the mesh
 *  WorldlineTrajectory type detail — the verb shapes the response. */
export interface DaemonWorldlineTrajectoryResult {
  trajectory: unknown;
  nullBaseline?: unknown;
}

/** The MessagePort type, borrowed through the mesh manifest (no DOM-lib dep). */
type VesselMessagePort = IslandMsg_Manifest["syncPort"];

/** The two-member daemon-VM host shore — platform divergence as composition. */
export interface DaemonVmHost {
  spawnWorker(scriptUrl: URL): VesselWorkerHandle;
  newSyncChannel(): { mainPort: VesselMessagePort; syncPort: VesselMessagePort };
  /** Browser workers register their inbound shore before signaling ready; Node omits the handshake. */
  awaitReady?: boolean;
}

/** The vessel's half of a page's port on the daemon island. `key` names this wiki as the page and the pool name it. */
export interface DaemonPorts {
  readonly key: string;
  readonly policy: PortPolicy;
  readonly say: (binding: string, islandKey: string, msg: PortHolderMsg) => void;
}

export interface DaemonVmCoreOptions {
  /** Vessel main Repo — gains the island sync leg. */
  repo:            Repo;
  /** Daemon doc handle, already resolved by the platform wrapper. */
  daemonHandle:     DocHandle<LarDoc>;
  /** THE VESSEL'S ANSWER STORE (`answerStore`), held by the vessel across every island it opens: a re-opened island answers into
   *  the store the vessel's readers (its socket seat, each ask) already subscribed to. Absent: this VM holds one of its own. */
  answers?:         CompositeStore;
  /** The persona plane's direct handle for proof readers; verbs never access it through the composite. */
  /** ABSENT on a PLACE that never grew a face — the VM tends the daemon bag alone. */
  personaHandle?:   DocHandle<LarDoc>;
  /** The mounted plane's bag id, derived from its PersonaGroup's own doc id — one name, everywhere. */
  personaBagId?:    string;
  /** The vessel's standing for this composition (`vesselStandingOf`), read by the platform wrapper: null where its key
   *  stands, else the refusal by name (`vessel-locked`, `place-faceless`). An unlock composes again. */
  standing:         VesselUnavailable | null;
  /** One-recipe model for the daemon island. */
  recipe:          WikiRecipe;
  /** Typed structural capabilities (engine doc, daemon bag, the lararium bag, catalog registry access). */
  grants:          IslandGrants;
  /** SHA-256 hex of the TW5 core blob. null = pre-CAS. */
  coreHash:        string | null;
  /** A page's road to this island's own wiki: what each port may do here, and who hears what the island answers it. Absent, no port opens. */
  ports?:          DaemonPorts;
  /** CIDs of the engine's plugin-tiddler blobs — the worker pulls them by CID from its
   *  local CAS (the breath path). Absent → the worker reads blobs off the oracle doc. */
  pluginCids?:     readonly string[];
  /** Operator authn/z material for in-worker keyhive boot (Stage 1). */
  daemonAuth?:      IslandMsg_Manifest["daemonAuth"];
  /** THE ISLAND'S REST GRANT (custody follows the keys): where its holder material rests, apart from every document. The
   *  daemon document rests once, in the vessel's replica, and reaches the island by seed and sync like every other. */
  rest?:           IslandRestGrant;
  /** The daemon wiki's disk mirrors (its working layer → `<root>/faces/<pet name>/wikis/daemon/`); a node host mints them, a browser passes none. Rides the manifest's
   *  `diskMirrors` so the worker's `onBoot` can mount the same projector a wiki island mounts. */
  diskMirrors?:    readonly { bagId: string; mirrorRoot: string; scope: string; titlePaths?: boolean; tempLayer?: boolean }[];
  /**
   * The floor manifest the place's accept names for the daemon recipe (`floor-pin` `floorCidToMount`), or a read of it: the daemon island's
   * manifest carries it, so the island mounts the floor the vessel accepted. Absent or null: the island reads its genesis
   * seed's own floor witness. A walked hearth read a promoted record `not-found` from every face outside the Kahu cabal after
   * `floor accept`, since this manifest named no floor and the island's `bag=` read door answered the genesis snapshot.
   */
  floorCid?:       string | null | (() => string | null);
  /** Compiled daemon-island Worker script URL. */
  workerScriptUrl: URL;
  /**
   * The PersonaGroup the vessel's worn face maps a session's ordinal to (the mounted face, or a lit sibling), or null where
   * it maps none. A session's placed act carries it to the island (`DaemonMsg_PlaceVerb.worn`), so a tool-door write names
   * that face on its origin. Absent, or null for an ordinal: the act carries no group, and its writes ride the engine's actor.
   */
  wornGroupOf?:    (ordinal: number) => string | null;
  /**
   * A face the manifest carried that the island's open refused to light (`daemon:face-settled`, op `composed`): its atom key and
   * the island's reason. The vessel adopted that face lit before the island opened, so it reads the face dark from here.
   */
  onFaceRefused?:  (atomKey: string, reason: string) => void;
}

/** Unified placeVerb request — union of node + browser fields. */
export interface VesselPlaceVerbRequest {
  origin: "channel" | "surface" | "content";
  verb:         string;
  args:         Record<string, unknown>;
  requestedBy?: string;
  /** The verified face's proof subject; a session seat supplies `requestedBy` from its verified presenter. */
  face?:        string;
  /** The session's face on this vessel (its ordinal), beside `face`; a session seat alone supplies it. */
  ordinal?:     number;
  /** The asker's hand the vessel's door read (`seat`, `cli`, `tab`); the island books it with the act (`ctx.asker`). */
  asker?:       Hand;
  /** The chore's receipt mark the vessel's door built; the island stamps it into the durable outcome. */
  chore?:       ChoreReceiptMark;
  requestId?:   string;
  targets?:     readonly string[];
  batchMode?:   string;
  fromUri?:     string;
  listenable?:  string;
  /** The effect this attempt would produce (D1, P2.5 iter 4) — see `Verb.effectKey`. */
  effectKey?:   string;
}

/** The worker did not answer the host's ask for the daemon working binding. */
export class HostWorkingBindingRefusal extends Error {
  constructor(slot: string, cause: unknown) {
    super(`[host-working-binding] the daemon worker did not answer the binding for "${slot}" (${cause instanceof Error ? cause.message : String(cause)}); restart the vessel so the worker re-attaches its working layer.`, { cause });
    this.name = "HostWorkingBindingRefusal";
  }
}

/** A granted verb's road from the vessel's main thread into the wiki the grant opens. */
export type GrantedVerbRoad = (verb: { readonly verb: string; readonly args: Record<string, unknown>; readonly requestedBy: string; readonly asker?: Hand; readonly grant: WikiGrant }, signal: AbortSignal) => Promise<Record<string, unknown>>;

export interface DaemonVmCore {
  daemonHandle:    DocHandle<LarDoc>;
  composite:      CompositeStore;
  /** The vessel's answer store (`answerStore`): the verdict records and effect records the island hands across, in memory alone,
   *  never in a layer a mirror reads; its answer ring (`answerRingOf`) holds the whole bodies. */
  answers:        CompositeStore;
  /** The vessel's standing this composition read (null: open). */
  standing:       VesselUnavailable | null;
  /** Direct access for proof readers; never a composite layer. */
  personaPlane: { bagId: string; handle: DocHandle<LarDoc> } | null;
  /** Resolve the worker's daemon binding and mount that exact document as the host default. */
  mountHostWorkingLayer: () => Promise<void>;
  /**
   * The island named `url` as the daemon working slot's document (the seat's lift moves it from the floor's document to
   * the face's derived one): the host's mounted working layer follows, so a main-side write to the daemon wiki lands on
   * the document the island reads. Nothing moves before the host mounts its layer, or where it stands on that document
   * already. The outcome ledger rides the answer store (`answers`), never this layer.
   */
  followHostWorkingLayer: (url: string) => Promise<void>;
  workerEa:       Promise<void>;
  /** Resolves once the vessel's Repo has met the daemon island's sync peer on the leg the island now runs on. A
   *  document the island mints reaches the vessel's Repo over that leg alone, so a question of the Repo about it
   *  waits on this and never believes an absence before the leg stands. */
  syncLegReady:   () => Promise<string>;
  mountMainVerbs: (registry: VerbTable) => void;
  placeVerb:      (opts: VesselPlaceVerbRequest) => void;
  /** The ask under this id concluded (its outcome landed, or its caller left): a booking for it lends nothing more. */
  retireAsk:      (requestId: string) => void;
  /** The caller of the HELD ask under this id left (its socket closed while the ask held, or its face cancelled it): the island
   *  withdraws the ask's invocation, so the held handler (a watch's hold) stops. The seat sends it for held asks alone; a finished
   *  ask moves nothing. */
  withdrawAsk:    (requestId: string) => void;
  /**
   * RUN ONE FACE ENTRY AS A SESSION'S FACE, its answer returned here alone (K20): the keyholder island clears the entry as it
   * clears a routed verb from the presenter the session door verified (`daemon:gate-verb-request`), then main's handler
   * runs wearing that face. Nothing is placed or dispatched, so no outcome body rests in the daemon document. A
   * clearance's refusal throws, as does an entry main holds no handler for.
   */
  runAsFace:      (o: { readonly verb: string; readonly args: Record<string, unknown>; readonly worn: SessionWorn; readonly signal?: AbortSignal }) => Promise<Record<string, unknown>>;
  lightFace:      (entry: JoinedFaceAuth) => Promise<void>;
  dropFace:       (atomKey: string) => Promise<void>;
  /** THE LIFT'S RE-REGISTRATION (sealed-store#/owed, U1 · T2): register `bags` (the face's own catalog names them, and it
   *  opens only once this island's holder stands) on the mounted face's hive. A re-opened island reads them off its
   *  manifest, so nothing replays. */
  registerFaceBags: (atomKey: string, bags: readonly string[]) => Promise<void>;
  /** FEED one captured turn to the daemon's telemetry capture cap (the nalu). Fire-and-forget.
   *  `frontier` (optional) carries the turn-DAG fork-frontier so a same-session fork derives a
   *  distinct handle; absent on a non-forked turn. */
  placeTelemetry: (turnText: string, sourceFile: string, frontier?: readonly string[], turnKey?: string, chunkIndex?: number) => void;
  /** HAND the vessel's changed log records (`shore-log`) to the daemon island, which writes each into the worn face's daemon
   *  temp layer. Fire-and-forget; an empty batch posts nothing. */
  placeShoreLog: (records: readonly ShoreLogPlacement[]) => void;
  /** REWIND (kapae) one turn's .structurepalace tally + salience down-weight, IN the daemon island (it owns
   *  the warm holder). Fire-and-forget — the convergence twin of the CLI-side KG valid-close. */
  placeStructurepalaceKapae: (turnKey: string, ended?: string) => void;
  /**
   * Well 1 (the ITC LIVE-READ) — answer the concurrent-capable causal verdict between two handles IN
   * the daemon VM. Round-trips the edge-DAG (host-derived from a transcript) + the two handles through
   * the island's `$tw.lares.worldlineCompareVm`; the worker projects the registry + runs the ITC
   * tree-leq. Rejects (the worker's error) on an unknown handle — the verb wraps the helpful message.
   */
  worldlineCompare: (input: DaemonWorldlineCompareInput) => Promise<{ order: string; uncertain: readonly string[] }>;
  /**
   * Well 3 (THE CORE) + Well 4 (NULL-READY) — a handle's worldline-ordered form-vector path IN the
   * daemon VM. Round-trips the captured turns (form-vectors the host pre-fetched from the form store
   * shipped on the stubs) through `$tw.lares.worldlineTrajectoryVm`; the worker orders + joins +
   * (optionally) shuffles. Total — empty stubs resolve an empty trajectory.
   */
  worldlineTrajectory: (input: DaemonWorldlineTrajectoryInput) => Promise<DaemonWorldlineTrajectoryResult>;
  /**
   * Resolve (or mint+delegate) the operator's personal/draft binding pair for
   * a recipe fingerprint — runs island-side where keyhive lives. Common surface.
   */
  resolveBinding: (
    fingerprint: string,
    recipeTrace: { wikiDocId: string; libraryBagDocIds: readonly string[] },
    wikiSlug: string,
    opts?: { readonly mint?: boolean },
  ) => Promise<SlotBindings>;
  /**
   * GRACEFUL shutdown — post a teardown to the daemon island and AWAIT its
   * teardown:ack (the island flushes its in-flight Automerge docs + capture state
   * before acking), then terminate. No clock ends it: a worker jammed alive (a
   * keyhive WASM reconverge holding the event loop) never acks, so the wait stands
   * named in `waits()` until the island's fault or exit, or a person's `dispose()`,
   * the hard, no-flush kill, which answers this shutdown unacked.
   *
   * Returns `{acked}` — H3/M4: `false` names a CUT teardown (the ack never arrived and this
   * door terminated the worker after its fault or exit) so the caller's own shutdown line can say so honestly,
   * never claim "every teardown receipt landed" over one it cut itself.
   */
  shutdown:       () => Promise<{ acked: boolean }>;
  /** The hard stop: terminates the worker and ends every wait by name (`why`, else "the island was disposed"); a standing
   *  teardown answers unacked, so its owed writes read as unsaved, never as flushed. */
  dispose:        (why?: string) => void;
  /** What this VM stands waiting on the island for (its wake, its teardown ack, its asks and face changes), in words; null
   *  while nothing waits. A wedged-alive island never ends these, so a supervisor shows them and hands the person `dispose`. */
  waits:          () => string | null;
  /** Hears `waits()` each time it moves; answers its unsubscribe. */
  onWaits:        (fn: (waits: string | null) => void) => () => void;
  /** Place one page's port message on this island (the pool's `placePort`, for the one wiki that stands outside the pool). */
  placePort:      (binding: string, msg: unknown) => PortPlacement;
  closePortBinding: (binding: string) => void;
  /** The engine and plugins this island booted from, which a page's mirror boots from too. */
  mountInputs:    () => { readonly coreCid: string; readonly pluginCids: readonly string[] } | null;
  /** Exposed so platform wrappers compose any further capability on top. */
  worker:         VesselWorkerHandle;
  /**
   * Register the pool's eviction MECHANISM (sovereign-worker model): the daemon worker
   * owns residency POLICY and commands an evict via daemon:evict-request; main routes it
   * here to the pool (the worker holds a capability to the pool, not the pool). Set
   * AFTER the pool exists (post makePool). Absent → evict-requests fail closed.
   */
  onEvictRequest: (fn: (bagId: string) => Promise<void>) => void;
  /**
   * Register the residency-op MECHANISM: the worker commands register-cold
   * (daemon:residency-op, keyhive-gated policy); main routes here to the BagStowage
   * (which stays at the resource). Set after the manager exists. Absent → fail closed.
   */
  onResidencyOp: (fn: (op: "register-cold", bagId: string) => Promise<void>) => void;
  /**
   * Register the wiki-alert DELIVERY: the worker decided a change needs a reboot to
   * apply (daemon:wiki-alert) and names the affected wiki; main routes here to place a
   * `system-alert` verb into that wiki's live island (skip if not mounted). Set after
   * the pool exists. Fire-and-forget; absent → alerts silently dropped.
   */
  onWikiAlert: (fn: (wikiSlug: string, message: string, cause?: string, kind?: string, instance?: { key?: string; clear?: boolean }) => void) => void;
  /** Carry a verb that arrives with a grant to its wiki's own island. Without one, such a verb refuses. */
  onGrantedVerb: (fn: GrantedVerbRoad) => void;
  /** Hear the wikis whose bindings moved with the worn face's seat, and those whose shell retired (`daemon:wiki-seats-moved`). */
  onWikiSeatsMoved: (fn: (slugs: readonly string[], left: readonly string[]) => void) => void;
  /**
   * Camera surfacing — the daemon inherits the wiki render cap (hasProjection); once a worker entry wires
   * onBoot (mountProjection), the daemon's story camera emits `lar:frame` like any wiki island. This forwards
   * each frame, read fail-closed, to the boot's SHARED sink (the identical #projection surface a pinned wiki
   * paints), keyed on the transport id — so a summoned daemon surfaces uniformly. Set after the boot sink
   * exists; absent → frames drop (the daemon renders dormant, unshown).
   */
  onFrame: (fn: (frame: LarMsg_Frame) => void) => void;
  /**
   * The answers to a person's acts — each `lar:control-result` the daemon's camera posts (`applied`,
   * `stale-target` or a named refusal), read fail-closed. Frames never answer events; this door does.
   */
  onControlResult: (fn: (result: LarMsg_ControlResult) => void) => void;
  /**
   * The camera's RETURN leg — a person's act, sense, write or service answer, posted whole into the daemon
   * worker, where the inherited hasProjection cap reads it fail-closed and dispatches it into TW5's native
   * handler by render id. Reliable kinds answer on `onControlResult`; a sense answers in a later frame.
   */
  sendControlEvent: (ev: LarMsg_ControlEvent) => void;
  /**
   * Ask the daemon's camera to paint itself whole under a fresh mount epoch: a surface switched to it, or
   * attached late. Acts made under any earlier epoch answer `stale-target`.
   */
  resend: (cameraId: string) => void;
  /**
   * Verb OUT-path for the daemon's OWN surface — the twin of a pool wiki's worker.event→placeVerb
   * bridge. A DOM click in the projected daemon writes a verb-carrying summon tiddler; its reaction-router
   * fires a `tm-verse-event` that surfaces here as an IslandMsg_Event carrying {verb, uri/fromUri}. The
   * vessel wires this to placeVerb, re-entering the dispatcher's verify-then-delegate gate so the verb runs
   * on the main registry (e.g. wiki-switch). Absent → daemon-origin verbs are silently dropped.
   */
  onVerbEvent: (fn: (e: { verb: string; args: Record<string, unknown>; origin: "channel" | "surface" | "content"; fromUri?: string; listenable?: string }) => void) => void;
}

/** The marker a hard `dispose` hands a teardown handshake that stands waiting. */
class DisposedMidHandshake extends Error {
  constructor() { super("the daemon VM got disposed while its teardown handshake stood waiting"); }
}

export function openDaemonVmCore(host: DaemonVmHost, opts: DaemonVmCoreOptions): DaemonVmCore {
  const { repo, daemonHandle, standing, personaHandle, personaBagId, recipe, coreHash, pluginCids, daemonAuth, rest, diskMirrors, workerScriptUrl } = opts;

  // Mutable delegation config — set via mountMainVerbs(). The worker gates routed
  // verbs (verify-then-delegate); main trusts the channel, so no main-side verifier.
  let _registry: VerbTable | null = null;
  // THE FACE EACH SESSION ASK WEARS, booked here as this thread places it: a delegate back from the island reads this
  // book by its request id, never the presenter the delegate names. Only a channel ask carrying a session's face books,
  // and a booking serves ONE delegate of the verb it booked: the first delegate consumes it, so no later ask reusing the
  // id (a summons, a replay) wears the face.
  // THE ASKER'S HAND RIDES THE DELEGATE (hitl-reads-a-hand): the vessel's door read it (`cli`, `seat`, …), the island booked it with
  // the exact act (`makeLocalAskBook`), and the island hands it back beside that act alone, session or none.
  // It holds while the door still waits: this set names those asks, and a delegate that arrives after runs with no hand.
  const handAsks = new Set<string>();
  const sessionAsks = new Map<string, SessionWorn & { readonly act: string }>();
  /** The delegated runs main still holds, by request id: a withdrawn held ask (`withdrawAsk`) aborts its run's signal here too,
   *  since the island's own abort only drops its pending entry and posts nothing to main. */
  const delegateAborts = new Map<string, AbortController>();
  // A booking names the exact act its session placed: its verb and its args, so no other invocation under the id wears it.
  const actOf = (verb: string, args: unknown): string => canonicalJson([verb, JSON.parse(JSON.stringify(args ?? {}))]);
  // Pool eviction mechanism — set via onEvictRequest() after the pool exists.
  let _evictHandler: ((bagId: string) => Promise<void>) | null = null;
  // Residency-op mechanism — set via onResidencyOp() after the manager exists.
  let _residencyHandler: ((op: "register-cold", bagId: string) => Promise<void>) | null = null;
  // Wiki-alert delivery — set via onWikiAlert() after the pool exists.
  let _wikiAlertHandler: ((wikiSlug: string, message: string, cause?: string, kind?: string, instance?: { key?: string; clear?: boolean }) => void) | null = null;
  // A granted verb's road to its wiki's island — set via onGrantedVerb() after the pool exists.
  let _grantedHandler: GrantedVerbRoad | null = null;
  // The kept specs' refresh — set via onWikiSeatsMoved() after the pool exists.
  let _wikiSeatsHandler: ((slugs: readonly string[], left: readonly string[]) => void) | null = null;
  // Camera forwarding — set via onFrame() / onControlResult() after the boot sink exists.
  let _frameHandler: ((frame: LarMsg_Frame) => void) | null = null;
  let _controlResultHandler: ((result: LarMsg_ControlResult) => void) | null = null;
  // Verb OUT-path forwarding — set via onVerbEvent() after the vessel's placeVerb exists.
  /** Take down the reach this island stood: a daemon that goes leaves no grant standing. */
  let _unseatReach: () => void = () => {};
  /** The one teardown handshake this VM runs: the first `shutdown` (or a hard `dispose`) settles it. */
  let _down: Promise<{ acked: boolean }> | null = null;
  /** Ends a handshake that stands waiting; set while one waits, null otherwise. */
  let _cutDown: (() => void) | null = null;
  let _verbEventHandler: ((e: { verb: string; args: Record<string, unknown>; origin: "channel" | "surface" | "content"; fromUri?: string; listenable?: string }) => void) | null = null;

  // THE VESSEL'S ANSWER STORE: the island's own answer store hands each verdict record and effect record across
  // (`daemon:floor-answer`), and its ring each whole body; both rest nowhere.
  const grants: IslandGrants = { ...opts.grants, answers: true };
  const answers = opts.answers ?? answerStore();

  // ── Vessel composite (cap-event writes) ─────────────────────────────────────
  const composite  = new CompositeStore();
  const daemonStore = new AutomergeDocStore(daemonHandle, DAEMON_BAG_ID, wearOf(repo));
  composite.addLayer({ bagId: DAEMON_BAG_ID, store: daemonStore, writable: true, defaultWritable: false });
  daemonStore.markSyncComplete();
  // Hold the persona plane directly for proof readers; no verb reads or writes it through the composite.
  const personaPlane = personaHandle && personaBagId ? { bagId: personaBagId, handle: personaHandle } : null;

  // ── MessageChannel — island ↔ vessel Repo sync (wiring owned by mesh) ───────
  const { mainPort, syncPort } = host.newSyncChannel();
  // The leg the island runs on stands when the vessel's Repo meets its peer.
  let onLegPeer!: (peerId: string) => void;
  const currentLeg = new Promise<string>((resolve) => { onLegPeer = resolve; });
  const detachPrimary = attachMessageChannelSync(repo, mainPort, (peerId) => onLegPeer(peerId));

  // ── Spawn daemon island ─────────────────────────────────────────────────────
  const worker = host.spawnWorker(workerScriptUrl);
  const slotAnswers = slotSourceAnswers(repo, {
    privateSource: url => [daemonHandle.url, daemonAuth?.secretUrl].includes(url),
    permits: () => true,
    post: answer => worker.post(answer),
  });
  worker.listen(raw => { if ((raw as SlotAsk)?.type === "slot:ask") slotAnswers.ask(raw as SlotAsk); });
  worker.onExit?.(() => slotAnswers.close());
  worker.onError(() => slotAnswers.close());


  // ── THE WAITS A PERSON CAN SEE AND END (clockless pattern P; sol-deep B-H3/H4/H5) ──────────────────────────────────
  // A wake, an ask or a teardown ends on the island's own word, its fault, error or exit. An island wedged alive (a tight loop
  // holding its event loop) gives none of them, and no event can say never. So the VM names what it stands waiting on, and
  // the supervisor (this host, outside the wedged worker) hands the person the end: `dispose`, which terminates the worker,
  // ends every wait by name, and answers a standing teardown unacked. No clock ends a wait.
  let woken: "waking" | "woke" | "ended" = "waking";
  let tearingDown = false;
  const waitListeners = new Set<(waits: string | null) => void>();
  function waitsNow(): string | null {
    const parts: string[] = [];
    if (woken === "waking") parts.push("the island's wake (its ea)");
    if (tearingDown) parts.push("the island's teardown ack (its settlement round flushes owed writes)");
    const asks = [..._pending.keys()];
    if (asks.length) parts.push(`${asks.length} ask${asks.length === 1 ? "" : "s"} of the island (${asks.join(", ")})`);
    const faces = [...facePending.entries()].filter(([, q]) => q.length).map(([k]) => k);
    if (faces.length) parts.push(`${faces.length} face change${faces.length === 1 ? "" : "s"} (${faces.join(", ")})`);
    return parts.length ? parts.join("; ") : null;
  }
  function reportWaits(): void {
    const now = waitsNow();
    for (const l of [...waitListeners]) { try { l(now); } catch (err) { console.error("[daemon-vm] a waits listener failed", err); } }
  }

  // ── askIsland — ONE request/reply correlation primitive ─────────────────────
  // Both vessel→island capability proxies (resolveBinding) compose on
  // this single piece instead of hand-rolling a pending-map each.
  let _askSeq = 0;
  const _pending = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  /** Why the island never woke, once its wake has ended so. */
  let neverWoke: string | null = null;
  function askIsland<T>(prefix: string, makeMsg: (requestId: string) => unknown, signal?: AbortSignal): Promise<T> {
    const requestId = `${prefix}-${++_askSeq}`;
    return new Promise<T>((resolve, reject) => {
      // NO CLOCK DECIDES ABSENCE (causal-island law): the ask ends on the island's answer, or on its fault, error, exit
      // or teardown (failPendingAsks), each by name. An island still working (a 22 MB working doc syncing after a cold
      // boot) keeps the ask waiting; elapsed time never answers for it.
      // THE ASKER MAY LEAVE (clockless pattern P): its signal drops the pending entry and rejects by name, and an answer the
      // island sends after that finds no entry (`settleAsk`), so a late reply lands nowhere. Leaving says the asker stopped
      // waiting, never that the island did nothing: an act the island already ran stays ran.
      if (signal?.aborted) { reject(new Error(`the asker withdrew ${requestId} before it crossed`)); return; }
      // An ask made after the wake ended meets the same end as the asks that stood waiting then (`failPendingAsks`).
      if (neverWoke !== null) { reject(new Error(neverWoke)); return; }
      const off = (): void => signal?.removeEventListener("abort", withdraw);
      const withdraw = (): void => {
        if (!_pending.delete(requestId)) return;
        reportWaits();
        reject(new Error(`the asker withdrew ${requestId}; the island's answer, if one comes, lands nowhere`));
      };
      signal?.addEventListener("abort", withdraw, { once: true });
      _pending.set(requestId, { resolve: (v) => { off(); resolve(v as T); }, reject: (e) => { off(); reject(e); } });
      reportWaits();
      // An ask rides behind the manifest: a browser island hears nothing before its `ready`, and the kernel holds a signal
      // that meets it ahead of its context, so an ask the vessel makes beside the daemon's boot reaches the island whole.
      void manifestPosted.then(() => worker.post(makeMsg(requestId)));
    });
  }
  let manifestCrossed = false;
  let manifestPostedNow!: () => void;
  const manifestPosted = new Promise<void>((resolve) => { manifestPostedNow = resolve; });
  const facePending = new Map<string, Array<{ resolve: () => void; reject: (error: Error) => void }>>();
  const faceKey = (atomKey: string, op: string) => `${atomKey.toLowerCase().replace(/^0x/, "")}:${op}`;
  let faceAsksEnded: string | null = null;
  function askFace(atomKey: string, op: "lit" | "dropped" | "bags", msg: unknown): Promise<void> {
    return new Promise((resolve, reject) => {
      if (faceAsksEnded !== null) { reject(new Error(faceAsksEnded)); return; }
      const key = faceKey(atomKey, op);
      const queue = facePending.get(key) ?? [];
      queue.push({ resolve: () => { resolve(); reportWaits(); }, reject: (e) => { reject(e); reportWaits(); } }); facePending.set(key, queue);
      reportWaits();
      try { worker.post(msg); } catch (error) { queue.pop(); if (!queue.length) facePending.delete(key); reject(error); reportWaits(); }
    });
  }
  // A worker that faults or errors answers nothing further: every ask still pending ends there.
  function failPendingAsks(why: string): void {
    faceAsksEnded ??= why;
    for (const queue of facePending.values()) for (const ask of queue) ask.reject(new Error(why));
    facePending.clear();
    for (const [id, ask] of [..._pending]) { _pending.delete(id); ask.reject(new Error(why)); }
    reportWaits();
  }
  worker.listen((msg) => {
    if ((msg as { type?: string }).type === "fault") failPendingAsks(`the island faulted: ${(msg as { error?: string }).error ?? "no detail"}`);
  });
  worker.onError((err) => failPendingAsks(`the island errored: ${err instanceof Error ? err.message : String(err)}`));
  // An island that exits says so: every ask still waiting ends at once, by name.
  worker.onExit?.((why) => failPendingAsks(why));
  /** The worker's error and exit, heard as one error door (an exit answers like an error: nothing follows it). */
  const onErrorOrExit = (h: (err: Error) => void): (() => void) => {
    const offError = worker.onError(h);
    const offExit = worker.onExit?.((why) => h(new Error(why)));
    return () => { offError(); offExit?.(); };
  };
  function settleAsk(requestId: string, value: unknown, error?: string): void {
    const p = _pending.get(requestId);
    if (!p) return;
    _pending.delete(requestId);
    reportWaits();
    if (error) p.reject(new Error(error));
    else p.resolve(value);
  }

  // ── workerEa — the ea-wait rides the shared hull (one-hull law, step 1) ─────
  // NO CLOCK DECIDES THE ISLAND DEAD (causal-island law): the wake ends on the island's `ea`, its `fault`, or the
  // worker's error or exit. A cold boot syncing a 22 MB working doc keeps the wake waiting; elapsed time never refuses it.
  const workerEa: Promise<void> = awaitIslandMsg<IslandMsg_Ea>({
    expectedType:    "ea",
    rejectOnTypes:   ["fault"],
    subscribe:       (h) => worker.listen(h),
    subscribeError:  onErrorOrExit,
  }).then(() => undefined);
  workerEa.then(() => { woken = "woke"; reportWaits(); }, () => { woken = "ended"; reportWaits(); });
  // An island that never woke answers no ask.
  workerEa.catch((err: unknown) => failPendingAsks(neverWoke = `the island never woke: ${err instanceof Error ? err.message : String(err)}`));
  // Settle-safety: a dispose() mid-boot ends the wake on the worker's exit; this no-op handler keeps that rejection from
  // going unhandled while real awaiters still receive it.
  workerEa.catch(() => {});

  // ── A page's port ───────────────────────────────────────────────────────────
  const ports = opts.ports;
  const portDoor = makePortDoor({ ...(ports ? { policy: ports.policy } : {}), post: (_scope, msg) => worker.post(msg) });
  /** Each page whose port stood here hears once that the island left; its next open meets the island that stands then. */
  const portsGone = (reason: PortGoneReason): void => {
    if (!ports) return;
    for (const { binding, portId } of portDoor.releaseScope(ports.key)) {
      try { ports.say(binding, ports.key, mkPortGone({ portId, reason })); }
      catch (err) { console.error("[daemon-vm] a page did not hear its island leave", err); }
    }
  };
  worker.onExit?.(() => { portsGone("island-failed"); });
  worker.onError(() => { portsGone("island-failed"); });

  // ── Delegation loop + island message routing ────────────────────────────────
  // breath/ea/fault ride the awaitIslandMsg subscription above; this listener
  // carries only the live daemon surfaces.
  worker.listen((raw: unknown) => {
    // The camera's two kinds down — the daemon inherits the render cap (the KA·BA braid): forward each
    // `lar:frame` to the boot's SHARED sink so a summoned daemon paints the same #projection surface pool wikis
    // do, and each `lar:control-result` to the answer door. Both read fail-closed; the active-surface gate keys
    // on the transport id downstream, never a payload claim.
    const frame = readLarFrame(raw);
    if (frame) { _frameHandler?.(frame); return; }
    const result = readLarControlResult(raw);
    if (result) { _controlResultHandler?.(result); return; }
    if (!isIslandToVesselMsg(raw)) return;

    if (isPortKind(raw.type)) {
      const msg = raw as PortIslandToVesselMsg, holder = ports ? portDoor.holderOf(ports.key, msg.portId) : null;
      if (ports && holder) ports.say(holder, ports.key, msg);
      return;
    }
    if (raw.type === "daemon:face-settled") {
      // A MANIFEST FACE'S REFUSAL ANSWERS NO ASK: the vessel hears it by the face's atom key and the island's reason.
      if (raw.op === "composed") {
        if (!raw.ok) opts.onFaceRefused?.(raw.atomKey, raw.reason ?? "the island's open refused the face");
        return;
      }
      const key = faceKey(raw.atomKey, raw.op);
      const queue = facePending.get(key);
      const ask = queue?.shift();
      if (queue && !queue.length) facePending.delete(key);
      if (ask) { if (raw.ok) ask.resolve(); else ask.reject(new Error(raw.reason ?? "face change refused")); }
      return;
    }
    if (raw.type === "event") {
      const ev = raw as IslandMsg_Event;
      // Verb OUT-path: a verb-carrying verse-event from the daemon's own surface
      // (a projected switcher click). Forward it to the vessel's placeVerb bridge.
      // The summon's structured args ride the flat wire as a `verb-args` JSON string;
      // re-parse it (#48) — not the whole flat payload smuggling {uri,verb,fromUri}.
      const verb = typeof ev.payload["verb"] === "string" ? (ev.payload["verb"] as string) : undefined;
      if (verb && _verbEventHandler) {
        const fromUri = typeof ev.payload["fromUri"] === "string" ? (ev.payload["fromUri"] as string) : undefined;
        _verbEventHandler({
          verb,
          origin: ev.payload["origin"] === "channel" || ev.payload["origin"] === "surface" ? ev.payload["origin"] : "content",
          args:      verbArgsFromPayload(ev.payload),
          ...(fromUri ? { fromUri } : {}),
          listenable: ev.listenable,
        });
      }
      return;
    }

    // Surface island FAULTS on the main console (the worker's own console doesn't bubble). The
    // Awake signal (ea) rides workerEa → the vessel's "live" phase, and breath rides the
    // awaitIslandMsg subscription — neither needs a console echo.
    if (raw.type === "fault") {
      console.error(`[daemon-island:fault] ${JSON.stringify(raw).slice(0, 240)}`);
    }

    // A VERB ANSWER: the island's answer store took it; the vessel's answer store holds it for the verb door that waits.
    if (raw.type === "daemon:floor-answer") {
      const msg = raw as DaemonMsg_FloorAnswer;
      // A WHOLE ANSWER rides to the vessel's answer ring, memory alone: the door's caller reads it there.
      if (msg.answer === true) { answerRingOf(answers).put(msg.record as unknown as LarTiddlerRecord); return; }
      void answers.put(msg.record as unknown as LarTiddlerRecord, { kind: "lares-verb", requestId: String(msg.record.tiddler["request-id"] ?? "") })
        .catch((e: unknown) => console.warn(`[daemon] an answer for ${String(msg.record.tiddler.title)} found no home: ${e instanceof Error ? e.message : String(e)}`));
      return;
    }

    if (raw.type === "daemon:gate-verb-result") {
      const msg = raw as DaemonMsg_GateVerbResult;
      settleAsk(msg.requestId, true, msg.error);
      return;
    }

    if (raw.type === "daemon:resolve-binding-result") {
      const msg = raw as DaemonMsg_ResolveBindingResult;
      if (msg.error) settleAsk(msg.requestId, undefined, msg.error);
      // An absent working url reads as the faceless floor's answer: it stands no wiki working layer (`no-face`).
      else if (msg.standing || (msg.personalUrl && msg.draftUrl)) {
        // THE STOOD DOCUMENT LANDS BEFORE ITS NAME SETTLES: a working document the island stood at a derived address rides this
        // answer, and lands in the vessel's repo here, so the mount that reads `workingUrl` meets the document, never the
        // `unavailable` the vessel gave the island's earlier ask (`stood-document`).
        landBindingDocuments(repo, msg);
        settleAsk(msg.requestId, { personalUrl: msg.personalUrl ?? null, draftUrl: msg.draftUrl ?? null, workingUrl: msg.workingUrl ?? null, ...(msg.writeSlot ? { writeSlot: msg.writeSlot } : {}) });
      }
      else settleAsk(msg.requestId, undefined, "resolve-binding-result missing urls");
      return;
    }

    if (raw.type === "daemon:worldline-compare-result") {
      const msg = raw as DaemonMsg_WorldlineCompareResult;
      if (msg.error) settleAsk(msg.requestId, undefined, msg.error);
      else settleAsk(msg.requestId, { order: msg.order, uncertain: msg.uncertain ?? [] });
      return;
    }

    if (raw.type === "daemon:worldline-trajectory-result") {
      const msg = raw as DaemonMsg_WorldlineTrajectoryResult;
      if (msg.error) settleAsk(msg.requestId, undefined, msg.error);
      else settleAsk(
        msg.requestId,
        { trajectory: msg.trajectory, ...(msg.nullBaseline !== undefined ? { nullBaseline: msg.nullBaseline } : {}) },
      );
      return;
    }

    if (raw.type === "daemon:evict-request") {
      // Sovereign-worker: the worker decided (policy, keyhive-gated); main executes the
      // mechanism (pool teardown). Route to the injected pool handler; ack regardless.
      const msg = raw as DaemonMsg_EvictRequest;
      const run = _evictHandler
        ? _evictHandler(msg.bagId)
        : Promise.reject(new Error("no evict handler bound (pool not ready)"));
      run
        .then(() => worker.post(mkDaemonEvictResult({ requestId: msg.requestId, ok: true })))
        .catch((err: unknown) => worker.post(mkDaemonEvictResult({
          requestId: msg.requestId, ok: false, error: err instanceof Error ? err.message : String(err),
        })));
      return;
    }

    if (raw.type === "daemon:wear-actor-request") {
      // THE ISLAND'S ACTOR, derived here: the main Repo's seated door (`seatRepoWear`, the vessel's wire identity) derives it
      // under the island's own replica, and the actor alone crosses back. A main Repo with no seat refuses by name.
      void answerWearActor(repo, raw as DaemonMsg_WearActorRequest).then((answer) => worker.post(answer));
      return;
    }

    if (raw.type === "daemon:reach-stands") {
      // THE REACH THE WORN DAEMON-FACE WIKI GIVES NOW, seated on the main Repo: the pool answers each wiki island's grant ask off it.
      _unseatReach = hearRepoReach(repo, raw as DaemonMsg_ReachStands);
      return;
    }

    if (raw.type === "daemon:residency-op") {
      // Sovereign-worker: the worker's residency verb (register-cold) granted
      // policy; main executes the mechanism on the BagStowage. Ack regardless.
      const msg = raw as DaemonMsg_ResidencyOp;
      const run = _residencyHandler
        ? _residencyHandler(msg.op, msg.bagId)
        : Promise.reject(new Error("no residency handler bound (manager not ready)"));
      run
        .then(() => worker.post(mkDaemonResidencyOpResult({ requestId: msg.requestId, ok: true })))
        .catch((err: unknown) => worker.post(mkDaemonResidencyOpResult({
          requestId: msg.requestId, ok: false, error: err instanceof Error ? err.message : String(err),
        })));
      return;
    }

    if (raw.type === "daemon:wiki-alert") {
      // Sovereign-worker: the worker decided a change needs a reboot to apply and named
      // the affected wiki; main delivers the alert into that wiki's live island (the
      // handler skips unmounted ones). Fire-and-forget — no result back to the worker.
      const msg = raw as DaemonMsg_WikiAlert;
      _wikiAlertHandler?.(msg.wikiSlug, msg.message, msg.cause, msg.kind, { ...(msg.key ? { key: msg.key } : {}), ...(msg.clear === true ? { clear: true } : {}) });
      return;
    }

    if (raw.type === "daemon:wiki-seats-moved") {
      const msg = raw as DaemonMsg_WikiSeatsMoved;
      _wikiSeatsHandler?.(msg.slugs, msg.left ?? []);
      return;
    }

    if (raw.type === "daemon:delegate-verb") {
      const msg = raw as DaemonMsg_DelegateVerb;
      if (!_registry) {
        worker.post(mkDaemonVerbResult({
          requestId: msg.requestId,
          error: `[openDaemonVm] delegate-verb received before mountMainVerbs — verb="${msg.verb}" dropped`,
        }));
        return;
      }
      // A SESSION'S DELEGATE PRESENTS AS ITS BOOKING: the presenter the session door verified, and local (it rode the
      // vessel's own channel). Any other delegate keeps the claim it names and reads non-local. Only the delegate of
      // the act booked spends the booking: one naming another verb or other args under that id leaves it standing.
      const booked = sessionAsks.get(msg.requestId);
      const worn: SessionWorn | undefined = booked && booked.act === actOf(msg.verb, msg.args) ? { ordinal: booked.ordinal, presenter: booked.presenter, ...(booked.group !== undefined ? { group: booked.group } : {}) } : undefined;
      if (worn) sessionAsks.delete(msg.requestId);
      // Once the door stopped waiting nobody vouches for the hand, so it reads as a seat's, the least one.
      const asker = msg.asker && !handAsks.has(msg.requestId) ? "seat" : msg.asker;
      const { asker: _hand, ...reach } = msg.grant ?? {};
      const invocationLike = {
        title:       `${DAEMON_BAG_ID}/delegate/${msg.requestId}`,
        requestId:   msg.requestId,
        action:      msg.verb,
        args:        msg.args,
        requestedBy: worn?.presenter ?? msg.requestedBy,
        requestedAt: new Date().toISOString(),
        targets:     msg.targets ?? [],
        batchMode:   (msg.batchMode ?? "best-effort") as BatchMode,
        status:      "pending" as const,
      };
      // THE DELEGATED RUN TAGS ITS CALL (`call-touches`): what main changes for it rides back with the answer, so the island's
      // outcome names it and the seat owes it (a postMessage carries no async context; the id does).
      const abort = new AbortController();
      delegateAborts.set(msg.requestId, abort);
      const grant = msg.grant ? { ...reach, ...(asker ? { asker } : {}) } as WikiGrant : undefined;
      inCallScope(msg.requestId, async () => {
        // A VERB THAT RIDES WITH A GRANT runs in the wiki the grant opens, and main's own table never sees it.
        if (grant !== undefined) {
          if (!_grantedHandler) throw new Error(`no road stands to wiki "${grant.wiki}" yet; "${msg.verb}" ran nowhere`);
          return _grantedHandler({ verb: msg.verb, args: msg.args, requestedBy: invocationLike.requestedBy, ...(asker ? { asker } : {}), grant }, abort.signal);
        }
        return runLocalVerb(invocationLike, {
          daemon:   composite,
          registry: _registry!,
          signal:   abort.signal,
          ...(worn ? { wornOf: () => worn, localOf: () => true } : {}),
          ...(asker ? { askerOf: () => asker } : {}),
        });
      }).finally(() => { if (delegateAborts.get(msg.requestId) === abort) delegateAborts.delete(msg.requestId); }).then((result) => {
        worker.post(mkDaemonVerbResult({ requestId: msg.requestId, result, touched: takeCallTouches(msg.requestId) ?? {} }));
      }).catch((err: unknown) => {
        worker.post(mkDaemonVerbResult({
          requestId: msg.requestId,
          error: err instanceof Error ? err.message : String(err),
          ...(isVerbRefusal(err) ? { refusal: err.reason } : {}),
          touched: takeCallTouches(msg.requestId) ?? {},
        }));
      });
      return;
    }
  });

  // ── Deliver manifest, AFTER the worker's ready IoC ──────────────────────────────
  // The browser kernel posts mkReady only AFTER its message listener registers (late —
  // after the worker shim's keyhive base64-WASM init + chain import). Posting the manifest
  // before that delivers it to the worker's event loop while no listener exists → it's
  // DROPPED, and the kernel then waits forever (no breath, no fault). Browser hosts therefore
  // wait for ready; Node omits the handshake and posts immediately. Deferred (not awaited)
  // so the synchronous return holds — workerEa resolves once the worker boots off this manifest.
  // ISOMORPHIC crossroads plane: the daemon renders the public oracle plane on ANY vessel (node or browser). One
  // shore, both wrappers funnel through here — so splice the crossroads bag into the recipe (resolves via the catalog's
  // pointer, or skips gracefully when a vessel hasn't registered it) + registerBags (so keyhive can access it).
  // Writing the catalog pointer rides the vessel boot (registerCrossroadsPointer), keyed by the nexus the
  // vessel belongs to — that value differs (a node's own key vs a browser's relay key), the daemon code does not.
  // The daemon wiki stacks over the face's kahua bag (its one fleet-syncing layer), which rides above the other library bags, read-only.
  const daemonWikiRecipe: WikiRecipe = daemonRecipe({
    ...recipe,
    libraryBags: [...(recipe.libraryBags ?? []), CROSSROADS_DOC_URI],
  });
  const daemonAuthWithCrossroads = daemonAuth
    ? { ...daemonAuth, registerBags: [...new Set([...daemonAuth.registerBags, CROSSROADS_DOC_URI])] }
    : daemonAuth;
  let crossingRetired = false;
  const retireCrossing = (): void => {
    _unseatReach();
    if (crossingRetired) return;
    crossingRetired = true;
    detachPrimary();
  };
  const makeManifestPost = (): { msg: IslandMsg_Manifest; transfer: VesselMessagePort[] } => {
    const msg = mkManifest(DAEMON_BAG_ID, syncPort, daemonWikiRecipe, grants, coreHash, {
      ...(rest ? { rest } : {}),
      ...(daemonAuthWithCrossroads ? { daemonAuth: daemonAuthWithCrossroads } : {}),
      ...(pluginCids?.length ? { pluginCids } : {}),
      ...(diskMirrors?.length ? { diskMirrors } : {}),
      ...(daemonAuth?.atom ? { hearth: hearthName(daemonAuth.atom.key) } : {}),
      // THE FLOOR THE VESSEL PINNED, read at the post: the daemon island
      // mounts the accepted floor as each wiki island does, so its read doors answer the release the vessel accepted.
      ...((): { floorCid?: string } => { const cid = typeof opts.floorCid === "function" ? opts.floorCid() : opts.floorCid; return cid ? { floorCid: cid } : {}; })(),
    });
    return { msg, transfer: [syncPort] };
  };
  const initialPost = makeManifestPost();
  const manifestGate = host.awaitReady
    ? new Promise<void>((resolve) => {
        worker.listen((raw: unknown) => {
          if (isIslandToVesselMsg(raw) && raw.type === "ready") resolve();
        });
      })
    : Promise.resolve();
  void manifestGate.then(() => {
    worker.post(initialPost.msg, initialPost.transfer);
    manifestCrossed = true;
    manifestPostedNow();
  });

  const mountHostWorkingLayer = async (): Promise<void> => {
    const slot = wikiSlotUri("daemon", "working");
    if (composite.hasBag(slot)) {
      if (composite.defaultWritableBagId() !== slot) throw new NoWorkingLayerRefusal("Mounting the host working layer", "The daemon working layer stands without being the default writable; restart the vessel so it mounts as the default.");
      return;
    }
    // A LOCKED (OR FACELESS) FLOOR FAILS CLOSED: the daemon working slot rests in a device document the vessel state names, and
    // a vessel that stands refused reads none, so the host mounts no working layer and every host write refuses by name
    // until the unlocked composition stands.
    if (standing) { console.log(`[daemon] host working layer waits: ${standing.message}`); return; }
    await workerEa;
    const recipeTrace = { wikiDocId: daemonHandle.url, libraryBagDocIds: [] as readonly string[] };
    const fingerprint = await computeRecipeFingerprint(recipeTrace);
    let binding: { workingUrl: string | null };
    try {
      binding = await askIsland<{ workingUrl: string | null }>("binding", (requestId) => mkDaemonResolveBindingRequest({
        requestId, fingerprint, recipeTrace, wikiSlug: "daemon",
      }));
    } catch (cause) {
      // A FLOOR THAT CANNOT SEAL STANDS (operator ruling 2026-11-09): where the island's floor key does not stand (a locked
      // hearth, a herm that derives none), the island holds the daemon's working layer in its memory alone, and the host
      // mounts none, as for a refused standing: every host write refuses by name until an unlock composes again.
      const floorRefused = cause instanceof Error ? floorRefusalOf(cause.message) : null;
      if (floorRefused) { console.log(`[daemon] host working layer waits: the floor's rest key does not stand (${floorRefused})`); return; }
      throw new HostWorkingBindingRefusal(slot, cause);
    }
    if (!binding.workingUrl) throw new HostWorkingBindingRefusal(slot, new Error("the island named no working document for the daemon wiki"));
    const handle = await findOrThrow(repo, binding.workingUrl, `${slot} (the host's daemon working layer)`, { refusal: WorkingDocumentUnavailableRefusal });
    const store = new AutomergeDocStore(handle, slot, wearOf(repo));
    composite.addLayer({ bagId: slot, store, writable: true, defaultWritable: true });
    store.markSyncComplete();
    if (composite.defaultWritableBagId() !== slot) throw new NoWorkingLayerRefusal("Mounting the host working layer", "The mounted daemon working layer did not become the default writable; restart the vessel.");
  };

  const followHostWorkingLayer = async (url: string): Promise<void> => {
    const slot = wikiSlotUri("daemon", "working");
    if (!composite.hasBag(slot) || mountedDocumentId(composite.storeForBag(slot)) === documentIdOfUrl(url)) return;
    const handle = await findOrThrow(repo, url, `${slot} (the island's working document)`, { refusal: WorkingDocumentUnavailableRefusal });
    const store = new AutomergeDocStore(handle, slot, wearOf(repo));
    if (rebindWorkingLayer(composite, slot, store)) {
      store.markSyncComplete();
      console.log(`[daemon] the host working layer follows the island onto ${url.slice(0, 22)}…`);
    }
  };

  return {
    daemonHandle,
    personaPlane,
    composite,
    answers,
    standing,
    mountHostWorkingLayer,
    followHostWorkingLayer,
    workerEa,
    worker,
    syncLegReady: () => currentLeg,
    mountMainVerbs: (registry: VerbTable) => {
      _registry = registry;
    },
    resolveBinding: (fingerprint, recipeTrace, wikiSlug, bindOpts) =>
      askIsland("binding", (requestId) => mkDaemonResolveBindingRequest({ requestId, fingerprint, recipeTrace, wikiSlug, ...(bindOpts?.mint === false ? { mint: false as const } : {}) })),
    lightFace: (entry) => askFace(entry.atom.key, "lit", mkDaemonFaceLit(entry)),
    dropFace: (atomKey) => askFace(atomKey, "dropped", mkDaemonFaceDrop(atomKey)),
    registerFaceBags: (atomKey, bags) => askFace(atomKey, "bags", mkDaemonFaceBags(atomKey, bags)),
    retireAsk: (requestId: string) => { sessionAsks.delete(requestId); handAsks.delete(requestId); },
    withdrawAsk: (requestId: string) => { worker.post(mkDaemonWithdrawVerb(requestId)); delegateAborts.get(requestId)?.abort(); },
    waits: () => waitsNow(),
    onWaits: (fn: (waits: string | null) => void) => { waitListeners.add(fn); return () => { waitListeners.delete(fn); }; },
    runAsFace: async ({ verb, args, worn, signal }) => {
      const registry = _registry;
      if (!registry) throw new Error(`[openDaemonVm] a face entry ran before mountMainVerbs — verb="${verb}"`);
      // A gate ends on the island's answer or on its exit, fault, error or teardown, each by name; no clock answers for it.
      // The asker's signal withdraws the gate ask; the act behind it never ran, since main runs it only after the gate answers.
      // THE HOLDER NAMES ITS WORK: the gate waits behind whatever the island runs, so the step names what this vessel already asks it.
      const ahead = waitsNow();
      noteCallStep(`waits on the island's gate for ${verb}${ahead !== null ? ` (the vessel already waits on ${ahead})` : ""}`);
      await askIsland<true>("gate", (requestId) => mkDaemonGateVerbRequest({ requestId, verb, args, requestedBy: worn.presenter }), signal);
      noteCallStep(`runs ${verb} on the vessel`);
      const requestId = newRequestId();
      // The invocation never rests (no outcome follows it), so it carries no clock.
      return runLocalVerb({
        title: `${DAEMON_BAG_ID}/face-record/${requestId}`, requestId, action: verb, args, requestedBy: worn.presenter,
        requestedAt: "", targets: [], batchMode: "best-effort" as BatchMode, status: "pending" as const,
      }, { daemon: composite, registry, wornOf: () => worn, localOf: () => true });
    },
    placeVerb: (o: VesselPlaceVerbRequest) => {
      if (o.origin === "channel" && o.face && o.requestId && o.requestedBy && o.ordinal !== undefined && Number.isSafeInteger(o.ordinal) && o.ordinal >= 0) {
        const group = opts.wornGroupOf?.(o.ordinal) ?? null;
        sessionAsks.set(o.requestId, { ordinal: o.ordinal, presenter: o.requestedBy, ...(group !== null ? { group } : {}), act: actOf(o.verb, o.args) });
        if (sessionAsks.size > 4096) sessionAsks.delete(sessionAsks.keys().next().value as string);
      }
      if (o.requestId && o.asker) {
        handAsks.add(o.requestId);
        if (handAsks.size > 4096) handAsks.delete(handAsks.values().next().value as string);
      }
      // THE SESSION'S FACE RIDES THE ACT INTO THE ISLAND: the ordinal, the presenter its door verified, and the group the
      // vessel's worn face maps the ordinal to. Booked the same way as the delegate's worn face above.
      const booked = o.requestId ? sessionAsks.get(o.requestId) : undefined;
      worker.post(mkDaemonPlaceVerb({
        ...(booked ? { worn: { ordinal: booked.ordinal, presenter: booked.presenter, ...(booked.group !== undefined ? { group: booked.group } : {}) } } : {}),
        origin:      o.origin,
        verb:        o.verb,
        args:        o.args,
        requestedBy: o.requestedBy ?? "vessel",
        ...(o.targets?.length ? { targets: [...o.targets] } : {}),
        ...(o.batchMode       ? { batchMode: String(o.batchMode) } : {}),
        ...(o.requestId       ? { requestId: o.requestId } : {}),
        ...(o.fromUri         ? { fromUri: o.fromUri } : {}),
        ...(o.listenable      ? { listenable: o.listenable } : {}),
        ...(o.effectKey       ? { effectKey: o.effectKey } : {}),
        ...(o.face            ? { face: o.face } : {}),
        ...(o.asker           ? { asker: o.asker } : {}),
        ...(o.chore           ? { chore: o.chore } : {}),
      }));
    },
    placeTelemetry: (turnText: string, sourceFile: string, frontier?: readonly string[], turnKey?: string, chunkIndex?: number) => {
      worker.post(mkTelemetryPlaceVerb({ turnText, sourceFile, ...(frontier && frontier.length ? { frontier } : {}), ...(turnKey ? { turnKey } : {}), ...(chunkIndex !== undefined ? { chunkIndex } : {}) }));
    },
    placeShoreLog: (records: readonly ShoreLogPlacement[]) => {
      if (records.length > 0) worker.post(mkDaemonShoreLog(records));
    },
    placeStructurepalaceKapae: (turnKey: string, ended?: string) => {
      worker.post(mkStructurepalaceKapae({ turnKey, ...(ended ? { ended } : {}) }));
    },
    worldlineCompare: (input: DaemonWorldlineCompareInput) =>
      askIsland<{ order: string; uncertain: readonly string[] }>("wl-cmp", (requestId) => mkDaemonWorldlineCompareRequest({
        requestId, a: input.a, b: input.b, opens: input.opens,
        ...(input.closes !== undefined ? { closes: input.closes } : {}),
        ...(input.root   !== undefined ? { root: input.root }     : {}),
      })),
    worldlineTrajectory: (input: DaemonWorldlineTrajectoryInput) =>
      askIsland<DaemonWorldlineTrajectoryResult>("wl-traj", (requestId) => mkDaemonWorldlineTrajectoryRequest({
        requestId, handle: input.handle, stubs: input.stubs,
        ...(input.joinForm    !== undefined ? { joinForm: input.joinForm }       : {}),
        ...(input.includeNull !== undefined ? { includeNull: input.includeNull } : {}),
        ...(input.seed        !== undefined ? { seed: input.seed }               : {}),
        ...(input.window      !== undefined ? { window: input.window }           : {}),
      })),
    onEvictRequest: (fn: (bagId: string) => Promise<void>) => {
      _evictHandler = fn;
    },
    onResidencyOp: (fn: (op: "register-cold", bagId: string) => Promise<void>) => {
      _residencyHandler = fn;
    },
    onWikiAlert: (fn: (wikiSlug: string, message: string, cause?: string, kind?: string, instance?: { key?: string; clear?: boolean }) => void) => {
      _wikiAlertHandler = fn;
    },
    onGrantedVerb: (fn: GrantedVerbRoad) => { _grantedHandler = fn; },
    onWikiSeatsMoved: (fn: (slugs: readonly string[], left: readonly string[]) => void) => {
      _wikiSeatsHandler = fn;
    },
    onFrame: (fn: (frame: LarMsg_Frame) => void) => {
      _frameHandler = fn;
    },
    onControlResult: (fn: (result: LarMsg_ControlResult) => void) => {
      _controlResultHandler = fn;
    },
    onVerbEvent: (fn: (e: { verb: string; args: Record<string, unknown>; origin: "channel" | "surface" | "content"; fromUri?: string; listenable?: string }) => void) => {
      _verbEventHandler = fn;
    },
    sendControlEvent: (ev: LarMsg_ControlEvent) => worker.post(ev),
    resend: (cameraId: string) => worker.post(mkLarResend(cameraId)),
    // The page names this wiki by its slug; the island knows itself by its bag.
    placePort: (binding, msg) => !ports || _down ? { ok: false, reason: "surface-unknown" }
      : portDoor.place(ports.key, binding, (msg as { type?: unknown } | null)?.type === "port:open" ? { ...(msg as object), wikiUri: DAEMON_BAG_ID } : msg),
    closePortBinding: (binding) => portDoor.closeBinding(binding),
    mountInputs: () => coreHash ? { coreCid: coreHash, pluginCids: pluginCids ?? [] } : null,
    // A SHUTDOWN RUNS ONCE, and every later call reads its answer. A composition's teardown reaches this
    // VM by more than one road (its own dispose, then the list of what it stood). The first call runs the
    // handshake and terminates the worker; a call that sent `teardown` again would ask a terminated worker
    // and wait on an ack no island stands to give.
    shutdown: (): Promise<{ acked: boolean }> => (_down ??= (async () => {
      // Post teardown, await the island's teardown:ack (it flushes its docs +
      // capture state before acking). On the island's fault or exit, terminate anyway.
      // AN ISLAND THAT NEVER MET ITS MANIFEST holds no document to flush, and a worker whose body failed to load hears no
      // teardown: no handshake runs, so a failed boot reaches its own words.
      let acked = manifestCrossed;
      if (manifestCrossed) try {
        await awaitIslandMsg<IslandMsg_TeardownAck>({
          expectedType:   "teardown:ack",
          // The island answers its teardown either way: an ack, or a fault by name (`teardown-fault: …`) that ends the wait at
          // once, unacked. Another fault crossing meanwhile (a late slot fault) ends nothing: the flush still runs.
          rejectOn:       isTeardownFault,
          subscribe:      (h) => worker.listen(h),
          // A hard `dispose` while this wait stands ends it at once, through the same door a worker
          // error takes: the handshake answers unacked.
          subscribeError: (h) => {
            const off = onErrorOrExit(h);
            _cutDown = () => h(new DisposedMidHandshake());
            tearingDown = true; reportWaits();
            return () => { off(); _cutDown = null; tearingDown = false; reportWaits(); };
          },
          send:           () => worker.post(mkTeardown()),
        });
      } catch (err) {
        acked = false;
        if (!(err instanceof DisposedMidHandshake)) console.warn(`[daemon-vm] graceful shutdown ack failed — ${String(err)}; terminating anyway`);
      }
      portsGone("island-reloading");
      slotAnswers.close();
      retireCrossing();
      failPendingAsks("the island shut down");
      worker.terminate();
      return { acked };
    })()),
    dispose: (why?: string) => {
      failPendingAsks(why ?? "the island was disposed");
      // A hard stop runs no handshake: a shutdown asked afterward reads that no island acked, and one
      // that stands waiting ends now, unacked.
      _down ??= Promise.resolve({ acked: false });
      _cutDown?.();
      portsGone("island-down");
      slotAnswers.close();
      retireCrossing();
      worker.terminate();
    },
  };
}
