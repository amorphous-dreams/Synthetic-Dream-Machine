/**
 * verb-call — the one entry point every CLI command uses to run a verb against the
 * daemon. One transport: the pono sock.
 *
 * The CLI and the daemon share a machine, so they share a socket. A verb-summons
 * rides one capability-bearing line into the rendezvous socket; the outcome line
 * rides back. The socket's 0600 owner-only perms gate PRESENCE; the requestedBy
 * did rides the invocation for the daemon's verify-then-delegate (authority); the
 * daemon's warm replica records the durable CRDT outcome (record). Transport,
 * authority, and record stay decoupled — see
 * lar:///ha.ka.ba/lararium/api/lares-lararium-binding.
 *
 * No leaf Repo, no WS sync-on-connect, no in-memory replica. A CLI process that
 * stood its own Automerge replica to reach a daemon holding the canonical one paid
 * a sync handshake to learn what sat one socket away. The daemon owns the replica;
 * the CLI stays a thin mouth. A genuine remote peer speaks WS to the daemon's own
 * relay — never through this surface.
 */

import { sayingWhatOpens } from "./breath-while-waiting.js";
import { invokeLocal, udsSocketPresent, udsSocketPath, UdsUnreachable, OutcomeUnknown, queryReceipt, receiptResult } from "./local-connector.js";
import { HouseStandsDown } from "./env.js";
import { VESSEL_RISING, type SubmitResult, type SubmitOptions } from "./verb-result.js";
import { openLocalSession, SessionRefused } from "./session-connector.js";
import { faceWho, handleWho } from "@lararium/mesh/face-who";

export interface RunVerbOptions extends SubmitOptions {
  readonly dataDir?: string;
}

/** No daemon holds the socket — the operator must `lares vessel stand foreground=true`. */
export class DaemonUnreachable extends Error {
  constructor(socketPath: string) {
    super(`no lares daemon at ${socketPath} — start one with \`lares vessel stand foreground=true\``);
    this.name = "DaemonUnreachable";
  }
}

/**
 * A `runVerb` catch, told apart by FAULT TYPE, never by sniffing the error's message (M3).
 *
 *   outcome-unknown   — the socket went after the line left, and no receipt read back an outcome
 *                        (`OutcomeUnknown`). The daemon took the verb; it may have already run. NEVER told as
 *                        "start the daemon" (nothing is absent) or as a plain verb failure
 *                        (nothing is known to have faulted).
 *   daemon-unreachable — no daemon answered at all (`DaemonUnreachable` / a stale-socket refusal).
 *   verb-error         — anything else — a genuine thrown fault from the transport itself (a verb's
 *                        OWN failure rides back as a resolved `SubmitResult`, not a throw, so this
 *                        branch is reserved for transport-level faults a caller did not already
 *                        handle via `result.status === "error"`).
 * */
export interface VerbFailure {
  readonly code:    "outcome-unknown" | "outcome-running" | "daemon-unreachable" | "verb-error";
  readonly message: string;
  readonly requestId?: string;
  readonly hint?: string;
  /** No standing house judged the line ({@link houseDark}). */
  readonly dark?: true;
}

/**
 * THE ONE READING OF A DARK HOUSE, by the fault's own type: no daemon holds the socket, the socket went before its answer, or the
 * root shares a door whose house stands down. The envelope carries it as `error.dark`, so no caller keeps a list of codes or words.
 */
export const houseDark = (err: unknown): boolean =>
  err instanceof DaemonUnreachable || err instanceof UdsUnreachable || err instanceof OutcomeUnknown || err instanceof HouseStandsDown;

