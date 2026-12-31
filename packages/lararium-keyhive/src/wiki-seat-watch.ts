/**
 * wiki-seat-watch — which mounted wikis the worn face's seat moved under.
 *
 * The vessel keeps each wiki's slot grants from the binding this island answered. The watch holds what each answer named; on
 * an event that may move a seat (a share landed, a membership act, a ledger change, a lift, a minted layer) it reads those
 * wikis again without minting, and names to the vessel the ones that read otherwise. An event that moves nothing names none.
 *
 * A WIKI REFUSED BECAUSE ITS SEAT STILL TRAVELS (`not-here-yet`) counts as answered: it reads again on each event, and gets named
 * the moment a layer stands for it. Whoever asked for it in vain waits on that word.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/source/wiki-seat-watch
 */
import type { SlotBindings } from "@lararium/tw5";
import { WorkingLayerRefusal } from "@lararium/mesh/working-layer";

export interface WikiSeatWatch {
  /** Run one binding answer for `slug` and keep what it named. */
  answer<T extends SlotBindings>(slug: string, bind: () => Promise<T>): Promise<T>;
  /** An event that may have moved a seat landed: under `slug`, or under any wiki answered so far. */
  moved(slug?: string): void;
  /** Run an act that moves seats in several steps: its events read once, when it ends, however it ends. */
  during<T>(act: () => Promise<T>): Promise<T>;
  /** The wiki's shell retired here: the vessel drops its kept spec. */
  left(slug: string): void;
  /** Resolves once no reading runs. */
  settled(): Promise<void>;
}

/** What the watch keeps for a wiki that waits on its seat. */
const WAITS = "waits";

const spell = (b: SlotBindings): string => JSON.stringify([b.personalUrl, b.workingUrl, b.writeSlot ?? null, b.userId ?? null]);

export function watchWikiSeats(ports: {
  /** The wiki's bindings as they stand, read without a mint. */
  readonly read: (slug: string) => Promise<SlotBindings>;
  readonly post: (slugs: readonly string[], left: readonly string[]) => void;
}): WikiSeatWatch {
  const answered = new Map<string, string>();
  const owed = new Set<string>();
  /** The answers running per wiki: an opening mints its layers one by one, so the wiki reads again only once its answer lands. */
  const answering = new Map<string, number>();
  let events = 0, held = 0;
  let run: Promise<void> | null = null;
  const readOwed = async (): Promise<void> => {
    await Promise.resolve();   // the event's own stack unwinds first: a membership act reports from inside the hive's call
    while (owed.size > 0 && held === 0) {
      const slugs = [...owed].filter((slug) => !answering.has(slug));
      if (slugs.length === 0) return;
      for (const slug of slugs) owed.delete(slug);
      const moved: string[] = [];
      for (const slug of slugs) {
        const before = answered.get(slug);
        if (before === undefined) continue;
        try {
          const read = await ports.read(slug), now = before === WAITS && !read.workingUrl ? WAITS : spell(read);
          // An answer that landed meanwhile holds the newer word, and its own check follows it.
          if (answering.has(slug)) { owed.add(slug); continue; }
          if (answered.get(slug) !== before || now === before) continue;
          answered.set(slug, now);
          moved.push(slug);
        } catch (error) { console.warn(`[seat] ${slug} keeps its bindings, its seat did not read: ${error instanceof Error ? error.message : String(error)}`); }
      }
      if (moved.length > 0) ports.post(moved, []);
    }
  };
  const drive = (): void => {
    if (run || held > 0 || ![...owed].some((slug) => !answering.has(slug))) return;
    run = readOwed().finally(() => { run = null; drive(); });
  };
  const moved = (slug?: string): void => {
    events++;
    for (const one of slug === undefined ? answered.keys() : answered.has(slug) ? [slug] : []) owed.add(one);
    drive();
  };
  return {
    async answer(slug, bind) {
      const before = events;
      answering.set(slug, (answering.get(slug) ?? 0) + 1);
      try {
        const out = await bind();
        answered.set(slug, spell(out));
        return out;
      } catch (error) {
        if (error instanceof WorkingLayerRefusal && error.reason === "not-here-yet") answered.set(slug, WAITS);
        throw error;
      } finally {
        const others = answering.get(slug)! - 1;
        if (others > 0) answering.set(slug, others); else answering.delete(slug);
        // An event that landed while this answer ran may have come after the seat it read.
        if (events !== before) owed.add(slug);
        drive();
      }
    },
    moved,
    async during(act) {
      held++;
      try { return await act(); } finally { held--; moved(); }
    },
    left(slug) { answered.delete(slug); ports.post([], [slug]); },
    settled: async () => { while (run) await run; },
  };
}
