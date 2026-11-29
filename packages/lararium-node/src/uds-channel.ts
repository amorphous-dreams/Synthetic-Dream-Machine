/**
 * uds-channel — the co-located fast path of the lares↔lararium binding.
 *
 * The daemon already holds the WARM daemon replica and the worker VerbDispatcher.
 * A co-located `lares` CLI never needed its own leaf replica + sync-on-connect (the
 * ~3s/command tax) — it only needs to hand the daemon a capability-bearing
 * invocation and await the receipt. This Unix-domain socket carries one-shot maintenance
 * frames and bound session frames. The daemon hands an invocation to its worker, awaits the
 * durable bags/control/outcomes/<id> outcome, and returns it over the socket. The outcome and the
 * receipt facts both rest in the vessel's CONTROL document (`control-home`), which no recipe composes and no
 * mirror names; it seals beside the secret home under the vessel's own key (`control-home`).
 *
 *   transport  = this socket (kernel-local, authority-agnostic)
 *   authority  = the session's verified face and worker-held profile on a bound socket;
 *                a one-shot maintenance invocation follows the worker's verify-then-delegate gate
 *   record     = the CRDT outcome tiddler (unchanged — idempotent, re-queryable)
 *
 * Content routing (the co-located bypass): the CLI and the daemon worker share ONE
 * process, so the carriers (tiddler/meme/blob CONTENT in `args`) ride the DIRECT
 * worker channel (`placeVerb` → postMessage → the worker's volatile invocation),
 * NEVER the daemon Automerge doc. The control document carries only the VERB-record's
 * durable OUTCOME/receipt (`bags/control/outcomes/<id>`, written by the dispatcher) — the
 * command's result, never its carriers. A remote peer that lacks the shared process
 * still writes a summons over WS sync (that path keeps content in the CRDT by
 * necessity — no channel bypasses the network); the co-located path skips it.
 *
 * THE CHANNEL SERVES ITS VESSEL'S CLAIM. The vessel claimed the store's rendezvous name before it opened its Repo
 * (`claimStore`), and that one socket answers here once the vessel serves verbs: no second bind, no instant when
 * the name stands free, and no unlink of a path some other holder answers at. Closing the channel refuses every
 * later caller by name while the vessel flushes; the claim itself lets go only with the vessel.
 *
 * Auth: socket perms 0600 (owner-only) gate PRESENCE — only the operator's own
 * uid opens it. A session socket binds its session to the verified face (`SessionTable.checkBound`): the
 * face supplier's presenter rides the summons for cap-derivation, and the frame's own `requestedBy` stays
 * display text. A one-shot maintenance frame's requestedBy did rides the summons for cap-derivation. A signed
 * Ed25519 proof over the socket is the federation/attenuation hardening (follow-on);
 * a remote peer meets the sealed face gate on the WS path.
 * See lar:///ha.ka.ba/lararium/api/lares-lararium-binding.
 */

import { crossFaceTargetAtDoor, faceRefOrdinal, namedFaceOf, seatFaceRefusal, seatKindOf, seatRefusalClass } from "./seat-hand.js";
import { peerKindOf, peerSeatOf, type PeerKind } from "./uds-peer.js";
import { handRefusalOf } from "./hand-act-gate.js";
import { HEARTH_CLOSING, HEARTH_ROSTER_VERB, hearthRosterOf, type HearthPlanes } from "./hearth-roster-read.js";
import { choreAtDoor, entersADrain, isChore } from "./chore-face.js";
import { choreReceiptMarkOf, type ChoreReceiptMark } from "@lararium/mesh/chore-ask";
import { type Socket } from "node:net";
import { PARK_LIMIT } from "./owned-store.js";
import { FLOOR_VERBS } from "./floor-verbs.js";
import type { DocHandle, Repo } from "@automerge/automerge-repo";
import { CompositeStore, NoWorkingLayerRefusal } from "@lararium/mesh/composite-store";
import {
  newRequestId,
  OUTCOME_URI_PREFIX,
  RECEIPT_FACT_URI_PREFIX,
  RECEIPT_RING_DEFAULT,
  RECEIPT_RING_BYTES_DEFAULT,
  EFFECT_URI_PREFIX,
  buildReceiptFact,
  parseReceiptFact,
  outcomeBytesOf,
  verbInputDigest,
  releasedBodyOf,
  type ReceiptFact,
  type ReceiptFactDraft,
} from "@lararium/mesh/verb-tiddler";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { CONTROL_HOME_ID } from "@lararium/mesh/lar-uris";
import { ControlHomeUnavailable, controlHomeRefusal, assertControlHomeOpen, answerRingOf } from "@lararium/mesh/control-home";
import { SessionTable, sessionBinding, type SessionBinding } from "@lararium/mesh/session-contract";
import { faceScopedId } from "@lararium/mesh/face-scoped-id";
import { type SessionReceipt } from "@lararium/mesh/session-receipt";
import { type DurabilityReceipt } from "@lararium/mesh/durability-receipt";
import { switchSession } from "@lararium/mesh/session-switch";
import { ingestWaveRefusal } from "@lararium/mesh/ingest-wave-budget";
import type { CapabilityProfile, Hand, Session, SessionFace } from "@lararium/mesh/session-contract";
import type { SwitchIntent, SwitchOutcome } from "@lararium/mesh/session-switch";
import { answersUntracked, inCallScope, ridesAnswerRing, takeCallTouches, takeCallUntracked, READ_VERBS, type CallTouches } from "@lararium/mesh/call-touches";
import type { SwitchActLog } from "./switch-act-log.js";

/** The band a write door's answer carries where a document its call wrote still waits unsealed (`RestOwed`, sealed-rest). */
export interface RestOwedBand {
  readonly band: "owed";
  readonly documents: ReadonlyArray<{ readonly documentId: string; readonly refusal: string; readonly error?: string; readonly cause?: string }>;
}
/** Merge the documents a call changed on the island (its outcome's `touched`) with those it changed here: the later heads win. */
export function mergeCallTouches(...parts: ReadonlyArray<CallTouches | null | undefined>): CallTouches | null {
  const out: Record<string, readonly string[]> = {};
  for (const part of parts) if (part) for (const [id, heads] of Object.entries(part)) out[id] = heads;
  return Object.keys(out).length > 0 ? out : null;
}
/** An outcome's `touched` field, read with no trust: a malformed one reads as none. */
export function touchedOfField(raw: unknown): CallTouches | null {
  if (typeof raw !== "string" || raw.length === 0) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const out: Record<string, readonly string[]> = {};
    for (const [id, heads] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(heads) && heads.every((h: unknown) => typeof h === "string")) out[id] = heads as string[];
    }
    return Object.keys(out).length > 0 ? out : null;
  } catch { return null; }
}
// The adaptive-timeout SERVO (fail on a GRADIENT, never a cliff): a per-verb wait that GROWS with the
// observed durations and clamps FLOOR..CEIL. The machine-code work stays Python; this is the
// coordinator's PATIENCE, servo'd so a long-but-honest verb (a big-session capture, a refresh queued
// behind a capture pass) is never false-killed the way a fixed 30s cliff killed them.
import { adaptiveTimeoutMs, recordMineDuration, verbBudgetMs } from "@lararium/mempalace";
import type { StoreClaim } from "./owned-store.js";
import type { FaceLives, VisitTicket, WorkTicket } from "./face-lifecycle.js";
import type { SessionSignBook } from "./session-sign-door.js";
import { ENGINE_TERMINATED, engineFallBody, engineTerminatedRefusal, type EngineFall, type EngineWatch } from "./engine-watch.js";

export interface UdsChannelOptions {
  readonly sessions?: UdsSessionDoor;
  /**
   * THE HEARTH ROSTER'S PLANE READ (`hearth-roster`): each named face's intent plane as the roster reads it (far seats, lanes,
   * vota), and each face whose plane did not read with its cause. Absent: no plane reads, and the roster names each face unread.
   */
  readonly hearthPlanes?: HearthPlanes;
  /** THE WORN FACE's ordinal (the mounted face), or null at the floor: an AI seat naming no face acts as it, and where no lent set reads, as it alone (`seat-hand`). */
  readonly mountOrdinal?: () => number | null;
  /** THE LENT SET: the faces the holder names open (under a pūlama, the set it lends). An AI seat names a face inside it (`seat-hand`). */
  readonly lentOrdinals?: () => Promise<readonly number[]>;
  /** EACH HAT REACHED BY NAME: the sibling faces lit beside the mount (their ordinals). A session wearing one carries its own
   *  lane's chores (`FACE_LANE_CHORES`) as itself; every other chore still refuses `chore-face-not-mounted`. Absent: none lit. */
  readonly litOrdinals?: () => readonly number[];
  /** The bare atom key of the lit SIBLING a session's verified presenter names, or undefined (the mount, or a face not lit):
   *  the session's signer books under that key, so the island reads that face's own chain and seals through its own holder. */
  readonly siblingFaceOf?: (presenter: string) => string | undefined;
  /**
   * EACH FACE LIVES ONE LIFE (`face-lifecycle`): the face actors this door admits work and visits through. A session verb or act
   * on a face the vessel knows dispatches only on its actor's yes, read in the same turn as the dispatch, after arbitration; a
   * face closing refuses `face-closing`, a shut one `face-not-open`. A visit's reply delivers through the target's actor. Absent:
   * no face gate (a vessel at its floor).
   */
  readonly faceLife?: Pick<FaceLives, "admitWork" | "admitVisit" | "state" | "known">;
  /**
   * A face its custody serves that stands dark here because its light refused, or that holds closing after the island's open
   * refused it: the census's own line for it (the cause and the act that clears it), or null. The door's `face-not-open` or
   * `face-closing` carries it, so a verb or act aimed at such a face answers at once with its cure. Absent: a shut face reads
   * shut, and no more.
   */
  readonly faceDark?: (face: number) => string | null;
  /**
   * The verbs that VISIT another face when a session call names it as a numeric `target` (the cross-face reads). A visit admits
   * on the target's actor, its reply rides its own request id (the session reads its next frame meanwhile), and the actor
   * delivers it or refuses it. Absent: no call visits.
   */
  readonly visitVerbs?: ReadonlySet<string>;
  /** A LIT FACE RECEIVES VISITS (`seat-hand` `crossFaceTargetAtDoor`): the pet names this vessel holds for its faces, read when a
   *  call names its `target` face by name. Absent: a target names a face by its handle index alone. */
  readonly petnames?: () => Promise<ReadonlyArray<readonly [number, string]>>;
  /** Where a session switch's acts rest: the vessel's sealed row (`nodeSwitchActLog`). No log, no switch. */
  readonly switchActs?: SwitchActLog;
  /**
   * The acts that act as a face and what runs one: the sealed acts (`SESSION_ACTS`, on the custody door's chain) and the
   * store door's face rows (`STORE_DOOR_FACE_VERBS`, main's handler wearing the session's face). A `session:act` frame
   * binds the session's face to the act, hands `run` the face it wears (its ordinal and the presenter the door
   * verified), answers on this socket and leaves a receipt naming the act and the face alone.
   */
  readonly sessionActs?: {
    readonly names: ReadonlySet<string>;
    readonly run: (act: string, args: Record<string, unknown>, worn: { readonly ordinal: number; readonly presenter: string }) => Promise<Record<string, unknown>>;
    /** Fires once per RUN act after its reply left (or failed to), with the very `args` object `run` took; a refused act fires nothing. */
    readonly settled?: (act: string, args: Record<string, unknown>) => void;
  };
  /** Verbs that act as a face (`STORE_DOOR_FACE_VERBS`): the maintenance frame refuses one `face-row-rides-a-session`. */
  readonly sessionVerbs?: ReadonlySet<string>;
  /**
   * Acts a person's hand alone runs (`KAHUA_OPERATOR_VERBS`: the kahua pin, lift and withdraw). A session whose door
   * seated the `seat` profile (a spirit's hand: an agent, the MCP surface) refuses one `beyond-profile` before it runs.
   */
  readonly handOnlyActs?: ReadonlySet<string>;
  /**
   * How the door reads a connection's peer (`uds-peer`'s `peerKindOf`, the hand gate's own reader; a suite names another). Only a
   * peer that reads `hand` books the `cli` asker; one that reads `unknown` books none, and a hand-only act from it refuses
   * `hand-unattested`. The booking stands as the hand gate's CACHED reading (`hand-act-gate`): read once per line or session,
   * carried downstream as `ctx.asker`, never re-read. The frame's own words only NARROW it: a seat mark (`seat: "ai"`) or a
   * session's `seat` hand books the seat without a peer read, and a peer that reads `hand` keeps the hand kind the session frame
   * names (`cli`, `tab`, `watcher`); no word of the frame lifts a peer the reading refused, or books a hand where it read nothing.
   */
  readonly peerKind?: (sock: Socket) => Promise<PeerKind>;
  /** Per-act refusal codes for the hand-only gate; other rows use beyond-profile. */
  readonly handOnlyCodes?: ReadonlyMap<string, string>;
  /**
   * A verb whose hand-only reach turns on its arguments (the shore's settling ops, `shoreHandCode`): the code a seat's call reads,
   * or null where this call settles nothing. It gates exactly as `handOnlyActs` does, on a session and on a one-shot line.
   */
  readonly handOnlyOp?: (verb: string, args: unknown) => string | null;
  /** The args an INGEST no person asked places with (`stampUnattendedIngest`): a seat's, or an unread peer's. */
  readonly unattendedIngest?: (verb: string, args: unknown) => unknown;
  /**
   * Verbs whose answer on a session rides its socket alone (`session:act`): the face rows and the realm verbs that name a
   * face's key at a realm's Nexus (`REALM_KEY_VERBS`). A `session:call`, whose outcome body rests in the daemon wiki's
   * control document beside the session's face, refuses one `answers-on-the-socket`, as it refuses every `sessionVerbs` row.
   */
  readonly socketVerbs?: ReadonlySet<string>;
  /**
   * The session sign door's book (`session-sign-door.ts`): each `session:call` books its request id, its verb and the
   * session that placed it for the call's life, so the daemon island signs through THAT session's signer and no other.
   * Absent → no call books, and every sealed act the island answers refuses `signer-unavailable`.
   */
  readonly signers?: SessionSignBook;
  /** The lock ritual's first move, before a session's signer drops (sealed-store#/owed, R2): the vessel flushes its Repo
   *  and its sealed rest, so every save the session booked lands sealed under it. Absent → the signer drops at once. */
  readonly beforeSignerDrops?: (signer: UdsSessionSigner) => Promise<void>;
  /** NO SILENT LOSS (sealed-store#/owed): a write verb's answer reads, after the Repo's flush, which documents held a save
   *  since its call began and still wait unsealed; a `done` answer then carries `rest: { band: "owed", … }`. */
  readonly restOwed?: { mark(): number; owed(since: number, touches: CallTouches | null): Promise<RestOwedBand | null> };
  /** The vessel's control document (`standControlHome`): its heads name a receipt's durability. */
  readonly controlHandle: DocHandle<LarDoc>;
  /** The verbs a one-shot runs while the control document stands as a stand-in (`floor-verbs`); every other refuses by its name. */
  readonly floorVerbs?: ReadonlySet<string>;
  /** The control document as a store (result.daemon.control): the outcome ledger and the receipt facts rest here. */
  readonly control: CompositeStore;
  /**
   * The DIRECT worker channel (result.daemon.placeVerb) — posts the invocation
   * (verb + `args` CONTENT) straight to the daemon worker over the MessageChannel,
   * so the carriers reach the dispatcher WITHOUT riding the daemon Automerge doc.
   * The worker still writes the durable outcome to `bags/control/outcomes/<id>` in the control
   * document, which this channel awaits through `control`. For a session call, the seat supplies
   * `requestedBy` from the verified presenter and `face` from the verified proof subject.
   */
  readonly placeVerb: (o: { origin: "channel"; verb: string; args: Record<string, unknown>; requestedBy: string; requestId: string; face?: string; ordinal?: number; asker?: Hand; chore?: ChoreReceiptMark; effectKey?: string }) => void;
  /** The ask under this id concluded here (its outcome read, or its wait ended): main's booking for it retires. */
  readonly retireAsk?: (requestId: string) => void;
  /**
   * THE CALLER LEFT A HELD ASK (`heldAsk`: a watch, a waiting events read): its socket closed while the ask held, or a session of
   * its face sent `session:cancel` under its id. The island withdraws the ask's invocation and the dispatcher aborts the handler's
   * signal, so the held handler stops and drops what it held. Every other ask, a ledgered write above all, never meets a
   * withdrawal: its signal never aborts, and its outcome lands as the ledger's commit promised. A raw `{op:"cancel"}` rides its
   * own socket, which placed no ask, so it withdraws nothing.
   */
  readonly withdrawAsk?: (requestId: string) => void;
  /** The vessel's claim on its store — the rendezvous socket (`/tmp/lares-<uid>/<digest>.sock`) both sides derive. */
  readonly claim: StoreClaim & { readonly holder: "vessel" };
  /**
   * The vessel's Automerge Repo — the receipt-fact ledger's own durability floor (D1). `arbitrate`
   * awaits `repo.flush()` AFTER writing a `committed`/`abandoned` fact and BEFORE this channel calls
   * `placeVerb` (or answers a cancel) — a crash between the commit and the save would otherwise
   * re-run an id this vessel already decided to run, or un-abandon one it already refused.
   */
  readonly repo: Pick<Repo, "flush">;
  /**
   * Override {@link RECEIPT_RING_DEFAULT} — the request-fact ledger's own retention ring. Past this
   * many tracked requests (any state), the channel evicts the OLDEST (lowest `seq`) fact to
   * `evicted` and drops its full durable outcome; a later read of an evicted id answers
   * `retention-gap`, never a silent re-run. `main.ts` resolves this from vessel config
   * (`receipts.ring {ratePerMin, horizonDays, burst}`) when present.
   */
  readonly ring?: number;
  /**
   * Override {@link RECEIPT_RING_BYTES_DEFAULT} — the ring's bound on what the kept outcomes WEIGH. Each landed
   * fact names the bytes of the outcome record it keeps; past this many bytes across them, the channel evicts the
   * oldest kept body (lowest `seq`) exactly as the count bound does, and never the body that just landed. `main.ts`
   * resolves this from the same vessel config (`receipts.ring {…, bytesPerOutcome}`).
   */
  readonly ringBytes?: number;
  /** Per-verb await budget (default 30s — recall cold-starts chromadb). */
  readonly timeoutMs?: number;
  /**
   * WHETHER THIS ISOLATE'S AUTOMERGE ENGINE STILL STANDS (`engine-watch`). A ledger fault that carries the engine's fatal
   * signature sets the fall and answers `engine-terminated`; from the fall on, every verb, act and cancel refuses
   * `engine-terminated` before any handler runs, and a receipt answers from the settled ledger alone or refuses by name.
   * Each admission that settles durably marks the last settled wave. Absent: no watch, the prior behavior.
   */
  readonly engine?: EngineWatch;
  readonly onLog?: (line: string) => void;
}

/** The one signer a session holds; the seat drops it at a close and at a switch's fence. Its certificate is public;
 *  it signs on this thread alone, asking its owner's table first (`SessionSigner`, `PlaceSessionSigner`). */
export interface UdsSessionSigner {
  readonly dropped: boolean;
  drop(): void;
  readonly certificate: unknown;
  sign(purpose: "act", payload: Uint8Array): Promise<{ readonly signature: string } | { readonly refusal: string }>;
}
/**
 * The face supplier verifies the hint at each open and at each switch's preflight, and answers an immutable
 * description: the face, the hand's profile, the worker's presenter, the facet labels, and the mint of the signer.
 * Answering mounts nothing and mints no key; `mint` runs once the owner's table holds the session live at the
 * generation it signs for.
 */
