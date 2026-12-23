/**
 * island-protocol/place-verbs — the daemon island's verb placement, withdrawal, telemetry feed and kapae rewind.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-place-verbs
 */

import type { ChoreReceiptMark } from "../chore-ask.js";
import type { Hand } from "../session-contract.js";

// ── Daemon island protocol ─────────────────────────────────────────────────
//
// Three-message round-trip for daemon island verb coordination.
//
// Vessel → island: DaemonMsg_PlaceVerb   — place a volatile verb invocation in the daemon TW5 wiki.
// Island → vessel: DaemonMsg_DelegateVerb — delegate a wiki-scope verb whose handler lives on main.
// Vessel → island: DaemonMsg_VerbResult  — deliver delegation result or error back to island.
//
// The daemon island owns the TW5 wiki event surface (kumu device law).
// All verbs pass through the daemon wiki change event → VerbDispatcher tick.
// Wiki-scope handlers that need vessel resources (repo, catalogHandle, etc.)
// delegate via DaemonMsg_DelegateVerb; the island awaits DaemonMsg_VerbResult before writing outcome.

/** Vessel → island: place a volatile verb invocation in the daemon island's TW5 wiki. */
export type PlaceOrigin = "channel" | "surface" | "content";

export interface DaemonMsg_PlaceVerb {
  origin: PlaceOrigin;
  type: "daemon:place-verb";
  verb: string;
  args: Record<string, unknown>;
  requestedBy: string;
  face?: string;
  /**
   * The face a session wore, as the vessel's session door booked it: its ordinal on this vessel, the presenter that door
   * verified, and the PersonaGroup the vessel's worn face maps the ordinal to (absent where it maps none). The island
   * books it with the act and hands it to the reactor as `ctx.worn`; absent for every ask that rode no session.
   */
  worn?: { readonly ordinal: number; readonly presenter: string; readonly group?: string };
  /**
   * The asker's hand as the vessel's own door read it (`seat` off a seat-marked line, `cli` for the operator's line, a
   * session's own hand). Absent for an ask no door read (content, a synced summons). The island books it with the act and
   * hands it to the reactor as `ctx.asker`; nothing reads it off args, a payload or a tiddler.
   */
  asker?: Hand;
  /** The chore's receipt mark the vessel's door built (`ChoreReceiptMark`); the island books it with the act and the
   *  dispatcher stamps it into the durable outcome. Absent for a read, a refusal, or an ask no door read. */
  chore?: ChoreReceiptMark;
  targets?: string[];
  batchMode?: string;
  requestId?: string;
  fromUri?: string;
  listenable?: string;
  /** The content id of the EFFECT this verb would produce (D1, P2.5 iter 4) — see
   *  `Verb.effectKey` in verb-tiddler.ts for the dedup contract. Absent = no dedup. */
  effectKey?: string;
}

/**
 * Vessel → island: WITHDRAW one HELD ask (a watch, a waiting events read) whose caller left: its socket closed while the ask
 * held, or a session of its face cancelled it. The seat sends it for held asks alone (`heldAsk` in the node's uds-channel), never
 * for a write. The island removes the ask's volatile invocation where it still stands, and the dispatcher aborts the handler's
 * signal, so the held handler stops.
 */
export interface DaemonMsg_WithdrawVerb {
  type: "daemon:withdraw-verb";
  requestId: string;
  /** The wiki moves and the caller stays: the held ask answers where it stood, and its door asks again. */
  moves?: true;
}

export function mkDaemonWithdrawVerb(requestId: string, moves?: true): DaemonMsg_WithdrawVerb {
  return { type: "daemon:withdraw-verb", requestId, ...(moves ? { moves } : {}) };
}

/**
 * Vessel → island: FEED one captured turn to the daemon's idempotent telemetry capture cap.
 * The cap (hasCapture) claims this signal type and enqueues (turnText, sourceFile) into the nalu
 * (accumulate IN → WAL → flush via `mine --source ndjson`). Distinct from daemon:place-verb (which
 * the DISPATCH cap claims for VerbDispatcher verbs) — caps are independent, so a separate signal.
 */
