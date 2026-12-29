/**
 * leave-the-walk — a listener that leaves a wiki's change event from inside that event.
 *
 * TiddlyWiki's `dispatchEvent` walks its live listener list by index, so a listener that leaves during the walk shifts the next one past
 * it, and that one never hears the batch. A wait skipped so waits for good. The leave runs on the next microtask, once the walk has ended;
 * the listener may hear nothing in between, since each batch dispatches on a later tick, yet a caller that must act once keeps its own flag.
 */
type Leaves<L> = { removeEventListener?(type: "change", listener: L): void };

export function leaveTheWalk<L>(wiki: Leaves<L>, listener: L): void {
  // A promise's turn, since a TiddlyWiki module's sandbox on a node vessel holds no `queueMicrotask`.
  void Promise.resolve().then(() => wiki.removeEventListener?.("change", listener));
}
