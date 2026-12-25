/**
 * thread-share — WHICH JOB HOLDS THIS THREAD. One thread carries a wiki, its documents and its doors, so a call waits behind
 * whatever job runs before it. The ledger adds up each name's share of the thread.
 *
 * IT LISTENS WHERE THE ENGINES ALREADY SPEAK. TiddlyWiki hands every filter it compiles to `$tw.perf.measure`, and Automerge's
 * Repo announces each load, save, fold and sync step it ran (`doc-metrics`, `hearRepoWork`). No method of either gets replaced: a
 * wrapper round a wiki's walk hides the index lookups the walk carries.
 *
 * TWO READINGS OF ONE STRIDE: `jobs` bills each outermost job whole, with everything it called; `parts` bills each name for its
 * own time alone.
 *
 * UNNAMED WORK TAKES THE NAME OF WHAT CAME NEXT: work no hook named bills as `before <name>`, with its callers past `gapMs`, since
 * the next named call most often runs inside the same function.
 *
 * A DISPLAY: it decides nothing. A reading speaks once the thread has worked `strideMs` since the last one. One ledger per
 * isolate under a global symbol; unseated, a hook pays one symbol read.
 */

/** The caller's lines of a stack, the engine's own and the ledgers' left out. */
export function callersOf(stack: string | undefined): string[] {
  return (stack ?? "").split("\n").slice(1).map((l) => l.trim().replace(/^at /, ""))
    .filter((l) => !/(?:thread-share)\.[jt]s|@automerge\/automerge\/dist/.test(l)).slice(0, 8)
    .map((l) => l.replace(/\(?(?:file:\/\/)?\/\S*\/((?:packages|node_modules)\/\S+?)\)?$/, "$1"));
}

const SHARE = Symbol.for("lararium.thread-share");
const clock = (): number => (typeof performance === "undefined" ? Date.now() : performance.now());

/** How long this thread has worked since it began, or null where the runtime tells none (a browser). */
function workedNow(): number | null {
  if (typeof performance === "undefined") return null;
  const read = (performance as unknown as { eventLoopUtilization?: () => { active: number } }).eventLoopUtilization;
  return typeof read === "function" ? read.call(performance).active : null;
}

/** The names one reading keeps; past it, work bills under one shared name. */
export const THREAD_SHARE_NAMES = 4096;

export interface ThreadShare {
  /** Run one synchronous job under its name. */
  hold<T>(name: string, run: () => T): T;
  /** Bill work an engine already ran and timed itself. */
  ran(name: string, ms: number): void;
}

/** One name's share of a stride. */
export interface ShareLine { readonly name: string; readonly ms: number; readonly runs: number }
/** One stride's reading, each list largest first; `longest` names the job that held the thread longest at a stretch. */
export interface ThreadReading { readonly workedMs: number; readonly longest: ShareLine | null; readonly jobs: readonly ShareLine[]; readonly parts: readonly ShareLine[] }

export function makeThreadShare(opts: {
  readonly hear: (reading: ThreadReading) => void; readonly strideMs?: number; readonly gapMs?: number;
  readonly clock?: () => number; readonly worked?: () => number | null;
}): ThreadShare {
  const now = opts.clock ?? clock, worked = opts.worked ?? workedNow;
  const stride = opts.strideMs ?? 60_000, gapFloor = opts.gapMs ?? 2;
  const jobs = new Map<string, { ms: number; runs: number }>(), parts = new Map<string, { ms: number; runs: number }>();
  /** One frame per job in flight: the time its inner jobs took. */
  const inner: number[] = [];
  const workedOrNow = (): number => worked() ?? now();
  let since = workedOrNow(), last = since, longest: ShareLine | null = null;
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
  const top = (book: typeof jobs): ShareLine[] => [...book].sort((a, b) => b[1].ms - a[1].ms).slice(0, 20).map(([name, held]) => ({ name, ...held }));
  /** One outermost stretch, named: it may stand as the longest, and it may end the stride. */
  const settle = (name: string, ms: number): void => {
    bill(jobs, name, ms);
    if (ms > (longest?.ms ?? 0)) longest = { name, ms, runs: 1 };
  };
  const speak = (): void => {
    last = workedOrNow();
    if (last - since < stride) return;
    const reading: ThreadReading = { workedMs: last - since, longest, jobs: top(jobs), parts: top(parts) };
    jobs.clear(); parts.clear(); longest = null;
    since = last;
    try { opts.hear(reading); } catch { /* a display never breaks the job it reads */ }
  };
  /** The stretch since the last named job ended, less the `ms` its next name accounts for. */
  const unnamed = (name: string, ms: number): void => {
    const gap = workedOrNow() - last - ms;
    if (gap <= 0) return;
    const before = gap < gapFloor ? `before ${name}` : `before ${name} < ${callers()}`;
    bill(parts, before, gap);
    settle(before, gap);
  };
  return {
    hold(name, run) {
      if (inner.length === 0) unnamed(name, 0);
      const began = now();
      inner.push(0);
      try { return run(); }
      finally {
        const ms = now() - began, own = ms - inner.pop()!;
        bill(parts, name, own);
        if (inner.length > 0) inner[inner.length - 1]! += ms;
        else { settle(name, ms); speak(); }
      }
    },
    ran(name, ms) {
      bill(parts, name, ms);
      if (inner.length > 0) { inner[inner.length - 1]! += ms; return; }
      unnamed(name, ms);
      settle(name, ms);
      speak();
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

/** Automerge's own word for each thing its Repo ran, as the ledger spells it. */
const REPO_WORK: Readonly<Record<string, string>> = {
  "doc-loaded": "loads", "doc-saved": "saves", "doc-compacted": "folds", "receive-sync-message": "takes a sync of", "generate-sync-message": "writes a sync of",
};

/** Bill what a Repo says it ran (`doc-metrics`) to this isolate's ledger, read at each event so a ledger seated later still hears. */
export function hearRepoWork(repo: { on(event: "doc-metrics", hear: (e: never) => void): unknown }): void {
  repo.on("doc-metrics", ((e: { type?: string; documentId?: string; durationMillis?: number }) => {
    const did = REPO_WORK[e.type ?? ""];
    if (did !== undefined && typeof e.durationMillis === "number") threadShare()?.ran(`automerge ${did} ${String(e.documentId)}`, e.durationMillis);
  }) as (e: never) => void);
}
