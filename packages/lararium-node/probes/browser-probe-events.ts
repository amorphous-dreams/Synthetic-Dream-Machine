/**
 * browser-probe-events — the browser vessel probe's wait for an island that publishes the meme face, ended by the
 * page's own events alone.
 *
 * The page paints its verdict: its vessel entry reads live once the daemon island answered its `ea`, or its status entry
 * names a boot failure. That painted word ends the wait, and so does the page crashing or closing. No deadline stands:
 * an island that boots slowly in a cold container still arrives, and a page that never says leaves the wait pending
 * until the harness owner cancels the run.
 */

/** The slice of a Playwright page this wait reads. */
export interface ProbePage<W> {
  workers(): W[];
  on(event: "crash" | "close", listener: () => void): unknown;
  off(event: "crash" | "close", listener: () => void): unknown;
  waitForFunction(fn: () => unknown, arg: undefined, options: { timeout: 0 }): Promise<{ jsonValue(): Promise<unknown> }>;
}

export type FaceIsland<W> =
  | { readonly island: W }
  /** The page read live and no worker published the face, or the page named a boot failure or ended: `why` says which. */
  | { readonly island: null; readonly why: string };

/** In the page: the vessel's painted verdict once it stands, else false. */
export const pageVerdict = (): { live: true } | { failed: string } | false => {
  const status = document.getElementById("status")?.textContent ?? "";
  if (status.includes("boot failed:")) return { failed: status.trim() };
  return document.getElementById("vessel")?.textContent?.includes("live — sovereign local island") ? { live: true } : false;
};

/**
 * Wait for the page's verdict, then answer the worker that publishes the face. `holdsFace` asks one worker whether its
 * global scope publishes it (a worker still booting answers false).
 */
export async function awaitFaceIsland<W>(page: ProbePage<W>, holdsFace: (worker: W) => Promise<boolean>): Promise<FaceIsland<W>> {
  let onCrash: () => void = () => {}, onClose: () => void = () => {};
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
    for (const worker of page.workers()) if (await holdsFace(worker)) return { island: worker };
    return { island: null, why: "the page read live and no worker published $tw.lares.meme" };
  } finally {
    page.off("crash", onCrash);
    page.off("close", onClose);
  }
}
