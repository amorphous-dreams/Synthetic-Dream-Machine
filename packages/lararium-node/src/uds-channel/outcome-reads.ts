/**
 * THE DOOR'S OUTCOME READS: where an answer stands and how a wait hears it land.
 *
 * Two places hold what a verb concluded, both in memory. The vessel's ANSWER RING (`answer-home` `answerRingOf`) holds the
 * whole outcome; the island hands each across as it concludes. The ANSWER STORE holds the VERDICT ROW a write leaves
 * (`verb-tiddler` `verdictRowOf`): status, digest, refusal and the measure of the body, never the body. A read leaves no
 * row. Every read here takes the ring first and the row second, so a body answers while the ring holds it and its verdict
 * answers after it left.
 * Heleuma ha: see lararium/mesh/uds-channel-outcome-reads.
 */

import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { AnswerRing } from "@lararium/mesh/answer-home";
import { OUTCOME_URI_PREFIX } from "@lararium/mesh/verb-tiddler";
// The adaptive-timeout SERVO (fail on a GRADIENT, never a cliff): a per-verb wait that GROWS with the observed durations
// and clamps FLOOR..CEIL, so a long-but-honest verb is never false-killed the way a fixed cliff killed them.
import { toldOutcome, withheldVisit } from "./outcome.js";

export interface OutcomeReads {
  /** The whole answer the ring holds for `requestId`, or null once it left. */
  heldFieldsOf(requestId: string): Record<string, unknown> | null;
  /** The verdict row the answer store holds for `requestId`, or null (a read, or an id no write named). */
  rowFieldsOf(requestId: string): Promise<Record<string, unknown> | null>;
  /** The ring, then the row, as the door tells it; null where neither stands. */
  readOutcomeFor(requestId: string): Promise<Record<string, unknown> | null>;
  /** An outcome read back on any road but the live answer: a visit's body withheld (`withheldVisit`). */
  retrievedOutcome(requestId: string): Promise<Record<string, unknown> | null>;
  /** Mark an id this seat dispatches: its whole answer still rides toward the ring, so a wait holds for it. */
  owe(requestId: string): void;
  /**
   * Await the outcome for `requestId` — NEVER places a verb. `needsRow` names a write: its answer leaves only once its
   * verdict row stands too, so the answer never outruns the verdict a receipt reads. The wait ends on the outcome.
   */
  awaitOutcome(requestId: string, needsRow?: boolean): Promise<Record<string, unknown>>;
  /** Hear each answer the ring takes. Answers the unsubscribe. */
  onAnswer(fn: (requestId: string) => void): () => void;
  /** Stop hearing the ring. */
  close(): void;
}

export function makeOutcomeReads(a: {
  readonly composite: CompositeStore;
  readonly ring: AnswerRing;
}): OutcomeReads {
  const { composite, ring } = a;
  const rowFieldsOf = async (requestId: string): Promise<Record<string, unknown> | null> => {
    const event = await composite.get(`${OUTCOME_URI_PREFIX}${requestId}`);
    if (!event || event.meta?.deleted) return null;
    const fields = event.tiddler as Record<string, unknown>;
    return fields["status"] === "done" || fields["status"] === "error" ? fields : null;
  };
  const heldFieldsOf = (requestId: string): Record<string, unknown> | null => {
    const fields = ring.get(requestId)?.tiddler as Record<string, unknown> | undefined;
    return fields && (fields["status"] === "done" || fields["status"] === "error") ? fields : null;
  };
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
  /** Hear a change that may land `requestId`: the answer store's row, and the ring. */
  const hear = (requestId: string, check: () => void): (() => void) => {
    const unsubscribeStore = composite.subscribe((change) => { if (change.title === `${OUTCOME_URI_PREFIX}${requestId}`) check(); });
    const unsubscribeRing = ring.subscribe((answered) => { if (answered === requestId) check(); });
    return () => { unsubscribeStore(); unsubscribeRing(); };
  };
  const awaitOutcome = (requestId: string, needsRow = false): Promise<Record<string, unknown>> =>
    new Promise<Record<string, unknown>>((resolve) => {
      let settled = false;
      const check = (): void => {
        void settledOutcomeFor(requestId, needsRow).then((r) => {
          if (r && !settled) { settled = true; unhear(); resolve(r); }
        }, () => { /* a read that faults answers nothing; the next change reads again */ });
      };
      // The wait ends on the outcome's landing; a caller that leaves withdraws its ask (`withdrawOnHangUp`).
      const unhear = hear(requestId, check);
      check(); // the outcome may already stand (a same-id re-ask)
    });
  return {
    heldFieldsOf,
    rowFieldsOf,
    readOutcomeFor,
    retrievedOutcome: async (requestId) => {
      const outcome = await readOutcomeFor(requestId);
      return outcome === null ? null : withheldVisit(outcome);
    },
    owe: (requestId) => { answerOwed.add(requestId); },
    awaitOutcome,
    onAnswer: (fn) => ring.subscribe((requestId) => fn(requestId)),
    close: () => { unsubAnswers(); },
  };
}