/**
 * The operator-facing CURE for a refusal CODE (post `refusalCode`), named ONCE so a caller
 * reads the identical hint whichever door answers the refusal — the LIVE refusal riding straight
 * back on the socket (`result.refusal`, the connection never dropped) and the SAME refusal found
 * only AFTER a lost connection (`OutcomeUnknown` → a read-back's `ReceiptAnswer.state`) take their
 * hint text from one hand, so a change-id'd caller hitting the live door reads the hint too (K2, P2.5
 * iteration 7) — `act.ts`'s two refusal sites both call this and carry no copy of their own.
 *
 *   request-abandoned  — this vessel already refused the request before dispatch; it never ran.
 *                         Reusing `change-id=` keeps a re-run a RETRY of the same change rather
 *                         than minting a new one.
 *
 * Any other code (cap-denied, conflict, verb-error, …) carries no standing cure, so this answers
 * `undefined` — a caller folds that into "no hint" exactly as `VerbFailure.hint` already does.
 */
export function refusalHint(code: string, changeId: string | undefined): string | undefined {
  // A verb that carries no effect key (a read) passes no change id: its cure names
  // a plain re-run, since there is nothing it could land twice.
  switch (code) {
    case "request-abandoned":
      if (changeId === undefined) return "this vessel already refused this request before dispatch — it never ran. Re-run to try again.";
      return `this vessel already refused this request before dispatch — it never ran. Re-run with \`change-id=${changeId}\`: if this attempt landed, the effect index answers it without running twice; a re-run WITHOUT it is a NEW change.`;
    case "bag-retired":
      return "the bag was DROPped and takes no writes; `lares lar:///carriage.bag.creates bag=<bag>` stands a fresh one.";
    default:
      return undefined;
  }
}

