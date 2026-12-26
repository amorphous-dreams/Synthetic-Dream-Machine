/**
 * call-touches: THE CALL A PIECE OF WORK BELONGS TO, the steps it enters, and the verbs that only read.
 *
 * A call runs inside a scope (`inCallScope`), so a store that opens one view per call and a wait line that names the work
 * both know whose turn runs (`currentCall`). Whether a call's words rest needs no tally here: each document change answers
 * a promise that ends once the vessel stored it, so a verb that awaits its own writes answers only for what rests, and a
 * refused store ends the verb in an error.
 *
 * THE SCOPE RIDES A RUNNER. A platform with an async context (node's `AsyncLocalStorage`) seats one (`seatCallScope`), so
 * work after any await of the call still knows it; with none seated, the scope holds across the call's synchronous start.
 */
/** How a platform carries the current call's id across its awaits. */
export interface CallScopeRunner {
  run<T>(id: string, fn: () => T): T;
  current(): string | undefined;
}

/** How many open trails stand at once: a call that never answers leaves one, and the oldest drops past this. */
const TRAILS_BOUND = 1024;

let syncCurrent: string | undefined;
const syncRunner: CallScopeRunner = {
  run(id, fn) {
    const held = syncCurrent;
    syncCurrent = id;
    try { return fn(); } finally { syncCurrent = held; }
  },
  current: () => syncCurrent,
};
let runner: CallScopeRunner = syncRunner;

/** Seat the platform's async-context runner (node: `AsyncLocalStorage`); null restores the synchronous one. */
export function seatCallScope(next: CallScopeRunner | null): void { runner = next ?? syncRunner; }

/** Run `fn` as call `id`. */
export function inCallScope<T>(id: string, fn: () => T): T { return runner.run(id, fn); }

/** The current call's id, where work runs inside one. */
export function currentCall(): string | undefined { return runner.current(); }

/**
 * THE STEP A CALL RUNS NOW (the holder names its work, never a silent queue): a long act notes each step it enters
 * (`noteCallStep`), and the door's holder probe reads the one its asker's request stands on (`callStepOf`), so a wait line
 * names the work the vessel does. Each step keeps its monotonic start, an annotation alone: the trail a slow act logs
 * (`takeCallSteps`) says where its time went, and no reading here decides anything. A step noted outside every call names nothing.
 */
export interface CallStep { readonly step: string; readonly at: number }
const stepTrails = new Map<string, CallStep[]>();
const stepClock = (): number => (typeof performance !== "undefined" ? performance.now() : 0);

/** Note the step the current call enters; outside every call it names nothing. */
export function noteCallStep(step: string): void {
  const id = runner.current();
  if (id === undefined) return;
  let trail = stepTrails.get(id);
  if (trail === undefined) {
    trail = [];
    stepTrails.set(id, trail);
    while (stepTrails.size > TRAILS_BOUND) stepTrails.delete(stepTrails.keys().next().value as string);
  }
  trail.push({ step, at: stepClock() });
}

/**
 * The step a call stands on now, and how many it entered, by the asker's own request id: the call's id itself, or a face-scoped
 * id (`<prefix>-<requestId>`) that ends in it. Null where the call noted none.
 */
export function callStepOf(requestId: string): { readonly step: string; readonly n: number } | null {
  for (const [id, trail] of stepTrails) {
    if (trail.length > 0 && (id === requestId || id.endsWith(`-${requestId}`))) return { step: trail.at(-1)!.step, n: trail.length };
  }
  return null;
}

/** Take (and forget) the steps call `id` entered, oldest first; empty where it noted none. */
export function takeCallSteps(id: string): CallStep[] {
  const trail = stepTrails.get(id);
  stepTrails.delete(id);
  return trail ?? [];
}

/**
 * THE READ VERBS, an allow-list: a verb named here writes nothing, so its answer rides the ring and leaves no ledger entry
 * (`ridesAnswerRing`). A verb joins only when its handler provably writes no document.
 */
export const READ_VERBS: ReadonlySet<string> = new Set([
  "tiddler-get", "wiki-filter", "wiki-render", "wiki-parse", "wiki-status", "meme-list", "list-wikis", "where", "ddate",
  "events", "offer-list", "offer-show", "persona-state", "hand-state", "promote-state", "switcher-state", "share-list", "circle-list",
  "intent-view", "unbound-docs", "sealed-reading", "canon-layer",
  // The vessel's door to the island's sealed tier: each reads the island's rest and writes no document.
  "sealed-value", "sealed-held",
  // A watch writes one record into its engine (`$:/state/lares/watch/<id>`), which never persists: no document moves.
  "filter-watch",
]);

/**
 * A READ RIDES THE ANSWER RING (`answer-home` `answerRingOf`): a verb the house names READ, asked with no effect key,
 * writes no outcome entry. Its answer reaches its caller through the vessel's memory alone, and a
 * re-ask past that memory runs the read afresh, which changes nothing. An effect key names an effect to land once, so a
 * read that carries one leaves its verdict entry and its effect entry as a write does. The door and the island both read this one predicate, so neither waits
 * on an entry the other never writes.
 */
export function ridesAnswerRing(verb: string, effectKey?: string | undefined): boolean {
  return effectKey === undefined && READ_VERBS.has(verb);
}
