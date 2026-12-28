/**
 * THE DOOR'S OUTCOME HELPERS: what a line asks (a receipt, a cancel, a held ask), how an outcome reads as told (a whole
 * answer, or a verdict whose body left), a visit's withheld body, the input digest a same-id re-ask must match, and the
 * vessel's own wait ending.
 * Heleuma ha: see lararium/mesh/uds-channel-outcome.
 */

import { choreReceiptMarkOf, type ChoreReceiptMark } from "@lararium/mesh/chore-ask";
import { releasedBodyOf, VERB_RESULT_KEY, verbInputDigest } from "@lararium/mesh/verb-tiddler";
import { HERM_EARLY_BARS, hermTakes } from "@lararium/mesh/wiki-recipe";
import { boundOutcomeOutput, type PlaceInHerm } from "@lararium/tw5";
import type { CallTouches } from "@lararium/mesh/call-touches";
import type { Invocation, UdsEarlyDoor } from "./shapes.js";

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

/** A read-only receipt query — `{op:"receipt", requestId}`. Never reaches `placeVerb`. */
export interface ReceiptQuery { op: "receipt"; requestId: string; }
/** An explicit withdrawal — `{op:"cancel", requestId}`. Where nothing this vessel holds names the id, the ask book marks
 *  it abandoned, so a later dispatch under the SAME id in this life refuses rather than running. Answers what the vessel
 *  holds for the id, as a receipt query would. */
export interface CancelQuery { op: "cancel"; requestId: string; }

export function isReceiptQuery(v: unknown): v is ReceiptQuery {
  return !!v && typeof v === "object" && (v as { op?: unknown }).op === "receipt" && typeof (v as { requestId?: unknown }).requestId === "string";
}
export function isCancelQuery(v: unknown): v is CancelQuery {
  return !!v && typeof v === "object" && (v as { op?: unknown }).op === "cancel" && typeof (v as { requestId?: unknown }).requestId === "string";
}

/** The output of an outcome that answers a VISIT (it carries `visit: true`, keyhive `crossFaceReactor`), or null. */
function visitOutputOf(outcome: Record<string, unknown>): Record<string, unknown> | null {
  const output = ((outcome["results"] as Record<string, unknown> | undefined)?.["summary"] as Record<string, unknown> | undefined)?.["output"];
  return output !== null && typeof output === "object" && (output as Record<string, unknown>)["visit"] === true ? output as Record<string, unknown> : null;
}
export const isVisitOutcome = (outcome: Record<string, unknown>): boolean => visitOutputOf(outcome) !== null;
/** The face a visit read, as its answer names it, or null where the outcome answers no visit. */
export function visitedFaceOf(outcome: Record<string, unknown>): number | null {
  const face = visitOutputOf(outcome)?.["face"];
  return typeof face === "number" ? face : null;
}

/**
 * A VISIT'S BODY ANSWERS ITS CALLER ONCE, through the target's actor (`VisitTicket.deliver`). Every later retrieval (a receipt, a
 * re-ask under the same id, a session receipt, the floor's readbacks) reads the outcome through here, which keeps the status and
 * withholds the body: the visited face's records never answer a read its actor did not deliver.
 */
export function withheldVisit<O extends Record<string, unknown>>(outcome: O): O {
  if (!isVisitOutcome(outcome)) return outcome;
  const { results: _body, ...rest } = outcome;
  return { ...rest, results: { summary: { ok: true, output: { visit: { withheld: true } } } }, visit: { withheld: true } } as unknown as O;
}

/** A chore mark read off an outcome's `chore` field (its JSON), or null where absent or malformed. */
export function choreMarkField(raw: unknown): ChoreReceiptMark | null {
  if (typeof raw !== "string" || raw.length === 0) return null;
  try { return choreReceiptMarkOf(JSON.parse(raw)); } catch { return null; }
}

/** The invocation's own content — what an honest reused id must match to re-read instead of re-run. The worker's own
 *  formula ({@link verbInputDigest}, mesh), so a reuse compares against EXACTLY the digest the dispatcher stamps onto
 *  the outcome, never a second, locally invented hash that could drift from it. */
export function inputDigestOf(inv: Pick<Invocation, "verb" | "args" | "face" | "effectKey">): Promise<string> {
  return verbInputDigest({
    verb: inv.verb, args: inv.args ?? {}, face: inv.face,
    ...(inv.effectKey !== undefined && { effectKey: inv.effectKey }),
  });
}

/**
 * One outcome record as the door tells it. A record that carries `results` answers whole. A verdict alone answers its
 * status, refusal and error, and names what became of the body: a visit's stays withheld, and any other reads
 * `body: { released, sha256, bytes, cure }`, with no `touched`, so the seat reads its rest untracked (owed), never ok.
 */
