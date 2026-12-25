/**
 * e2e/house-adds — WHAT THE HOUSE ADDS TO THE STOCK PAGE, each as a TiddlyWiki-shaped thing, walked in a real Chromium.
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
}, 60_000);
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
const settled = (page: Page): Promise<unknown> => page.waitForFunction(() => (window as unknown as Tw).lares.page.adaptor.quiescent(), undefined, { timeout: 60_000 });

test("H4 (L4, C14, L6): the storage answer and the boot's notes stand as info tiddlers, and the control panel's House tab words them", { timeout: 600_000 }, () => inContext("house-info", async (context) => {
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

