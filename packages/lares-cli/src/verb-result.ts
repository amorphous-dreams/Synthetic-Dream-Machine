/**
 * verb-result — the transport-neutral vocabulary of a verb invocation.
 *
 * A verb-summons and its outcome belong to no transport. The CLI speaks one — the
 * daemon's sock — and a command reads an outcome here without reaching for the
 * invoker at all.
 *
 * See lar:///ha.ka.ba/lararium/api/lares-lararium-binding — transport, authority,
 * and record decouple; this module holds the record's surface.
 */

import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { VESSEL_RISING } from "./house-reading.js";

export interface SubmitOptions {
  /**
   * Content-addressed request id (V1). For an idempotent/declarative verb the
   * caller passes `taskContentId({subject, command, args, nonce:""})` so a
   * re-issued identical change collapses to the same id — the dispatcher's
   * outcome-keyed dedup then gives exactly-once EFFECT. Omit → fresh `newRequestId()`.
   */
  readonly requestId?: string;
  /**
   * The effect this attempt would produce (D1, P2.5 iter 4 commit 4) — a CONTENT-ADDRESSED
   * key, distinct from `requestId`. A caller that mints a FRESH `requestId` per attempt (so a
   * retry after an abandoned/unknown outcome can actually run, never reusing an id the vessel
   * already settled) still passes the SAME `effectKey` across those attempts, so the daemon's
   * own effect index answers a repeat with the prior `done` outcome instead of running it
   * twice. Rides the wire as an additive field (`local-connector.ts`); absent means no dedup
   * beyond the ordinary requestId-keyed arbitration.
   */
  readonly effectKey?: string;
}

export interface SubmitTargetResult {
  readonly ok:      boolean;
  readonly output?: Record<string, unknown>;
  readonly error?:  string;
}

export interface SubmitResult {
  readonly status:       "done" | "error";
  readonly results?:     Record<string, SubmitTargetResult>;
  readonly errorMessage?: string;
  readonly requestId:    string;
  /**
   * The channel's own ADDITIVE refusal reason — present only when `status` reads "error" AND the
   * refusal came from the door's own arbitration (abandoned, a changed-input reuse) or a handler's
   * named refusal, never from the verb's own handler faulting. An older CLI
   * build that never reads this field still reads the unchanged `errorMessage` prose; this is
   * the machine-readable twin `render.ts`'s `refusalCode` keys exit codes from.
   */
  readonly refusal?: { readonly reason: string };
  /**
   * The PRIOR request id this answer's effect was actually decided under (G1/G2, H7) — present
   * only when the daemon's own effect index answered a repeat attempt with an earlier `done`
   * outcome rather than running the verb again (`uds-channel.ts`'s `readOutcomeFor` /
   * the awaited-outcome answer carry it as `effect-of` on the wire). Absent means this attempt
   * ran for real.
   */
  readonly effectOf?: string;
  /** What the person still owes this device, each as one sentence. */
  readonly waits?: readonly string[];
}

/**
 * NO SILENT LOSS: a write whose answer says `rested: false` landed in the vessel's memory and nowhere else, and reads as this refusal
 * line; null where its words rest. A title no layer keeps (`restCode: "unrouted"`) owes nothing.
 */
export function owedLine(output: Readonly<Record<string, unknown>>): string | null {
  if (output["rested"] !== false || output["restCode"] === "unrouted") return null;
  const why = typeof output["restWhy"] === "string" ? output["restWhy"] : "the vessel named no reason";
  if (output["restCode"] === "waits") return `waits: ${why}. Keep your words until then.`;
  return `owed: the write stands in the house's memory and rests on no disk: ${why}. A stop before it rests loses it; keep your words and send them again.`;
}

export function summaryOutput(result: SubmitResult): Record<string, unknown> | undefined {
  return result.results?.[VERB_RESULT_KEY]?.output;
}

/** A verb's outcome, read whole: whether it ran, what it landed, and why it refused. */
export interface VerbOutcome {
  readonly ok:     boolean;
  readonly output: Record<string, unknown>;
  readonly error:  string | null;
  /** `owed`: the verb ran and its write landed in the vessel's memory alone (the answer's `rested: false`); every door reads it as a
   *  refusal by that code (exit 6), never as ok. */
  readonly code?:  "owed";
  /** The refusal's own name: the vessel's `refusal` field, else the code that leads its message. */
  readonly named?: string;
  /** The vessel answered that it does not stand yet ({@link VESSEL_RISING}): nothing ran, and the same line asks again. */
  readonly dark?:  true;
}

export { VESSEL_RISING };

/**
 * Read an outcome without losing its verdict.
 *
 * THE STATUS IS PART OF THE PAYLOAD. Reaching straight for `results` skips it, and a refused
 * invocation carries no payload — so the reader falls to an empty object and renders success over a
 * verb that never ran. A pass that landed nothing because everything was already landed and a pass
 * the daemon cut short then print identically, and only one of them leaves work owed.
 */
export function readVerbOutcome(result: SubmitResult): VerbOutcome {
  if (result.status === "error") {
    const error = result.errorMessage ?? "the daemon refused and named no reason";
    const named = result.refusal?.reason ?? /^([a-z][a-z0-9]*(?:-[a-z0-9]+)+):/.exec(error)?.[1];
    return { ok: false, output: {}, error, ...(named !== undefined ? { named } : {}), ...(named !== undefined && VESSEL_RISING.has(named) ? { dark: true as const } : {}) };
  }
  const output = summaryOutput(result) ?? {};
  // NO SILENT LOSS, ONE PATH FOR EVERY DOOR: a write the vessel answers `owed` reads as a refusal by that code.
  const owed = owedLine(output);
  if (owed !== null) return { ok: false, output, error: owed, code: "owed" };
  return { ok: true, output, error: null };
}
