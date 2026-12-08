/**
 * sealed-act-door — THE ONE DOOR a command takes to an act over the vessel's sealed rows.
 *
 * A vessel's private rows rest sealed under its vessel key, and ONE key session opens them. A standing vessel
 * holds that session after `lares vault unlock`, so a command that reads a roster, a pet-name, a handle-book or
 * an admission asks the vessel: one `act` frame on the owner-only socket, answered by the vessel's custody door
 * (`custody-frames` in the node package), and no second prompt. With no vessel standing the act refuses by name:
 * no command opens the vessel key in its own process.
 *
 * ── WHY NEVER A STORE VERB ──────────────────────────────────────────────────────────────────────
 * A store verb's output rests in the daemon's document in the clear, and the digest of its arguments rests in a
 * receipt. An act's arguments and its answer ride the custody frame alone: no receipt, no outcome, no log line
 * carries either. This module logs nothing it sends or receives.
 *
 * ── AN ACT THAT ACTS AS A FACE ──────────────────────────────────────────────────────────────────
 * The acts that sign, read or write as one face (`SESSION_ACTS`: its key or root, its handle book, its own plane),
 * named by `face` or `handleIndex`, so on a running vessel each rides a session of that face (`session:act`): the
 * vessel binds the session's face to the act, and the receipt it leaves names the act and the face alone, never an
 * argument or the answer.
 *
 * ── WHAT A VESSEL'S ANSWER MEANS ────────────────────────────────────────────────────────────────
 *   · an `act` answer with a `result`       the act ran inside the vessel; the result returns to the caller.
 *   · an `act` answer with a refusal        the act's refusal under its own class: `CustodyLocked` (the vessel
 *                                           stands locked), `CustodyRecordUnavailable`, `SealedActRefused`, or a
 *                                           plain error.
 *   · any other answer, or none             no vessel's custody door stands at the socket: `CustodyLocked`, naming
 *                                           the stand and the unlock.
 */
import {
  CustodyLocked, CustodyRecordUnavailable, SealedActRefused, SESSION_ACTS,
  type SealedActName, type SealedActRefusalReason,
} from "@lararium/node";
import { sendCustodyFrame } from "./custody-door.js";
import { openLocalSession, SessionRefused, type LocalSession } from "./session-connector.js";
import { UdsUnreachable, udsAlive } from "./local-connector.js";

const ACT_REASONS: ReadonlySet<string> = new Set(["unknown-act", "bad-args", "act-refused"]);

/** The refusal a vessel answered, rebuilt under the class the act threw inside it. */
function refusalOf(answer: Readonly<Record<string, unknown>>): Error {
  const refusal = (answer["refusal"] ?? {}) as { reason?: unknown; home?: unknown; file?: unknown; reading?: unknown };
  const message = typeof answer["errorMessage"] === "string" ? answer["errorMessage"] : "the vessel refused the act";
  const reason = typeof refusal.reason === "string" ? refusal.reason : "";
  if (reason === "custody-locked") return new CustodyLocked();
  if (reason === "row-unavailable" && (refusal.home === "identity" || refusal.home === "storage" || refusal.home === "seal")
      && typeof refusal.file === "string" && typeof refusal.reading === "string") {
    return new CustodyRecordUnavailable(refusal.home, refusal.file, refusal.reading);
  }
  if (ACT_REASONS.has(reason)) return new SealedActRefused(reason as SealedActRefusalReason, message);
  return new Error(message);
}

/**
 * AN ACT THAT ACTS AS A FACE RIDES A SESSION of that face (`SESSION_ACTS`): the face the act names, else the one the vessel
 * resolves (`face.resolve`, which stays at the custody door). Answers the vessel's answer, or null where no vessel stands.
 */
async function actInSession(act: SealedActName, args: Readonly<Record<string, unknown>>): Promise<Record<string, unknown> | null> {
  if (!(await udsAlive())) return null;
  // An act names its face by `face` or by `handleIndex`; naming none, it acts as the face the vessel resolves.
  const named = typeof args["handleIndex"] === "number" ? args["handleIndex"] : args["face"];
  const face = typeof named === "number" ? named : (await sealedAct<{ face: number }>("face.resolve", {})).face;
  let session: LocalSession;
  try { session = await openLocalSession({ faceRef: `h${face}`, hand: "cli" }); }
  catch (e) {
    if (e instanceof UdsUnreachable) return null;
    if (e instanceof SessionRefused) throw new SealedActRefused("act-refused", e.message);
    throw e;
  }
  try { return (await session.act(act, typeof args["handleIndex"] === "number" ? args : { ...args, face })).answer; }
  catch (e) {
    if (e instanceof SessionRefused) throw new SealedActRefused("act-refused", e.message);
    throw e;
  } finally { await session.close().catch(() => { /* the socket already went */ }); }
}

/** Run one act of the sealed-act table inside the standing vessel; a refusal throws under its own class. */
export async function sealedActVia(act: SealedActName, args: Readonly<Record<string, unknown>> = {}): Promise<{ readonly result: Record<string, unknown>; readonly via: "vessel" }> {
  const answer = SESSION_ACTS.has(act) ? await actInSession(act, args) : await sendCustodyFrame({ op: "act", act, args });
  if (answer === null || answer["op"] !== "act") {
    throw new CustodyLocked("no vessel answers at this store's custody door: stand the vessel and unlock it (`lares vessel stand`, then `lares vault unlock`)");
  }
  if (answer["status"] === "error") throw refusalOf(answer);
  const result = answer["result"];
  if (!result || typeof result !== "object" || Array.isArray(result)) throw new Error(`the vessel answered the act "${act}" with no result`);
  return { result: result as Record<string, unknown>, via: "vessel" };
}

/** Run one act of the sealed-act table and answer its result, typed by the caller. */
export async function sealedAct<T = Record<string, unknown>>(act: SealedActName, args: Readonly<Record<string, unknown>> = {}): Promise<T> {
  return (await sealedActVia(act, args)).result as T;
}
