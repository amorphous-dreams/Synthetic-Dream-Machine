/**
 * e2e/rest-before-reload — A WRITE OUTLIVES THE PAGE THAT MADE IT, however soon the page ends.
 *
 * The page's wiki tells its port of a change one tick after the change, the port's message crosses two workers, and the
 * island answers once the write rests. A page that ends inside that road took its write with it: the workers end with the
 * page. Each write now rests in the page's own storage in the turn it lands in the store (`unsent-writes.ts`), and the next
 * page of this browser sends it through the port again.
 *
 * The built page boots in a real Chromium on a fresh origin, served by a preview of the build the Pronaos serves.
 *
 *   R1 — a new tiddler, and the reload asked in the same turn: the page that loads reads it, and so does a second tab,
 *        which reads the vessel's copy alone.
 *   R2 — an edit of a tiddler the house already holds, and the reload in the same turn: the page reads the edited words.
 *   R3 — a delete, and the reload in the same turn: the title stays gone.
 *   R4 — the tab ends with no `pagehide` (the renderer dies): another tab of this browser takes the write it left and
 *        sends it.
 *   R5 — CONTROL: a write the house answered leaves nothing in the page's storage, so no later page sends it again.
 *   R6 — the page says it: a reload mid-save shows "sending 1 that an earlier page left"; a save the house refuses reads
 *        "not saved" with its title and code, on this page and the next one; "Let this edit go" clears it.
 *
 * Every wait reads the page's own word (the story painted, the port adaptor at rest); a timeout only bounds a wait.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";

let baseUrl = "";
const WAIT = Number(process.env["LAR_PAGE_WAIT"] ?? 240_000);
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

type PageHouse = { __larLeft?: boolean; lares: { page?: { adaptor: { quiescent(): boolean } } }; $tw: { wiki: { addTiddler(fields: Record<string, string>): void; deleteTiddler(title: string): void; getTiddlerText(title: string): string | null; tiddlerExists(title: string): boolean } } };

/** The document that stands now painted its story and seated its port; a document the walk marked as left never answers. */
const stands = (page: Page, what: string): Promise<unknown> =>
  page.waitForFunction(() => (window as unknown as PageHouse).__larLeft !== true && document.querySelector(".tc-story-river .tc-tiddler-frame") !== null && (window as unknown as PageHouse).lares?.page !== undefined, undefined, { timeout: WAIT })
    .catch((error: unknown) => { throw new Error(`${what}: no page stood: ${String(error)}`); });
async function stoodPage(context: BrowserContext, label: string): Promise<Page> {
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error(`[${label}] ${e.message}`));
  await page.goto(baseUrl);
  await stands(page, label);
  return page;
}
/** The page owes the house nothing: every write it sent has its answer. */
const landed = (page: Page, what: string): Promise<unknown> =>
  page.waitForFunction(() => (window as unknown as PageHouse).lares.page!.adaptor.quiescent(), undefined, { timeout: 60_000 })
    .catch(() => { throw new Error(`${what}: the write never landed at the vessel (the adaptor still holds it)`); });
const textOf = (page: Page, title: string): Promise<string | null> =>
  page.evaluate((t) => { const wiki = (window as unknown as PageHouse).$tw.wiki; return wiki.tiddlerExists(t) ? wiki.getTiddlerText(t) : null; }, title);
/** The writes this browser's storage holds for a later page, by key. */
const unsent = (page: Page): Promise<string[]> =>
  page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("lares:unsent:")));

/**
 * Change the store and ask the reload IN ONE TURN of the page: no tick runs between them, so the wiki has told no listener
 * of the change when the leave begins. The walk then waits for the document that loads.
 */
async function changeThenReload(page: Page, change: { title: string; text?: string }, what: string): Promise<void> {
  await page.evaluate(({ title, text }) => {
    const house = window as unknown as PageHouse;
    if (text === undefined) house.$tw.wiki.deleteTiddler(title); else house.$tw.wiki.addTiddler({ title, text });
    house.__larLeft = true;
    location.reload();
  }, change).catch(() => { /* the leaving document may drop the answer */ });
  await stands(page, what);
  await landed(page, what);
}

async function inContext(label: string, walk: (context: BrowserContext) => Promise<void>): Promise<void> {
  const context = await browser.newContext();
  await armTestCustody(context, label);
  try { await walk(context); } finally { await context.close(); }
}

test("R1: a new tiddler and a reload in the same turn: the page that loads reads it, and a second tab reads it from the vessel", () => inContext("reload-new", async (context) => {
  const page = await stoodPage(context, "first");
  await changeThenReload(page, { title: "Reload New", text: "typed, then the page left at once" }, "R1");
  assert.equal(await textOf(page, "Reload New"), "typed, then the page left at once", "R1: the page that loads reads the tiddler");
  const second = await stoodPage(context, "second");
  assert.equal(await textOf(second, "Reload New"), "typed, then the page left at once", "R1: a second tab reads it from the vessel");
}));

