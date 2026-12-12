/**
 * The WAIT BOARD: the wave board's sibling. Where a wave carries one replaceable status per road, the board carries one
 * replaceable record per STANDING WAIT a person may end (clockless pattern P): what it waits on, the blocker it reads where it
 * reads one, the outcome its end lands, and the end itself. No clock ends a wait here; the person's word does, through the
 * board's one end door (`end(wait, why)`), and each wait keeps its own semantics behind that door (a teardown answers unacked,
 * a holder dies and never retries, a late answer lands nowhere).
 *
 * A ROAD names its waits: a reader the board calls whenever it reads, answering every wait that stands on it now. A road with
 * nothing standing answers none, so a settled wait leaves the board at its next read. A road that hears its waits move calls
 * `moved()`; the board then re-reads and tells its listeners once per turn, and an unchanged standing tells nothing.
 */

/** One standing wait as public words: never its end. */
export interface StandingWait {
  /** The wait's name, the end door's argument (`vessel end <wait>`): `<kind>` or `<kind>/<which>`, two argv words at the
   *  first `/` (`wiki/<wikiId>` reads `vessel end wiki <wikiId>`, the id whole). */
  readonly wait: string;
  /** What it stands waiting on, in words. */
  readonly waitsOn: string;
  /** What holds it, where the wait reads one (another connection blocking an open); null where it reads none. */
  readonly blocker: string | null;
  /** What the person's end lands, in words: its named outcome. */
  readonly ends: string;
}

/** A standing wait with its end: the person's word, carried as `why`, ends it by its own semantics. */
export interface EndableWait extends StandingWait {
  end(why: string): unknown;
}

/** A reader over the waits one road holds now. */
export type WaitRoad = () => readonly EndableWait[];

/** What the end door answers: the wait as it stood, and the outcome its own end returned. */
export interface EndedWait extends StandingWait {
  readonly outcome: unknown;
}

export interface WaitBoard {
  /** Seat a road on the board; answers its unseat. */
  stand(road: WaitRoad): () => void;
  /** A road's waits moved: the board re-reads after this turn and tells its listeners if the standing changed. */
  moved(): void;
  /** Every wait standing now, each as public words, in seating order. */
  standing(): readonly StandingWait[];
  /** THE END DOOR: end the wait so named by the person's `why`; null where no wait of that name stands. */
  end(wait: string, why: string): EndedWait | null;
  /** Hears the standing each time it changes; answers its unsubscribe. */
  onMoved(listener: (standing: readonly StandingWait[]) => void): () => void;
}

/** A wait's name as the end door's argv words: its kind, then the rest whole (`wiki/lar:///…` reads two words). */
export function waitWords(wait: string): string[] {
  const at = wait.indexOf("/");
  return at < 0 ? [wait] : [wait.slice(0, at), wait.slice(at + 1)];
}

const wordsOf = ({ wait, waitsOn, blocker, ends }: StandingWait): StandingWait => ({ wait, waitsOn, blocker, ends });

export function waitBoard(report: (error: unknown) => void = (error) => console.error("[wait-board]", error)): WaitBoard {
  const roads = new Set<WaitRoad>();
  const listeners = new Set<(standing: readonly StandingWait[]) => void>();
  let owed = false;
  let told = "[]";

  const read = (): EndableWait[] => {
    const out: EndableWait[] = [];
    for (const road of roads) {
      try { out.push(...road()); } catch (error) { report(error); }
    }
    return out;
  };
  const standing = (): StandingWait[] => read().map(wordsOf);
  const tell = (): void => {
    owed = false;
    const now = standing();
    const shape = JSON.stringify(now);
    if (shape === told) return;
    told = shape;
    for (const listener of [...listeners]) {
      try { listener(now); } catch (error) { report(error); }
    }
  };
  const moved = (): void => {
    if (owed) return;
    owed = true;
    queueMicrotask(tell);
  };

  return {
    stand(road) {
      roads.add(road);
      moved();
      return () => { if (roads.delete(road)) moved(); };
    },
    moved,
    standing,
    end(wait, why) {
      const found = read().find((w) => w.wait === wait);
      if (!found) return null;
      const outcome = found.end(why);
      moved();
      return { ...wordsOf(found), outcome };
    },
    onMoved(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
