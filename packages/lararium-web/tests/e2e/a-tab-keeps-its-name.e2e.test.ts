/**
 * e2e/a-tab-keeps-its-name — ONE TAB, ONE NAME (`src/page/tab-name.ts`), pressed in Chromium and in Firefox.
 *
 *   T-a — a reload keeps the name the tab's hello sends.
 *   T-b — a tab duplicated while its twin lives takes a fresh name, and the twin keeps its own.
 *
 * The built page boots on a fresh origin, served by a preview. Each walk waits on the hello, which the page posts while its
 * vessel boots, and on no painted story. The run of many reloads (T-c) stands in `rest-before-reload.e2e.test.ts`.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, firefox, type BrowserContext, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { helloName, storedName, watchName } from "./tab-name-watch.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { reportsWaits } from "./walk-waits.js";

let baseUrl = "";
let preview: ChildProcess | undefined;

beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
});
afterAll(() => { preview?.kill("SIGTERM"); });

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
}
