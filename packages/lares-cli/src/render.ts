// @heleuma:exempt — thin presentation helper beneath the anchored command
// grammar (bin/lares.ts). Owns no semantic boundary; it only projects a
// command's already-computed result to the reading actor.

/**
 * render — one surface, two actors (meme: lar:///…/mesh/operator-peer #actor-parity).
 *
 * The same command serves a HUMAN at a terminal and an AI AGENT acting
 * programmatically. Output renders by audience, never by forking the command:
 *   - default (a terminal or a pipe) → prose, via the caller's `human()` thunk.
 *   - `json=true`               → a deterministic structured payload on stdout:
 *                              an `ok | error` union carrying the correlatable
 *                              `requestId` (the content-addressed task handle)
 *                              and a `data` map. Errors travel as DATA (one
 *                              parseable object), not a stack trace.
 *
 * Determinism: the payload object literal builds in fixed key order, so the same
 * result emits the same bytes — what an agent relies on.
 */

import { stdout } from "node:process";
import type { ParsedArgs } from "./parse-args.js";
import { floorCure, faceStandsOnDisk } from "./floor-cure.js";
import { larBootstrapPath } from "./env.js";

/**
 * Does the actor want machine output? Only an explicit `json=true` asks for the envelope (the operator, 2026-12-06): the
 * folded, progressively displayed reading answers by default, on a terminal and through a pipe alike; `json=false` stays
 * a working alias of the default. A script that parses an answer names `json=true`.
 */
export function wantsJson(args: ParsedArgs): boolean {
  return args.flags["json"] === true;
}

/**
 * The reads whose answers a script parses, as `<command> <sub>` the way an operator types them. Every verb answers prose by
 * default (the operator, 2026-12-06: the folded reading on a terminal and through a pipe alike), so a caller that parses one of
 * them names `json=true`; `tests/quiet-pipe-parse-sites.test.ts` holds every parse site in the tree to it.
 */
export const PROSE_FIRST_READS: readonly string[] = ["vault status", "vessel read", "wear", "ddate", "vessel roster"];

/**
 * A failure an agent can branch on: a STABLE class `code`, a human `message`,
 * and an optional actionable `hint`. The `code` pairs with the process exit
 * (see `exitFor`), so the machine reads the same verdict two ways. Errors travel
 * as one parseable object on stdout, never a stack trace.
 */
export interface LaresError {
  /** Stable class: usage · not-found · daemon-unreachable · conflict · verb-error · cap-denied · error. */
  readonly code:    string;
  readonly message: string;
  /** One actionable sentence, when the cure is obvious; omitted otherwise (never fabricated). */
  readonly hint?:   string;
  /** THE HOUSE STANDS DARK: no standing house judged this line (its door answers nothing, went silent, or its vessel still wakes).
   *  The one fact a waiting caller reads; a refusal without it speaks for the line itself. `verb-call.ts` `houseDark` decides it. */
  readonly dark?:   true;
}

/**
 * Error class → process exit code, the single source of truth the commands
 * return through `exitFor` so the JSON `error.code` and the exit never drift.
 */
