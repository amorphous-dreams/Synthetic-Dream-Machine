/**
 * e2e/house-adds — WHAT THE HOUSE ADDS TO THE PAGE'S DREAMDOM ENGINE, each as a TiddlyWiki-shaped thing, walked in a real Chromium.
 *
 *   H2 (L8)      a pasted house address opens its record, and a permalink carries the wiki.
 *   H3 (L5)      a load that follows one that never painted says so and offers safe mode; a load after a whole one says nothing.
 *   H4 (L4, C14, L6)  the browser's storage answer and the boot's notes stand as `$:/info/lares/…` and the control panel words them.
 *   H5 (L7)      `tm-lares-end-wait` reaches the vessel's end door and its answer lands as an alert.
 *   H6 (L9)      a slot whose parent reads absent shows under the More sidebar's lost-slots tab, by filter.
 *   H7           TiddlyWiki's own dirty state lights while a change waits, and the core's own unload task warns.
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

const stoodPage = async (context: BrowserContext, hash = ""): Promise<Page> => {
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error(`[page] ${e.message}`));
  await page.goto(baseUrl + hash);
  await page.waitForFunction(() => document.querySelector(".tc-story-river .tc-tiddler-frame") !== null && (window as unknown as { lares?: { page?: unknown } }).lares?.page !== undefined, undefined, { timeout: WAIT });
  return page;
};

type Tw = { $tw: any; lares: any };
const inContext = async (label: string, walk: (context: BrowserContext) => Promise<void>): Promise<void> => {
  const context = await browser.newContext();
  await armTestCustody(context, label);
  try { await walk(context); } finally { await context.close(); }
};
/** Every write of the page rests at the vessel: its own unsaved mark reads empty, asked after TiddlyWiki told its listeners. */
const landed = (page: Page, what: string): Promise<unknown> =>
  page.evaluate(() => new Promise<void>((told) => { setTimeout(told, 0); }))
    .then(() => page.waitForFunction(() => (window as unknown as Tw).lares.page.unkept().length === 0, undefined, { timeout: 60_000 }))
    .catch(async () => { throw new Error(`${what}: still only in this page: ${JSON.stringify(await page.evaluate(() => (window as unknown as Tw).lares.page.unkept()))}`); });

const LAW_PAGE = "lar:///ha.ka.ba/lararium/tw5/tw5-browser-surface";

test("H2 (L8): a pasted house address opens its record, and a permalink carries the wiki it names", () => inContext("house-links", async (context) => {
  const page = await stoodPage(context, "/#lar://herm/ha.ka.ba/lararium/tw5/tw5-browser-surface");
  const story = (): Promise<string[]> => page.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddlerList("$:/StoryList"));
  assert.ok((await story()).includes(LAW_PAGE), `a pasted address opens its record (story: ${(await story()).join(", ")})`);
  // OUT: the core's permalink message, as a tiddler's toolbar sends it, writes the address bar with the wiki named.
  await page.evaluate((title) => { const tw = (window as unknown as Tw).$tw; tw.rootWidget.dispatchEvent({ type: "tm-permalink", widget: tw.rootWidget, param: title, tiddlerTitle: title }); }, LAW_PAGE);
  await page.waitForFunction(() => decodeURIComponent(location.hash) === "#lar://herm/ha.ka.ba/lararium/tw5/tw5-browser-surface", undefined, { timeout: 10_000 })
    .catch(async () => { throw new Error(`a permalink carries no wiki: the address bar reads ${await page.evaluate(() => location.hash)}`); });
  // ROUND TRIP: the link the core wrote (encoded) opens the same record on a fresh page.
  const link = await page.evaluate(() => location.href);
  const second = await context.newPage();
  await second.goto(link);
  await second.waitForFunction(() => document.querySelector(".tc-story-river .tc-tiddler-frame") !== null, undefined, { timeout: WAIT });
  assert.ok((await second.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddlerList("$:/StoryList"))).includes(LAW_PAGE), "the copied link opens its record");
  // CONTROL: a plain title's permalink stays a plain core permalink where the title carries no path.
  assert.equal(await second.evaluate(() => (window as unknown as Tw).$tw.locationHash.includes(":")), false, "the folded hash carries no raw colon for the core to split at");
}));

