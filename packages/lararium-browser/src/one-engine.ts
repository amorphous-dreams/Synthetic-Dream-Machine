/**
 * one-engine — A FACE'S DAEMON WIKI RUNS IN ONE ENGINE ON THIS VESSEL: its own page's where one stands it, else a worker's that wakes for an
 * errand and cools.
 *
 * An errand runs in the page that stands the wiki. With no page, a worker wakes, runs it and rests until the residency collector cools it. A
 * page that arrives waits out the errands that run, sends that worker's engine away, and only then opens its own. An errand that comes while
 * the page opens waits for the page.
 *
 * THE RULE SPEAKS OF ERRANDS. A view a person holds open keeps an engine of its own: each tab that stands the wiki does, and so does a page that
 * shows it beside its own, whose port a worker serves. That worker stays while the port does, whichever page arrives, and errands still run
 * in the page that stands the wiki.
 *
 * AN ERRAND JOINS A WORKER THAT STILL RUNS ONE, a page waiting or not: one errand may ask for another in the same wiki, and the page waits
 * for both.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/one-engine
 */
export interface OneEnginePorts {
  /** The page an errand for this wiki runs in, the asking one first. */
  readonly page: (island: string, asked?: string) => string | undefined;
  /** Every page whose own engine stands this wiki. */
  readonly pages: (island: string) => readonly string[];
  /** Whether a worker's engine stands this wiki, and the way to send it off with its saves settled. */
  readonly worker: (island: string) => boolean;
  /** Whether a page's port reads that worker's engine now. */
  readonly lent: (island: string) => boolean;
  readonly cool: (island: string) => Promise<unknown>;
}

export interface OneEngine {
  /** Run one errand in whichever engine stands the wiki. */
  errand<T>(island: string, asked: string | undefined, run: { readonly page: (session: string) => Promise<T>; readonly worker: () => Promise<T> }): Promise<T>;
  /** Open a page's own engine over the wiki, once no worker's stands. */
  arrive(island: string, open: () => Promise<void>): Promise<void>;
  /** The engines this vessel names for the wiki: each page by its session, and `worker`. */
  engines(island: string): string[];
}

export function oneEngine(ports: OneEnginePorts): OneEngine {
  const running = new Map<string, Set<Promise<unknown>>>();
  const arriving = new Map<string, Promise<void>>();
  const errandsOf = (island: string): Set<Promise<unknown>> => running.get(island) ?? running.set(island, new Set()).get(island)!;
  return {
    async errand(island, asked, run) {
      while (arriving.has(island) && errandsOf(island).size === 0) await arriving.get(island)!.catch(() => { /* the page never stood, and its own caller hears why */ });
      const page = ports.page(island, asked);
      if (page !== undefined) return run.page(page);
      const errands = errandsOf(island), going = run.worker();
      errands.add(going);
      try { return await going; } finally { errands.delete(going); }
    },
    async arrive(island, open) {
      const before = arriving.get(island) ?? Promise.resolve();
      const turn = before.catch(() => {}).then(async () => {
        for (let errands = errandsOf(island); errands.size > 0;) await Promise.allSettled([...errands]);
        if (ports.worker(island) && !ports.lent(island)) await ports.cool(island);
        await open();
      });
      arriving.set(island, turn);
      try { await turn; } finally { if (arriving.get(island) === turn) arriving.delete(island); }
    },
    engines: (island) => [...ports.pages(island), ...(ports.worker(island) ? ["worker"] : [])],
  };
}
