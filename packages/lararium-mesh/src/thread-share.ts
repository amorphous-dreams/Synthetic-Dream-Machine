/**
 * thread-share — WHICH JOB HOLDS THIS THREAD (lar:///ha.ka.ba/course/the-daemon-sheds-its-load). One thread carries a wiki, its
 * documents and its doors, so a call waits behind whatever job runs before it. The seams that start work name it here (`holding`),
 * and the ledger adds up each name's share of the thread.
 *
 * TWO READINGS OF ONE MINUTE: `jobs` bills each outermost job whole, with everything it called; `parts` bills each name for its own
 * time alone, so a slow document read shows under its own name inside whichever filter asked.
 *
 * UNNAMED WORK TAKES THE NAME OF WHAT CAME NEXT: work no seam wrapped bills as `before <name>`, with its callers past `gapMs`, since
 * the next named call most often runs inside the same function.
 *
 * A DISPLAY: it decides nothing. A line speaks once the thread has worked `strideMs` since the last one, and once for a
 * job that held it past `holdMs` at a stretch. One ledger per isolate under a global symbol; unseated, a seam pays one symbol read.
 */

/** The caller's lines of a stack, the engine's own and the ledgers' left out. */
export function callersOf(stack: string | undefined): string[] {
  return (stack ?? "").split("\n").slice(1).map((l) => l.trim().replace(/^at /, ""))
    .filter((l) => !/(?:engine-raise-ledger|thread-share)\.[jt]s|@automerge\/automerge\/dist/.test(l)).slice(0, 8)
    .map((l) => l.replace(/\(?(?:file:\/\/)?\/\S*\/((?:packages|node_modules)\/\S+?)\)?$/, "$1"));
}

const SHARE = Symbol.for("lararium.thread-share");
const clock = (): number => performance.now();

/** How long this thread has worked since it began, or null where the runtime tells none (a browser). */
function workedNow(): number | null {
  const read = (performance as unknown as { eventLoopUtilization?: () => { active: number } }).eventLoopUtilization;
  return typeof read === "function" ? read.call(performance).active : null;
}

/** The names one reading keeps; past it, work bills under one shared name. */
export const THREAD_SHARE_NAMES = 4096;

export interface ThreadShare { hold<T>(name: string, run: () => T): T }

export function makeThreadShare(opts: {
  readonly log: (line: string) => void; readonly strideMs?: number; readonly holdMs?: number; readonly gapMs?: number;
  readonly clock?: () => number; readonly worked?: () => number | null;
}): ThreadShare {
  const now = opts.clock ?? clock, worked = opts.worked ?? workedNow;
  const stride = opts.strideMs ?? 60_000, hold = opts.holdMs ?? 2_000, gapFloor = opts.gapMs ?? 2;
  const jobs = new Map<string, { ms: number; runs: number }>(), parts = new Map<string, { ms: number; runs: number }>();
  /** One frame per job in flight: the time its inner jobs took. */
  const inner: number[] = [];
  const workedOrNow = (): number => worked() ?? now();
  let since = workedOrNow(), last = since;
  const callers = (): string => {
    const limit = Error.stackTraceLimit;
    try { Error.stackTraceLimit = 30; return callersOf(new Error().stack).slice(0, 4).join(" < ") || "no house frame"; }
    finally { Error.stackTraceLimit = limit; }
  };
  const bill = (book: typeof jobs, name: string, ms: number): void => {
    const key = book.has(name) || book.size < THREAD_SHARE_NAMES ? name : "(names past the ledger's reach)";
    const held = book.get(key) ?? { ms: 0, runs: 0 };
    book.set(key, { ms: held.ms + ms, runs: held.runs + 1 });
  };
  const top = (book: typeof jobs): string => [...book].sort((a, b) => b[1].ms - a[1].ms).slice(0, 8)
    .map(([name, { ms, runs }]) => `${(ms / 1000).toFixed(1)}s in ${runs} by ${name}`).join(" ; ");
  const settle = (name: string, ms: number): void => {
    if (ms >= hold) opts.log(`one job held this thread ${(ms / 1000).toFixed(1)}s: ${name}`);
    const span = workedOrNow() - since;
    if (span < stride) return;
    opts.log(`this thread worked ${(span / 1000).toFixed(0)}s. Jobs: ${top(jobs)}`);
    opts.log(`the same ${(span / 1000).toFixed(0)}s by each name's own time: ${top(parts)}`);
    jobs.clear(); parts.clear();
    since = workedOrNow();
  };
  return {
    hold(name, run) {
      if (inner.length === 0) {
        const gap = workedOrNow() - last;
        if (gap > 0) {
          const before = gap < gapFloor ? `before ${name}` : `before ${name} < ${callers()}`;
          bill(jobs, before, gap); bill(parts, before, gap);
          if (gap >= hold) opts.log(`unnamed work held this thread ${(gap / 1000).toFixed(1)}s, ${before}`);
        }
      }
      const began = now();
      inner.push(0);
      try { return run(); }
      finally {
        const ms = now() - began, own = ms - inner.pop()!;
        bill(parts, name, own);
        if (inner.length > 0) inner[inner.length - 1]! += ms;
        else { bill(jobs, name, ms); settle(name, ms); last = workedOrNow(); }
      }
    },
  };
}

