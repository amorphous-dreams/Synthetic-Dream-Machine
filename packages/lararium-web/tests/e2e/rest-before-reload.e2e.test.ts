/**
 * e2e/rest-before-reload — WHAT A PERSON MEETS WHEN THEY LEAVE A PAGE THEY TYPED IN.
 *
 * `lares.page.unkept()` names each title the house has not yet taken, and the core's dirty state reads it (`page-stand.ts`), so a
 * page asks before it leaves while a word travels. A word the house answered stands for every later page.
 *
 * The built page boots in a real Chromium on a fresh origin, served by a preview of the build the Pronaos serves.
 *
 *   L1 — a person types a word and presses reload at once: the browser asks; staying keeps the words, and they stand after a
 *        later reload.
 *   L2 — a word the house answered stands after a reload, and after the tab dies with no `pagehide`.
 *   L3 — a tiddler of 3 MB and one of 17 MB stand after a reload; the 3 MB one reaches a second tab.
 *
 * Every wait reads the page's own word (the story painted, the question asked, nothing unkept); no clock ends one.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Locator, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { pageRested } from "./page-rest.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

let baseUrl = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

type PageHouse = { __larLeft?: boolean; lares: { page?: unknown }; $tw: { wiki: { addTiddler(fields: Record<string, string>): void; getTiddlerText(title: string): string | null; tiddlerExists(title: string): boolean; filterTiddlers(filter: string): string[] } } };

/** The document that stands now painted its story and seated its port; a document the walk marked as left never answers. */
const stands = (page: Page, what: string): Promise<unknown> =>
  page.waitForFunction(() => (window as unknown as PageHouse).__larLeft !== true && document.querySelector(".tc-story-river .tc-tiddler-frame") !== null && (window as unknown as PageHouse).lares?.page !== undefined, undefined, { timeout: LIMIT })
    .catch((error: unknown) => { throw new Error(`${what}: no page stood: ${String(error)}`); });
async function stoodPage(context: BrowserContext, label: string): Promise<Page> {
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error(`[${label}] ${e.message}`));
  await page.goto(baseUrl);
  await stands(page, label);
  return page;
}
const textOf = (page: Page, title: string): Promise<string | null> =>
  page.evaluate((t) => { const wiki = (window as unknown as PageHouse).$tw.wiki; return wiki.tiddlerExists(t) ? wiki.getTiddlerText(t) : null; }, title);
/** The words of the draft that holds `words`, or null where no draft holds them. */
const draftHolding = (page: Page, words: string): Promise<string | null> =>
  page.evaluate((words) => { const wiki = (window as unknown as PageHouse).$tw.wiki; const title = wiki.filterTiddlers("[has[draft.of]]").find((each) => wiki.getTiddlerText(each)?.includes(words)); return title === undefined ? null : wiki.getTiddlerText(title); }, words);

async function inContext(label: string, walk: (context: BrowserContext) => Promise<void>): Promise<void> {
  const context = reportsWaits(await browser.newContext());
  await armTestCustody(context, label);
  try { await walk(context); } finally { await context.close(); }
}

/** Leave by a reload, once nothing of the leaving document can answer the next wait. */
async function reload(page: Page, what: string): Promise<void> {
  await page.evaluate(() => { (window as unknown as PageHouse).__larLeft = true; });
  await page.reload();
  await stands(page, what);
}

/** Open a fresh tiddler in its editor, by the page's own pencil, and answer the editor's box. */
async function editorOf(page: Page, title: string): Promise<Locator> {
  await page.evaluate((title) => { const wiki = (window as unknown as PageHouse).$tw.wiki; wiki.addTiddler({ title, text: "" }); wiki.addTiddler({ title: "$:/StoryList", list: `[[${title}]]` }); }, title);
  await pageRested(page);
  await page.locator(`.tc-tiddler-frame[data-tiddler-title="${title}"] button[class*="Buttons%2Fedit"]`).first().click({ timeout: LIMIT });
  const box = page.locator(".tc-tiddler-edit-frame").first().frameLocator("iframe.tc-edit-texteditor").locator("textarea");
  await box.click({ timeout: LIMIT });
  return box;
}

test("L1: a word typed and a reload pressed at once: the browser asks, staying keeps the words, and they stand after a later reload", () => inContext("leave-asks", async (context) => {
  const page = await stoodPage(context, "first");
  const box = await editorOf(page, "Leave Asked");
  await pageRested(page);
  // The press ends one of two ways, each heard from the browser: it asks, or a document loads.
  const ends = new Promise<string>((resolve) => {
    page.once("dialog", (dialog) => { resolve(dialog.type()); void dialog.dismiss(); });
    page.once("domcontentloaded", () => resolve("left with no question"));
  });
  await page.keyboard.type("kalo");
  void page.reload({ timeout: LIMIT }).catch(() => { /* a leave the person turns down never loads */ });
  assert.equal(await ends, "beforeunload", "L1: the browser asks before leaving");
  assert.equal(await box.inputValue(), "kalo", "L1: staying keeps the words in the box");
  await pageRested(page);
  page.on("dialog", (dialog) => { void dialog.accept(); });
  await reload(page, "L1 reloaded");
  assert.equal(await draftHolding(page, "kalo"), "kalo", "L1: the words stand after a later reload");
}));

test("L2: a word the house answered stands after a reload, and after the tab dies with no pagehide", () => inContext("leave-answered", async (context) => {
  const page = await stoodPage(context, "first");
  await editorOf(page, "Answered Word");
  await page.keyboard.type("answered");
  await pageRested(page);
  await reload(page, "L2 reloaded");
  assert.equal(await draftHolding(page, "answered"), "answered", "L2: the word stands after a reload");
  const cdp = await context.newCDPSession(page);
  const crashed = new Promise<void>((resolve) => page.once("crash", () => resolve()));
  void cdp.send("Page.crash").catch(() => { /* the renderer ended, and the answer with it */ });
  await crashed;
  const second = await stoodPage(context, "second");
  assert.equal(await draftHolding(second, "answered"), "answered", "L2: another tab reads the word the dead tab left");
}));

test("L3: a 3 MB tiddler saves, stands after a reload and reaches a second tab; a 17 MB one stands after a reload", () => inContext("leave-large", async (context) => {
  const page = await stoodPage(context, "first");
  page.on("dialog", (dialog) => { void dialog.accept(); });
  const add = (title: string, size: number): Promise<void> => page.evaluate(({ title, size }) => { (window as unknown as PageHouse).$tw.wiki.addTiddler({ title, text: "kalo and rain\n".repeat(Math.ceil(size / 14)).slice(0, size) }); }, { title, size });
  const MB = 1024 * 1024;
  await add("Reload Picture", 3 * MB);
  await pageRested(page);
  assert.equal(await page.locator(".tc-alert").count(), 0, "L3: and raises no alert");
  await reload(page, "L3 reloaded");
  assert.equal((await textOf(page, "Reload Picture"))?.length, 3 * MB, "L3: the page that loads reads it whole");
  await add("Reload Tome", 17 * MB);
  await pageRested(page);
  await reload(page, "L3 reloaded again");
  assert.equal((await textOf(page, "Reload Tome"))?.length, 17 * MB, "L3: 17 MB stands after a reload");
  const second = await stoodPage(context, "second");
  assert.equal((await textOf(second, "Reload Picture"))?.length, 3 * MB, "L3: a second tab reads the 3 MB from the vessel");
}));