export interface UdsSessionSupply {
  readonly face: SessionFace;
  /** The face's ordinal on this vessel (the hint's `N`): a face row's `face` or `handleIndex` names this face or refuses. */
  readonly ordinal: number;
  readonly profile: CapabilityProfile;
  readonly presenter: string;
  readonly caps?: readonly string[];
  /** Where the supply's proof was made: the Nexus it stands at, or the vessel's own place. One session binds one (face, anchor). */
  readonly anchor: SessionAnchor;
  readonly mint: (at: { readonly table: SessionTable; readonly binding: SessionBinding; readonly session: Session }) =>
    Promise<{ readonly ok: true; readonly signer: UdsSessionSigner } | { readonly ok: false; readonly refusal: string }>;
}
/**
 * Where a session's proof stands: the Nexus the vessel dials (its AID), or, for a vessel standing with no Nexus, the
 * vessel's own place (its W29 place KEL prefix). A session is a meeting between a face and an anchor, held by neither's
 * registry; the vessel's state names the anchor, never its config.
 */
export type SessionAnchor =
  | { readonly kind: "nexus"; readonly aid: string }
  /** A place anchor binds the place KEL's head as well as its prefix: a rotation of the place ends its sessions. */
  | { readonly kind: "place"; readonly aid: string; readonly head: string };
const sameAnchor = (a: SessionAnchor | undefined, b: SessionAnchor | undefined): boolean =>
  a !== undefined && b !== undefined && a.kind === b.kind && a.aid === b.aid &&
  (a.kind === "nexus" || (b.kind === "place" && a.head === b.head));

export interface UdsSessionDoor {
  open(ask: { faceRef: string; hand: Hand }): Promise<{ ok: true; supply: UdsSessionSupply } | { ok: false; refusal: string }>;
  /** Where the vessel stands now. A session whose anchor the vessel left refuses `anchor-moved` at its next frame. */
  anchorNow(): Promise<SessionAnchor>;
}

interface Invocation {
  verb: string;
  args?: Record<string, unknown>;
  requestedBy: string;
  requestId?: string;
  /** The caller's own budget, raising the servo's wait within this side's ceiling. Read, never trusted. */
  timeoutMs?: number;
  /**
   * The effect this attempt would produce (D1, P2.5 iter 4 commit 4) — a caller-side
   * CONTENT-ADDRESSED key, distinct from `requestId` (a fresh nonce per attempt). Forwarded
   * verbatim to `placeVerb` → the worker's `VesselPlaceVerbRequest.effectKey` (already wired,
   * commit 1/2) → the dispatcher's own effect index, which answers a repeat attempt under a
   * NEW requestId with the prior `done` outcome rather than running the handler twice. This
   * channel never reads it for arbitration (that stays keyed on `requestId` + the plain
   * verb/args/face/effectKey digest) — only the worker-side effect index consults it.
   */
  effectKey?: string;
  face?: string;
  /** The session's face on this vessel (its ordinal); set by the session door alone, never read off a frame. */
  ordinal?: number;
  /** The asker's hand as this door read it (the session's own hand, or `seat`/`cli` off the one-shot line's seat kind); set
   *  by the door alone, never read off a frame, and handed to the placed ask so the reactor's context names it. */
  asker?: Hand;
  /** The chore's receipt mark this door built; set by the door alone, it rides the placed ask into the durable outcome. */
  chore?: ChoreReceiptMark;
}

/** A read-only receipt query — `{op:"receipt", requestId}`. Never reaches `placeVerb`; see H1. */
interface ReceiptQuery { op: "receipt"; requestId: string; }
/** An explicit withdrawal — `{op:"cancel", requestId}` (M8). Where no fact stands for the id, marks it abandoned so
 *  a later dispatch attempt under the SAME id (a read-back, a retry) refuses rather than running. Answers the
 *  ledger's verdict for the id, as a receipt query would. */
interface CancelQuery { op: "cancel"; requestId: string; }

function isReceiptQuery(v: unknown): v is ReceiptQuery {
  return !!v && typeof v === "object" && (v as { op?: unknown }).op === "receipt" && typeof (v as { requestId?: unknown }).requestId === "string";
}
function isCancelQuery(v: unknown): v is CancelQuery {
  return !!v && typeof v === "object" && (v as { op?: unknown }).op === "cancel" && typeof (v as { requestId?: unknown }).requestId === "string";
}

/** What a `{op:"receipt"}` query answers — a READ, never a dispatch. See H1 fix item 3/6. */
/** A session call's face gate, read at its dispatch (`gateFor`): a visit's ticket or the worn face's work ticket, or a refusal. */
interface DoorGate {
  readonly visit: boolean;
  admit(refuse: (reason: string) => void):
    | { readonly ok: true; readonly work?: WorkTicket; readonly visit?: VisitTicket }
    | { readonly ok: false; readonly refusal: string; readonly message: string };
}

export interface ReceiptAnswer {
  readonly requestId: string;
  /**
   * `abandoned`  — this vessel refused the request before commit (an EOF-drop or an explicit
   *                `cancel`); re-run to try again, never read back as a verdict on the act.
   * `committed`  — dispatched by THIS boot, no durable outcome has landed yet (still running; re-query).
   * `interrupted` — committed by an EARLIER boot, and no outcome landed before that boot ended: the
   *                effect may have landed in part. Re-run under a fresh request id.
   * `done`/`error` — the durable outcome, read back exactly as `runVerb` would have returned it.
   * `evicted`    — the receipt ring (D1) dropped this id's full outcome past its retention bound;
   *                its fact survives (digest, effect key, terminal) but the result body is gone.
   * `unknown`    — this vessel never arbitrated this id (a fresh process since dispatch, no
   *                durable outcome either) — the honest "no idea", never told as `error`.
   */
  readonly state: "abandoned" | "committed" | "interrupted" | "done" | "error" | "evicted" | "unknown";
  readonly results?: Record<string, unknown>;
  readonly errorMessage?: string;
  /** Additive, mirroring the socket's own direct-refusal shape — a terminal outcome's own
   *  machine-readable reason, when it carried one (D1 commit 1, mesh). */
  readonly refusal?: { readonly reason: string };
  /** The chore's receipt mark the outcome carries (the acting face, the asker's hand, its session), where the act was a
   *  chore the door marked; read back through `choreReceiptMarkOf`, so a malformed mark reads as none. */
  readonly chore?: ChoreReceiptMark;
  /** A VISIT's outcome (a read of another lit face, `seat-hand`): its body answered its caller once, and a receipt withholds it. */
  readonly visit?: { readonly withheld: true };
  /** A body the answer ring let go (its bound, or a restart): the verdict stands, with the measure of the body and the cure. */
  readonly body?: { readonly released: true; readonly sha256?: string; readonly bytes?: number; readonly cure: string };
  /** The engine's fall (`engine-watch`), where the answer came from the settled ledger after the engine stopped. */
  readonly engine?: Record<string, unknown>;
}

/** True where an outcome answers a VISIT: its output carries `visit: true` (keyhive `crossFaceReactor`). */
function isVisitOutcome(outcome: Record<string, unknown>): boolean {
  const output = ((outcome["results"] as Record<string, unknown> | undefined)?.["summary"] as Record<string, unknown> | undefined)?.["output"];
  return output !== null && typeof output === "object" && (output as Record<string, unknown>)["visit"] === true;
}

/**
 * A VISIT'S BODY ANSWERS ITS CALLER ONCE, through the target's actor (`VisitTicket.deliver`). Every later retrieval (a receipt, a
 * re-ask under the same id, a session receipt, the floor's readbacks) reads the outcome through here, which keeps the status and
 * withholds the body: the visited face's records never answer a read its actor did not deliver.
 */
function withheldVisit<O extends Record<string, unknown>>(outcome: O): O {
  if (!isVisitOutcome(outcome)) return outcome;
  const { results: _body, ...rest } = outcome;
  return { ...rest, results: { summary: { ok: true, output: { visit: { withheld: true } } } }, visit: { withheld: true } } as unknown as O;
}

/**
 * The vessel's OWN wait for an outcome ended — never a verdict on whether the act ran (M2). The act
 * already committed (past the causal EOF check) by the time this fires; it may still be running, or
 * its outcome may already be sitting in the durable doc unread by this particular wait. Told back
 * over the wire as `{status:"unknown", requestId}`, NEVER `{status:"error"}` — an "error" told a CLI
 * caller the act failed when it may have succeeded.
 */
export class VesselWaitExpired extends Error {
  constructor(verb: string, readonly requestId: string, budgetMs: number) {
    super(`verb "${verb}" — this vessel's own wait ended after ${budgetMs}ms (adaptive); outcome unknown. Check request ${requestId}.`);
  }
}

/**
 * AN EVICTED BODY LEAVES THE DOCUMENT'S STANDING STATE. A kāpae tombstone keeps every field its record held, so a ring
 * that evicted by one counted the body out while every replica of the control document went on holding it. The ring's
 * tombstone rides bare: the title and the deleted mark stand, and the body's fields leave.
 */
const EVICTED_BODY = { bare: true } as const;

/** How many requests leave the control document in one change (`FactLedger.leave`). A count, so a wide shed costs a
 *  handful of changes and no single change grows past a few thousand retracts. */
const SHED_BATCH = 512;

/**
 * The DURABLE, single-writer request ledger (D1, P2.5 iter 4 — closes H1R + H4 + M1 + M3″). This
 * channel is the receipt fact's ONE writer: it writes `committed` at arbitrate, `abandoned` at
 * EOF-drop/cancel, and `done`/`error` when it OBSERVES the durable outcome land (any path — the
 * co-located worker or a remote summons). The worker never writes a fact, only the outcome tiddler
 * this channel observes — so no two processes ever race one fact's `state` field.
 *
 * A restart loses NOTHING the ring still holds: the fact backing this ledger lives in the vessel's control document
 * (`RECEIPT_FACT_URI_PREFIX<requestId>`), read through an in-memory cache that the seed fills with the LIVE ring alone
 * (the facts not yet evicted) and every write this process makes keeps warm. An evicted fact stays out of the cache: the
 * ledger names its id and seq, and a read of it goes to the store. H1R's proven bug — a
 * same-id, same-args reuse re-running after a restart, and a cancelled id's abandonment not
 * surviving one — closes because the fact this ledger reads back IS the fact a prior process wrote,
 * never a process-local Map that a restart wiped.
 *
 * The ring (M1) holds two bounds, and either evicts: it flips a fact to `evicted` (keeping digest, effect
 * key, terminal) and tombstones the full durable outcome. An evicted id answers `retention-gap`, never a
 * silent re-run and never a bare "unknown" that would invite one.
 *   · COUNT: past `ring` tracked requests (any state), the oldest `seq` leaves first. A torn record that names its
 *     seq counts too and leaves the same way (`evictTorn`), so an unreadable fact refuses only while the ring holds it.
 *   · BYTES: every landed fact names what its kept outcome weighs, and the ledger holds their sum. Past
 *     `ringBytes`, the oldest KEPT BODY leaves first. A fact that keeps no body (in flight, abandoned,
 *     interrupted) weighs nothing and stays, and the body that just landed stays for the caller awaiting it:
 *     a lone outcome heavier than the whole bound leaves when the next body lands.
 * The sum seeds from the facts themselves, so a restart reads the same weight a prior boot left.
 *
 * THE CONTROL DOCUMENT COMPACTS BY COUNT. An evicted fact answers `retention-gap` while the ledger keeps it, and the
 * ledger keeps `ring` of them; past that, the longest-evicted fact LEAVES the document, its outcome row and the effect row
 * that names it beside it, in one change per batch. A fact the excess reaches before it was ever evicted (a boot under a
 * tighter ring than the last) leaves the same way, whole. So the document holds at most `ring` live facts and `ring`
 * evicted ones, each with its rows, whatever the door has answered: every change to a LarDoc costs about a microsecond per
 * title its map holds, on every replica that applies it (measured, `control-document-stays-light.test.ts`). An id past
 * both bounds reads as never seen: the ledger's honest memory ends there, and an effect key past them dedups no more.
 */
export class FactLedger {
  private readonly cache = new Map<string, ReceiptFact>();
  /** requestIds this ledger has read as TORN — a tiddler under {@link RECEIPT_FACT_URI_PREFIX} that
   *  {@link parseReceiptFact} rejects (an unreadable shape, never "never seen"). Distinct from
   *  absent: `get()` answers `"torn"` for these, never `null`, so a caller cannot mistake an
   *  unreadable record for a fresh id. */
  private readonly torn = new Set<string>();
  /** The torn records the seed read with a readable `seq`, by requestId: each holds its place in the order and leaves the ring
   *  by count like any fact, rewritten `evicted` from the fields it still reads. A torn record with no readable seq holds no
   *  place, and stays torn. */
  private readonly tornAt = new Map<string, { readonly seq: number; readonly fields: Readonly<Record<string, unknown>> }>();
  /** requestIds in ascending `seq` order — the eviction queue. Seeded from the store at first use,
   *  then kept current by every `record()` this process makes. */
  private readonly order: string[] = [];
  /** requestIds whose fact keeps an outcome body, in ascending `seq` order — the byte bound's eviction queue. */
  private readonly bodied: string[] = [];
  /** What each kept body weighs and where its fact sits in the order: the tally's own book, read by no other state. */
  private readonly weights = new Map<string, { readonly seq: number; readonly bytes: number }>();
  /** What the kept bodies weigh, summed: every entry of `weights`. */
  private heldBytes = 0;
  /** The evicted facts the document still holds, by requestId to seq, the longest-evicted first: each answers
   *  `retention-gap` until `ring` later evictions push it out of the document (`shed`). The facts themselves stay in the
   *  store, read through when asked. */
  private readonly evictedAt = new Map<string, number>();
  private nextSeq = 0;
  private seeded: Promise<void> | null = null;

  constructor(
    private readonly composite: CompositeStore,
    private readonly repo: Pick<Repo, "flush">,
    private readonly ring: number,
    /** The vessel life this ledger serves (`StoreClaim.life`): a `committed` fact of any other life settles at seed. */
    private readonly life: string,
    private readonly ringBytes: number = RECEIPT_RING_BYTES_DEFAULT,
    /** Where a ring pass that failed says so. The act that started the pass stands either way. */
    private readonly onRingFault: (line: string) => void = () => { /* quiet */ },
  ) {}

  /**
   * THE RING TENDS; IT NEVER DECIDES. A pass runs after an act already wrote and flushed its own fact, so a pass
   * that fails must not fail that act: a commit whose caller heard a refusal would stand durable and never run,
   * and a seed that threw would refuse every act for the life of the boot. The fault gets said once per pass,
   * the victim stays where it stood, and the next pass takes it up again.
   */
  private async tend(justLanded?: string): Promise<void> {
    try { await this.evictIfNeeded(justLanded); }
    catch (e) { this.onRingFault(`receipt ring pass failed, and the next act's pass retries it: ${e instanceof Error ? e.message : String(e)}`); }
  }

  /** The end of the last write this ledger began. Every act that changes a fact, a body or the tally takes its
   *  turn behind it. */
  private turn: Promise<unknown> = Promise.resolve();

  /**
   * ONE WRITER, ONE WRITE AT A TIME. An act reads a fact, writes it, flushes, and then moves the cache and the
   * tally; each of those awaits. Two acts that interleaved there could both read one prior fact, or let an
   * eviction land between another act's write and its cache update. So every public act that writes runs whole
   * before the next begins, in the order the calls arrived.
   */
  private inTurn<T>(act: () => Promise<T>): Promise<T> {
    const run = this.turn.then(act);
    this.turn = run.catch(() => { /* the caller reads the refusal; the next act still takes its turn */ });
    return run;
  }

  /** Count a fact's kept body into the tally, in `seq` order. A fact that keeps none adds nothing. */
  private hold(fact: ReceiptFact): void {
    if (fact.state !== "done" && fact.state !== "error") return;
    this.release(fact.requestId);
    let at = this.bodied.length;
    while (at > 0 && this.weights.get(this.bodied[at - 1]!)!.seq > fact.seq) at--;
    this.bodied.splice(at, 0, fact.requestId);
    this.weights.set(fact.requestId, { seq: fact.seq, bytes: fact.outcomeBytes });
    this.heldBytes += fact.outcomeBytes;
  }

  /** Take a request's body back out of the tally, whatever its fact reads: every pass of the byte bound that
   *  names a victim ends with that victim out of the queue, so the pass always ends. */
  private release(requestId: string): void {
    const held = this.weights.get(requestId);
    if (!held) return;
    this.weights.delete(requestId);
    this.bodied.splice(this.bodied.indexOf(requestId), 1);
    this.heldBytes -= held.bytes;
  }

  private static factTitle(requestId: string): string {
    return `${RECEIPT_FACT_URI_PREFIX}${requestId}`;
  }

  /** Receipt facts live in the control document alone; the ledger reads no other layer. */
  private factStore() {
    const store = this.composite.storeForBag(CONTROL_HOME_ID);
    if (!store) throw new NoWorkingLayerRefusal("The receipt ledger read", "Stand the vessel's control document before opening the UDS channel.");
    return store;
  }

  /** Seed the cache + eviction order + seq counter from the durable store, once. Every public
   *  method awaits this first, so a connection arriving before the scan finishes still reads a
   *  consistent (if momentarily blocked) ledger rather than a false "never seen". `nextSeq`
   *  advances past the HIGHEST raw `seq` field this scan reads — TORN OR NOT: a torn record still
   *  claimed that seq when some earlier process minted it, so a fresh mint here must never reuse
   *  it, even though the torn record itself never joins the cache/order (it is tracked in
   *  {@link torn} instead, and never seeds). A torn record whose `seq` reads takes its place in the eviction order all the
   *  same: an unreadable fact never decides a request, but it still leaves the ring by count (`tornAt`). */
  private ensureSeeded(): Promise<void> {
    if (this.seeded) return this.seeded;
    this.seeded = (async () => {
      const store = this.factStore();
      const titles = await store.listVisible();
      const facts: ReceiptFact[] = [];
      let maxRawSeq = -1;
      for (const title of titles) {
        if (!title.startsWith(RECEIPT_FACT_URI_PREFIX)) continue;
        const rec = await store.get(title);
        if (!rec) continue;
        const raw = rec.tiddler as Record<string, unknown>;
        const rawSeqField = raw["seq"];
        const rawSeq = typeof rawSeqField === "string" ? Number.parseInt(rawSeqField, 10)
                     : typeof rawSeqField === "number" ? rawSeqField
                     : NaN;
        if (!Number.isNaN(rawSeq) && rawSeq > maxRawSeq) maxRawSeq = rawSeq;
        const fact = parseReceiptFact(raw);
        if (fact) facts.push(fact);
        else {
          const requestId = title.slice(RECEIPT_FACT_URI_PREFIX.length);
          this.torn.add(requestId);
          if (Number.isSafeInteger(rawSeq) && rawSeq >= 0) this.tornAt.set(requestId, { seq: rawSeq, fields: { ...raw } });
        }
      }
      facts.sort((a, b) => a.seq - b.seq);
      // SETTLE AT SEED. A `committed` fact of ANOTHER life cannot complete: its worker's invocation
      // lived in that process's scratch. An outcome that landed unobserved promotes the fact to that
      // terminal; none reads `interrupted`. A fact of THIS life stays `committed`. Equality alone decides:
      // a fact names the life that committed it, and no reading orders two lives.
      let settledAny = false;
      for (let i = 0; i < facts.length; i++) {
        const fact = facts[i]!;
        if (fact.state !== "committed" || fact.life === this.life) continue;
        const landed = await this.composite.get(`${OUTCOME_URI_PREFIX}${fact.requestId}`);
        const fields = landed && !landed.meta?.deleted ? landed.tiddler as Record<string, unknown> : null;
        const status = fields && fields["face"] === fact.face ? fields["status"] : undefined;
        const settled: ReceiptFact = landed && (status === "done" || status === "error")
          ? { ...fact, state: status, terminal: status, outcomeBytes: outcomeBytesOf(landed.tiddler as Record<string, unknown>) }
          : { ...fact, state: "interrupted" };
        await this.composite.put(buildReceiptFact(settled), { kind: "lares-verb", requestId: fact.requestId });
        facts[i] = settled;
        settledAny = true;
      }
      if (settledAny) await this.repo.flush();
      // THE CACHE SEEDS WITH THE LIVE RING ALONE: an evicted fact names its place in the shed queue and stays in the store.
      const live = facts.filter((f) => f.state !== "evicted");
      for (const fact of facts) if (fact.state === "evicted") this.evictedAt.set(fact.requestId, fact.seq);
      for (const fact of live) { this.cache.set(fact.requestId, fact); this.hold(fact); }
      // ONE ORDER, BY SEQ: the live facts and the torn records that still name their place.
      const placed: Array<{ readonly requestId: string; readonly seq: number }> = [
        ...live.map((f) => ({ requestId: f.requestId, seq: f.seq })),
        ...[...this.tornAt].map(([requestId, at]) => ({ requestId, seq: at.seq })),
      ];
      placed.sort((a, b) => a.seq - b.seq);
      for (const at of placed) this.order.push(at.requestId);
      this.nextSeq = maxRawSeq + 1;
      // A boot under tighter bounds than the last brings the ledger down to them before it answers anything.
      await this.tend();
    })();
    return this.seeded;
  }