export function verbFailure(err: unknown): VerbFailure {
  // A WAVE'S LOST ANSWER THAT READ ITS RECEIPT BACK (`WaveOutcomeUnknown`, duck-read so this door imports no ingest machinery).
  const read = err instanceof OutcomeUnknown ? (err as OutcomeUnknown & { receiptState?: unknown; detail?: unknown }) : null;
  if (read && read.receiptState === "running") {
    return {
      code: "outcome-running", requestId: read.requestId,
      message: typeof read.detail === "string"
        ? `request ${read.requestId} reads ${read.detail}`
        : `the vessel holds request ${read.requestId} running: it admitted the wave before the socket went, and its outcome had not landed yet`,
      hint: `read it with \`lares vessel request ${read.requestId}\`; a re-run passes the diff gate and carries only what did not land.`,
    };
  }
  if (read && read.receiptState === "unknown") {
    return {
      code: "outcome-unknown", requestId: read.requestId,
      message: `${read.message}${typeof read.detail === "string" ? ` (${read.detail})` : ""}`,
      hint: `the outcome of request ${read.requestId} stays unknown; read it later with \`lares vessel request ${read.requestId}\` before running it again.`,
    };
  }
  if (err instanceof OutcomeUnknown) {
    return {
      code: "outcome-unknown", message: err.message, requestId: err.requestId, dark: true,
      hint: `this request was sent and no answer came back; it may have already run. ${err.face === undefined ? `Check request ${err.requestId} with \`lares vessel request ${err.requestId}\`` : `Read its receipt under request ${err.requestId} on a session of ${handleWho(err.face)}`} before running it again.`,
    };
  }
  if (err instanceof DaemonUnreachable) {
    return { code: "daemon-unreachable", message: err.message, dark: true, hint: "Start the daemon with `lares vessel stand foreground=true` and try again." };
  }
  // The house comes back by itself, as its own words say: no hint sends this root to start one.
  if (houseDark(err)) return { code: "daemon-unreachable", message: (err as Error).message, dark: true };
  return { code: "verb-error", message: err instanceof Error ? err.message : String(err) };
}

/**
 * ONE KEY NAMES ONE INVOCATION, SENT ONCE (yin-collapse): the call holds until its answer, and a socket that goes after
 * the line left throws `OutcomeUnknown`. The door then reads the receipt under the same request id ONCE (`readBack`),
 * which dispatches nothing: a `done`/`error` answers as the call's own result, and anything else leaves the first
 * `OutcomeUnknown` standing. No uncertain act rides a second dispatch.
 */
async function carryKey(
  send: () => Promise<SubmitResult>,
  readBack: (requestId: string) => Promise<SubmitResult | undefined>,
): Promise<SubmitResult> {
  try { return await send(); }
  catch (first) {
    if (!(first instanceof OutcomeUnknown)) throw first;
    const read = await readBack(first.requestId).catch(() => undefined);
    if (read !== undefined) return read;
    throw first;
  }
}

/** A vessel between two compositions ({@link VESSEL_RISING}): no face stands shut, and the call asks again. */
const composingAnswer = (): SubmitResult =>
  ({ status: "error", requestId: "", errorMessage: "vessel-composing: the vessel recomposes, and nothing ran; run it again", refusal: { reason: "vessel-composing" } });

/**
 * EACH HAT REACHED BY NAME: run `verb` as face `face` (`h<N>`) on a session of that face, the face the store door's
 * `face=N` names. The session books the face's own signer, so whatever the verb seals, it seals under that face's own
 * chain; the island answers on that face's lane alone. A face the vessel opens no session of (locked, shut, never lit, or
 * outside the vessel) answers `face-not-open`, naming the vessel's own reason, and nothing runs. The answer reads as the
 * one-shot's does.
 */
export async function runVerbAsFace(
  verb: string, args: Record<string, unknown>, face: number, opts: RunVerbOptions = {},
): Promise<SubmitResult> {
  if (!udsSocketPresent(opts.dataDir)) throw new DaemonUnreachable(udsSocketPath(opts.dataDir));
  let session: Awaited<ReturnType<typeof openLocalSession>>;
  try { session = await openLocalSession({ faceRef: `h${face}`, hand: "cli", ...(opts.dataDir !== undefined ? { dataDir: opts.dataDir } : {}) }); }
  catch (e) {
    if (e instanceof UdsUnreachable) throw new DaemonUnreachable(udsSocketPath(opts.dataDir));
    if (e instanceof SessionRefused) {
      if (VESSEL_RISING.has(e.refusal)) return composingAnswer();
      return { status: "error", requestId: "", errorMessage: `face-not-open: ${faceWho(face)} stands shut on this vessel (${e.refusal}); nothing ran`, refusal: { reason: "face-not-open" } };
    }
    throw e;
  }
  try {
    // The vessel scopes the receipt to the face, and a session whose socket went reads none: the face's
    // `OutcomeUnknown` names the read-back on a fresh session of that face.
    const { kind: _kind, ...rest } = await sayingWhatOpens(() => session.call(verb, args, {
      ...(opts.requestId !== undefined ? { requestId: opts.requestId } : {}),
      ...(opts.effectKey !== undefined ? { effectKey: opts.effectKey } : {}),
    }));
    return rest as unknown as SubmitResult;
  } catch (e) {
    if (e instanceof UdsUnreachable) throw new DaemonUnreachable(udsSocketPath(opts.dataDir));
    if (e instanceof SessionRefused && VESSEL_RISING.has(e.refusal)) return composingAnswer();
    if (e instanceof SessionRefused) return { status: "error", requestId: "", errorMessage: `face-not-open: ${faceWho(face)} refused this act (${e.refusal}); nothing ran`, refusal: { reason: "face-not-open" } };
    throw e;
  } finally {
    await session.close().catch(() => { /* the socket already went */ });
  }
}

export async function runVerb(
  verb:        string,
  args:        Record<string, unknown>,
  requestedBy: string,
  opts:        RunVerbOptions = {},
): Promise<SubmitResult> {
  if (!udsSocketPresent(opts.dataDir)) throw new DaemonUnreachable(udsSocketPath(opts.dataDir));
  try {
    // The call holds on the vessel's answer, a hang-up or the caller's own signal.
    return await carryKey(
      () => sayingWhatOpens(() => invokeLocal(verb, args, requestedBy, opts)),
      async (requestId) => receiptResult(await queryReceipt(requestId, opts.dataDir !== undefined ? { dataDir: opts.dataDir } : {})),
    );
  } catch (e) {
    // A real verb error surfaces as itself; only an absent/stale socket becomes
    // the "start the daemon" counsel.
    if (e instanceof UdsUnreachable) throw new DaemonUnreachable(udsSocketPath(opts.dataDir));
    throw e;
  }
}