test("H3 (L5): a load after one that never painted says so and offers safe mode; a load after a whole one says nothing", () => inContext("house-died-mid-boot", async (context) => {
  // The splash's state as the page's script leaves it, read before the wiki paints.
  await context.addInitScript(() => {
    const seen = (): void => {
      const safe = document.querySelector<HTMLButtonElement>(".tc-remove-when-wiki-loaded [data-lar-boot-safe]");
      const line = document.querySelector(".tc-remove-when-wiki-loaded [data-lar-boot-line]");
      if (safe && (window as unknown as { lares?: unknown }).lares) (window as unknown as { __larSplash?: unknown }).__larSplash ??= { offered: !safe.hidden, line: line?.textContent ?? "" };
      else requestAnimationFrame(seen);
    };
    document.addEventListener("DOMContentLoaded", seen);
  });
  const splashOf = (page: Page): Promise<{ offered: boolean; line: string }> => page.evaluate(() => (window as unknown as { __larSplash: { offered: boolean; line: string } }).__larSplash);
  const first = await stoodPage(context);
  assert.deepEqual(await splashOf(first), { offered: false, line: (await splashOf(first)).line }, "CONTROL: a first load offers no safe mode");
  assert.doesNotMatch((await splashOf(first)).line, /ended before the wiki painted/);
  assert.equal(await first.evaluate(() => localStorage.getItem("lares:boot-began")), null, "a load that painted cleared its key");
  // A load that began and never painted: its key stands (set here as the dead tab left it).
  await first.evaluate(() => localStorage.setItem("lares:boot-began", "1"));
  await first.reload();
  await first.waitForFunction(() => (window as unknown as { __larSplash?: unknown }).__larSplash !== undefined, undefined, { timeout: 60_000 });
  const after = await splashOf(first);
  assert.equal(after.offered, true, "the next load offers safe mode");
  assert.match(after.line, /ended before the wiki painted/, "and says the last load ended unpainted");
  // SAFE MODE, as the button asks for it: TiddlyWiki boots with every plugin but the core set aside.
  const safe = await context.newPage();
  await safe.goto(baseUrl + "/#:safe");
  await safe.waitForFunction(() => (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: WAIT })
    .catch(async () => { throw new Error(`safe mode never stood: ${await safe.evaluate(() => document.body.textContent?.trim().slice(0, 300))}`); });
  const mode = await safe.evaluate(() => { const tw = (window as unknown as Tw).$tw; return { safe: tw.safeMode === true, plugin: tw.wiki.isShadowTiddler("$:/plugins/lares/page/links.js"), painted: document.querySelector(".tc-page-container") !== null }; });
  assert.deepEqual(mode, { safe: true, plugin: false, painted: true }, "safe mode stands and paints, with the page's plugin set aside like every other");
}));

test("H4 (L4, C14, L6): the storage answer and the boot's notes stand as info tiddlers, and the control panel's House tab words them", () => inContext("house-info", async (context) => {
  const page = await stoodPage(context);
  await page.waitForFunction(() => { const t = (window as unknown as Tw).$tw.wiki.getTiddler("$:/info/lares/storage"); return t !== undefined && t.fields.persisted !== "unasked"; }, undefined, { timeout: 60_000 })
    .catch(() => { throw new Error("the browser's storage answer never landed as $:/info/lares/storage"); });
  const read = await page.evaluate(() => {
    const wiki = (window as unknown as Tw).$tw.wiki;
    const storage = wiki.getTiddler("$:/info/lares/storage").fields;
    return { persisted: storage.persisted, engine: storage.engine, standalone: storage.standalone,
      notes: wiki.filterTiddlers("[all[tiddlers+shadows]prefix[$:/info/lares/boot/]]"), crossing: wiki.getTiddlerText("$:/info/lares/boot/crossing"),
      tabs: wiki.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/ControlPanel/Info]]"),
      words: wiki.renderTiddler("text/plain", "lar:///ha.ka.ba/lararium/tw5/ui/page-house-info") };
  });
  assert.ok(["persistent", "best-effort", "unknown"].includes(read.persisted), `the persistence answer stands (${read.persisted})`);
  assert.equal(read.engine, "blink"); assert.equal(read.standalone, "no");
  assert.ok(read.notes.includes("$:/info/lares/boot/crossing"), `the boot's crossing note stands (${read.notes.join(", ")})`);
  assert.ok(read.tabs.includes("lar:///ha.ka.ba/lararium/tw5/ui/page-house-info"), "the control panel's Info tabs hold the House tab");
  assert.match(read.words, /Storage in this browser/);
  assert.ok(read.words.includes(read.crossing), "the tab words the boot's crossing note");
  assert.match(read.words, read.persisted === "persistent" ? /keeps the house's records for good/ : /may clear|does not say/);
}));