  /**
   * THE SETTLED LEDGER ALONE: the fact this ledger's cache holds for `requestId`, with no store read. The cache takes a fact
   * only once its write and flush landed, so it never holds a half-settled one; `undefined` where the cache holds nothing
   * (never seeded, or never seen this boot), which a caller reads as "unread", never as "unknown".
   */
  cached(requestId: string): ReceiptFact | "torn" | undefined {
    if (this.torn.has(requestId)) return "torn";
    const seq = this.evictedAt.get(requestId);
    if (seq !== undefined) return { requestId, seq, state: "evicted" };
    return this.cache.get(requestId);
  }

  /** Read-through: cache first, then the durable fact store. Never arbitrates, never dispatches.
   *  Answers `"torn"` — distinct from `null` (absent, never seen) — for a tiddler under
   *  {@link RECEIPT_FACT_URI_PREFIX} that {@link parseReceiptFact} rejects: a reader that collapsed
   *  the two would read an unreadable record as a fresh id and run it unannounced. */
  async get(requestId: string): Promise<ReceiptFact | null | "torn"> {
    await this.ensureSeeded();
    if (this.torn.has(requestId)) return "torn";
    const cached = this.cache.get(requestId);
    if (cached !== undefined) return cached;
    const rec = await this.factStore().get(FactLedger.factTitle(requestId));
    if (!rec) return null;
    const fact = parseReceiptFact(rec.tiddler as Record<string, unknown>);
    // An evicted fact answers from the store each time it is asked; the cache holds live facts alone.
    if (fact) { if (fact.state !== "evicted") this.cache.set(requestId, fact); return fact; }
    this.torn.add(requestId);
    return "torn";
  }

  /** Mint a NEW fact (committed, abandoned, or a first non-UDS-path observation) — assigns the next
   *  seq, writes it durably, flushes the repo (the durability floor BEFORE a caller may dispatch or
   *  this channel may answer), warms the cache, and runs the ring's own eviction check. */
  private async record(fact: ReceiptFactDraft): Promise<ReceiptFact> {
    await this.ensureSeeded();
    const full: ReceiptFact = { ...fact, seq: this.nextSeq++ };
    await this.composite.put(buildReceiptFact(full), { kind: "lares-verb", requestId: fact.requestId });
    await this.repo.flush();
    this.cache.set(fact.requestId, full);
    this.order.push(fact.requestId);
    this.hold(full);
    await this.tend(fact.requestId);
    return full;
  }

  /**
   * Arbitrate ONE winner per request id, DURABLY. `inputDigest` names the invocation's own content
   * (verb + args + face + effectKey, the worker's own `verbInputDigest` formula) — a reused
   * id whose digest DIFFERS from the fact already on record refuses by name
   * (`request-id-reused-with-changed-input`), never silently re-runs under borrowed trust in the id
   * alone. `abandoned` refuses on STATE ALONE, whatever the digest says — {@link cancel} is the ONE
   * writer that records no digest (an explicit withdrawal carries no content claim to compare);
   * every other fact this ledger ever writes carries one (absence never reads as "unverifiable", only as "cancelled"). A TORN fact (a receipt record
   * under this id that {@link parseReceiptFact} rejects) refuses `receipt-fact-torn` by name,
   * ahead of every other check, and is never written over — this ledger does not guess what a
   * prior process meant to record.
   */
  async arbitrate(requestId: string, inputDigest: string, face?: string, action?: string, effectKey?: string):
    | Promise<{ readonly verdict: "run" }
      | { readonly verdict: "refuse"; readonly reason: "abandoned" | "interrupted" | "already-committed" | "request-id-reused-with-changed-input" | "retention-gap" | "receipt-fact-torn" }> {
    return this.inTurn(async () => {
      const existing = await this.get(requestId);
      if (existing === "torn") return { verdict: "refuse", reason: "receipt-fact-torn" };
      if (existing) {
        if (existing.state === "evicted") return { verdict: "refuse", reason: "retention-gap" };
        if (existing.state === "abandoned") return { verdict: "refuse", reason: "abandoned" };
        if (existing.state === "interrupted") return { verdict: "refuse", reason: "interrupted" };
        if (existing.inputDigest !== inputDigest) return { verdict: "refuse", reason: "request-id-reused-with-changed-input" };
        return { verdict: "refuse", reason: "already-committed" };
      }
      await this.record({ requestId, inputDigest, state: "committed", life: this.life,
        ...(face !== undefined && { face }), ...(action !== undefined && { action }), ...(effectKey !== undefined && { effectKey }) });
      return { verdict: "run" };
    });
  }

  /** The causal EOF-drop: this vessel never read the invocation in time to arbitrate it. A no-op
   *  when a fact already stands (committed, abandoned, or otherwise) — never overwrite a decision
   *  already made. Flushes durably before this returns (the drop itself never answers the caller —
   *  its socket is already gone — but a LATER read-back under the same id must find this fact). */
  async abandonDrop(requestId: string, inputDigest: string, face?: string, action?: string): Promise<void> {
    return this.inTurn(async () => {
      const existing = await this.get(requestId);
      if (existing) return;
      await this.record({ requestId, inputDigest, state: "abandoned", ...(face !== undefined && { face }), ...(action !== undefined && { action }) });
    });
  }

  /** An explicit `{op:"cancel"}` (M8) — withdraws WITHOUT recording a digest at all (no content
   *  claim to compare, by design — `arbitrate` refuses an `abandoned` fact on its state alone,
   *  never by digest). A no-op once a decision already stands: a cancel racing a dispatch that
   *  already won refuses to un-dispatch it, and a cancel racing a prior cancel/abandon leaves that
   *  fact exactly as it was. */
  async cancel(requestId: string, face?: string): Promise<void> {
    return this.inTurn(async () => {
      const existing = await this.get(requestId);
      if (existing) return;
      await this.record({ requestId, state: "abandoned", ...(face !== undefined && { face }) });
    });
  }

  /**
   * Observe a terminal outcome landing (H1R/M1) — this channel's own subscription to the durable
   * outcome prefix calls this for EVERY `done`/`error` outcome it sees, on ANY path (the co-located
   * worker this channel dispatched, or a remote summons this channel never arbitrated at all). A
   * fact already on record is promoted to its terminal state (seq unchanged — observation never
   * mints a new attempt); an outcome with no prior fact at all (the non-UDS path) mints one fresh,
   * seeded with the digest the outcome itself stamped (digest-on-outcome, D1 commit 2 — every
   * outcome this vessel ever writes carries one). A prior fact
   * that reached here with NO digest (the one `cancel`-abandoned shape) borrows the outcome's own
   * digest to promote, if the outcome carries one — a worker that still ran despite the withdrawal
   * is a real content claim, never fabricated. With neither side holding one, this observation is
   * refused by name rather than minting an ill-typed claim.
   */
  async observeOutcome(requestId: string, status: "done" | "error", inputDigest: string | undefined, outcomeBytes: number, face?: string, action?: string): Promise<void> {
    return this.inTurn(async () => {
      const existing = await this.get(requestId);
      if (existing === "torn") return; // never write over an unreadable fact — leave it torn, not guessed
      if (existing) {
        if (existing.state === "evicted") return; // already dropped
        if (existing.face !== undefined && existing.face !== face) return;
      // Already recorded, at this verdict and this measure. A body re-written under the same verdict gets
      // measured again, so the tally reads what the store holds.
      if (existing.state === status && existing.outcomeBytes === outcomeBytes) return;
        const digest = existing.inputDigest ?? inputDigest;
        if (digest === undefined) {
          // No digest on the standing fact (the `cancel`-abandoned shape) and none on the outcome
          // either — nothing to promote. Leave the abandoned verdict standing rather than mint an
          // ill-typed claim.
          return;
        }
        const updated: ReceiptFact = {
          requestId, seq: existing.seq, inputDigest: digest, state: status, terminal: status, outcomeBytes,
          ...(existing.effectKey !== undefined && { effectKey: existing.effectKey }),
          ...(existing.face !== undefined && { face: existing.face }),
          ...(existing.action !== undefined && { action: existing.action }),
          ...("life" in existing && existing.life !== undefined && { life: existing.life }),
        };
        await this.composite.put(buildReceiptFact(updated), { kind: "lares-verb", requestId });
        await this.repo.flush();
        this.cache.set(requestId, updated);
        this.hold(updated);
        await this.tend(requestId);
        return;
      }
      if (inputDigest === undefined) {
        // No prior fact and the outcome itself carries no digest to mint one from — this early-alpha
        // vessel never writes a done/error outcome without one, so a gap here reads as torn, not as
        // "unverifiable"; refuse the mint by name rather than fabricate a claim.
        return;
      }
      await this.record({ requestId, state: status, terminal: status, inputDigest, outcomeBytes,
        ...(face !== undefined && { face }), ...(action !== undefined && { action }) });
    });
  }

  /** Drop one fact to `evicted` — keep its digest, effect key and terminal (a dedup/replay reader still needs
   *  those), tombstone the full durable outcome body, and take its weight out of the tally. A victim that never
   *  named a digest (the id a person cancelled before any request reached this vessel) leaves the same way and
   *  names none evicted: every fact past the ring reads `evicted`, whatever it read before. Answers whether it
   *  wrote. */
  private async evict(victimId: string): Promise<boolean> {
    if (this.tornAt.has(victimId)) return this.evictTorn(victimId);
    const victim = this.cache.get(victimId);
    if (!victim || victim.state === "evicted") return false;
    const evicted: ReceiptFact = {
      requestId: victim.requestId, state: "evicted", seq: victim.seq,
      ...(victim.inputDigest !== undefined && { inputDigest: victim.inputDigest }),
      ...(victim.effectKey !== undefined && { effectKey: victim.effectKey }),
      ...(victim.face !== undefined && { face: victim.face }),
      ...(victim.action !== undefined && { action: victim.action }),
      ...(victim.terminal  !== undefined && { terminal:  victim.terminal }),
    };
    // THE BODY LEAVES FIRST, THEN THE FACT SAYS SO. A stop between the two leaves a landed fact with no body: its
    // receipt still answers its verdict, its weight still counts, and the next pass that reaches it finishes
    // the eviction. The other order would leave a body no fact answers for, outside every bound.
    const outcomeTitle = `${OUTCOME_URI_PREFIX}${victimId}`;
    for (const bagId of await this.composite.listBagsHolding(outcomeTitle)) {
      await this.composite.tombstoneInBag(bagId, outcomeTitle, { kind: "lares-verb", requestId: victimId }, EVICTED_BODY);
    }
    await this.composite.put(buildReceiptFact(evicted), { kind: "lares-verb", requestId: victimId });
    this.release(victimId);
    this.cache.delete(victimId);
    this.evictedAt.set(victimId, evicted.seq);
    return true;
  }

  /**
   * A TORN FACT LEAVES THE RING BY COUNT. It never decided anything while it stood (every act under its id refused
   * `receipt-fact-torn`), and it leaves the same way a readable fact does: its body leaves first, then the fact reads
   * `evicted` at its own seq, keeping only what its fields still read whole (a digest, a face, an action; an effect key and a
   * terminal beside a digest alone). It guesses no verdict and no life: an id the ring let go answers `retention-gap`, the
   * honest gap, never a re-run. A committed fact that names a `boot-epoch` field and no `life` reads torn and leaves this way.
   */
  private async evictTorn(victimId: string): Promise<boolean> {
    const at = this.tornAt.get(victimId)!;
    const read = (key: string): string | undefined => {
      const v = at.fields[key];
      return typeof v === "string" && /^\S+$/.test(v) ? v : undefined;
    };
    const inputDigest = read("input-digest");
    const face = read("face"), action = read("action"), effectKey = read("effect-key"), terminalRaw = read("terminal");
    const terminal = terminalRaw === "done" || terminalRaw === "error" ? terminalRaw : undefined;
    const evicted: ReceiptFact = {
      requestId: victimId, state: "evicted", seq: at.seq,
      ...(face !== undefined && { face }), ...(action !== undefined && { action }),
      ...(inputDigest !== undefined && { inputDigest, ...(effectKey !== undefined && { effectKey }), ...(terminal !== undefined && { terminal }) }),
    };
    const outcomeTitle = `${OUTCOME_URI_PREFIX}${victimId}`;
    for (const bagId of await this.composite.listBagsHolding(outcomeTitle)) {
      await this.composite.tombstoneInBag(bagId, outcomeTitle, { kind: "lares-verb", requestId: victimId }, EVICTED_BODY);
    }
    await this.composite.put(buildReceiptFact(evicted), { kind: "lares-verb", requestId: victimId });
    this.tornAt.delete(victimId);
    this.torn.delete(victimId);
    this.evictedAt.set(victimId, evicted.seq);
    return true;
  }

  /**
   * Hold both bounds. COUNT: past `ring` tracked requests, the OLDEST (lowest `seq`) leaves the ring, so the
   * ring bounds storage and never lookups alone. BYTES: while the kept bodies weigh more than `ringBytes`, the
   * oldest kept body leaves. `justLanded` names the request whose fact this call follows: its body stays
   * through this pass, since its caller reads the outcome it just wrote.
   */
  private async evictIfNeeded(justLanded?: string): Promise<void> {
    let evictedAny = false;
    // A WIDE EXCESS LEAVES WHOLE. Victims older than the newest `ring` of the excess would be evicted only to be shed at
    // once: they leave the document directly, in batches, before the rest evict one by one.
    const excess = this.order.length - this.ring;
    if (excess > this.ring) {
      const direct = this.order.slice(0, excess - this.ring);
      await this.leave(direct);
      this.order.splice(0, direct.length);
      for (const id of direct) { this.release(id); this.cache.delete(id); this.tornAt.delete(id); this.torn.delete(id); }
      evictedAny = true;
    }
    while (this.order.length > this.ring) {
      // The victim leaves the ring once its eviction ran whole: one that failed midway stays at the head, and
      // the next pass takes it up again.
      const victimId = this.order[0]!;
      if (await this.evict(victimId)) evictedAny = true;
      this.order.shift();
    }
    while (this.heldBytes > this.ringBytes) {
      const victimId = this.bodied.find((id) => id !== justLanded);
      if (victimId === undefined) break;
      if (await this.evict(victimId)) evictedAny = true;
      this.release(victimId);   // evicted or not, the victim left the queue: the pass ends
    }
    if (this.evictedAt.size > this.ring) {
      const shed = [...this.evictedAt.keys()].slice(0, this.evictedAt.size - this.ring);
      await this.leave(shed);
      for (const id of shed) this.evictedAt.delete(id);
      evictedAny = true;
    }
    if (evictedAny) await this.repo.flush();
  }

  /**
   * THE FACTS LEAVE THE DOCUMENT, with their rows: each request's fact, its outcome row, and the effect row its effect key
   * names where that row still names this request (a later request may hold the key now). One change per batch of
   * {@link SHED_BATCH} requests, so a boot that sheds tens of thousands writes tens of changes, never one per fact. The
   * rows leave by retract (the key drops, no tombstone stays): the control document never leaves this vessel, so no
   * replica waits on a kāpae to learn of the removal.
   */
  private async leave(requestIds: readonly string[]): Promise<void> {
    const store = this.factStore();
    for (let at = 0; at < requestIds.length; at += SHED_BATCH) {
      const batch = requestIds.slice(at, at + SHED_BATCH);
      const retracts: string[] = [];
      for (const requestId of batch) {
        const factTitle = FactLedger.factTitle(requestId);
        const fields = (await store.get(factTitle))?.tiddler as Record<string, unknown> | undefined;
        retracts.push(factTitle, `${OUTCOME_URI_PREFIX}${requestId}`);
        const effectKey = fields?.["effect-key"];
        if (typeof effectKey === "string" && effectKey !== "") {
          const effectTitle = `${EFFECT_URI_PREFIX}${effectKey}`;
          const effect = (await store.get(effectTitle))?.tiddler as Record<string, unknown> | undefined;
          if (effect?.["request-id"] === requestId) retracts.push(effectTitle);
        }
      }
      const origin = { kind: "lares-verb", requestId: batch[0]! } as const;
      if (store.writeFamily) await store.writeFamily([], [], origin, { retracts });
      else for (const title of retracts) await store.remove(title, origin);
    }
  }
}

/** The invocation's own content — what an honest reused id must match to re-read instead of re-run.
 *  The worker's own formula ({@link verbInputDigest}, mesh), so a request-id reuse compares against
 *  EXACTLY the digest the dispatcher itself would stamp onto the outcome — never a second, locally
 *  invented hash that could drift from it. */
/** A chore mark read off an outcome's `chore` field (its JSON), or null where absent or malformed. */
function choreMarkField(raw: unknown): ChoreReceiptMark | null {
  if (typeof raw !== "string" || raw.length === 0) return null;
  try { return choreReceiptMarkOf(JSON.parse(raw)); } catch { return null; }
}

function inputDigestOf(inv: Pick<Invocation, "verb" | "args" | "face" | "effectKey">): Promise<string> {
  return verbInputDigest({
    verb: inv.verb, args: inv.args ?? {}, face: inv.face,
    ...(inv.effectKey !== undefined && { effectKey: inv.effectKey }),
  });
}

/** A door call slower than this, read to outcome, logs one line naming its two spans (`noteSlowCall`). */
export const SLOW_DOOR_CALL_MS = 2_000;

export interface UdsChannel { close: () => void; }

/** One composition's seat on the verb socket: the ledger, the outcome reads and the dispatch bound to its daemon. */
export interface UdsSeat {
  readonly handle: (parsed: unknown, sock: Socket) => void;
  readonly handleSessionFrame?: (parsed: unknown, sock: Socket) => void;
  /**
   * Leave the socket. Resolves once every frame this seat was handed has its answer written (or its caller gone),
   * so the composition beneath it tears down under no request still reading its ledger or awaiting its worker.
   */
  readonly close: () => void | Promise<void>;
}

