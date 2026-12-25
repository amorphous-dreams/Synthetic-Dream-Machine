/**
 * hat-wake — A LIT HAT'S OWN ISLAND WAKES ONCE THE DAEMON ISLAND HOLDS THAT FACE LIT.
 *
 * Waking a hat's island asks the daemon island for that face's wiki, and the daemon island answers a face only once it
 * lit it. A face that lights with the composition lights in the daemon island after that island's ea, on its own queue,
 * and the island says so by name (`daemon:face-settled`, op `composed`). So the wake rests on that face's own word, never
 * on the daemon's ea, and places its ask after it. A face may rest while the wake waits: the wake looks again once the
 * word arrives and asks only where the hat still stands lit under the same key, so a dark face never wakes. No clock
 * paces the wait and nothing asks twice.
 */
export interface HatWake {
  /** Settles once the daemon island holds this face lit; a rejection names why it never will. */
  readonly faceStands: () => Promise<void>;
  /** Whether the hat still stands lit under the key this wake began with. */
  readonly stillLit: () => boolean;
  /** The wake itself: the hat's island stands. */
  readonly light: () => Promise<void>;
}

/** True where the wake asked and the island stood; false where the hat rested first. */
export async function wakeHat(wake: HatWake): Promise<boolean> {
  await wake.faceStands();
  if (!wake.stillLit()) return false;
  await wake.light();
  return true;
}

/**
 * THE COMPOSED FACES' SETTLED WORDS, one open of the daemon island at a time. `open` names the faces that open composed with
 * and lets every word a former open still owed go by name; `heard` takes the island's word for one face; `of` answers the
 * wait on a face's word, or null for a face this open never carried (it lit by its own ask, which already answered).
 */
export interface ComposedWords {
  open(atomKeys: readonly string[]): void;
  heard(atomKey: string, lit: boolean, reason?: string): void;
  of(atomKey: string): Promise<void> | null;
  /** A face lit by its own ask since the open: that ask's answer stands, and the open's word for it reads no more. */
  forget(atomKey: string): void;
}

export function composedWords(): ComposedWords {
  const bare = (key: string): string => key.toLowerCase().replace(/^0x/, "");
  let owed = new Map<string, { readonly word: Promise<void>; lit(): void; refused(why: Error): void }>();
  return {
    open(atomKeys) {
      for (const [key, entry] of owed) entry.refused(new Error(`the daemon island opened again before face ${key.slice(0, 12)}… answered lit`));
      owed = new Map();
      for (const atomKey of atomKeys) {
        let lit!: () => void, refused!: (why: Error) => void;
        const word = new Promise<void>((resolve, reject) => { lit = resolve; refused = reject; });
        word.catch(() => {});
        owed.set(bare(atomKey), { word, lit, refused });
      }
    },
    heard(atomKey, lit, reason) {
      const entry = owed.get(bare(atomKey));
      if (!entry) return;
      if (lit) entry.lit(); else entry.refused(new Error(`the daemon island refused the face's light: ${reason ?? "no reason given"}`));
    },
    of: (atomKey) => owed.get(bare(atomKey))?.word ?? null,
    forget(atomKey) { owed.delete(bare(atomKey)); },
  };
}

/** The wait a hat's wake rests on: the daemon island's ea, then that face's own lit word where the open composed with it. */
export function faceStandsAfter(islandAnswers: () => Promise<void>, words: Pick<ComposedWords, "of">, atomKey: string): () => Promise<void> {
  return async () => { await islandAnswers(); await words.of(atomKey); };
}