test("R2/R3: an edit and a delete, each with a reload in the same turn: the edited words stand and the deleted title stays gone", () => inContext("reload-edit", async (context) => {
  const page = await stoodPage(context, "first");
  await page.evaluate(() => { const wiki = (window as unknown as PageHouse).$tw.wiki; wiki.addTiddler({ title: "Reload Edit", text: "first words" }); wiki.addTiddler({ title: "Reload Gone", text: "leaves soon" }); });
  await landed(page, "R2 first words");
  await changeThenReload(page, { title: "Reload Edit", text: "second words, an edit of a standing tiddler" }, "R2");
  assert.equal(await textOf(page, "Reload Edit"), "second words, an edit of a standing tiddler", "R2: the page that loads reads the edited words");
  assert.equal(await textOf(page, "Reload Gone"), "leaves soon", "R3 CONTROL: the tiddler stands before its delete");
  await changeThenReload(page, { title: "Reload Gone" }, "R3");
  assert.equal(await textOf(page, "Reload Gone"), null, "R3: the deleted title stays gone");
  const second = await stoodPage(context, "second");
  assert.equal(await textOf(second, "Reload Edit"), "second words, an edit of a standing tiddler", "R2: a second tab reads the edit from the vessel");
  assert.equal(await textOf(second, "Reload Gone"), null, "R3: a second tab finds the title gone");
}));

test("R4: the tab ends with no pagehide; another tab of this browser takes the write it left and sends it", () => inContext("reload-crash", async (context) => {
  const page = await stoodPage(context, "first");
  const cdp = await context.newCDPSession(page);
  const crashed = new Promise<void>((resolve) => page.once("crash", () => resolve()));
  // The write and the renderer's end ride one protocol message each, back to back; the page hears no leave signal.
  await page.evaluate(() => { (window as unknown as PageHouse).$tw.wiki.addTiddler({ title: "Reload Crash", text: "typed, then the tab ended" }); });
  void cdp.send("Page.crash").catch(() => { /* the renderer ended, and the answer with it */ });
  await crashed;
  const second = await stoodPage(context, "second");
  await second.waitForFunction((t) => (window as unknown as PageHouse).$tw.wiki.tiddlerExists(t), "Reload Crash", { timeout: 60_000 })
    .catch(() => { throw new Error("R4: the second tab never took the write the ended tab left"); });
  await landed(second, "R4");
  assert.equal(await textOf(second, "Reload Crash"), "typed, then the tab ended", "R4: the second tab reads the write");
  const third = await stoodPage(context, "third");
  assert.equal(await textOf(third, "Reload Crash"), "typed, then the tab ended", "R4: a third tab reads it from the vessel");
}));

test("R5 CONTROL: a write the house answered leaves nothing in the page's storage", () => inContext("reload-control", async (context) => {
  const page = await stoodPage(context, "first");
  const held = await page.evaluate(() => {
    (window as unknown as PageHouse).$tw.wiki.addTiddler({ title: "Reload Control", text: "answered words" });
    return Object.keys(localStorage).filter((key) => key.startsWith("lares:unsent:")).length;
  });
  assert.equal(held, 1, "the write rests in the page's storage in the turn it lands in the store");
  await landed(page, "R5");
  assert.deepEqual(await unsent(page), [], "the answered write left the page's storage");
}));

test("R6: the saving line speaks: the replay's words after a reload mid-save, a refused save by title and code across a reload, and none once the edit goes", () => inContext("reload-says", async (context) => {
  // Every line the page painted where a person could read it, by document: the replay's own line leaves at the house's answer.
  await context.addInitScript(() => {
    const said: string[] = [];
    (window as unknown as { __larSaid: string[] }).__larSaid = said;
    new MutationObserver(() => { for (const each of document.querySelectorAll<HTMLElement>(".lar-saving > div")) { const text = each.innerText.trim(); if (text !== "" && !said.includes(text)) said.push(text); } })
      .observe(document, { subtree: true, childList: true, characterData: true });
  });
  const page = await stoodPage(context, "first");
  assert.equal(await page.locator(".lar-saving").count(), 0, "R6 CONTROL: a page that owes nothing draws no line");
  await changeThenReload(page, { title: "Reload Says", text: "typed, then the page left at once" }, "R6 replay");
  const said = await page.evaluate(() => (window as unknown as { __larSaid: string[] }).__larSaid);
  assert.ok(said.includes("sending 1 that an earlier page left"), `R6: the page that loads says what an earlier one left; it said ${JSON.stringify(said)}`);

  // Past the house's one size wall, so the save gets refused by code.
  await page.evaluate(() => { (window as unknown as PageHouse).$tw.wiki.addTiddler({ title: "Reload Refused", text: "w".repeat(1_300_000) }); });
  const line = page.locator('.lar-saving-refused[data-lar-saving="Reload Refused"]');
  await line.waitFor({ timeout: 30_000 });
  assert.match(await line.innerText(), /^not saved: Reload Refused \(record-too-large\)/, "R6: the refused save shows its title and code");
  if (process.env["LAR_SAVING_SHOTS"]) await page.screenshot({ path: `${process.env["LAR_SAVING_SHOTS"]}/refused.png` });
  // The next page shows the same line and the words as typed, and sends nothing of it.
  await page.evaluate(() => { (window as unknown as PageHouse).__larLeft = true; });
  page.on("dialog", (dialog) => { void dialog.accept(); });
  await page.reload();
  await stands(page, "R6 refused, reloaded");
  await line.waitFor({ timeout: 30_000 });
  assert.equal((await textOf(page, "Reload Refused"))?.length, 1_300_000, "R6: the next page shows the refused words as typed");
  if (process.env["LAR_SAVING_SHOTS"]) await page.screenshot({ path: `${process.env["LAR_SAVING_SHOTS"]}/refused-reloaded.png` });
  await line.getByRole("button", { name: "Let this edit go" }).click();
  await line.waitFor({ state: "detached", timeout: 30_000 });
  assert.equal(await textOf(page, "Reload Refused"), null, "R6: the house held no copy, so the tiddler leaves with its edit");
  assert.deepEqual(await unsent(page), [], "R6: nothing of it waits for a later page");
}));