/** The floor's hold on the verb socket: it serves the claim once and outlives every composition. */
export interface UdsFront {
  /** Seat a composition; held callers are handed over in arrival order without another seat reading them first. */
  readonly attach: (seat: UdsSeat) => void;
  /**
   * Unseat it. New callers remain held until the next attach. Resolves once the seat's own `close` settles: every
   * frame already handed to it has answered, so nothing of the retiring composition still serves a caller.
   */
  readonly detach: () => Promise<void>;
  /** Refuse every caller and stop serving. Resolves once the seat's own `close` settles (T3): each standing session's
   *  flush landed before its signer dropped, so a stand-down awaits it before it goes on. */
  readonly close: () => Promise<void>;
}

export function serveUdsFront(a: {
  readonly claim: StoreClaim & { readonly holder: "vessel" };
  readonly onLog?: (line: string) => void;
  readonly onFrame?: (parsed: unknown, sock: Socket) => boolean;
  readonly holdLimit?: number;
}): UdsFront {
  type Held = { parsed: unknown; sock: Socket; onClose: () => void };
  const held: Held[] = [];
  let seat: UdsSeat | null = null;
  let stopped = false;
  const refusal = (sock: Socket) => {
    try { sock.end(JSON.stringify({ status: "error", errorMessage: "the vessel recomposes — run again", refusal: { reason: "recomposing" } }) + "\n"); } catch { /* gone */ }
  };
  const hand = (parsed: unknown, sock: Socket): void => {
    if (stopped) return refusal(sock);
    if (a.onFrame?.(parsed, sock)) return;
    if (seat) return seat.handle(parsed, sock);
    const entry: Held = { parsed, sock, onClose: () => {
      const i = held.indexOf(entry);
      if (i !== -1) held.splice(i, 1);
    } };
    sock.once("close", entry.onClose);
    held.push(entry);
    if (held.length > (a.holdLimit ?? PARK_LIMIT)) {
      const oldest = held.shift()!;
      oldest.sock.off("close", oldest.onClose);
      refusal(oldest.sock);
    }
  };
  const refuseSession = (sock: Socket): void => {
    try { sock.end(JSON.stringify({ kind: "session:refused", refusal: "recomposing" }) + "\n"); } catch { /* gone */ }
  };
  /**
   * THE ASKS IN FLIGHT, oldest first, one entry per REQUEST (a one-shot line, or a session's act): an entry leaves when
   * the seat writes a frame that names its request id, or when its socket finishes or closes, so an idle session holds
   * none. The holder probe reads them: whether the asker's own id still stands held, how many stand, and the oldest.
   */
  const asks = new Map<string, { readonly verb: string; readonly sock: Socket }>();
  const asksOf = new Map<Socket, Set<string>>();
  const dropAsk = (requestId: string): void => {
    const ask = asks.get(requestId);
    if (ask === undefined) return;
    asks.delete(requestId);
    asksOf.get(ask.sock)?.delete(requestId);
  };
  /** Watch what the seat writes on one socket: each answer frame names its request id and settles that ask. */
  const watchAnswers = (sock: Socket): void => {
    const ids = new Set<string>();
    asksOf.set(sock, ids);
    let out = "";
    const hear = (chunk: unknown): void => {
      if (ids.size === 0) return;
      out += typeof chunk === "string" ? chunk : chunk instanceof Uint8Array ? Buffer.from(chunk).toString("utf8") : "";
      for (let nl = out.indexOf("\n"); nl !== -1; nl = out.indexOf("\n")) {
        const line = out.slice(0, nl);
        out = out.slice(nl + 1);
        try {
          const id = (JSON.parse(line) as { requestId?: unknown }).requestId;
          if (typeof id === "string") dropAsk(id);
        } catch { /* a line that reads as no frame settles nothing */ }
      }
    };
    const write = sock.write.bind(sock) as (...args: unknown[]) => boolean;
    const end = sock.end.bind(sock) as (...args: unknown[]) => Socket;
    (sock as unknown as { write: (...args: unknown[]) => boolean }).write = (...args: unknown[]) => { hear(args[0]); return write(...args); };
    (sock as unknown as { end: (...args: unknown[]) => Socket }).end = (...args: unknown[]) => { if (typeof args[0] !== "function") hear(args[0]); return end(...args); };
    const settle = (): void => { for (const id of [...ids]) dropAsk(id); asksOf.delete(sock); };
    sock.once("finish", settle);
    sock.once("close", settle);
  };
  const noteAsk = (parsed: unknown, sock: Socket): void => {
    if (!parsed || typeof parsed !== "object") return;
    const frame = parsed as { requestId?: unknown; verb?: unknown; act?: unknown; op?: unknown };
    if (typeof frame.requestId !== "string") return;
    if (frame.op !== undefined && frame.op !== "session:act" && frame.op !== "session:call") return;
    const verb = typeof frame.verb === "string" ? frame.verb : typeof frame.act === "string" ? frame.act : "?";
    if (!asksOf.has(sock)) watchAnswers(sock);
    asks.set(frame.requestId, { verb, sock });
    asksOf.get(sock)!.add(frame.requestId);
  };
  /**
   * THE HOLDER PROBE (`{holder:"?", requestId?}`) ANSWERS AT ONCE, from the front, whatever the seat is running: a seated
   * front reads `serving`; an unseated one (a recomposition) reads as held but not serving. It names the count in flight
   * and the oldest ask's verb, and the oldest's request id to its own asker alone; `held` answers whether the asker's
   * own id still stands in flight, so a caller learns its act went without a clock. The probe dispatches nothing.
   */
  const answerProbe = (sock: Socket, asker: string | null): void => {
    const first = asks.entries().next().value;
    const oldest = first === undefined ? null : { verb: first[1].verb, ...(first[0] === asker ? { requestId: first[0] } : {}) };
    const serving = seat !== null && !stopped;
    const errorMessage = serving
      ? `the vessel (pid ${process.pid}) serves the store; ${asks.size} ask(s) in flight${oldest ? `, the oldest ${oldest.verb}${oldest.requestId ? ` (your request ${oldest.requestId})` : ""}` : ""}`
      : `a vessel (pid ${process.pid}) holds the store and recomposes; no seat serves verbs yet`;
    try {
      sock.end(JSON.stringify({ holder: "vessel", serving, pid: process.pid, inFlight: asks.size, oldest, ...(asker !== null ? { held: asks.has(asker) } : {}), errorMessage }) + "\n");
    } catch { /* gone */ }
  };
  a.claim.serve((sock: Socket) => {
    let buf = "";
    let read = true;
    let sessionMode = false;
    sock.setEncoding("utf8");
    sock.on("data", (chunk: string) => {
      if (!read) return;
      buf += chunk;
      let nl: number;
      while (read && (nl = buf.indexOf("\n")) !== -1) {
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 1);
        let parsed: unknown;
        try { parsed = JSON.parse(line); }
        catch { try { sock.end(JSON.stringify({ status: "error", errorMessage: "bad invocation json" }) + "\n"); } catch { /* gone */ } read = false; return; }
        if (!sessionMode) {
          if (!!parsed && typeof parsed === "object" && (parsed as { holder?: unknown }).holder === "?") {
            const asker = (parsed as { requestId?: unknown }).requestId;
            read = false; answerProbe(sock, typeof asker === "string" ? asker : null); return;
          }
          sessionMode = !!parsed && typeof parsed === "object" && (parsed as { op?: unknown }).op === "session:open";
          if (!sessionMode) read = false;
          noteAsk(parsed, sock);
          hand(parsed, sock);
        } else if (seat?.handleSessionFrame) { noteAsk(parsed, sock); seat.handleSessionFrame(parsed, sock); }
        else { read = false; refuseSession(sock); }
      }
    });
  });
  a.onLog?.(`uds verb-channel on ${a.claim.socketPath} (perms 0600)`);
  return {
    attach: (next) => {
      if (stopped) throw new Error("UDS front is closed");
      if (seat) throw new Error("UDS front already has a seat");
      seat = next;
      for (const entry of held.splice(0)) {
        entry.sock.off("close", entry.onClose);
        if (!entry.sock.destroyed) next.handle(entry.parsed, entry.sock);
      }
    },
    detach: async () => {
      const old = seat;
      seat = null;
      await old?.close();
    },
    close: async () => {
      if (stopped) return;
      stopped = true;
      const closing = seat?.close();
      seat = null;
      for (const entry of held.splice(0)) {
        entry.sock.off("close", entry.onClose);
        refusal(entry.sock);
      }
      a.claim.refuse(`the vessel (pid ${process.pid}) on this store stops — run again once it has gone`);
      await closing;
    },
  };
}

/** The spellings a `call` names the watch by: its verb word, its address in either spelling. */
const HELD_CALL_WORDS: ReadonlySet<string> = new Set(["watch", "lar:///engine.filter.watches", "engine.filter.watches", "lar:///ha.ka.ba/lares/afford/engine.filter.watches"]);

/**
 * TRUE FOR AN ASK THAT HOLDS (a watch, a waiting events read), whose caller leaving withdraws it. A `call` holds where it names
 * the watch (its word, its address, or a `~lares` sigil whose `act=` names either); `events` holds where it asks `wait`. Every other ask
 * (every write) answers false, so a hang-up never aborts its signal.
 */
