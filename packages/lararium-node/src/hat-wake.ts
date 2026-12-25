/**
 * hat-wake — A LIT HAT'S OWN ISLAND WAKES ONCE THE DAEMON ISLAND ANSWERS VERBS.
 *
 * Waking a hat's island asks the daemon island for that face's wiki, and the daemon island refuses a face it has not lit
 * yet (`face-not-open`). A face that lights with the composition lights in the daemon island just before that island's
 * ea, so the wake rests on the island answering and places its ask after it. A face may rest while the wake waits: the
 * wake looks again once the island answers and asks only where the hat still stands lit under the same key, so a dark
 * face never wakes. No clock paces the wait and nothing asks twice.
 */
export interface HatWake {
  /** Settles once the daemon island answers verbs; a rejection names why it never will. */
  readonly islandAnswers: () => Promise<void>;
  /** Whether the hat still stands lit under the key this wake began with. */
  readonly stillLit: () => boolean;
  /** The wake itself: the hat's island stands. */
  readonly light: () => Promise<void>;
}

/** True where the wake asked and the island stood; false where the hat rested first. */
export async function wakeHat(wake: HatWake): Promise<boolean> {
  await wake.islandAnswers();
  if (!wake.stillLit()) return false;
  await wake.light();
  return true;
}
