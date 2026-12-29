/**
 * page-rest: how a page walk waits. `pageRested` ends once a page holds no word of its own; `named` says what a wait still wants.
 *
 * NO CLOCK ENDS A WAIT. What the walk waits for ends it, or the page's own close; a slow machine only makes the walk longer.
 */
import { writeSync } from "node:fs";
import type { Page } from "playwright";

interface RestingHouse {
  readonly lares: { readonly page?: { unkept(): readonly string[] } };
  readonly $tw: { readonly wiki: { filterTiddlers(filter: string): string[] }; readonly lares?: { readonly wikis?: { unkept(): readonly unknown[] } } };
}

const SAYS_EVERY_MS = 30_000;
/**
 * Hands a wait back untouched, and says what it still wants, with a fresh reading beside it, for as long as it stands. The
 * runner holds a console line until its test ends, and a hung test never ends, so these words go straight to the error stream.
 */
export async function named<T>(what: string, wait: Promise<T>, reading?: () => Promise<unknown>): Promise<T> {
  const says = setInterval(() => {
    void Promise.resolve(reading?.()).then((at) => { writeSync(2, `[walk] still waiting: ${what}${at === undefined ? "" : `: ${JSON.stringify(at)?.slice(0, 600)}`}\n`); }, () => undefined);
  }, SAYS_EVERY_MS);
  try { return await wait; } finally { clearInterval(says); }
}

/**
 * Every write of this page rests at its vessel, the wikis beside it included; `line` also waits for the saving line to go bare.
 * TiddlyWiki tells its listeners of a change on its own next turn, so the turn of the write ends before the first look.
 */
export async function pageRested(page: Page, opts: { readonly line?: true } = {}): Promise<void> {
  await page.evaluate(() => new Promise<void>((told) => { setTimeout(told, 0); }));
  await named("the page's words rest at its vessel", page.waitForFunction((line) => {
    const { lares, $tw } = window as unknown as RestingHouse;
    return lares.page?.unkept().length === 0 && ($tw.lares?.wikis?.unkept().length ?? 0) === 0
      && (!line || $tw.wiki.filterTiddlers("[prefix[$:/temp/lares/saving/]]").length === 0);
  }, opts.line === true, { timeout: 0 }), () => page.evaluate(() => {
    const { lares, $tw } = window as unknown as RestingHouse;
    return { page: lares.page?.unkept(), beside: $tw.lares?.wikis?.unkept() };
  }));
}