export const EXIT_FOR: Readonly<Record<string, number>> = {
  ok:                  0,
  usage:               2,
  "param-needed":      2,
  // The journal read names no such kind or cursor (engine.status.follows#/refuses).
  "unknown-kind":      2,
  "invalid-since":     2,
  "not-found":         3,
  "daemon-unreachable": 3,
  // The NOT-FOUND family (3): no store this face reaches answers the wiki or bag the act names (engine.record.puts#/refuses).
  "wiki-unreached":    3,
  conflict:            4,
  "verb-error":        4,
  "cap-denied":        5,
  // The cap-denied family (5): the face stands shut, and a hand opens it.
  "face-not-open":     5,
  // NEITHER "nothing answered" (3) NOR "the work faulted" (4) — the socket connected, the daemon took
  // the verb, and the socket went before its answer came back; the act may have run. Its own rank keeps
  // a caller from reading a running act as a failure (4's). `outcome-unknown` is raised from
  // `local-connector.ts`'s `OutcomeUnknown` alone (M3).
  "outcome-unknown":   6,
  // THE SAME EXIT FAMILY (6), outcome-unknown's read-back kin: the wait ended, the receipt read `running`, so the vessel
  // admitted the act and its outcome had not landed. Never a failure (4): a re-run passes the diff gate, a read-back names it.
  "outcome-running":   6,
  // THE SAME EXIT FAMILY AS outcome-unknown (6), BUT A DISTINCT CODE. An `abandoned` receipt names a
  // request THIS vessel arbitrated and refused BEFORE commit — never ran, never will under this id.
  // That is a sharper, more actionable answer than "outcome unknown" ("it may have run"), so it
  // earns its own code (M3′) rather than reusing `verb-error` (which would read as a fault in the act
  // itself — there is none, the act never started) or the bare `outcome-unknown` (which would tell a
  // caller to keep wondering about an id this vessel has already settled).
  "request-abandoned": 6,
  // The CONFLICT family (4): `lares vessel request cancel=true` reached a ledger that already held a fact for the id. The withdrawal
  // changed nothing and the act it met runs on (or already landed); the state the vessel holds rides beside it.
  "cancel-lost":       4,
  // THE SAME EXIT FAMILY (6), outcome-unknown's sharper kin: the vessel that dispatched this request
  // stopped before an outcome landed, so the effect may have landed in part.
  // A caller reused a requestId the vessel holds, but with CHANGED content (`uds-channel`'s
  // `request-id-reused-with-changed-input`). A fresh code (2, the
  // USAGE family) rather than `verb-error`'s 4: the cure is "mint a new id", a USAGE correction,
  // never a fault in the act's own handler.
  "request-id-reused": 2,
  // The USAGE family (2): the bag was DROPped and takes no writes, so the cure is a different
  // request (CREATE a fresh bag), never a fault in the act's own handler.
  "bag-retired":       2,
  // The USAGE family (2): a content verb named no container, or both; the door's message says which to pass.
  "no-container":      2,
  // The USAGE family (2): the vessel stands at the waking floor and holds no face; the cure is the
  // lift the refusal names, never a retry.
  "waking-floor":      2,
  // The cap-denied family (5): the crossing relaxes confinement and wants the kahu quorum.
  "crossing-outward":  5,
  // The cap-denied family (5): the door answered on its `asks` band: a person's hand gives this act (a fresh or seeded
  // oracle throw), and the answer names the line a person runs. Nothing moved.
  "asks-a-hand":       5,
  // The CONFLICT family (4): another holder holds the store this command would open: a standing vessel that
  // answers no socket here, or another command mid-act.
  "store-held":        4,
  // The "nothing answered" family (3): the store door's own budgeted wait named a holder and gave up.
  // outcome-running's kin (6): the write landed in the vessel's memory and its save waits unsealed (`rest` band `owed`,
  // sealed-store#/owed): it rests nowhere yet, and a down before a session seals it loses it. Never a bare ok, never a fault.
  "owed":              6,
  // owed's kin (6): the door answered nothing, so the write rests whole in the body's outbox (outbox.ts) and pours when a hand
  // next reaches the door. Not landed, not lost: a `&&` chain stops here, and the hand reads where it rests.
  "queued":            6,
  // The USAGE family (2): `lares get … form=text` read an answer that carries no text (a pointer's unread body, a card, a
  // has-stack); the cure is the read the refusal names, never a retry of the same one.
  "text-unread":       2,
  error:               1,
};

/** The process exit code for an error class (unknown → 1, generic failure). */
export function exitFor(code: string): number {
  return EXIT_FOR[code] ?? 1;
}

/**
 * Map a channel's own ADDITIVE refusal `reason` (`uds-channel`'s `fail(msg, reason)`)
 * to this CLI's error-code vocabulary, told apart by the reason's own NAME, never by sniffing
 * `errorMessage` prose (the pattern M3/M3′ already closed for every other refusal class here).
 *
 * `EXIT_FOR` holds every code and its exit, so a reason that stands there keeps its own name. Two reasons speak another name
 * at the terminal; any other falls to `verb-error`, its words whole in the message.
 */
export function refusalCode(reason: string): string {
  if (reason === "abandoned") return "request-abandoned";
  if (reason === "request-id-reused-with-changed-input") return "request-id-reused";
  return Object.hasOwn(EXIT_FOR, reason) ? reason : "verb-error";
}

