/**
 * line-waits — AN ASK ON AN OPEN LINE NEVER WAITS BEHIND A COMPOSITION.
 *
 * A composition closes once every line it holds has its answer. An ask that waits for the seat holds such a line, and the seat's turns and
 * the compositions share one chain: an ask waiting there while a composition begins would hold the close that it waits for. So every such
 * wait ends the moment a composition begins, by a name its caller runs again under.
 * DAM: pure; no clock, no IO.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
export interface LineWaits {
  /** Wait on `run` for a caller whose line stands open; it rejects at once where a composition begins or has begun. */
  hold<T>(run: () => Promise<T>): Promise<T>;
  /** A composition begins: every wait held here ends now, and none starts until it stands. */
  falls(): void;
  stands(): void;
  falling(): boolean;
}

export const VESSEL_COMPOSING = "vessel-composing: the vessel recomposes, and nothing ran; run it again";

export function lineWaits(): LineWaits {
  const ends = new Set<(why: Error) => void>();
  let falling = false;
  return {
    hold: async (run) => {
      if (falling) throw new Error(VESSEL_COMPOSING);
      let end!: (why: Error) => void;
      const fell = new Promise<never>((_, reject) => { end = reject; });
      ends.add(end);
      try { return await Promise.race([run(), fell]); }
      finally { ends.delete(end); }
    },
    falls: () => {
      falling = true;
      for (const end of [...ends]) end(new Error(VESSEL_COMPOSING));
    },
    stands: () => { falling = false; },
    falling: () => falling,
  };
}