export function heldAsk(verb: string, args: Readonly<Record<string, unknown>> | undefined): boolean {
  const a = args ?? {};
  if (verb === "filter-watch") return true;
  if (verb === "events") return a["wait"] === true;
  if (verb !== "call") return false;
  const word = typeof a["verb"] === "string" ? a["verb"].trim() : "";
  if (HELD_CALL_WORDS.has(word)) return true;
  const sigil = typeof a["sigil"] === "string" ? a["sigil"] : word.startsWith("<<") ? word : "";
  const act = /^<<~\s*lares\s(?:[^>]*\s)?act=(?:`+|"+|'|\[\[)([^`"'\]]+)/.exec(sigil.trim());
  return act !== null && HELD_CALL_WORDS.has(act[1]!.trim());
}

export function makeUdsSeat(opts: UdsChannelOptions): UdsSeat {
  const { controlHandle, claim } = opts;
  const floorVerbs = opts.floorVerbs ?? FLOOR_VERBS;
  const timeoutMs = opts.timeoutMs ?? 30_000;
  const log = opts.onLog ?? (() => { /* quiet */ });
  /**
   * A DOOR CALL THAT RAN LONG SAYS WHERE ITS TIME WENT, one line: the span from this seat's read of the line to its admitted
   * fact (the peer reading, the target, the digest, the ledger's record and flush), and the span on the island until the
   * outcome landed. Monotonic readings (`performance.now()`), an annotation alone: no reading here admits, refuses or ends
   * anything, and a call under {@link SLOW_DOOR_CALL_MS} says nothing.
   */
  const noteSlowCall = (verb: string, requestId: string, readAt: number, admittedAt: number): void => {
    const landedAt = performance.now();
    if (landedAt - readAt < SLOW_DOOR_CALL_MS) return;
    log(`slow door call "${verb}" (request ${requestId}): ${Math.round(admittedAt - readAt)} ms from the read to the admitted fact, ${Math.round(landedAt - admittedAt)} ms on the island until its outcome landed`);
  };

  // Outcomes and receipt facts rest in the vessel's control document, the control store's one default writable.
  const composite = opts.control;
  if (composite.defaultWritableBagId() !== CONTROL_HOME_ID) {
    throw new NoWorkingLayerRefusal("Opening the UDS channel", "Stand the vessel's control document (`standControlHome`) as the control store's default writable first.");
  }

  // The DURABLE arbitration ledger (D1, H1R+H4+M1+M3″) — one winner per request id, backed by the
  // receipt-fact tiddler this channel alone writes; a restart reads the SAME fact a prior process
  // wrote, closing H1R (a same-id reuse re-running after restart) and H4 (a cancelled id's
  // abandonment not surviving one).
  // THE LEDGER'S FLOOR NAMES ITS OWN DOCUMENT. Every fact rests in the control document and nowhere else, so each record
  // flushes that one document. A flush that names none walks every document the Repo holds (each one's heads read and
  // compared, every save another document still paces forced at once), and a door call records two facts: the walk then
  // costs each call twice, and grows with the house. A call's own writes rest by their own road (`restOwed`, per document).
  const ledgerRest: Pick<Repo, "flush"> = { flush: () => opts.repo.flush([controlHandle.documentId]) };
  const ledger = new FactLedger(composite, ledgerRest, opts.ring ?? RECEIPT_RING_DEFAULT, claim.life, opts.ringBytes ?? RECEIPT_RING_BYTES_DEFAULT, log);
  // THE OWNER'S EPOCH IS THE VESSEL'S LIFE (session-contract): one name for one relation, minted by the store claim.
  const ownerEpoch = claim.life;
  // NO RECEIPT CLAIMS DURABILITY OVER MEMORY: a stand-in control handle (the vessel's key shut) refuses by name, never
  // answers heads a save still holds.
  const settleDurably = async (): Promise<DurabilityReceipt> => {
    assertControlHomeOpen(controlHandle);
    const heads = controlHandle.heads();
    await opts.repo.flush([controlHandle.documentId]);
    return { docUrl: controlHandle.url, heads, ownerEpoch };
  };

  // THE ANSWER RING (`control-home` `answerRingOf`): the whole outcomes of the verbs this vessel ran, in memory alone. The
  // island hands each across as it concludes; the control document rests the verdict row and no body.
  const ring = answerRingOf(composite);
  /** The outcome row the control document rests for `requestId` (a verdict row; a whole record where one rests), or null. */
  const rowFieldsOf = async (requestId: string): Promise<Record<string, unknown> | null> => {
    const event = await composite.get(`${OUTCOME_URI_PREFIX}${requestId}`);
    if (!event || event.meta?.deleted) return null;
    const fields = event.tiddler as Record<string, unknown>;
    return fields["status"] === "done" || fields["status"] === "error" ? fields : null;
  };
  /** The whole answer the ring holds for `requestId`, or null once it left. */
  const heldFieldsOf = (requestId: string): Record<string, unknown> | null => {
    const fields = ring.get(requestId)?.tiddler as Record<string, unknown> | undefined;
    return fields && (fields["status"] === "done" || fields["status"] === "error") ? fields : null;
  };
  /**
   * One outcome record as the door tells it. A record that carries `results` answers whole. A verdict alone answers its
   * status, refusal and error, and names what became of the body: a visit's stays withheld, and any other reads
   * `body: { released, sha256, bytes, cure }`, with no `touched`, so the seat reads its rest untracked (owed), never ok.
   */
  const toldOutcome = (fields: Record<string, unknown>, requestId: string): Record<string, unknown> => {
    let results: unknown;
    const whole = typeof fields["results"] === "string";
    if (whole && (fields["results"] as string).length > 0) {
      try { results = JSON.parse(fields["results"] as string); } catch { /* malformed — leave */ }
    }
    return {
      status: fields["status"], requestId,
      ...(results !== undefined ? { results } : {}),
      ...(!whole ? (fields["visit"] === "true" ? { visit: { withheld: true as const } } : { body: releasedBodyOf(fields) }) : {}),
      ...(fields["error-message"] !== undefined ? { errorMessage: fields["error-message"] } : {}),
      // D1 commit 1 (mesh)'s additive `concludeVerb({refusal})` — a terminal outcome's own
      // machine-readable reason (e.g. "retention-gap", stamped by the tw5 dispatcher's
      // evicted-effect guard), told back in the SAME additive shape the socket's own direct
      // refusals already use (`fail()` below), never as a second, differently-shaped field.
      ...(typeof fields["refusal"] === "string" ? { refusal: { reason: fields["refusal"] } } : {}),
      // T4-5: the chore's receipt mark rests in the outcome; a malformed one reads as none.
      ...(() => { const mark = choreMarkField(fields["chore"]); return mark ? { chore: mark } : {}; })(),
      // D1 effect-dedup (P2.5 iter 6, G2): the worker's own `concludeVerb({effectOf})` names the
      // PRIOR requestId whose effect this outcome answers under a fresh attempt — surfaced here so
      // every reader of a terminal outcome (a fresh dispatch's own await, OR a legitimate
      // concurrent re-read of an id this process already committed) can tell a dedup answer from a
      // verb this attempt actually ran.
      ...(typeof fields["effect-of"] === "string" ? { effectOf: fields["effect-of"] } : {}),
      // THE CALL'S OWN CHANGES on the island (`call-touches`): the seat reads them for the owed band and strips them.
      ...(typeof fields["touched"] === "string" ? { touched: fields["touched"] } : {}),
    };
  };
  /** READ THE RING, THEN THE ROW: the whole answer where the ring still holds it, else what the verdict row tells. */
  const readOutcomeFor = async (requestId: string): Promise<Record<string, unknown> | null> => {
    const held = heldFieldsOf(requestId);
    if (held) return toldOutcome(held, requestId);
    const row = await rowFieldsOf(requestId);
    return row ? toldOutcome(row, requestId) : null;
  };
  /**
   * THE IDS THIS SEAT DISPATCHED WHOSE WHOLE ANSWER STILL RIDES TOWARD THE RING. The island lands the verdict row first
   * and the answer after it, so a wait that met the row alone would tell a released body a beat before the body came.
   * A wait on such an id therefore holds for the ring. An id leaves the set when its answer stands, or when a wait on it
   * ran its whole budget beside a standing row (the answer went missing with the island that owed it): from then on its
   * row answers, body released.
   */
  const answerOwed = new Set<string>();
  const unsubAnswers = ring.subscribe((requestId) => { answerOwed.delete(requestId); });
  /**
   * What a wait on `requestId` may answer now, or null while it still waits. `needsRow` names a ledgered dispatch: its
   * answer leaves only once its verdict row stands in this vessel's own control document, so the answer never outruns
   * the verdict a receipt would read. A read on the answer-ring road and a floor act wait on the answer alone.
   */
  const settledOutcomeFor = async (requestId: string, needsRow: boolean): Promise<Record<string, unknown> | null> => {
    const held = heldFieldsOf(requestId);
    if (held) return !needsRow || await rowFieldsOf(requestId) !== null ? toldOutcome(held, requestId) : null;
    const row = await rowFieldsOf(requestId);
    if (row === null) return null;
    // THE RING MAY HAVE TAKEN THE ANSWER DURING THE ROW'S READ (its put clears the owed mark): the whole answer wins.
    const landed = heldFieldsOf(requestId);
    if (landed) return toldOutcome(landed, requestId);
    // A row that rests a whole record answers by itself; a verdict whose answer still rides toward the ring waits for it.
    if (typeof row["results"] !== "string" && answerOwed.has(requestId)) return null;
    answerOwed.delete(requestId);
    return toldOutcome(row, requestId);
  };

  /** Await the durable outcome for `requestId` — NEVER places a verb. Shared by a fresh dispatch's
   *  own wait and by a legitimate concurrent re-read of an id this process already committed. */
  const awaitOutcome = async (verb: string, requestId: string, askedTimeoutMs?: number, needsRow = false): Promise<Record<string, unknown>> => {
    return await new Promise<Record<string, unknown>>((resolve, reject) => {
      let settled = false;
      // MONOTONIC, NEVER Date.now(): an elapsed-duration measurement that fed the adaptive servo from a
      // wall-clock epoch read could be dragged by an NTP step or a manual clock set mid-run — the law
      // binds even a local, liveness-only measurement to a monotonic source (`performance.now()`), not
      // only a cross-process safety gate.
      const t0 = performance.now();
      const settle = (fn: () => void) => { if (!settled) { settled = true; cleanup(); fn(); } };
      // Only a COMPLETION teaches the servo (a timeout/hang never records → can't drag the EWMA to CEIL).
      const check = () => { void settledOutcomeFor(requestId, needsRow).then((r) => { if (r) settle(() => { recordMineDuration(verb, performance.now() - t0); resolve(r); }); }, () => { /* a read that faults answers nothing; the next change reads again */ }); };
      const onChange = () => check();
      // THE VERDICT RESTS IN THE CONTROL DOCUMENT AND THE ANSWER IN THE RING: the wait hears the control store, the
      // document beneath it, and the ring.
      const unsubscribeStore = composite.subscribe((change) => { if (change.title === `${OUTCOME_URI_PREFIX}${requestId}`) check(); });
      const unsubscribeRing = ring.subscribe((answered) => { if (answered === requestId) check(); });
      const unsubscribe = (): void => { unsubscribeStore(); unsubscribeRing(); };
      controlHandle.on("change", onChange);
      // Fail on a GRADIENT: the wait grows with this verb's learned durations (EWMA·K, clamped
      // FLOOR..CEIL) — headroom for an honest long verb, while a real hang still dies within CEIL.
      // The INVOCATION's own ask raises it within that bound: the servo cannot learn that a first
      // bulk pass runs long until one completes, so a caller that knows must be able to say so.
      //
      // THIS TIMER IS THIS SIDE'S OWN LOCAL LIVENESS, NEVER A VERDICT ON THE ACT (M2). The caller
      // already committed the dispatch (past the causal EOF check AND the ledger's own arbitrate);
      // a verb still running when this wait ends keeps running regardless, and its outcome still
      // lands for a later read — by a fresh connection's own wait, or a `{op:"receipt"}` query. So
      // this rejects with {@link VesselWaitExpired}, NEVER a bare `Error` the connection handler
      // would otherwise retell as `{status:"error"}` — this side's own impatience is not the act's verdict.
      const budget = verbBudgetMs({
        ...(typeof askedTimeoutMs === "number" ? { asked: askedTimeoutMs } : {}),
        adaptive: adaptiveTimeoutMs(verb),
        floor: timeoutMs,
      });
      // LIVENESS: a dispatched act may never return; its eventual outcome remains available to read.
      const timer = setTimeout(() => settle(() => {
        // A VERDICT THAT STOOD THROUGH THIS WHOLE WAIT WITH NO ANSWER BESIDE IT lost its answer: later waits read the row.
        if (answerOwed.has(requestId)) void rowFieldsOf(requestId).then((row) => { if (row !== null) answerOwed.delete(requestId); }, () => { /* unread: the id stays owed */ });
        reject(new VesselWaitExpired(verb, requestId, budget));
      }), budget);
      const cleanup = () => { controlHandle.off("change", onChange); unsubscribe(); clearTimeout(timer); };
      check(); // the outcome may already exist (idempotent re-submission)
    });
  };

  /**
   * The verb behind `requestId` SETTLED: its verdict landed in the control document, or its answer in the ring. No timer: a caller's own wait may give up
   * while the verb runs on, and the face's close waits on the verb, never on that caller. An island restart ends the verb, and
   * the face actor's supervisor frees its work there.
   */
  const outcomeLanded = (requestId: string): Promise<void> => new Promise<void>((resolve) => {
    let landed = false;
    const check = () => { void readOutcomeFor(requestId).then((r) => { if (r && !landed) { landed = true; cleanup(); resolve(); } }, () => {}); };
    const onChange = () => check();
    const unsubscribeStore = composite.subscribe((change) => { if (change.title === `${OUTCOME_URI_PREFIX}${requestId}`) check(); });
    // A read on the answer-ring road lands no row: its answer in the ring says it settled.
    const unsubscribeRing = ring.subscribe((answered) => { if (answered === requestId) check(); });
    controlHandle.on("change", onChange);
    const cleanup = () => { controlHandle.off("change", onChange); unsubscribeStore(); unsubscribeRing(); };
    check();
  });

  // Hand the invocation (verb + args CONTENT) to the daemon worker over the DIRECT
  // MessageChannel (placeVerb → the worker's volatile invocation), then await the
  // durable outcome via the control store's change events. The carriers NEVER enter
  // the daemon's documents — only the worker-written outcome (bags/control/outcomes/<id>)
  // lands, in the vessel's control document. A co-located CLI shares the worker's process, so the CRDT summons
  // (the remote-peer transport) would be a pointless content-bloating round-trip.
  const runVerb = async (inv: Invocation, requestId: string, needsRow = false): Promise<Record<string, unknown>> => {
    answerOwed.add(requestId);
    opts.placeVerb({
      origin: "channel",
      verb:        inv.verb,
      args:        inv.args ?? {},
      requestedBy: inv.requestedBy,
      requestId,
      ...(inv.face !== undefined && { face: inv.face }),
      ...(inv.face !== undefined && inv.ordinal !== undefined && { ordinal: inv.ordinal }),
      ...(inv.asker !== undefined && { asker: inv.asker }),
      ...(inv.chore !== undefined && { chore: inv.chore }),
      ...(inv.effectKey !== undefined && { effectKey: inv.effectKey }),
    });
    try { return await awaitOutcome(inv.verb, requestId, inv.timeoutMs, needsRow); }
    finally { opts.retireAsk?.(requestId); }
  };

  /** Answer a `{op:"receipt"}` query (H1, now durable) — a READ, built from the fact ledger plus
   *  the durable outcome doc; NEVER calls `placeVerb`. The outcome doc wins over a bare `committed`
   *  fact (still running, or an outcome this fact hasn't yet observed) and over an `abandoned` one
   *  (a record that landed on another road) — never over `evicted`, whose record the ring dropped. */
  /** An outcome read back on any road but the live answer: a visit's body withheld (`withheldVisit`). */
  const retrievedOutcome = async (requestId: string): Promise<Record<string, unknown> | null> => {
    const outcome = await readOutcomeFor(requestId);
    return outcome === null ? null : withheldVisit(outcome);
  };
  const answerReceipt = async (requestId: string): Promise<ReceiptAnswer> => {
    const fact = await ledger.get(requestId);
    if (fact === "torn") {
      return {
        requestId, state: "error",
        errorMessage: `this vessel's receipt for request ${requestId} is unreadable — mint a fresh request id`,
        refusal: { reason: "receipt-fact-torn" },
      };
    }
    if (fact && fact.state === "evicted") return { requestId, state: "evicted" };
    // AN OUTCOME THAT STANDS ANSWERS, even under an `abandoned` fact: a summons under an id this channel refused
    // may have run on its own road, and a record that landed says so whether or not the fact caught up with it.
    const outcome = await retrievedOutcome(requestId);
    if (outcome) {
      const status = outcome["status"] as "done" | "error";
      return {
        requestId, state: status,
        ...(outcome["visit"] !== undefined ? { visit: { withheld: true as const } } : {}),
        ...(outcome["results"] !== undefined ? { results: outcome["results"] as Record<string, unknown> } : {}),
        ...(outcome["body"] !== undefined ? { body: outcome["body"] as NonNullable<ReceiptAnswer["body"]> } : {}),
        ...(outcome["errorMessage"] !== undefined ? { errorMessage: outcome["errorMessage"] as string } : {}),
        ...(outcome["refusal"] !== undefined ? { refusal: outcome["refusal"] as { reason: string } } : {}),
        ...(outcome["chore"] !== undefined ? { chore: outcome["chore"] as ChoreReceiptMark } : {}),
      };
    }
    if (fact?.state === "abandoned") return { requestId, state: "abandoned" };
    if (fact?.terminal) return { requestId, state: fact.terminal }; // the fact reached done/error but the outcome body itself is unreadable right now
    if (fact?.state === "interrupted") return { requestId, state: "interrupted" };
    return { requestId, state: fact?.state === "committed" ? "committed" : "unknown" };
  };

  /**
   * A RECEIPT AFTER THE ENGINE FELL reads the settled ledger alone (`FactLedger.cached`): no store read reaches the dead
   * engine, and no half-applied wave answers. A fact the cache holds answers its state, named with the fall; its outcome
   * body rests in the document the dead engine cannot read, so none rides. An id the cache never held refuses
   * `engine-terminated`: the dead engine cannot say whether it ran, and an `unknown` would invite a re-run.
   */
  const settledReceipt = (requestId: string, fall: EngineFall): ReceiptAnswer => {
    const engine = engineFallBody(fall);
    const fact = ledger.cached(requestId);
    if (fact === "torn") return { requestId, state: "error", errorMessage: `this vessel's receipt for request ${requestId} is unreadable — mint a fresh request id`, refusal: { reason: "receipt-fact-torn" }, engine };
    if (fact === undefined) {
      const refused = engineTerminatedRefusal(fall);
      return { requestId, state: "error", errorMessage: refused.message, refusal: { reason: refused.refusal }, engine };
    }
    return { requestId, state: fact.state === "evicted" ? "evicted" : fact.terminal ?? fact.state, engine };
  };

  /**
   * The outcomes of acts that RAN while the ledger failed to record them, by face-scoped id: a retry or a receipt under
   * that id records the outcome again and, until a record stands, reads it from here, never `pending`. Held in this
   * process alone: the acts' answers never rest, and a fault here is rare enough to hold no bound but the faults.
   */
  // Only faults enter this map, and those faults bound its size.
  const unrecorded = new Map<string, { readonly status: "done" | "error"; readonly digest: string; readonly action: string }>();

  const sessionReceipt = async (requestId: string, face: string): Promise<SessionReceipt> => {
    const scoped = faceScopedId(face, requestId);
    const owed = unrecorded.get(scoped);
    if (owed) {
      try {
        await ledger.observeOutcome(scoped, owed.status, owed.digest, 0, face, owed.action);
        unrecorded.delete(scoped);
      } catch (error) {
        log(`receipt-fact ledger still fails to record act ${requestId}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    let found: Awaited<ReturnType<typeof ledger.get>> = null;
    try { found = await ledger.get(scoped); }
    catch (error) { log(`receipt-fact ledger failed to read act ${requestId}: ${error instanceof Error ? error.message : String(error)}`); }
    const fact = found === "torn" || found?.face !== face ? null : found;
    // The ring's whole answer names its face as the row does; a read on the answer-ring road stands in the ring alone.
    const event = heldFieldsOf(scoped) === null ? await composite.get(`${OUTCOME_URI_PREFIX}${scoped}`) : null;
    const fields = heldFieldsOf(scoped) ?? (event && !event.meta?.deleted ? event.tiddler as Record<string, unknown> : null);
    const outcome = fields?.["face"] === face ? await retrievedOutcome(scoped) : null;
    const status = outcome?.["status"] === "done" || outcome?.["status"] === "error" ? outcome["status"] : undefined;
    const ran = unrecorded.get(scoped)?.status;
    const state = fact?.state === "evicted" ? "evicted" : status ?? (fact?.state === "committed" ? ran ?? "pending" : fact?.state ?? ran ?? "unknown");
    const terminal = state === "done" || state === "error" || state === "interrupted" || state === "evicted";
    const durable = terminal ? await settleDurably() : undefined;
    return { requestId, action: fact?.action ?? owed?.action ?? (typeof fields?.["verb"] === "string" && fields["face"] === face ? fields["verb"] : "unknown"),
      face, state,
      ...(outcome && (state === "done" || state === "error") && { outcome: { ...outcome, requestId } }),
      // The position names the life the request belongs to: the life that committed it where the ledger names one.
      position: { ownerEpoch: fact && "life" in fact && fact.life !== undefined ? fact.life : ownerEpoch,
        ...(fact && { seq: fact.seq }), ...(durable && { durable }) } };
  };

  /** The reads on the answer-ring road still running, by request id: a same-id ask joins the wait, and a changed input refuses. */
  const readsInFlight = new Map<string, { readonly digest: string; readonly run: Promise<Record<string, unknown>> }>();
  /** The held asks (`heldAsk`) dispatched here and still holding, by their scoped request id: a withdrawal reaches these alone. */
  const heldInFlight = new Set<string>();
  /** What a reused id that carries another input hears: nothing ran under this ask, and the cure reads a fresh id. */
  const reusedWithChangedInput = (requestId: string): string =>
    `request ${requestId} was already used with different arguments — mint a fresh request id`;

  // Observe every terminal outcome landing in the durable doc, on ANY path (D1, H1R+M1). The
  // single-writer fact ledger promotes/mints the matching fact here — never inside the worker,
  // never inside `arbitrate` itself — so a remote peer's summons-dispatched verb (one this channel
  // never arbitrated) still leaves a fact this vessel can answer `{op:"receipt"}` against.
  const unsubOutcomes = composite.subscribe((change) => {
    if (!change.record || !change.title.startsWith(OUTCOME_URI_PREFIX)) return;
    // A tombstoned outcome still carries the fields it held; a retraction observes no outcome.
    if (change.record.meta?.deleted) return;
    const requestId = change.title.slice(OUTCOME_URI_PREFIX.length);
    const fields = change.record.tiddler as Record<string, unknown>;
    const status = fields["status"];
    if (status !== "done" && status !== "error") return;
    const inputDigest = typeof fields["input-digest"] === "string" ? fields["input-digest"] : undefined;
    void Promise.resolve().then(() => ledger.observeOutcome(requestId, status, inputDigest, outcomeBytesOf(fields),
      typeof fields["face"] === "string" ? fields["face"] : undefined,
      typeof fields["verb"] === "string" ? fields["verb"] : undefined)).catch(
      (e) => { opts.engine?.note(e, "ledger"); log(`receipt-fact observation failed for ${requestId}: ${e instanceof Error ? e.message : String(e)}`); },
    );
  });

  // EVERY FRAME THIS SEAT HOLDS, until its answer leaves or its caller goes. A seat that closes waits these out:
  // a request mid-arbitration or mid-wait finishes against the ledger and worker it started on.
  // `arbitrating` counts the frames still inside their own digest / ledger turn, so a caller that hangs up early
  // never lets the seat read as drained while its abandonment still writes.
  const inFlight = new Set<Socket>();
  const table = new SessionTable(ownerEpoch);
  let closing = false;
  /** The event that ends every hearth-roster plane read still open: the seat's close fires it (`HEARTH_CLOSING`). */
  let interruptRosters: (reason: string) => void = () => {};
  const rosterInterrupt = new Promise<string>((resolve) => { interruptRosters = resolve; });
  /** Flush, then drop: a session's signer leaves only after every save it booked rested sealed. */
  const flushThenDrop = async (signer: UdsSessionSigner | undefined): Promise<void> => {
    if (!signer) return;
    try { await opts.beforeSignerDrops?.(signer); } catch { /* a refused flush keeps its changes in memory; the drop still lands */ }
    opts.signers?.unseat(signer);
    signer.drop();
  };
  const sessionSockets = new Map<Socket, { binding: SessionBinding; sessionId?: string; hand?: Hand; unattested?: boolean; anchor?: SessionAnchor; supply?: UdsSessionSupply; signer?: UdsSessionSigner }>();
  // THE HAND GATE'S READER (`hand-act-gate` reads the same `peerKindOf`): each line or session reads its peer once here and books
  // the reading (the seat's hand, the `cli` asker, or none and unattested), the gate's cached reading for every verb downstream.
  const kindOfPeer = opts.peerKind ?? peerKindOf;
  const sessionTurns = new Map<Socket, Promise<void>>();
  const sessionReply = (sock: Socket, answer: Record<string, unknown>): void => {
    try { sock.write(JSON.stringify(answer) + "\n"); } catch { /* gone */ }
  };
  // The lent set, or null where none reads (no reader, or custody shut): the seat then falls to the worn rule.
  const lentOf = async (): Promise<readonly number[] | null> => {
    if (!opts.lentOrdinals) return null;
    try { return await opts.lentOrdinals(); } catch { return null; }
  };
  const sessionRefuse = (sock: Socket, refusal: string, requestId?: string, message?: string): void =>
    sessionReply(sock, { kind: "session:refused", ...(requestId !== undefined && { requestId }), refusal, ...(message !== undefined && { message }) });
  /** The daemon mount's ordinal, or null where no mount reads (no reader, or the floor): the chore gate then stands aside. */
  const mountOf = (): number | null => opts.mountOrdinal?.() ?? null;
  /** The refusal a face the actor will not admit reads: closing while its close runs, dark by name where its light refused, shut otherwise. */
  const shutRefusal = (face: number, what: string): { readonly ok: false; readonly refusal: string; readonly message: string } => {
    let line: string | null = null;
    try { line = opts.faceDark?.(face) ?? null; } catch { line = null; }
    if (opts.faceLife?.state(face).kind === "closing") {
      // A CLOSE THE ISLAND'S REFUSAL BEGAN THAT HOLDS OVER UNSEALED SAVES names itself and the line that drives it again.
      return { ok: false, refusal: "face-closing", message: line !== null ? `face-closing: ${line}; no ${what} ran` : `face-closing: face h${face} is closing on this vessel; its saves drain and it takes no new ${what}` };
    }
    return { ok: false, refusal: "face-not-open", message: line !== null ? `face-not-open: ${line}; no ${what} ran` : `face-not-open: face h${face} stands shut on this vessel, and no ${what} ran` };
  };
  /** The face a call VISITS: a visit verb naming, as its numeric `target`, a face other than the one it wears; else null. */
  const visitTargetOf = (worn: number | null, verb: string, args: Record<string, unknown> | undefined): number | null =>
    opts.visitVerbs?.has(verb) && typeof args?.["target"] === "number" && args["target"] !== worn ? args["target"] : null;
  /**
   * A LIT FACE RECEIVES VISITS (`crossFaceTargetAtDoor`): a target named by ordinal or pet name resolves to its ordinal, a private
   * bag refuses first, a target naming the worn face leaves the args, and a write naming another face refuses, all before the
   * gate; whether the target stands lit its own actor answers (`gateFor`). Answers the args the call carries on, or a refusal.
   */
  const resolveTarget = (verb: string, args: Record<string, unknown> | undefined, worn: number | null) =>
    crossFaceTargetAtDoor({ verb, args, worn, ...(opts.petnames ? { petnames: opts.petnames } : {}) });
  /**
   * The gate a session call meets at its dispatch: a VISIT (a visit verb naming another face as its numeric `target`) admits on
   * the target's actor; any other call admits as work on the face the session wears. A face the vessel never knew passes ungated.
   */
  const gateFor = (worn: number, verb: string, args: Record<string, unknown>): DoorGate | null => {
    const life = opts.faceLife;
    if (!life) return null;
    const target = visitTargetOf(worn, verb, args);
    if (target !== null) {
      return { visit: true, admit: (refuse) => {
        const visit = life.admitVisit(target, refuse);
        return visit !== null ? { ok: true, visit } : shutRefusal(target, "visit");
      } };
    }
    return workGate(worn);
  };
  /**
   * WORK ON A FACE HOLDS ITS CLOSE, whichever door it came by: a session's verb on the face it wears, or a one-shot line's verb
   * on the face it acts as (the face it names, or the mount). It admits on that face's actor at dispatch, so no write enters a
   * drain; a face closing refuses `face-closing`, a shut one `face-not-open`. A face the vessel never knew passes ungated.
   */
  const workGate = (face: number): DoorGate | null => {
    const life = opts.faceLife;
    if (!life?.known(face)) return null;
    return { visit: false, admit: () => {
      const work = life.admitWork(face);
      return work !== null ? { ok: true, work } : shutRefusal(face, "verb");
    } };
  };
  const sessionState = (sock: Socket) => {
    let state = sessionSockets.get(sock);
    if (!state) {
      state = { binding: sessionBinding("socket") };
      sessionSockets.set(sock, state);
      sock.once("close", () => {
        if (state?.sessionId) table.close(state.sessionId);
        void flushThenDrop(state?.signer);
        sessionSockets.delete(sock);
        sessionTurns.delete(sock);
      });
    }
    return state;
  };
  /**
   * THE ANCHOR HOLDS OR THE SESSION ENDS: a vessel that left a bound session's anchor (a dial pin stood, moved or fell)
   * serves it nothing more. The session closes, its signer drops, and the caller opens afresh at the anchor the vessel
   * stands at now. Answers whether it ended the session.
   */
  const anchorLeft = async (sock: Socket, state: NonNullable<ReturnType<typeof sessionSockets.get>>, requestId: string | undefined): Promise<boolean> => {
    if (!opts.sessions || !state.sessionId) return false;
    // A READ THAT FAILS IS NO MOVE: the frame refuses `anchor-unread` and the session stands for the next frame.
    const now = await opts.sessions.anchorNow().catch((error: unknown) => {
      log(`session anchor read failed: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    });
    if (now === null) {
      if (!closing && !sock.destroyed) sessionRefuse(sock, "anchor-unread", requestId);
      return true;
    }
    if (sameAnchor(state.anchor, now)) return false;
    state.signer?.drop();
    delete state.signer;
    delete state.supply;
    table.close(state.sessionId);
    delete state.sessionId;
    if (closing || sock.destroyed) return true;
    sessionReply(sock, { kind: "session:refused", ...(requestId !== undefined && { requestId }), refusal: "anchor-moved", closed: true });
    sock.end();
    return true;
  };
  const processSession = async (parsed: unknown, sock: Socket): Promise<void> => {
    const frame = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
    const state = sessionState(sock);
    const requestId = typeof frame["requestId"] === "string" ? frame["requestId"] : undefined;
    if (frame["op"] === "session:open") {
      if (state.sessionId) return sessionRefuse(sock, "binding-already-bound", requestId);
      if (typeof frame["faceRef"] !== "string" || !frame["faceRef"] ||
          !["tab", "cli", "watcher", "seat"].includes(String(frame["hand"])) || !requestId) {
        return sessionRefuse(sock, "malformed-message", requestId);
      }
      if (!opts.sessions) return sessionRefuse(sock, "no-session-door", requestId);
      // THE PEER BINDS THE HAND (`uds-peer`): ANY session opened from a harness's branch (`cli`, `tab`, `watcher` alike) wears
      // the seat's hand and profile, so no hand a client names lifts a harness's line past the seat's gates.
      // A PEER NOTHING READS BOOKS NO HAND: the session keeps the hand it names for its profile, but a hand-only act refuses
      // `hand-unattested` and no call it places carries an asker (hitl-reads-a-hand).
      const peer: PeerKind = frame["hand"] !== "seat" ? await kindOfPeer(sock) : "hand";
      // A FRAME MARKED BY A SEAT OPENS THE SEAT'S PROFILE, as its one-shot line reads it: the mark never rides a `cli` hand.
      if (peer === "ai" || seatKindOf(frame) !== null) frame["hand"] = "seat";
      if (closing || sock.destroyed) return;
      // THE AI SEAT OPENS A FACE INSIDE THE LENT SET: a `seat` hand (or a frame marked `seat: "ai"`) naming a face outside it refuses.
      // The set reads only where a seat names a face, so no other opening touches custody.
      const seatAsks = (frame["hand"] === "seat" || seatKindOf(frame) !== null) && faceRefOrdinal(frame["faceRef"]) !== null;
      const seatRefused = !seatAsks ? null : seatFaceRefusal({ seat: frame["hand"] === "seat" ? "ai" : seatKindOf(frame), named: faceRefOrdinal(frame["faceRef"]), worn: opts.mountOrdinal?.() ?? null, lent: await lentOf() });
      if (seatRefused !== null) return sessionRefuse(sock, seatRefusalClass(seatRefused), requestId);
      const supplied = await opts.sessions.open({ faceRef: frame["faceRef"], hand: frame["hand"] as Hand })
        .catch((error: unknown) => {
          log(`session door failed: ${error instanceof Error ? error.message : String(error)}`);
          return { ok: false as const, refusal: "door-failed" };
        });
      if (closing || sock.destroyed || sock.writableEnded) return;
      if (!supplied.ok) return sessionRefuse(sock, supplied.refusal, requestId);
      const opened = table.open(state.binding, supplied.supply.face, supplied.supply.profile, supplied.supply.caps ?? []);
      if (!opened.ok) return sessionRefuse(sock, opened.refusal, requestId);
      // NO MESSAGE ROUTES TO A SESSION THAT HOLDS A FACE AND NO SIGNER: a mint that refuses closes the session it opened.
      const minted = await supplied.supply.mint({ table, binding: state.binding, session: opened.session })
        .catch((error: unknown) => {
          log(`session mint failed: ${error instanceof Error ? error.message : String(error)}`);
          return { ok: false as const, refusal: "mint-failed" };
        });
      if (!minted.ok || closing || sock.destroyed) {
        table.close(opened.session.sessionId);
        if (minted.ok) minted.signer.drop();
        return minted.ok ? undefined : sessionRefuse(sock, minted.refusal, requestId);
      }
      state.sessionId = opened.session.sessionId;
      state.hand = frame["hand"] as Hand;
      state.unattested = peer === "unknown";
      state.anchor = supplied.supply.anchor;
      state.supply = supplied.supply;
      state.signer = minted.signer;
      // P2-4: the session stands seated while its signer stands, so a change written with no call in flight books it.
      const seatFace = opts.siblingFaceOf?.(supplied.supply.presenter);
      opts.signers?.seat({ signer: minted.signer, anchor: supplied.supply.anchor, subject: opened.session.face.proofSubject, ...(seatFace !== undefined ? { face: seatFace } : {}) });
      sessionReply(sock, { kind: "session:opened", requestId, ownerEpoch: opened.session.ownerEpoch,
        sessionId: opened.session.sessionId, generation: opened.session.generation,
        faceRef: opened.session.face.proofSubject, caps: opened.session.caps });
      return;
    }
    if (frame["op"] === "session:switch") {
      if (table.checkBound(frame, state.binding).ok && await anchorLeft(sock, state, requestId)) return;
      return switchOn(sock, state, frame, requestId);
    }
    if (frame["op"] !== "session:call" && frame["op"] !== "session:close" && frame["op"] !== "session:act" &&
        frame["op"] !== "session:receipt" && frame["op"] !== "session:cancel") return sessionRefuse(sock, "unknown-op", requestId);
    const checked = table.checkBound(frame, state.binding);
    if (!checked.ok) return sessionRefuse(sock, checked.refusal, requestId);
    // A DEAD ENGINE REFUSES BY NAME before any session verb, act, receipt or cancel reaches the ledger; a close still closes.
    const sessionFall = opts.engine?.fallen();
    if (sessionFall && frame["op"] !== "session:close") return sessionRefuse(sock, ENGINE_TERMINATED, requestId, engineTerminatedRefusal(sessionFall).message);
    if (frame["op"] !== "session:close" && await anchorLeft(sock, state, requestId)) return;
    if (frame["op"] === "session:close") {
      table.close(checked.session.sessionId);
      const leaving = state.signer;
      delete state.signer;
      delete state.sessionId;
      await flushThenDrop(leaving);
      sessionReply(sock, { kind: "session:closed" });
      sock.end();
      return;
    }
    if (frame["op"] === "session:act") return actOn(sock, state, checked.session.face.proofSubject, frame, requestId);
    if (frame["op"] === "session:receipt" || frame["op"] === "session:cancel") {
      if (!requestId) return sessionRefuse(sock, "malformed-message", requestId);
      const face = checked.session.face.proofSubject;
      if (frame["op"] === "session:cancel") {
        await ledger.cancel(faceScopedId(face, requestId), face);
        // Only a HELD ask this face placed withdraws: the id is scoped to the session's verified face.
        if (heldInFlight.has(faceScopedId(face, requestId))) opts.withdrawAsk?.(faceScopedId(face, requestId));
      }
      sessionReply(sock, { kind: "session:receipt", requestId, receipt: await sessionReceipt(requestId, face) });
      return;
    }
    if (!requestId || typeof frame["verb"] !== "string" || !frame["verb"] ||
        !frame["args"] || typeof frame["args"] !== "object" || Array.isArray(frame["args"]) ||
        !state.supply || typeof state.supply.presenter !== "string" || !state.supply.presenter) {
      return sessionRefuse(sock, "malformed-message", requestId);
    }
    // A FACE ROW'S ANSWER RIDES THE SOCKET ALONE (`session:act`), as does a realm verb's that names a face's key: a call's
    // outcome body rests in the vessel's control document beside the session's face, so neither rides one.
    if (opts.sessionVerbs?.has(frame["verb"]) || opts.socketVerbs?.has(frame["verb"])) return sessionRefuse(sock, "answers-on-the-socket", requestId);
    // A SPIRIT'S HAND PROPOSES on a call too: a hand-only island verb (`retire-wiki`) refuses a seat session by its code.
    if (state.supply.profile === "seat" && opts.handOnlyActs?.has(frame["verb"])) return sessionRefuse(sock, opts.handOnlyCodes?.get(frame["verb"]) ?? "beyond-profile", requestId);
    if (state.unattested && opts.handOnlyActs?.has(frame["verb"])) return sessionRefuse(sock, "hand-unattested", requestId);
    const opCode = opts.handOnlyOp?.(frame["verb"], frame["args"]) ?? null;
    if (opCode !== null && state.supply.profile === "seat") return sessionRefuse(sock, opCode, requestId);
    if (opCode !== null && state.unattested) return sessionRefuse(sock, "hand-unattested", requestId);
    if (opts.unattendedIngest && (state.supply.profile === "seat" || state.unattested)) frame["args"] = opts.unattendedIngest(frame["verb"], frame["args"]) as Record<string, unknown>;
    // NO SILENT STEWARD (`chore-face`): the daemon runs a chore on its mount's authority, so the session's face meets
    // `actingFaceOf` before any signer books or anything places; one wearing another lent face refuses by name, naming both.
    const mount = mountOf();
    const chore = choreAtDoor({ verb: frame["verb"], face: state.supply.ordinal, mount, lent: mount !== null && isChore(frame["verb"]) ? await lentOf() : null,
      lit: opts.litOrdinals?.() ?? [],
      hand: state.hand ?? "cli", session: checked.session.sessionId, generation: checked.session.generation });
    if (chore !== null && !chore.ok) return sessionRefuse(sock, chore.refusal, requestId, chore.message);
    // A LIT FACE RECEIVES VISITS: a read naming another face as its `target` keeps the face this SESSION wears (never the mount).
    const resolved = await resolveTarget(frame["verb"], frame["args"] as Record<string, unknown>, state.supply.ordinal);
    if (!resolved.ok) return sessionRefuse(sock, resolved.refusal, requestId, resolved.message);
    if (closing || sock.destroyed || !state.supply) return;
    const args = resolved.args ?? {};
    const face = checked.session.face.proofSubject;
    // EACH FACE LIVES ONE LIFE: the call admits on its face's actor at its dispatch, after arbitration (`gateFor`); a visit admits
    // on its target's actor, and its answer delivers through that actor's mailbox.
    const gate = gateFor(state.supply.ordinal, frame["verb"], args);
    // THE SIGN DOOR'S BOOKING: the daemon island signs a sealed record through the session that placed this call, for
    // the call's life and under its verb alone; the booking drops when the call concludes or its socket goes.
    const release = opts.signers && state.signer && state.supply
      ? opts.signers.hold(faceScopedId(face, requestId), frame["verb"], { signer: state.signer, anchor: state.supply.anchor, subject: face,
        ...((): { face?: string } => { const key = opts.siblingFaceOf?.(state.supply!.presenter); return key !== undefined ? { face: key } : {}; })() })
      : () => {};
    await new Promise<void>((resolve) => {
      const closed = () => resolve();
      sock.once("close", closed);
      handle({ verb: frame["verb"], args, requestId: faceScopedId(face, requestId),
        requestedBy: state.supply!.presenter, face: checked.session.face.proofSubject, ordinal: state.supply!.ordinal, ...(state.unattested ? {} : { asker: state.hand ?? "cli" }),
        ...(typeof frame["effectKey"] === "string" && { effectKey: faceScopedId(face, frame["effectKey"]) }),
        ...(typeof frame["timeoutMs"] === "number" && { timeoutMs: frame["timeoutMs"] }) }, sock, requestId,
        () => { sock.off("close", closed); resolve(); }, chore?.ok ? chore.mark : undefined, gate ?? undefined);
    }).finally(release);
  };
  /**
   * `session:switch`: the five-step fence over THIS socket's session (`switchSession`). The frame rides the bound
   * envelope (`faceRef` names the face worn now), `expectedGeneration` (the generation it leaves, equal to the
   * envelope's) and `target`, the target face's hint, which the door verifies afresh as the preflight. The intent and
   * the outcome rest in the vessel's sealed switch-act row and land before the step after them.
   * The new signer lands on the socket's state the moment it mints, so a socket that goes mid-switch drops it with
   * the rest; a switch that cannot commit, or whose socket went, closes this session, and the caller opens afresh.
   * A refusal names a code; the detail stays in this vessel's log.
   */
  /**
   * `session:act`: one sealed act that acts as a face, run on the custody door's chain as the session's face. The act's
   * `face` or `handleIndex` names the session's face or refuses `face-row-other-face`. An act keyed by `face` that names
   * none takes the session's as `face`; an act keyed by `handleIndex` alone (crossing.sign and .witness, carriage.accept,
   * persona.recovery-contact.enrol, persona.confirm, selves.carry and .clear) names it by that key, and naming none refuses
   * `bad-args` at the act's own reading, which takes no `face`. Its arguments
   * and its answer ride this socket alone, as a custody frame's do: the receipt it leaves names the act and the face
   * (its digest covers those two, never an argument), and no outcome body rests anywhere.
   * A RETRY UNDER ONE requestId READS THE RECEIPT OF THE ACT THAT RAN under it, whatever arguments it carries: an act
   * runs once per id, and its answer, which rode the first socket alone, never survives a hang-up.
   * The act counts as work the seat waits out on close. A ledger that fails before the run answers `session-fault`
   * (nothing ran); an act that throws once running answers its own error, `act-faulted`, and its receipt reads error; a
   * ledger that fails to record the outcome after the run answers `act-faulted` with the receipt, which reads the act's
   * own outcome, as a retry under the same id does.
   */
  const actOn = async (sock: Socket, state: NonNullable<ReturnType<typeof sessionSockets.get>>, face: string,
    frame: Record<string, unknown>, requestId: string | undefined): Promise<void> => {
    const name = frame["act"];
    const given = frame["args"] ?? {};
    if (!requestId || typeof name !== "string" || !name || !given || typeof given !== "object" || Array.isArray(given) || !state.supply) {
      return sessionRefuse(sock, "malformed-message", requestId);
    }
    if (!opts.sessionActs) return sessionRefuse(sock, "no-session-acts", requestId);
    if (!opts.sessionActs.names.has(name)) return sessionRefuse(sock, "act-rides-the-custody-door", requestId);
    // A SPIRIT'S HAND PROPOSES: the seat profile never runs an act the operator's hand alone runs.
    if (state.supply.profile === "seat" && opts.handOnlyActs?.has(name)) return sessionRefuse(sock, opts.handOnlyCodes?.get(name) ?? "beyond-profile", requestId);
    if (state.unattested && opts.handOnlyActs?.has(name)) return sessionRefuse(sock, "hand-unattested", requestId);
    const args = given as Record<string, unknown>;
    // An act names its face by `face` or by `handleIndex`; either naming another face refuses. An act that names none
    // gets the session's face as `face`, which an act keyed by `handleIndex` alone refuses `bad-args`; one that names it
    // keeps the key it named, and no other (an act takes only its keys).
    for (const key of ["face", "handleIndex"] as const) {
      if (args[key] !== undefined && args[key] !== state.supply.ordinal) return sessionRefuse(sock, "face-row-other-face", requestId);
    }
    const bound = args["handleIndex"] !== undefined ? args : { ...args, face: state.supply.ordinal };
    const scoped = faceScopedId(face, requestId);
    const action = `act:${name}`;
    const run = opts.sessionActs.run;
    const worn = { ordinal: state.supply.ordinal, presenter: state.supply.presenter };
    // EACH FACE LIVES ONE LIFE: the act admits as work on its face's actor before its arbitration, and holds that face's close
    // until it settles; a face closing refuses `face-closing`, a shut one `face-not-open`.
    const life = opts.faceLife;
    let work: WorkTicket | null = null;
    if (life?.known(worn.ordinal)) {
      work = life.admitWork(worn.ordinal);
      if (work === null) { const shut = shutRefusal(worn.ordinal, "act"); return sessionRefuse(sock, shut.refusal, requestId, shut.message); }
    }
    arbitrating += 1;
    let ran = false;
    try {
      const digest = await verbInputDigest({ verb: action, args: {}, face });
      let verdict: Awaited<ReturnType<typeof ledger.arbitrate>>;
      try {
        verdict = await ledger.arbitrate(scoped, digest, face, action);
      } catch (error) {
        opts.engine?.note(error, "ledger");
        log(`receipt-fact ledger failed for act ${requestId}: ${error instanceof Error ? error.message : String(error)}`);
        return sessionRefuse(sock, "session-fault", requestId);
      }
      if (verdict.verdict === "refuse" && verdict.reason === "already-committed") {
        return sessionReply(sock, { kind: "session:receipt", requestId, receipt: await sessionReceipt(requestId, face) });
      }
      if (verdict.verdict === "refuse") return sessionRefuse(sock, verdict.reason, requestId);
      let answer: Record<string, unknown>;
      ran = true;
      const owedSince = opts.restOwed ? opts.restOwed.mark() : null;
      try {
        // AN ACT RUNS IN ITS OWN SCOPE (`call-touches`): what it changes here tags it, and its answer carries the owed band.
        answer = await inCallScope(scoped, () => run(name, bound, worn));
      } catch (error) {
        log(`session act ${name} faulted for ${requestId}: ${error instanceof Error ? error.message : String(error)}`);
        answer = { status: "error", reason: "act-faulted" };
      }
      const actRest = await owedFor(owedSince, touchesOf(scoped, undefined), takeCallUntracked(scoped));
      if (actRest !== null) answer = { ...answer, rest: actRest };
      const status = answer["status"] === "error" ? "error" : "done";
      try {
        await ledger.observeOutcome(scoped, status, digest, 0, face, action);
      } catch (error) {
        // THE ACT RAN: a ledger that fails to record its outcome answers act-faulted with the receipt, never session-fault
        // (which says nothing ran). The outcome stays owed in this process, so a retry under the id reads it.
        opts.engine?.note(error, "ledger");
        log(`receipt-fact ledger failed to record act ${requestId} after it ran: ${error instanceof Error ? error.message : String(error)}`);
        unrecorded.set(scoped, { status, digest, action });
        return sessionReply(sock, { kind: "session:act-result", requestId, answer: { status: "error", reason: "act-faulted" },
          receipt: await sessionReceipt(requestId, face) });
      }
      sessionReply(sock, { kind: "session:act-result", requestId, answer });
    } finally {
      if (ran) { try { opts.sessionActs?.settled?.(name, bound); } catch (error) { log(`session act ${name} settle hook failed: ${error instanceof Error ? error.message : String(error)}`); } }
      work?.done();
      arbitrating -= 1;
      if (idle()) drained?.();
    }
  };
  // The acts rest in the vessel's own sealed row, never in a document the face's fleet syncs (`switch-act-log`).
  const writeSwitchAct = async (act: SwitchIntent | SwitchOutcome): Promise<void> => {
    if (!opts.switchActs) throw new Error("no switch-act log stands on this seat");
    await opts.switchActs.write(act);
  };
  const switchOn = async (sock: Socket, state: NonNullable<ReturnType<typeof sessionSockets.get>>,
    frame: Record<string, unknown>, requestId: string | undefined): Promise<void> => {
    const hint = frame["target"];
    if (!requestId || typeof hint !== "string" || !hint || frame["expectedGeneration"] !== frame["generation"]) {
      return sessionRefuse(sock, "malformed-message", requestId);
    }
    if (!opts.sessions || !state.hand) return sessionRefuse(sock, state.hand ? "no-session-door" : "unknown-session", requestId);
    if (!opts.switchActs) return sessionRefuse(sock, "no-switch-act-log", requestId);
    const door = opts.sessions;
    const hand = state.hand;
    const gone = (): boolean => closing || sock.destroyed || sessionSockets.get(sock) !== state;
    const result = await switchSession({
      table, binding: state.binding,
      envelope: { ownerEpoch: frame["ownerEpoch"] as string, sessionId: frame["sessionId"] as string,
        generation: frame["generation"] as number, faceRef: frame["faceRef"] as string },
      preflight: async () => {
        const supplied = await door.open({ faceRef: hint, hand });
        if (!supplied.ok) return supplied;
        // ONE SESSION BINDS ONE (face, anchor): a proof made at another anchor than the session's own moves nothing.
        if (!sameAnchor(state.anchor, supplied.supply.anchor)) return { ok: false, refusal: "anchor-moved" };
        return { ok: true, target: { face: supplied.supply.face, profile: supplied.supply.profile, supply: supplied.supply } };
      },
      writeIntent: writeSwitchAct,
      fence: async () => { const leaving = state.signer; delete state.signer; delete state.supply; await flushThenDrop(leaving); },
      commit: async (session, target) => {
        if (gone()) return { ok: false, refusal: "session-closed" };
        const minted = await target.supply.mint({ table, binding: state.binding, session });
        if (!minted.ok) return minted;
        // The socket's state owns the signer from here: its close handler drops it.
        state.signer = minted.signer;
        state.supply = target.supply;
        if (gone()) { minted.signer.drop(); return { ok: false, refusal: "session-closed" }; }
        opts.signers?.seat({ signer: minted.signer, anchor: target.supply.anchor, subject: session.face.proofSubject });
        return { ok: true };
      },
      writeOutcome: writeSwitchAct,
      log: (line) => log(line),
    });
    const bound = table.bound(state.binding);
    if (!result.ok || gone() || bound === null) {
      if (result.ok || result.closed || bound === null) {
        state.signer?.drop();
        delete state.signer;
        delete state.supply;
        if (state.sessionId) table.close(state.sessionId);
        delete state.sessionId;
        if (gone()) return;
        sessionReply(sock, { kind: "session:refused", requestId, refusal: result.ok ? "session-closed" : result.refusal, closed: true });
        sock.end();
        return;
      }
      return sessionRefuse(sock, result.refusal, requestId);
    }
    sessionReply(sock, { kind: "session:switch-result", requestId, outcome: result.switched ? "switched" : "unchanged",
      ownerEpoch: result.session.ownerEpoch, sessionId: result.session.sessionId, generation: result.session.generation,
      faceRef: result.session.face.proofSubject });
  };
  const queueSession = (parsed: unknown, sock: Socket): void => {
    sessionState(sock);
    if (closing) { sock.end(); return; }
    const prior = sessionTurns.get(sock) ?? Promise.resolve();
    const next = prior.then(() => processSession(parsed, sock));
    // A fault answers a fixed code under the frame's own requestId, so the caller's waiter matches it; the detail is logged.
    const requestId = parsed && typeof parsed === "object" && typeof (parsed as Record<string, unknown>)["requestId"] === "string"
      ? (parsed as Record<string, unknown>)["requestId"] as string : undefined;
    sessionTurns.set(sock, next.catch((error) => {
      log(`session frame failed: ${error instanceof Error ? error.message : String(error)}`);
      sessionRefuse(sock, error instanceof ControlHomeUnavailable ? error.refusal : "session-fault", requestId);
    }));
  };
  let arbitrating = 0;
  let drained: (() => void) | null = null;
  const idle = (): boolean => inFlight.size === 0 && arbitrating === 0;
  const settleOne = (sock: Socket): void => {
    if (inFlight.delete(sock) && idle()) drained?.();
  };
  /** EVERY CALL RUNS IN ITS OWN SCOPE (`call-touches`): what the vessel's main thread changes for it tags the call's id. */
  const handle = (parsed: unknown, sock: Socket, sessionRequestId?: string, onSessionReply?: () => void, mark?: ChoreReceiptMark, gate?: DoorGate): void => {
    const callId = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>)["requestId"] : undefined;
    if (typeof callId !== "string" || callId.length === 0) return handleCall(parsed, sock, null, sessionRequestId, onSessionReply, mark, gate);
    return inCallScope(callId, () => handleCall(parsed, sock, callId, sessionRequestId, onSessionReply, mark, gate));
  };
  /** The documents a call changed here and on the island, the control document's own bookkeeping left out. */
  const touchesOf = (callId: string | null, island: unknown): CallTouches | null => {
    const merged = mergeCallTouches(touchedOfField(island), callId !== null ? takeCallTouches(callId) : null);
    if (merged === null) return null;
    const { [controlHandle.documentId]: _control, ...rest } = merged;
    return Object.keys(rest).length > 0 ? rest : null;
  };
  /** The owed band for one call's own changes; a reading that fails answers owed by name, never sealed. A path that ran
   *  for the call and reported nothing (`untracked`) joins the band by its verb: visible, never ok. */
  const owedFor = async (since: number | null, touches: CallTouches | null, untracked: readonly string[] = []): Promise<RestOwedBand | null> => {
    if (since === null || !opts.restOwed) return null;
    let band: RestOwedBand | null = null;
    if (touches !== null) {
      try { band = await opts.restOwed.owed(since, touches); }
      catch (error) { band = { band: "owed", documents: Object.keys(touches).map((documentId) => ({ documentId, refusal: "owed-unread", error: error instanceof Error ? error.message : String(error) })) }; }
    }
    if (untracked.length === 0) return band;
    return { band: "owed", documents: [...(band?.documents ?? []), ...untracked.map((what) => ({ documentId: "untracked", refusal: "untracked", error: `${what}: no change report reached the seat, so whether its writes rest stands unread` }))] };
  };
  const handleCall = (parsed: unknown, sock: Socket, callId: string | null, sessionRequestId?: string, onSessionReply?: () => void, mark?: ChoreReceiptMark, gate?: DoorGate): void => {
    // THE REST-OWED MARK: every call notes the held saves standing as it begins; its answer names what its own changes left owed.
    const owedSince = opts.restOwed ? opts.restOwed.mark() : null;
    /** The verb this call dispatched to the island (its answer carries the island's change report, or reads untracked). */
    let dispatched: string | null = null;
    // The receipt mark of a dispatched chore (`ChoreReceiptMark`: the acting face, the asker's hand, its session), carried on
    // its answer as `chore`; unset for a read or a refusal. A session's door hands it in; a one-shot's deferred tick reads it.
    let choreMark: ChoreReceiptMark | undefined = mark;
    /** The visit this call admitted: its reply delivers through the target's actor, at the write. */
    let visit: VisitTicket | null = null;
    /** A session line written as its own frame (a refusal the actor answered first, or the reply itself). */
    const writeLine = (payload: Record<string, unknown>): void => {
      try {
        const line = JSON.stringify(payload) + "\n";
        if (sessionRequestId === undefined) sock.end(line);
        else sock.write(line);
      } catch { /* gone */ }
    };
    const refusedVisit = (reason: string): Record<string, unknown> => ({
      ...(sessionRequestId !== undefined ? { kind: "session:result", requestId: sessionRequestId } : {}),
      status: "error", errorMessage: reason, refusal: { reason: "face-not-open" } });
    /** EVERY ANSWER OF A VISIT RIDES THE ACTOR'S ONE DELIVERY TURN (its reply, its failure, a fault): exactly one reaches the asker. */
    const answerLine = (payload: Record<string, unknown>): void => {
      if (visit !== null) visit.deliver(() => writeLine(payload), (reason) => writeLine(refusedVisit(reason)));
      else writeLine(payload);
    };
    /** A session refusal by its code, through the visit's delivery turn where the call visits. */
    const refuseSession = (refusal: string): void => {
      if (visit !== null) answerLine({ kind: "session:refused", requestId: sessionRequestId, refusal });
      else sessionRefuse(sock, refusal, sessionRequestId);
    };
    /** The admitted work's release: the face's close waits out every admitted dispatch until it settles. */
    let settled = (): void => {};
    /** Release the work when the verb itself settles: a caller's wait that gave up (`VesselWaitExpired`) waits on the outcome. */
    const releaseWhenSettled = (run: Promise<unknown>, requestId: string): void => {
      run.then(() => settled(), (err: unknown) => { if (err instanceof VesselWaitExpired) void outcomeLanded(requestId).then(() => settled()); else settled(); });
    };
    /**
     * A DROPPED LINE WITHDRAWS ITS HELD ASK: a socket that closes while a held ask (`heldAsk`) still holds tells the island, once.
     * Any other ask runs on past its caller's hang-up, its outcome owed to a later read, as the ledger's commit promised.
     */
    const withdrawOnHangUp = (run: Promise<unknown>, inv: Invocation, requestId: string): void => {
      const withdraw = opts.withdrawAsk;
      if (withdraw === undefined || !heldAsk(inv.verb, inv.args)) return;
      heldInFlight.add(requestId);
      const gone = (): void => withdraw(requestId);
      sock.once("close", gone);
      const off = (): void => { sock.off("close", gone); heldInFlight.delete(requestId); };
      run.then(off, off);
    };
    /**
     * THE CALL ADMITS ON THE FACE'S ACTOR before its arbitration, with no await between the actor's yes and the ledger's turn: a
     * refusal answers and nothing commits or runs. Admitted work holds the face's close (its drain waits) until it settles, so no
     * write enters a drain. A visit's reply rides its own request id: the session reads its next frame at once, and a peer that
     * leaves drops it.
     */
    const admit = (): boolean => {
      if (!gate) return true;
      const ticket = gate.admit((reason) => { if (!sock.destroyed) writeLine(refusedVisit(reason)); });
      if (!ticket.ok) { fail(ticket.message, ticket.refusal); return false; }
      if (ticket.visit) {
        visit = ticket.visit;
        const held = ticket.visit;
        sock.once("close", () => held.drop());
        onSessionReply?.();
      }
      if (ticket.work) settled = () => ticket.work!.done();
      return true;
    };
    const respond = (answer: Record<string, unknown>): void => {
      void (async () => {
        // A WRITE THAT CANNOT SEAL ANSWERS `owed`, NEVER A BARE OK: the change stands in memory and rests nowhere yet.
        // ONE PLACE FOR EVERY VERB: whatever the call changed (on the island, or here) reads its rest before the answer leaves.
        const { touched: islandTouched, ...plain } = answer;
        const terminal = answer["status"] === "done" || answer["status"] === "error";
        // FAIL-SAFE: a dispatched verb no read allow-list names, whose answer carries no change report, reads untracked.
        const untracked = callId !== null ? takeCallUntracked(callId) : [];
        if (terminal && dispatched !== null && answersUntracked(dispatched, islandTouched !== undefined)) untracked.push(dispatched);
        const rest = terminal ? await owedFor(owedSince, touchesOf(callId, islandTouched), untracked) : null;
        const stamped = rest !== null ? { ...plain, rest } : plain;
        const named = choreMark !== undefined ? { ...stamped, chore: choreMark } : stamped;
        const payload = sessionRequestId === undefined ? named : {
          kind: "session:result", ...named, requestId: sessionRequestId,
          ...((answer["status"] === "done" || answer["status"] === "error") && controlHomeRefusal(controlHandle) === null ? { durable: await settleDurably() } : {}),
        };
        // THE CHECK AND THE WRITE IN ONE TURN: past every await, the target's actor reads its opening and writes, or refuses.
        answerLine(payload);
      })().catch((error) => {
        log(`session reply failed: ${error instanceof Error ? error.message : String(error)}`);
        refuseSession("session-fault");
      })
        .finally(() => onSessionReply?.());
    };
    if (!inFlight.has(sock)) {
      inFlight.add(sock);
      sock.once("finish", () => settleOne(sock));   // this side wrote its answer
      sock.once("close",  () => settleOne(sock));   // or the caller went away
      if (sock.destroyed || sock.writableFinished) settleOne(sock);
    }
    const fail = (msg: string, reason?: string) => {
      respond({ status: "error", errorMessage: msg, ...(reason !== undefined && { refusal: { reason } }) });
    };
    const answerUnknown = (requestId: string) => { respond({ status: "unknown", requestId }); };
      if (parsed && typeof parsed === "object" && (parsed as { op?: unknown }).op === "session:open") {
        queueSession(parsed, sock);
        return;
      }
      // A DEAD ENGINE REFUSES BY NAME, BEFORE ANY HANDLER RUNS (`engine-watch`). A receipt answers from the settled ledger
      // alone; every other line (a verb, a cancel, the roster's plane reads) refuses `engine-terminated` and nothing runs.
      const fall = opts.engine?.fallen();
      if (fall) {
        if (isReceiptQuery(parsed)) { respond(settledReceipt(parsed.requestId, fall) as unknown as Record<string, unknown>); return; }
        const refused = engineTerminatedRefusal(fall);
        if (sessionRequestId !== undefined) { refuseSession(refused.refusal); onSessionReply?.(); return; }
        return fail(refused.message, refused.refusal);
      }
      // THE HEARTH ROSTER READS WHAT THIS CHANNEL HOLDS (`hearth-roster-read`): the sessions bound on this socket, the worn slot
      // and the worn faces' intent planes. A read, so it never reaches `placeVerb` and writes no fact, and it answers a locked
      // vessel too: the sessions stand whatever custody holds, and a plane that cannot read says why.
      // A READ NEVER HOLDS THE DRAIN: the roster's socket leaves the frames this seat waits out and counts in no arbitration,
      // so a plane read that hangs (an Automerge or board read) never keeps the vessel from closing. The close interrupts it
      // instead (`rosterInterrupt`, an event and never a timer), and every face still unread answers `vessel-closing`.
      if (sessionRequestId === undefined && (parsed as { verb?: unknown } | null)?.verb === HEARTH_ROSTER_VERB) {
        settleOne(sock);
        const asked = (parsed as { requestId?: unknown }).requestId;
        // The id echoes back only as a short token; any other id the caller sent is replaced, never repeated.
        const requestId = typeof asked === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(asked) ? asked : newRequestId();
        void (async () => {
          const asker = seatKindOf(parsed) !== null || await peerSeatOf(sock) === "ai" ? "seat" as const : "hand" as const;
          const local = [...sessionSockets.values()].flatMap((state) => state.sessionId && state.supply && state.hand && state.anchor
            ? [{ session: state.sessionId, face: state.supply.ordinal, hand: state.hand, anchor: state.anchor.kind }] : []);
          const output = await hearthRosterOf({ worn: mountOf(), lit: opts.litOrdinals?.() ?? [], lent: await lentOf(), local, asker,
            interrupt: rosterInterrupt, ...(opts.hearthPlanes ? { planes: opts.hearthPlanes } : {}) });
          if (!sock.destroyed) respond({ status: "done", requestId, results: { summary: { ok: true, output } } });
        })().catch((err: unknown) => { if (!sock.destroyed) fail(err instanceof Error ? err.message : String(err)); });
        return;
      }
      // A LOCKED VESSEL FAILS CLOSED, AND A FACELESS PLACE HOLDS NO CONTROL DOCUMENT: with the control document unread (the
      // key shut, or no face named one), a session's act and a cancel refuse by that name before they read or write a fact.
      // THE FLOOR STILL ANSWERS: a one-shot invocation runs unledgered on the floor (below), and an act that writes a control
      // fact refuses by the same name at that write; its answer waits in the floor store's memory and rests nowhere.
      const controlRefused = controlHomeRefusal(controlHandle);
      if (controlRefused && (sessionRequestId !== undefined || isCancelQuery(parsed))) return fail(controlRefused.message, controlRefused.refusal);
      if (controlRefused && isReceiptQuery(parsed)) {
        // The floor keeps no receipt fact: an answer its memory still holds reads back; any other refuses by name.
        void retrievedOutcome(parsed.requestId).then((held) => held
          ? respond({ requestId: parsed.requestId, state: held["status"], ...(held["results"] !== undefined ? { results: held["results"] } : {}),
            ...(held["body"] !== undefined ? { body: held["body"] } : {}), ...(held["visit"] !== undefined ? { visit: held["visit"] } : {}),
            ...(held["errorMessage"] !== undefined ? { errorMessage: held["errorMessage"] } : {}), ...(held["refusal"] !== undefined ? { refusal: held["refusal"] } : {}) })
          : fail(controlRefused.message, controlRefused.refusal), (err) => fail(err instanceof Error ? err.message : String(err)));
        return;
      }
      // READ-ONLY QUERIES NEVER REACH `placeVerb` (H1 fix item 3).
      // BOTH DOORS BELOW COUNT AS WORK THE SEAT WAITS OUT: a caller that hangs up while its cancel still writes, or
      // while its read still holds the ledger, never lets the seat read as drained under them.
      const tended = (work: Promise<void>): void => {
        arbitrating += 1;
        void work.finally(() => { arbitrating -= 1; if (idle()) drained?.(); });
      };
      if (isReceiptQuery(parsed)) {
        tended(answerReceipt(parsed.requestId).then(
          (answer) => { respond(answer as unknown as Record<string, unknown>); },
          (err)    => fail(err instanceof Error ? err.message : String(err)),
        ));
        return;
      }
      if (isCancelQuery(parsed)) {
        // Durable (M8, D1): the abandonment fact flushes BEFORE this channel answers, so a later
        // read-back under the same id — even after a restart — meets the withdrawal, never a fresh
        // "never seen" that would invite a second dispatch to run it after all.
        //
        // THE ANSWER CARRIES THE VESSEL'S OUTCOME, NEVER THE CALLER'S ABANDONMENT RETOLD
        // (lar:///ha.ka.ba/lararium/mesh/receipt-ledger#/three-receipts). The cancel line already states that its
        // caller withdrew. What it asks back: the verdict this vessel holds for the id after the cancel took its
        // turn. A cancel that met no fact reads `abandoned`; one that met a commit reads what the vessel holds for
        // that act, which runs on.
        tended(ledger.cancel(parsed.requestId).then(() => answerReceipt(parsed.requestId)).then(
          (answer) => { respond(answer as unknown as Record<string, unknown>); },
          (err) => fail(err instanceof Error ? err.message : String(err)),
        ));
        return;
      }

      const oneShot = { ...(parsed as Invocation) };
      delete oneShot.face;
      delete oneShot.ordinal;
      delete oneShot.asker;
      delete oneShot.chore;
      const inv: Invocation = sessionRequestId === undefined ? oneShot : { ...(parsed as Invocation), ...(mark ? { chore: mark } : {}) };
      if (!inv.verb || !inv.requestedBy) return fail("verb + requestedBy required");
      // THE DAEMON BOUNDS THE WAVE IT HANDS ITS ENGINE (`ingest-wave-budget`): an INGEST past one document's wave budget
      // refuses by name before arbitration, so a direct client that skips the gestures' paging meets the bound too.
      const overweight = ingestWaveRefusal(inv.verb, inv.args);
      if (overweight) return fail(overweight.message, overweight.reason);
      // A ROW THAT ACTS AS A FACE RIDES THAT FACE'S SESSION: the maintenance frame carries no face, so it serves none.
      if (sessionRequestId === undefined && opts.sessionVerbs?.has(inv.verb)) {
        return fail(`"${inv.verb}" acts as a face, and rides a session of that face`, "face-row-rides-a-session");
      }
      const requestId = inv.requestId ?? newRequestId();
      // H1′: DEFER DISPATCH, NOT SYNCHRONOUSLY. A vessel frozen between the caller's write and this
      // read can thaw well after the caller gave up and destroyed its own end — its FIN/RST sits
      // queued right behind this very `data` event, undelivered only because this process could not
      // run at all. A dispatch made SYNCHRONOUSLY inside this handler runs the verb before that
      // notification ever gets its own turn. ONE `setImmediate` is not enough: `data` and the
      // underlying EOF can land in two separate libuv poll passes (the data chunk resolves this read,
      // the FIN surfaces only on the NEXT one) — measured live, a single deferred tick still saw
      // `readableEnded: false` for an already-half-closed peer. Nesting a second `setImmediate` lets
      // that extra poll pass run first. A live caller never half-closes before its own answer, so an
      // end seen here always means abandonment.
      arbitrating += 1;
      const readAt = performance.now();
      setImmediate(() => setImmediate(() => { void (async () => {
        // A READ WHOSE CALLER LEFT DROPS FIRST, AND LEAVES NO FACT. A read verb (`READ_VERBS`: it writes no document) under a
        // caller already gone has nothing to protect: no effect could land twice, so a later line under the same id simply
        // reads. So the hang-up check leads this tick for a read, ahead of the peer reading, the lent set, the target and the
        // digest, and the drop writes nothing: a vessel answering slowly pays nothing for each reader whose budget ran out.
        // Every other verb keeps the durable drop below (`abandonDrop`): an act that could land answers `abandoned` to a retry.
        if (sessionRequestId === undefined && READ_VERBS.has(inv.verb) && (sock.destroyed || sock.readableEnded)) {
          log(`dropped a hung-up "${inv.verb}" read (request ${requestId}): its caller's socket ended before this vessel read it, so it never ran and no fact records it; the caller reads again under any id`);
          return;
        }
        // THE AI SEAT ACTS INSIDE THE LENT SET, read off the seat kind its request line carries (`seat-hand`): a marked call
        // naming a face outside the set refuses by name before any dispatch; the operator's hand (no seat kind) names any open
        // face. The set reads async, so the check rides this deferred tick, and only where a seat names a face.
        // THE PEER BINDS THE SEAT (`uds-peer`): a line with no mark whose peer descends from a harness reads `seat` all the same.
        const peer: PeerKind | null = sessionRequestId === undefined && seatKindOf(parsed) === null ? await kindOfPeer(sock) : null;
        const seat = seatKindOf(parsed) ?? (peer === "ai" ? "ai" : null);
        // THE ASKER THE DOOR READ rides the placed ask (`ctx.asker`): the one-shot line's seat kind, `cli` where the peer reads a
        // hand, and none where the peer reads nothing (hitl-reads-a-hand): a hand-only verb from it refuses `hand-unattested`.
        if (sessionRequestId === undefined) {
          if (seat !== null) inv.asker = "seat";
          else if (peer === "unknown") {
            delete inv.asker;
            if (opts.handOnlyActs?.has(inv.verb) || opts.handOnlyOp?.(inv.verb, inv.args) != null) return fail(handRefusalOf("hand-unattested", { act: `"${inv.verb}"`, reads: "peer" }).message, "hand-unattested");
          } else inv.asker = "cli";
        }
        const named = namedFaceOf(inv.args);
        // THE AI SEAT PROPOSES on a one-shot line as on a session: a hand-only verb refuses the seat by its code before it places.
        if (sessionRequestId === undefined && seat !== null && opts.handOnlyActs?.has(inv.verb)) return fail(`"${inv.verb}" runs on a person's hand; a seat proposes`, opts.handOnlyCodes?.get(inv.verb) ?? "beyond-profile");
        const opCode = sessionRequestId === undefined && seat !== null ? opts.handOnlyOp?.(inv.verb, inv.args) ?? null : null;
        if (opCode === "hand-act-only") return fail(handRefusalOf(opCode, { act: `"${inv.verb}" (it answers a pending removal or pins a base; a seat lists, senses and flushes)`, reads: "peer", line: "lares shore <restore|remove> <uri>" }).message, opCode);
        if (opCode !== null) return fail(`"${inv.verb}" names a routing field of the wrong shape`, opCode);
        // A malformed routing field refuses whoever asks: the handler would refuse it too, and no shape slips the gate.
        if (sessionRequestId === undefined && opts.handOnlyOp?.(inv.verb, inv.args) === "routing-arg-malformed") return fail(`"${inv.verb}" names a routing field of the wrong shape`, "routing-arg-malformed");
        if (sessionRequestId === undefined && opts.unattendedIngest && (seat !== null || peer === "unknown")) inv.args = opts.unattendedIngest(inv.verb, inv.args) as Record<string, unknown>;
        const mount = mountOf();
        // NO SILENT STEWARD (`chore-face`): a one-shot chore designates its face (the face it names, or with none named the
        // mount, as `face.resolve` answers a seat) and meets `actingFaceOf` on the lent set the seat wall reads, one read for
        // both. The seat naming a lent face other than the mount refuses `chore-face-not-mounted`, naming both. The operator's own
        // hand naming another open face (a seed, an import) keeps its path and carries no mark.
        const oneShotChore = sessionRequestId === undefined && mount !== null && isChore(inv.verb) && (seat !== null || named === null || named === mount);
        const lent = (seat !== null && named !== null) || oneShotChore ? await lentOf() : null;
        const seatRefused = seat === null || named === null ? null : seatFaceRefusal({ seat, named, worn: opts.mountOrdinal?.() ?? null, lent });
        if (seatRefused !== null) return fail(seatRefused, seatRefusalClass(seatRefused));
        if (sessionRequestId === undefined) {
          // THE ONE-SHOT LINE PRESENTS THE WORN FACE ALONE: a line whose `requestedBy` names a lit sibling would present as that
          // face and reach its own lane; a lit sibling acts through a session of its own, which the door binds under this life.
          if (opts.siblingFaceOf?.(inv.requestedBy) !== undefined) {
            return fail("presenter-rides-a-session: this one-shot line names a lit sibling face as its presenter; the line presents the worn face alone, and a sibling acts on a session of its own (`--face N`)", "presenter-rides-a-session");
          }
          // A LIT FACE RECEIVES VISITS on the one-shot line too: the face it wears is the mount, and a visit admits on the
          // target's actor (`gateFor`) exactly as a session's does, its answer delivered through that actor's mailbox.
          const resolved = await resolveTarget(inv.verb, inv.args, mount);
          if (!resolved.ok) return fail(resolved.message, resolved.refusal);
          if (resolved.args !== undefined) inv.args = resolved.args;
          // ONE GATE PER ONE-SHOT, decided once: a visit admits on its target's actor (`gateFor`); otherwise a write (a chore, or a
          // chore-free write into the daemon layer such as realm-feed: `entersADrain`) admits as work on the face it acts as (the
          // face it names, or the mount), as a session's verb does on the face it wears, so no one-shot write enters that face's
          // drain. ONLY A WRITE ENTERS A DRAIN: a read, or a row of the place, that visits no face keeps its path.
          const acts = named ?? mount;
          gate = mount !== null && visitTargetOf(mount, inv.verb, inv.args) !== null ? gateFor(mount, inv.verb, inv.args ?? {}) ?? undefined
            : acts !== null && entersADrain(inv.verb) ? workGate(acts) ?? undefined
            : undefined;
        }
        if (oneShotChore) {
          const chore = choreAtDoor({ verb: inv.verb, face: named ?? mount!, mount, lent, hand: seat !== null ? "seat" : "cli", session: null, generation: null });
          if (chore !== null && !chore.ok) return fail(chore.message, chore.refusal);
          if (chore?.ok) { choreMark = chore.mark; inv.chore = chore.mark; }
        }
        // The worker's own digest formula (`verbInputDigest`, mesh) — async, so computed inside
        // this deferred tick rather than synchronously in the `data` handler above.
        const inputDigest = await inputDigestOf(inv);
        const floorRefused = controlHomeRefusal(controlHandle);
        if (floorRefused) {
          if (!floorVerbs.has(inv.verb)) return fail(floorRefused.message, floorRefused.refusal);
          // THE FLOOR'S ONE-SHOT: no receipt fact records it (the floor holds no control document to rest one in), so a
          // caller gone before dispatch leaves nothing to arbitrate and the act never runs; an id whose answer the floor
          // still holds reads that answer back and never runs twice.
          if (sock.destroyed || sock.readableEnded) {
            log(`dropped a hung-up "${inv.verb}" floor invocation (request ${requestId}): its caller's socket ended before this vessel read it, so it never ran`);
            return;
          }
          const held = await retrievedOutcome(requestId);
          if (held) {
            // THE FLOOR COMPARES TOO: an answer names the digest its request carried, and a reused id that carries
            // another refuses by name. An answer that names none (a row of the place written with no digest) reads back.
            const heldDigest = (heldFieldsOf(requestId) ?? await rowFieldsOf(requestId))?.["input-digest"];
            if (typeof heldDigest === "string" && heldDigest !== inputDigest) return fail(reusedWithChangedInput(requestId), "request-id-reused-with-changed-input");
            return respond(held);
          }
          dispatched = inv.verb;
          runVerb(inv, requestId).then(
            (outcome) => { respond(outcome); },
            (err) => {
              if (err instanceof VesselWaitExpired) return answerUnknown(requestId);
              fail(err instanceof Error ? err.message : String(err));
            },
          );
          return;
        }
        // A READ RIDES THE ANSWER RING AND LEAVES THE LEDGER ALONE (`ridesAnswerRing`: a READ verb, no effect key): no
        // receipt fact, no outcome row, no flush. Its laws hold in memory for the life of the ring entry. An id the
        // ledger already knows (a cancel's abandonment, a fact a `read-verb-wrote` minted, a row another road rests)
        // keeps the ledger's road below, so no standing verdict gets talked past.
        if (ridesAnswerRing(inv.verb, inv.effectKey) && await ledger.get(requestId) === null) {
          // A read whose caller left never runs and records nothing: the caller reads again under any id.
          if (sock.destroyed || sock.readableEnded) {
            log(`dropped a hung-up "${inv.verb}" read (request ${requestId}): its caller's socket ended before this vessel dispatched it, so it never ran and no fact records it; the caller reads again under any id`);
            return;
          }
          if (!admit()) return;
          const told = (outcome: Record<string, unknown>): void => {
            // EVIDENCE BACKS THE DECLARATION: a read's change report comes back empty. One that names a document wrote
            // after all; the island landed its verdict row after the fact, and this seat's outcome watch mints its fact.
            const wrote = touchesOf(null, outcome["touched"]);
            if (wrote !== null) log(`read-verb-wrote: "${inv.verb}" (request ${requestId}) stands in the read set and its call changed ${Object.keys(wrote).length} document(s); its verdict row and a done fact land after the fact. Take "${inv.verb}" out of READ_VERBS (mesh call-touches) or end the write in its handler.`);
          };
          const waitFailed = (err: unknown): void => {
            if (err instanceof VesselWaitExpired) return answerUnknown(requestId);
            fail(err instanceof Error ? err.message : String(err));
          };
          // THE HELD ANSWER: the same id with the same input reads it back and places nothing (a visit's body withheld);
          // the same id with changed input refuses by name.
          // A row that rests under the id (another road rests it) answers the same way.
          const held = heldFieldsOf(requestId) ?? await rowFieldsOf(requestId);
          if (held) {
            settled();
            const heldDigest = held["input-digest"];
            if (typeof heldDigest === "string" && heldDigest !== inputDigest) return fail(reusedWithChangedInput(requestId), "request-id-reused-with-changed-input");
            dispatched = inv.verb;
            return respond(withheldVisit(toldOutcome(held, requestId)));
          }
          // THE SAME ID WHILE THE FIRST RUNS joins its wait; a changed input refuses here too.
          const flying = readsInFlight.get(requestId);
          if (flying) {
            if (flying.digest !== inputDigest) { settled(); return fail(reusedWithChangedInput(requestId), "request-id-reused-with-changed-input"); }
            dispatched = inv.verb;
            releaseWhenSettled(flying.run, requestId);
            flying.run.then((outcome) => { respond(withheldVisit(outcome)); }, waitFailed);
            return;
          }
          dispatched = inv.verb;
          const admittedAt = performance.now();
          const running = runVerb(inv, requestId);
          withdrawOnHangUp(running, inv, requestId);
          const flight = { digest: inputDigest, run: running };
          readsInFlight.set(requestId, flight);
          void running.then(() => {}, () => {}).then(() => { if (readsInFlight.get(requestId) === flight) readsInFlight.delete(requestId); });
          releaseWhenSettled(running, requestId);
          running.then((outcome) => { noteSlowCall(inv.verb, requestId, readAt, admittedAt); told(outcome); respond(outcome); }, waitFailed);
          return;
        }
        if (sock.destroyed || sock.readableEnded) {
          // H1, DURABLE: this id is recorded ABANDONED (flushed) before this vessel lets go of
          // the connection, so a LATER connection carrying the SAME request id (a read-back, a
          // retry) — even across a restart — meets the ledger's refusal instead of a bare "never
          // seen" that a second dispatch would then run unannounced.
          await ledger.abandonDrop(requestId, inputDigest, inv.face, inv.verb);
          log(`dropped a hung-up "${inv.verb}" invocation (request ${requestId}) — the caller's own socket had already ended before this vessel could read it; refusing rather than running it unannounced, and recording the refusal durably so a later read-back under the same id cannot re-dispatch it`);
          return;
        }
        // THE WINNER AT THE INSTANT OF GIVING UP: this causal EOF check, plus the ledger's own
        // arbitrate just below, are the ONLY abandonment this vessel arbitrates before dispatch — no
        // wall-clock deadline competes with either. Past a "run" verdict the act COMMITS: `runVerb`
        // calls `placeVerb` unconditionally, and nothing after this line may un-dispatch it. A
        // caller's own later-expiring local wait (`local-connector.ts`'s `LocalWaitExpired`) never
        // reaches back here to cancel; it only stops ITS OWN wait and reads the receipt back later,
        // by the same request id, through `{op:"receipt"}` — never through a second dispatch attempt.
        // `arbitrate` itself writes the `committed` fact and FLUSHES before returning "run" — the
        // durability floor sits BEFORE `runVerb`/`placeVerb` below, never after.
        let verdict: Awaited<ReturnType<typeof ledger.arbitrate>>;
        if (!admit()) return;
        try {
          verdict = await ledger.arbitrate(requestId, inputDigest, inv.face, inv.verb, inv.effectKey);
        } catch (error) {
          settled();
          // THE LEDGER FAILED BEFORE ANY DISPATCH (a flush that rejects mid-arbitration): nothing ran, and the caller
          // hears a fixed code under its own requestId; the detail stays in this vessel's log.
          log(`receipt-fact ledger failed for ${requestId}: ${error instanceof Error ? error.message : String(error)}`);
          // THE ENGINE'S DEATH NEVER READS AS A LEDGER FAULT: a fatal signature sets the fall and the caller hears its name.
          if (opts.engine?.note(error, "ledger")) {
            const refused = engineTerminatedRefusal(opts.engine.fallen()!);
            if (sessionRequestId !== undefined) { refuseSession(refused.refusal); onSessionReply?.(); }
            else fail(refused.message, refused.refusal);
            return;
          }
          const named = error instanceof ControlHomeUnavailable ? error.refusal : null;
          if (sessionRequestId !== undefined) { refuseSession(named ?? "session-fault"); onSessionReply?.(); }
          else fail(named ? (error as Error).message : "this vessel could not record the request durably; nothing ran", named ?? "ledger-unwritten");
          return;
        }
        if (verdict.verdict === "refuse" && verdict.reason === "already-committed") {
          // A genuine concurrent re-read of an id THIS process already dispatched OR a same-digest
          // dispatch attempt reaching a fact a PRIOR process already drove to `done`/`error` (H1R,
          // across a restart) — answer the existing outcome, never a second `placeVerb`.
          dispatched = inv.verb;
          const awaited = awaitOutcome(inv.verb, requestId, inv.timeoutMs);
          releaseWhenSettled(awaited, requestId);
          // A RE-ASK READS BACK, never the live answer: a visit's body stays withheld under a reused id.
          awaited.then(
            (outcome) => { respond(withheldVisit(outcome)); },
            (err)     => { if (err instanceof VesselWaitExpired) return answerUnknown(requestId); fail(err instanceof Error ? err.message : String(err)); },
          );
          return;
        }
        if (verdict.verdict === "refuse") {
          const why = verdict.reason === "abandoned"
            ? `this vessel already refused request ${requestId} before commit — mint a fresh request id`
            : verdict.reason === "interrupted"
            ? `this vessel stopped while request ${requestId} ran — it may have landed in part; mint a fresh request id`
            : verdict.reason === "retention-gap"
            ? `this vessel's receipt ring evicted request ${requestId} before it could be re-read — mint a fresh request id`
            : verdict.reason === "receipt-fact-torn"
            ? `this vessel's receipt for request ${requestId} is unreadable — mint a fresh request id`
            : reusedWithChangedInput(requestId);
          settled();
          return fail(why, verdict.reason);
        }
        // THE ADMISSION SETTLED DURABLY (its committed fact flushed): the last settled wave a fall names.
        try { opts.engine?.settled(controlHandle.heads()); } catch { /* heads unread: the admission still landed */ }
        // The work releases when the verb itself settles, never when this caller's wait gives up.
        dispatched = inv.verb;
        const admittedAt = performance.now();
        // A LEDGERED DISPATCH answers once its verdict row stands beside its answer (`settledOutcomeFor`).
        const running = runVerb(inv, requestId, true);
        withdrawOnHangUp(running, inv, requestId);
        releaseWhenSettled(running, requestId);
        running.then(
          (outcome) => { noteSlowCall(inv.verb, requestId, readAt, admittedAt); respond(outcome); },
          (err) => {
            if (err instanceof VesselWaitExpired) return answerUnknown(requestId); // M2: never told as {status:"error"}
            fail(err instanceof Error ? err.message : String(err));
          },
        );
      })().catch((error: unknown) => {
        // A fault before the arbitrate (the digest, or an abandonment's own record) dispatched nothing either; the
        // caller hears a fixed code under its own requestId, and the detail stays in this vessel's log.
        log(`invocation ${requestId} faulted before dispatch: ${error instanceof Error ? error.message : String(error)}`);
        settled();
        if (opts.engine?.note(error, "ledger")) {
          const refused = engineTerminatedRefusal(opts.engine.fallen()!);
          if (sessionRequestId !== undefined) { refuseSession(refused.refusal); onSessionReply?.(); }
          else fail(refused.message, refused.refusal);
          return;
        }
        if (sessionRequestId !== undefined) { refuseSession("session-fault"); onSessionReply?.(); }
        else fail("this vessel faulted before dispatch; nothing ran", "ledger-unwritten");
      }).finally(() => { arbitrating -= 1; if (idle()) drained?.(); }); }));
  };

  return {
    handle,
    handleSessionFrame: queueSession,
    close: async () => {
      closing = true;
      interruptRosters(HEARTH_CLOSING);
      for (const [sock, state] of sessionSockets) {
        if (state.sessionId) table.close(state.sessionId);
        await flushThenDrop(state.signer);
        sock.end();
      }
      if (!idle()) await new Promise<void>((resolve) => { drained = resolve; });
      unsubOutcomes();
      unsubAnswers();
    },
  };
}

export function startUdsChannel(opts: UdsChannelOptions): UdsChannel {
  const front = serveUdsFront({ claim: opts.claim, ...(opts.onLog ? { onLog: opts.onLog } : {}) });
  front.attach(makeUdsSeat(opts));
  return { close: () => front.close() };
}