/** Seat this isolate's ledger; one already seated keeps its seat. Answers the unseat. */
export function seatThreadShare(share: ThreadShare): () => void {
  const seats = globalThis as unknown as Record<symbol, ThreadShare | undefined>;
  if (seats[SHARE] !== undefined) return () => {};
  seats[SHARE] = share;
  return () => { delete seats[SHARE]; };
}
export const threadShare = (): ThreadShare | null => (globalThis as unknown as Record<symbol, ThreadShare | undefined>)[SHARE] ?? null;

/** Run one synchronous job under its name (a passthrough where no ledger stands). */
export function holding<T>(name: string, run: () => T): T {
  const share = threadShare();
  return share === null ? run() : share.hold(name, run);
}

type Listener = (...args: unknown[]) => unknown;
interface WorkingWiki extends Partial<Record<(typeof WALKS)[number], Listener>> {
  eventListeners?: Record<string, Listener[] | undefined>;
  dispatchEvent(type: string, ...args: unknown[]): void;
  filterTiddlers(filter: string, ...rest: unknown[]): string[];
}
/** The wiki's own methods that read every record or draw a page. */
const WALKS = ["each", "eachShadow", "eachTiddlerPlusShadows", "eachShadowPlusTiddlers", "allTitles", "allShadowTitles", "parseText", "renderText", "renderTiddler"] as const;
const oneLine = (text: string): string => text.replace(/\s+/g, " ").slice(0, 110);
let wikis = 0;

/**
 * NAME ONE WIKI'S WORK: each hearer of its change event by the head of its own source (most carry no name), and each filter by its text. A
 * view made over the wiki inherits both. Where no ledger stands the wiki keeps its own methods.
 */
export function nameWikiWork(wiki: unknown): void {
  if (threadShare() === null) return;
  const at = wiki as WorkingWiki, own = `wiki ${++wikis}`;
  const names = new WeakMap<Listener, string>();
  const nameOf = (hearer: Listener): string => {
    let name = names.get(hearer);
    if (name === undefined) names.set(hearer, name = oneLine(String(hearer)));
    return name;
  };
  // The engine's own loop: it reads the live list, so a hearer that leaves mid-round shifts the rest as it does there.
  at.dispatchEvent = function (this: WorkingWiki, type, ...args) {
    const hearers = this.eventListeners?.[type] ?? [];
    for (let i = 0; i < hearers.length; i++) { const hearer = hearers[i]!; holding(`${own} hears ${type}: ${nameOf(hearer)}`, () => hearer.apply(hearer, args)); }
  };
  // A walk carries the engine's index lookups on itself (`each.byTag`); a filter that finds none there walks every page instead.
  for (const walk of WALKS) {
    const method = at[walk];
    if (typeof method === "function") at[walk] = Object.assign(function (this: WorkingWiki, ...args: unknown[]) { return holding(`${own} ${walk}`, () => method.apply(this, args)); }, method);
  }
  const filter = at.filterTiddlers;
  at.filterTiddlers = function (this: WorkingWiki, text, ...rest) { return holding(`${own} filter ${oneLine(String(text))}`, () => filter.call(this, text, ...rest)); };
}