export interface DaemonMsg_TelemetryPlaceVerb {
  type: "telemetry:place-verb";
  turnText: string;
  sourceFile: string;
  /**
   * The branch-frontier — the head turn-uuid(s) the producer (cli) derived from the transcript's
   * parentUuid turn-DAG (branchContextForTurn). Absent on a non-forked turn (the common case),
   * so the handle stays exactly `run`. Carried as flat uuid strings; the capture cap rebuilds the
   * {@link BranchContext} and hands it to the engine's annotate pass (the fork-cut).
   */
  frontier?: readonly string[];
  /**
   * The USER turn's uuid — the PROVENANCE key the node AST split lifts into the .structurepalace, so a
   * later rewind (kapae) can set-aside exactly this turn's recurrence tally. Absent ⇒ no key (the
   * turn's AST is stored, but not kapae-addressable). Stripped from the content drawer.
   */
  turnKey?: string;
  /**
   * The producer's stable per-source ordinal (the exchange index within the transcript) — the
   * ndjson `chunk_index` half of the deterministic drawer id (`sha256(source_file)_chunk`), so
   * the verb leg and the daemon-down direct-mine fallback converge on ONE drawer per turn.
   * Absent ⇒ the engine derives a stable ordinal from the turnKey / content hash.
   */
  chunkIndex?: number;
}

/**
 * Vessel → island: REWIND (kapae) one turn's .structurepalace tally — the convergence twin of the KG
 * valid-close + the Measure salience down-weight. Fire-and-forget (symmetric with telemetry
 * capture): the daemon owns the warm .structurepalace serve holder (a flock-singleton the CLI cannot
 * re-open), so the producer routes the rewind here. The capture cap (hasCapture) holds the engine
 * that holds the holder; it set-asides the turn's tally AND down-weights the turn's content drawers.
 */
export interface DaemonMsg_StructurepalaceKapae {
  type: "structurepalace:kapae";
  /** The USER turn's uuid to rewind (matched against the .structurepalace provenance turn_key). */
  turnKey: string;
  /** Optional rewind timestamp (the tombstone `valid_to`); defaults to now in the holder. */
  ended?: string;
}

export function mkDaemonPlaceVerb(opts: {
  origin: PlaceOrigin;
  verb: string;
  args: Record<string, unknown>;
  requestedBy: string;
  face?: string;
  worn?: DaemonMsg_PlaceVerb["worn"];
  asker?: Hand;
  chore?: ChoreReceiptMark;
  targets?: string[];
  batchMode?: string;
  requestId?: string;
  fromUri?: string;
  listenable?: string;
  effectKey?: string;
}): DaemonMsg_PlaceVerb {
  const msg: DaemonMsg_PlaceVerb = {
    type: "daemon:place-verb",
    origin: opts.origin,
    verb: opts.verb,
    args: opts.args,
    requestedBy: opts.requestedBy,
  };
  if (opts.targets?.length)  msg.targets    = opts.targets;
  if (opts.batchMode)        msg.batchMode  = opts.batchMode;
  if (opts.requestId)        msg.requestId  = opts.requestId;
  if (opts.fromUri)          msg.fromUri    = opts.fromUri;
  if (opts.listenable)       msg.listenable = opts.listenable;
  if (opts.effectKey)        msg.effectKey  = opts.effectKey;
  if (opts.face)             msg.face       = opts.face;
  if (opts.worn)             msg.worn       = opts.worn;
  if (opts.asker)            msg.asker      = opts.asker;
  if (opts.chore)            msg.chore      = opts.chore;
  return msg;
}

export function mkTelemetryPlaceVerb(opts: {
  turnText: string;
  sourceFile: string;
  frontier?: readonly string[];
  turnKey?: string;
  chunkIndex?: number;
}): DaemonMsg_TelemetryPlaceVerb {
  return {
    type: "telemetry:place-verb",
    turnText: opts.turnText,
    sourceFile: opts.sourceFile,
    ...(opts.frontier && opts.frontier.length ? { frontier: [...opts.frontier] } : {}),
    ...(opts.turnKey ? { turnKey: opts.turnKey } : {}),
    ...(opts.chunkIndex !== undefined ? { chunkIndex: opts.chunkIndex } : {}),
  };
}

export function mkStructurepalaceKapae(opts: {
  turnKey: string;
  ended?: string;
}): DaemonMsg_StructurepalaceKapae {
  return {
    type: "structurepalace:kapae",
    turnKey: opts.turnKey,
    ...(opts.ended ? { ended: opts.ended } : {}),
  };
}