/**
 * REFUSE with a usage reading — through the choke point, like every other refusal.
 *
 * A hand-rolled `usage()` prints prose to stderr and returns a bare code, so under `json=true` — the mode
 * that exists for agents and pipes — its caller receives ZERO parseable bytes and an exit status, while
 * every ORDINARY error on the same door emits `{ok:false,error:{…}}`. This carries the PAYLOAD beside
 * the exit code (`EXIT_FOR.usage`, 2).
 *
 * A human still reads the same prose, line for line. An agent reads the refusal every other error already
 * speaks, so "unknown sub-verb" stops being the one failure it cannot see.
 */
export function refuseUsage(args: ParsedArgs, door: string, lines: readonly string[], detail?: string): number {
  emit(args, {
    ok:    false,
    error: { code: "usage", message: `lares ${door}: ${detail ?? "unknown sub-verb"}` },
    // BOTH HALVES, BOTH READERS. The hand-rolled refusals printed the reason and THEN the menu; routing
    // them through the choke point moved the reason onto the machine channel alone, so a person at a
    // terminal saw what IS valid and never what they typed. A refusal that withholds the cause is a menu.
    human: () => {
      if (detail) console.error(`lares ${door}: ${detail}`);
      for (const line of lines) console.error(line);
    },
  });
  return exitFor("usage");
}

export interface Emission {
  /** The `ok | error` union — the machine-facing verdict. */
  readonly ok:         boolean;
  /** Correlatable handle (requestId / taskContentId) when the result rode a verb. */
  readonly requestId?: string;
  /** Structured result payload for an agent to reason over. */
  readonly data?:      Record<string, unknown>;
  /** Failure when `ok` reads false. A bare string upgrades to `{code:"error",…}`. */
  readonly error?:     string | LaresError;
  /** Human projection — invoked ONLY on the prose path. */
  readonly human:      () => void;
}

/**
 * Project an emission to the reading actor. Renders prose XOR a JSON object; the
 * caller owns the process exit code (commands carry their own code vocabulary).
 */
/**
 * Correct a floor refusal's cure before it renders, wherever the daemon's advice cannot be right.
 *
 * ONE CHOKE POINT, ONE NARROW CORRECTION. Every error surfaces through `emit`, and the daemon's
 * waking-floor counsel — "light a face" — is wrong for the operator who already has three. Only that
 * refusal is touched, and only when a face actually stands on disk; everything else keeps the
 * daemon's own words, because a surface that re-worded errors would bury the reading under a guess.
 *
 * The disk is read ONLY when the message matches, so an ordinary error costs nothing.
 */
function withFloorCure(e: Emission): Emission {
  const err = typeof e.error === "string" ? { code: "error", message: e.error } : e.error;
  if (!err?.message) return e;
  // The disk read costs nothing on an ordinary error: `floorCure` returns null on any message that is
  // not the floor, so the probe below runs only for the refusal this correction is about.
  if (floorCure(err.message, { faceOnDisk: true }) === null) return e;
  let cure: string | null = null;
  try { cure = floorCure(err.message, { faceOnDisk: faceStandsOnDisk(larBootstrapPath()) }); }
  catch { return e; }   // a vessel whose bootstrap cannot be read keeps the daemon's own words
  return cure === null ? e : { ...e, error: { ...err, hint: cure } };
}

export function emit(args: ParsedArgs, e0: Emission): void {
  const e = withFloorCure(e0);
  if (!wantsJson(args)) { e.human(); return; }
  const payload: Record<string, unknown> = { ok: e.ok };
  if (e.requestId !== undefined) payload["requestId"] = e.requestId;
  if (e.data      !== undefined) payload["data"]      = e.data;
  if (e.error     !== undefined) payload["error"]     =
    typeof e.error === "string" ? { code: "error", message: e.error } : e.error;
  stdout.write(JSON.stringify(payload) + "\n");
}

/**
 * ONE ANSWER SHAPE for the hand verbs (`lei show|kui|unstring|restring|land`, `rite keep|kukulu`): the one-line JSON envelope
 * rides stdout on a terminal and on a pipe alike, and a terminal also reads one line of prose on stderr (`say`: the verdict in
 * words, the refusal by its message). Only an explicit `json=false` asks the prose route (`e.human`) in place of the envelope.
 */
export function emitAnswer(args: ParsedArgs, e: Emission, say: string): void {
  const asked = { ...args, flags: { ...args.flags, json: args.flags["json"] !== false } };
  emit(asked, e);
  if (asked.flags["json"] === true && stdout.isTTY) console.error(say);
}