export function toldOutcome(fields: Readonly<Record<string, unknown>>, requestId: string): Record<string, unknown> {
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
    // A terminal outcome's own machine-readable reason (`concludeVerb({refusal})`), told back in the SAME additive shape
    // the socket's own direct refusals use, never as a second, differently-shaped field.
    ...(typeof fields["refusal"] === "string" ? { refusal: { reason: fields["refusal"] } } : {}),
    // T4-5: the chore's receipt mark rests in the outcome; a malformed one reads as none.
    ...(() => { const mark = choreMarkField(fields["chore"]); return mark ? { chore: mark } : {}; })(),
    // The effect index's copy (`concludeVerb({effectOf})`) names the PRIOR requestId whose effect this outcome answers,
    // so every reader can tell a dedup answer from a verb this attempt actually ran.
    ...(typeof fields["effect-of"] === "string" ? { effectOf: fields["effect-of"] } : {}),
    // THE CALL'S OWN CHANGES on the island (`call-touches`): the seat reads them for the owed band and strips them.
    ...(typeof fields["touched"] === "string" ? { touched: fields["touched"] } : {}),
  };
}

/** What a reused id that carries another input hears: nothing ran under this ask, and the cure reads a fresh id. */
export function reusedWithChangedInput(requestId: string): string {
  return `request ${requestId} was already used with different arguments — mint a fresh request id`;
}

/** The spellings a `call` names the watch by: its verb word, its address in either spelling. */
const HELD_CALL_WORDS: ReadonlySet<string> = new Set(["watch", "lar:///engine.filter.watches", "engine.filter.watches", "lar:///engine.filter.watches"]);

/** The spellings a `call` names the journal read by; it holds only where its params ask `wait`. */
const JOURNAL_CALL_WORDS: ReadonlySet<string> = new Set(["events", "lar:///engine.status.follows", "engine.status.follows"]);

/**
 * TRUE FOR AN ASK THAT HOLDS (a watch, a waiting events read, the floor settle door), whose caller leaving withdraws it. A `call` holds where it names
 * the watch (its word, its address, or a `~lares` sigil whose `act=` names either); `events` holds where it asks `wait`. Every other ask
 * (every write) answers false, so a hang-up never aborts its signal.
 */
export function heldAsk(verb: string, args: Readonly<Record<string, unknown>> | undefined): boolean {
  const a = args ?? {};
  if (verb === "filter-watch") return true;
  if (verb === "floor-settle") return true;
  if (verb === "events") return a["wait"] === true;
  if (verb !== "call") return false;
  const word = typeof a["verb"] === "string" ? a["verb"].trim() : "";
  if (HELD_CALL_WORDS.has(word)) return true;
  if (JOURNAL_CALL_WORDS.has(word)) return String(fieldsOf(a["params"])?.["wait"]) === "true";
  const sigil = typeof a["sigil"] === "string" ? a["sigil"] : word.startsWith("<<") ? word : "";
  const act = /^<<~\s*lares\s(?:[^>]*\s)?act=(?:`+|"+|'|\[\[)([^`"'\]]+)/.exec(sigil.trim());
  return act !== null && HELD_CALL_WORDS.has(act[1]!.trim());
}

const fieldsOf = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;

/**
 * THE HERM'S EARLY DOOR (lar:///front.asks-the.herm-first): a one-shot `get` of a herm page or a filter there, naming no face, runs in the herm's
 * island before any daemon stands. A refusal, a miss, or a filter that finds nothing answers null: the daemon answers that ask, since layers may still arrive.
 * `standing` names a house with its key shut (`vessel-locked`, `place-faceless`): it reads out the whole shared herm, and the answer carries that word.
 */
export function hermDoor(place: PlaceInHerm, standing?: string): UdsEarlyDoor {
  return (parsed) => {
    const frame = fieldsOf(parsed), args = fieldsOf(frame?.["args"]), params = fieldsOf(args?.["params"]);
    if (!frame || !args || !params || frame["op"] !== undefined || frame["verb"] !== "call" || args["sigil"] !== undefined) return null;
    const { requestId, requestedBy } = frame;
    if (typeof requestId !== "string" || typeof requestedBy !== "string" || frame["effectKey"] !== undefined) return null;
    if ([frame, args].some((at) => HERM_EARLY_BARS.some((word) => at[word] !== undefined)) || !hermTakes(args["verb"], params)) return null;
    return place({ verb: "call", args, requestedBy }).then((output) => output["miss"] !== undefined || output["total"] === 0 ? null : toldOutcome({
      status: "done",
      results: JSON.stringify({ [VERB_RESULT_KEY]: { ok: true, output: boundOutcomeOutput(standing === undefined ? output : { ...output, standing }) } }),
    }, requestId));
  };
}
