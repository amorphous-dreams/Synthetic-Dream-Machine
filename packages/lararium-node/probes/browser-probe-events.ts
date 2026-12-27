/**
 * browser-probe-events — the browser vessel probe's wait for an island that publishes the meme face, ended by the
 * page's own events alone.
 *
 * The page says its verdict: `window.lares.painted` answers once its wiki paints, or names the wiki and the error where an
 * island faulted. That word ends the wait, and so does the page crashing or closing. No deadline stands:
 * an island that boots slowly in a cold container still arrives, and a page that never says leaves the wait pending
 * until the harness owner cancels the run.
 */

/** What the wait hears: the page's end, a worker's arrival, and each line the page or a worker speaks (`console`). */
export type ProbeEvent = "crash" | "close" | "worker" | "console";

/** The slice of a Playwright page this wait reads. */
export interface ProbePage<W> {
  workers(): W[];
  on(event: ProbeEvent, listener: () => void): unknown;
  off(event: ProbeEvent, listener: () => void): unknown;
  waitForFunction(fn: () => unknown, arg: undefined, options: { timeout: 0 }): Promise<{ jsonValue(): Promise<unknown> }>;
}

export type FaceIsland<W> =
  | { readonly island: W }
  /** The page named a boot failure or ended before a worker published the face: `why` says which. */
  | { readonly island: null; readonly why: string };

/**
 * In the page: its own word on how it stands (`window.lares.painted`, the promise its entry module lays), once that word
 * lands: `live` where its wiki painted, or the wiki and the error a fault names. Before the entry module runs, false.
 */
export const pageVerdict = async (): Promise<{ live: true } | { failed: string } | false> => {
  const word = (globalThis as { lares?: { painted?: Promise<{ painted?: true; fault?: { wiki: string; error: string } }> } }).lares?.painted;
  if (word === undefined) return false;
  const said = await word;
  return said.fault ? { failed: `${said.fault.wiki}: ${said.fault.error}` } : { live: true };
};

/**
 * Wait for the page's verdict, then answer the worker that publishes the face. `holdsFace` asks one worker whether its
 * global scope publishes it. A page holds several workers and the first to arrive may keep the keys alone; one arrives while
 * its engine still boots, and its kernel speaks a line at each boot phase. So each arrival and each spoken line asks them all
 * again, until one publishes the face or the page ends.
 */
export async function awaitFaceIsland<W>(page: ProbePage<W>, holdsFace: (worker: W) => Promise<boolean>): Promise<FaceIsland<W>> {
  let onCrash: () => void = () => {}, onClose: () => void = () => {}, onWorker: () => void = () => {};
  // THE PAGE SPEAKS ON ONE CHANNEL AND ITS WORKERS ARRIVE ON ANOTHER, so its word may reach here before its first worker does.
  let arrivals = 0, hear: () => void = () => {};
  onWorker = () => { arrivals++; hear(); };
  page.on("worker", onWorker);
  page.on("console", onWorker);
  const arrivalPast = (seen: number): Promise<null> => new Promise((resolve) => { hear = () => resolve(null); if (arrivals > seen) resolve(null); });
  const ended = new Promise<string>((resolve) => {
    onCrash = () => resolve("the page crashed before it read live");
    onClose = () => resolve("the page closed before it read live");
    page.on("crash", onCrash);
    page.on("close", onClose);
  });
  try {
    const said = await Promise.race([
      ended.then((why) => ({ ended: why })),
      page.waitForFunction(pageVerdict, undefined, { timeout: 0 }).then((h) => h.jsonValue()).then(
        (v) => ({ verdict: v as { live?: true; failed?: string } }),
        (e: unknown) => ({ ended: `the page left before it read live: ${e instanceof Error ? e.message : String(e)}` })),
    ]);
    if ("ended" in said) return { island: null, why: said.ended };
    if (said.verdict.failed !== undefined) return { island: null, why: `the page named a boot failure: ${said.verdict.failed}` };
    for (;;) {
      const seen = arrivals;
      for (const worker of page.workers()) if (await holdsFace(worker)) return { island: worker };
      const left = await Promise.race([ended, arrivalPast(seen)]);
      if (left !== null) return { island: null, why: `${left.replace("before", "after")}, and no worker had published $tw.lares.meme` };
    }
  } finally {
    page.off("crash", onCrash);
    page.off("close", onClose);
    page.off("worker", onWorker);
    page.off("console", onWorker);
  }
}
