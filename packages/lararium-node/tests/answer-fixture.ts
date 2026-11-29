/**
 * answer-fixture — the verb door's answer store in a suite, keyed by the object the test already holds for its daemon (its
 * daemon handle), and the island's hand-off of one whole outcome into it (`answer-home`: memory alone, no document).
 */
import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { answerStore } from "@lararium/mesh/answer-home";

const stores = new WeakMap<object, CompositeStore>();

/** The one answer store a test's door stands over for `key`, minted at its first asking. */
export function answersFor(key: object): CompositeStore {
  let answers = stores.get(key);
  if (answers === undefined) { answers = answerStore(); stores.set(key, answers); }
  return answers;
}

/** Land a whole outcome where the door reads it, as the island's answer store hands each answer across. */
export function landAnswer(key: object, outcome: LarTiddlerRecord): void {
  void answersFor(key).put(outcome, { kind: "lares-verb", requestId: String(outcome.tiddler["request-id"] ?? outcome.tiddler.title) });
}
