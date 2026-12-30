/**
 * e2e/a-tab-keeps-its-name — ONE TAB, ONE NAME (`src/page/tab-name.ts`), pressed in Chromium and in Firefox.
 *
 *   T-a — a reload keeps the name the tab's hello sends.
 *   T-b — a tab duplicated while its twin lives takes a fresh name, and the twin keeps its own.
 *   T-c — reload after reload, some back to back: no loading document finds the leaving one still holding the name.
 *
 * The built page boots on a fresh origin, served by a preview. Each walk waits on the hello, which the page posts while its
 * vessel boots. A full stand takes more than the name asks, and the built page paints no story in this host's headless
 * Firefox; T-c in Chromium alone also waits for the story.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, firefox, type BrowserContext, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { helloName, logged, storedName, watchName } from "./tab-name-watch.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

let baseUrl = "";
let preview: ChildProcess | undefined;

beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
});
afterAll(() => { preview?.kill("SIGTERM"); });

type Marked = Window & { __larLeft?: boolean; lares?: { page?: unknown }; __larHellos?: string[] };

/** The document that stands now painted its story and seated its port; a document the walk marked as left never answers. */
const stands = (page: Page, what: string): Promise<unknown> =>
  page.waitForFunction(() => (window as unknown as Marked).__larLeft !== true && document.querySelector(".tc-story-river .tc-tiddler-frame") !== null && (window as unknown as Marked).lares?.page !== undefined, undefined, { timeout: LIMIT })
    .catch((error: unknown) => { throw new Error(`${what}: no page stood: ${String(error)}`); });

/** Reload and wait for the loading document's hello. */
const reloaded = async (page: Page): Promise<string> => { await page.reload(); return helloName(page); };

for (const [engine, type] of [["chromium", chromium], ["firefox", firefox]] as const) {
  const named = async (label: string, walk: (context: BrowserContext, page: Page) => Promise<void>): Promise<void> => {
    const launched = await type.launch({ headless: true });
    try {
      const context = reportsWaits(await launched.newContext());
      await armTestCustody(context, `${label}-${engine}`);
      await context.addInitScript(watchName);
      const page = await context.newPage();
      page.on("pageerror", (e) => console.error(`[${label}-${engine}] ${e.message}`));
      await page.goto(baseUrl);
      await helloName(page);
      await walk(context, page);
    } finally { await launched.close(); }
  };

  test(`T-a (${engine}): a reload keeps the tab's name in the hello`, () => named("name-reload", async (_context, page) => {
    const before = await helloName(page);
    assert.equal(before, await storedName(page), "the hello sends the name the tab stores");
    assert.equal(await reloaded(page), before, "the page that loads sends the same name");
  }));

  test(`T-b (${engine}): a duplicate of a living tab takes a fresh name, and the living tab keeps its own`, () => named("name-twin", async (context, page) => {
    const original = await helloName(page);
    // `window.open` copies the opener's session store, as a duplicated tab does.
    const [twin] = await Promise.all([context.waitForEvent("page"), page.evaluate(() => { window.open(location.href); })]);
    const fresh = await helloName(twin);
    assert.notEqual(fresh, original, "the duplicate's hello sends a name of its own");
    assert.equal(await storedName(twin), fresh, "the duplicate stores that name");
    assert.equal(await storedName(page), original, "the living tab keeps its name");
    assert.equal(await reloaded(twin), fresh, "the duplicate keeps its own name across a reload");
    assert.equal(await reloaded(page), original, "the living tab keeps its name across a reload");
  }));

  test(`T-c (${engine}): a run of reloads, some back to back: no document finds the leaving one still holding the name`, () => named("name-run", async (_context, page) => {
    const painted = async (what: string): Promise<void> => { if (engine === "chromium") await stands(page, what); };
    await painted("T-c");
    const first = await helloName(page);
    // Reloads of a page whose story painted (Chromium), then reloads that wait for the hello alone.
    for (let i = 0; i < 6; i++) { await reloaded(page); await painted(`T-c standing ${i}`); }
    for (let i = 0; i < 6; i++) await reloaded(page);
    // Bursts that ask the next reload before the loading document has said anything. A reload the engine drops mid-load
    // counts for nothing below: the claims count the documents that reached the lock.
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 3; j++) await page.reload({ waitUntil: i % 2 === 0 ? "commit" : "domcontentloaded" }).catch(() => {});
      await reloaded(page);
    }
    // Reloads the page asks of itself, the turn its own hello left.
    for (let i = 0; i < 10; i++) {
      await page.evaluate(() => { (window as unknown as Marked).__larLeft = true; location.reload(); }).catch(() => {});
      await page.waitForFunction(() => (window as unknown as Marked).__larLeft !== true && ((window as unknown as Marked).__larHellos?.length ?? 0) > 0, undefined, { timeout: LIMIT });
    }
    const claims = await logged(page, "walk:claims");
    console.log(`[T-c ${engine}] documents that asked to hold the stored name: ${claims.length}, found it held: ${claims.filter((c) => c === "held").length}, names minted: ${(await logged(page, "walk:minted")).length}`);
    assert.ok(claims.length >= 20, `the run reached the lock at least twenty times (${claims.length})`);
    assert.equal(claims.filter((c) => c === "held").length, 0, "no loading document found the name held");
    assert.deepEqual(await logged(page, "walk:minted"), [first], "one name for the whole run");
    assert.equal(await helloName(page), first);
    // A READING, NOT A CLAIM: what the same tab's next navigation, and the way back, find. The leaving document may rest in
    // the engine's back cache and keep its lock there.
    await page.goto(`${baseUrl}/?next`);
    const next = await helloName(page);
    await page.goBack();
    const back = await helloName(page);
    console.log(`[T-c ${engine}] same-tab navigation keeps the name: ${next === first}; the way back keeps it: ${back === next}; found held in all: ${(await logged(page, "walk:claims")).filter((c) => c === "held").length}`);
  }));
}
