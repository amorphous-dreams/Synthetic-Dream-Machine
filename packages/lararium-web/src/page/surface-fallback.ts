/**
 * surface-fallback — A PAGE NEVER STAYS BLANK FOR ONE WIKI. The page asks to stand on the wiki its vessel names; where that
 * wiki's island does not open, the page stands on the floor wiki (the herm) and carries one plain sentence saying so.
 *
 * The fall happens only while no engine has booted (`mayFall`): once a wiki's engine stands in the document, a failure
 * belongs to that wiki and speaks for itself. A page already asked to stand on the floor wiki has nowhere to fall.
 */
export interface StoodSurface<T> {
  readonly made: T;
  /** The wiki the page stands on. */
  readonly surface: string;
  /** The sentence a person reads where the page fell to the floor wiki; null where it stands as asked. */
  readonly fell: string | null;
}

export async function standOnSurface<T>(asked: string, floor: string, attempt: (surface: string) => Promise<T>, mayFall: () => boolean): Promise<StoodSurface<T>> {
  try { return { made: await attempt(asked), surface: asked, fell: null }; }
  catch (error) {
    if (asked === floor || !mayFall()) throw error;
    const why = error instanceof Error ? error.message : String(error);
    const fell = `The ${asked} wiki did not open (${why}), so this page stands on the ${floor} wiki.`;
    return { made: await attempt(floor), surface: floor, fell };
  }
}