test("H5 (L7): tm-lares-end-wait reaches the vessel's end door, and its answer lands as an alert", () => inContext("house-waits", async (context) => {
  const page = await stoodPage(context);
  assert.equal(await page.evaluate(() => (window as unknown as Tw).$tw.wiki.tiddlerExists("$:/temp/lares/alert/waits")), false, "CONTROL: no wait stands, so no waits alert does");
  await page.evaluate(() => { const tw = (window as unknown as Tw).$tw; tw.rootWidget.dispatchEvent({ type: "tm-lares-end-wait", widget: tw.rootWidget, param: "wiki/no-such-wiki" }); });
  await page.waitForFunction(() => (window as unknown as Tw).$tw.wiki.tiddlerExists("$:/temp/lares/alert/wait-ended/wiki/no-such-wiki"), undefined, { timeout: 30_000 })
    .catch(() => { throw new Error("the end-wait message raised no answer"); });
  const answer = await page.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/alert/wait-ended/wiki/no-such-wiki").fields);
  assert.ok(["ended", "refused"].includes(answer.outcome), `the vessel answered the end (${answer.outcome}: ${answer.text})`);
  assert.notEqual(answer.outcome, "no-vessel");
}));

test("H6 (L9): a page the house flags for sections left behind shows under the More sidebar's lost-sections tab; with the flag gone it does not", () => inContext("house-orphans", async (context) => {
  const page = await stoodPage(context);
  const TAB = "lar:///ha.ka.ba/lararium/tw5/ui/page-orphans", FLAG = "$:/temp/lares/alert/meme-orphan/lar:///ha.ka.ba/walk/lost";
  const words = (): Promise<string> => page.evaluate((tab) => (window as unknown as Tw).$tw.wiki.renderTiddler("text/plain", tab), TAB);
  assert.ok((await page.evaluate(() => (window as unknown as Tw).$tw.wiki.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/MoreSideBar]]"))).includes(TAB), "the More sidebar holds the tab");
  // The tab rests in the canon floor, which a landing's bake carries forward byte for byte; the floor holds the tab's older words
  // ("No slot stands without its parent") until a release bake re-cuts canon pages. This control waits on that bake.
  assert.match(await words(), /No section stands without its page/, "CONTROL: with no flag the tab says so (red until a release bake re-cuts the canon floor: the landing bake carries the tab's older words forward)");
  await page.evaluate((flag) => (window as unknown as Tw).$tw.wiki.addTiddler({ title: flag, root: "lar:///ha.ka.ba/walk/lost", orphans: "lar:///ha.ka.ba/walk/lost#/a lar:///ha.ka.ba/walk/lost#/b" }), FLAG);
  assert.match(await words(), /walk\/lost:.*walk\/lost#\/a.*walk\/lost#\/b/s, "the flagged page shows with each section it left");
  await page.evaluate((flag) => (window as unknown as Tw).$tw.wiki.deleteTiddler(flag), FLAG);
  assert.doesNotMatch(await words(), /walk\/lost/, "with the flag gone the page leaves the tab");
}));

test("H7: TiddlyWiki's own dirty state lights while a change waits, and the core's own unload task asks", () => inContext("house-dirty", async (context) => {
  const page = await stoodPage(context);
  const state = (): Promise<{ body: boolean; dirty: boolean; leave: unknown }> => page.evaluate(() => {
    const tw = (window as unknown as Tw).$tw;
    const event = new Event("beforeunload", { cancelable: true }) as BeforeUnloadEvent;
    return { body: document.body.classList.contains("tc-dirty"), dirty: tw.saverHandler.isDirty(), leave: window.onbeforeunload?.call(window, event) ?? null };
  });
  await landed(page, "H7 boot");
  assert.deepEqual(await state(), { body: false, dirty: false, leave: null }, "CONTROL: a page that owes the house nothing reads clean");
  const during = await page.evaluate(async () => {
    const tw = (window as unknown as Tw).$tw;
    tw.wiki.addTiddler({ title: "Walk Dirty", text: "on its way" });
    await Promise.resolve(); await Promise.resolve();
    const event = new Event("beforeunload", { cancelable: true }) as BeforeUnloadEvent;
    return { body: document.body.classList.contains("tc-dirty"), dirty: tw.saverHandler.isDirty(), leave: window.onbeforeunload?.call(window, event) ?? null, stock: tw.language.getString("UnsavedChangesWarning"), tasks: tw.unloadTasks.length };
  });
  assert.equal(during.body, true, "the body wears the core's tc-dirty while a change waits");
  assert.equal(during.dirty, true);
  assert.equal(during.leave, during.stock, "the core's own unload task warns in TiddlyWiki's own words");
  assert.equal(during.tasks, 2, "no unload task of the page's own stands beside the core's");
  await landed(page, "H7");
  await page.waitForFunction(() => !document.body.classList.contains("tc-dirty"), undefined, { timeout: 10_000 }).catch(() => { throw new Error("the landed change left the body dirty"); });
  assert.deepEqual(await state(), { body: false, dirty: false, leave: null }, "the landed change reads clean again");
}));
