/**
 * page-rest: when a page holds no word of its own. A walk waits here after a write, then reads what the vessel keeps.
 */
import type { Page } from "playwright";

interface RestingHouse {
  readonly lares: { readonly page?: { unkept(): readonly string[] } };
  readonly $tw: { readonly wiki: { filterTiddlers(filter: string): string[] }; readonly lares?: { readonly wikis?: { unkept(): readonly unknown[] } } };
}

/**
 * Every write of this page rests at its vessel, the wikis beside it included; `line` also waits for the saving line to go bare.
 * TiddlyWiki tells its listeners of a change on its own next turn, so the turn of the write ends before the first look.
 */
export async function pageRested(page: Page, opts: { readonly timeout?: number; readonly line?: true } = {}): Promise<void> {
  await page.evaluate(() => new Promise<void>((told) => { setTimeout(told, 0); }));
  await page.waitForFunction((line) => {
    const { lares, $tw } = window as unknown as RestingHouse;
    return lares.page?.unkept().length === 0 && ($tw.lares?.wikis?.unkept().length ?? 0) === 0
      && (!line || $tw.wiki.filterTiddlers("[prefix[$:/temp/lares/saving/]]").length === 0);
  }, opts.line === true, { timeout: opts.timeout ?? 60_000 });
}
