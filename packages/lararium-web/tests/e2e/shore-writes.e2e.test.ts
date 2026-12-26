/**
 * e2e/shore-writes — a draft typed on the stock page keeps its newest words while its own echoes return, and saves.
 */
import assert from "node:assert/strict";
import { standPreview } from "./preview.js";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
// The published test route answers the custody form a fresh vessel raises (a harness door; never a person's passphrase).
import { armTestCustody } from "../../../lararium-node/dist/probes/browser-test-custody.js";

let baseUrl = process.env.LAR_WEB_E2E_URL ?? "";
let preview: Awaited<ReturnType<typeof standPreview>>["child"] | undefined;
let browser: Browser;
let context: BrowserContext;
let page: Page;
const wikiWorkerErrors: string[] = [];
const browserConsole: string[] = [];

beforeAll(async () => {
  if (!process.env.LAR_WEB_E2E_URL) {
    const stood = await standPreview();
    preview = stood.child; baseUrl = stood.baseUrl;
  }
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext();
  await armTestCustody(context, "shore-writes");
  page = await context.newPage();
  page.on("console", (message) => {
    browserConsole.push(message.text());
    if (message.text().includes("[wiki-worker] error")) wikiWorkerErrors.push(message.text());
  });
  page.on("pageerror", (error) => wikiWorkerErrors.push(`[page] ${error.message}`));
});

afterAll(async () => {
  await context?.close();
  await browser?.close();
  if (preview && preview.exitCode === null) preview.kill("SIGTERM");
});

type StockPage = { lares?: { page?: { adaptor: { quiescent(): boolean; waitingTitles(): string[] } }; boot?: { state(): { phases: readonly string[] } } } };
/** The stock page stands: the vessel reports live, the engine holds its port and the story paints. */
const stockPageStands = (): Promise<unknown> => page.waitForFunction(() => {
  const house = (window as unknown as StockPage).lares;
  return house?.boot?.state().phases.includes("live") === true && house.page !== undefined && document.querySelector(".tc-story-river .tc-tiddler-frame") !== null;
}, undefined, { timeout: 240_000 });

test("served wiki saves a draft tiddler without worker errors", async () => {
  wikiWorkerErrors.length = 0;
  browserConsole.length = 0;
  await page.goto(baseUrl);
  await stockPageStands();

  // The stock page paints in the document's own body: the core's new-tiddler button, its title input and its framed editor.
  await page.locator('button[title="Create a new tiddler"]').first().click();
  const title = page.locator(".tc-tiddler-edit-frame input.tc-titlebar");
  await title.fill("Shore Write Probe");
  const bodyEditor = page.frameLocator(".tc-tiddler-edit-frame iframe.tc-edit-texteditor").first().locator("textarea");
  await bodyEditor.fill("newer local composition — 漢字");
  // A title edit writes the draft again; the returned echo must not replace the newer text the person typed.
  await title.fill("Shore Write Probe Updated");
  // The title edit's write goes out first; quiescence read before it would pass on an idle port.
  await page.waitForFunction(() => (window as unknown as StockPage).lares!.page!.adaptor.waitingTitles().length > 0, undefined, { timeout: 20_000, polling: 5 }).catch(() => undefined);
  // Wait for the port to go still (no write pending, no edit deferred), never for the value to equal the text: a poll-until-equal would hide the race.
  await page.waitForFunction(() => (window as unknown as StockPage).lares!.page!.adaptor.quiescent(), undefined, { timeout: 20_000 });
  assert.equal(await bodyEditor.inputValue(), "newer local composition — 漢字");
  // The value holds across a further stretch: an echo read as a peer would blank it after the port went still.
  await page.waitForTimeout(500);
  assert.equal(await bodyEditor.inputValue(), "newer local composition — 漢字");

  await page.locator('.tc-tiddler-edit-frame button[title="Confirm changes to this tiddler"]').click();
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLElement>(".tc-story-river .tc-tiddler-view-frame")]
    .some((frame) => frame.getAttribute("data-tiddler-title") === "Shore Write Probe Updated" && frame.innerText.includes("newer local composition — 漢字")),
    undefined, { timeout: 20_000 });
  await page.waitForFunction(() => (window as unknown as StockPage).lares!.page!.adaptor.quiescent(), undefined, { timeout: 20_000 });

  assert.deepEqual(wikiWorkerErrors, [], "the served save walk emits zero [wiki-worker] error lines");

});
