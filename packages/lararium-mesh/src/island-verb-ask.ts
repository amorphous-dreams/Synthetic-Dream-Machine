/**
 * island-verb-ask — a vessel's MAIN THREAD places one verb on its daemon island and awaits the answer, on either vessel.
 *
 * The island hands each answer to the vessel's answer ring (`answer-home` `answerRingOf`) and lands the verdict entry in the
 * answer store, memory alone. This module holds the one road that hands an invocation to the island over its direct channel
 * and reads the whole answer off the ring when it stands. The node's main thread and the browser's vessel worker both ask
 * here: the node gates each ask on its isolate's engine watch (`gate`), and the browser's glass books the asker its keeper
 * pass proved (`asker: "tab"`) on the one act it asks.
 *
 * An id whose answer left the ring (a restart, the ring's bound) answers its verdict with an empty output, so a caller that
 * needs the body asks again under a fresh id.
 *
 * NO TIMER. The ask settles when the answer stands, or when its caller abandons it. Nothing here measures a wait or decides
 * by one.
 */
import { addCallTouches, currentCall, markCallUntracked, readCallTouches, type CallTouches } from "./call-touches.js";
import { OUTCOME_URI_PREFIX, VERB_RESULT_KEY } from "./verb-tiddler.js";
import { type CompositeStore } from "./composite-store.js";
import { answerRingOf } from "./answer-home.js";
import type { Hand } from "./session-contract.js";

/** The island's direct channel, as the daemon VM hands it out. */
export type PlaceIslandVerb = (o: { verb: string; args: Record<string, unknown>; requestedBy: string; requestId: string; asker?: Hand }) => void;

/** An island verb that ended in an error, with the island's own words and, where it refused by name, that name. */
export class IslandVerbRefused extends Error {
  override readonly name = "IslandVerbRefused";
  constructor(readonly verb: string, message: string, readonly reason: string | null = null) { super(message); }
}

/** An ask whose caller left before the island answered. */
export class IslandAskAbandoned extends Error {
  override readonly name = "IslandAskAbandoned";
  constructor(readonly verb: string) { super(`the ask of "${verb}" ended with its composition, before the island answered`); }
}

export interface IslandAsk {
  /** The verb's own output, once its outcome lands as done. An error outcome rejects `IslandVerbRefused`. */
  readonly answer: Promise<Record<string, unknown>>;
  /** Stop waiting: `answer` rejects `IslandAskAbandoned`. The island may still finish the verb. */
  abandon(): void;
}

/**
 * The terminal outcome of one request, or null while none stands: the whole answer where the store's answer ring holds
 * it, else the entry the answer store holds. `placed` names an ask this call handed the island itself: the island lands
 * the verdict entry a beat before the answer, so such an ask reads past a bare verdict and settles on the answer.
 */
async function outcomeOf(store: Pick<CompositeStore, "get">, requestId: string, placed: boolean): Promise<{ readonly status: "done" | "error"; readonly output: Record<string, unknown>; readonly errorMessage?: string; readonly refusal?: string; readonly touched: CallTouches | null } | null> {
  const held = answerRingOf(store).get(requestId);
  const record = held ?? await store.get(`${OUTCOME_URI_PREFIX}${requestId}`);
  if (!record || record.meta?.deleted) return null;
  const fields = record.tiddler as Record<string, unknown>;
  const status = fields["status"];
  if (status !== "done" && status !== "error") return null;
  if (held === null && placed && typeof fields["results"] !== "string") return null;
  let output: Record<string, unknown> = {};
  if (typeof fields["results"] === "string" && fields["results"].length > 0) {
    try {
      const summary = (JSON.parse(fields["results"]) as Record<string, { output?: unknown } | undefined>)?.[VERB_RESULT_KEY]?.output;
      if (summary && typeof summary === "object" && !Array.isArray(summary)) output = summary as Record<string, unknown>;
    } catch { /* an outcome whose results read as no JSON answers nothing */ }
  }
  return {
    status, output,
    ...(typeof fields["error-message"] === "string" ? { errorMessage: fields["error-message"] } : {}),
    ...(typeof fields["refusal"] === "string" ? { refusal: fields["refusal"] } : {}),
    touched: readCallTouches(fields["touched"]),
  };
}

/**
 * Place `verb` on the daemon island and await its outcome on the answer store. `requestId` names this one
 * attempt: a fresh id runs the verb, and an id whose outcome already stands answers that outcome.
 */
export function askIslandVerb(opts: {
  /** The answer store (`DaemonVmCore.answers`): where the island's answers land, in memory. */
  readonly answers:      Pick<CompositeStore, "get" | "subscribe">;
  readonly placeVerb:    PlaceIslandVerb;
  readonly verb:         string;
  readonly args:         Record<string, unknown>;
  readonly requestedBy:  string;
  readonly requestId:    string;
  /** The hand the asking door read, booked with this one act (`ctx.asker`); absent, the act books none. */
  readonly asker?:       Hand;
  /** The vessel's own gate before the ask crosses (the node's engine watch); null lets it cross. Absent, every ask crosses. */
  readonly gate?:        (verb: string, args: Record<string, unknown>) => { readonly message: string; readonly refusal: string } | null;
}): IslandAsk {
  const gated = opts.gate?.(opts.verb, opts.args) ?? null;
  if (gated !== null) return { answer: Promise.reject(new IslandVerbRefused(opts.verb, gated.message, gated.refusal)), abandon: () => {} };
  let abandon: () => void = () => {};
  // THE SEAT'S CALL THIS ASK RIDES INSIDE (`call-touches`): the island's report folds into it; an outcome with none marks
  // the call untracked, so its door answers owed by name, never a bare ok.
  const call = currentCall();
  const fold = (touched: CallTouches | null): void => {
    if (call === undefined) return;
    if (touched === null) markCallUntracked(call, opts.verb);
    else addCallTouches(call, touched);
  };
  const answer = new Promise<Record<string, unknown>>((resolve, reject) => {
    let settled = false;
    const settle = (fn: () => void): void => {
      if (settled) return;
      settled = true;
      unsubscribe();
      unsubscribeRing();
      fn();
    };
    let placed = false;
    const check = async (): Promise<void> => {
      const outcome = await outcomeOf(opts.answers, opts.requestId, placed);
      if (!outcome) return;
      fold(outcome.touched);
      if (outcome.status === "done") settle(() => resolve(outcome.output));
      else settle(() => reject(new IslandVerbRefused(opts.verb, outcome.errorMessage ?? `${opts.verb} ended in an error`, outcome.refusal ?? null)));
    };
    const fault = (err: unknown): void => settle(() => reject(err instanceof Error ? err : new Error(String(err))));
    const title = `${OUTCOME_URI_PREFIX}${opts.requestId}`;
    const unsubscribe = opts.answers.subscribe((change) => { if (change.title === title) void check().catch(fault); });
    // THE ANSWER STANDS IN THE RING: the ask hears it there, whether or not a verdict entry lands beside it (a read lands none).
    const unsubscribeRing = answerRingOf(opts.answers).subscribe((answered) => { if (answered === opts.requestId) void check().catch(fault); });
    abandon = () => settle(() => reject(new IslandAskAbandoned(opts.verb)));
    // An outcome that already stands answers with no placement; otherwise the verb goes to the island once.
    void check().then(() => {
      if (settled) return;
      placed = true;
      opts.placeVerb({ verb: opts.verb, args: opts.args, requestedBy: opts.requestedBy, requestId: opts.requestId, ...(opts.asker ? { asker: opts.asker } : {}) });
    }, fault);
  });
  return { answer, abandon: () => abandon() };
}
