/**
 * e2e/a-name-opens-one-place — HOWEVER A PERSON SPELLS A WIKI'S NAME, THE PAGE OPENS ONE PLACE
 * (lar:///ha.ka.ba/course/one-module-answers-each-slot).
 *
 * The built page boots in a real Chromium. One face founds, writes a page in the wiki beside it, and lets that wiki go. Every step
 * then reaches that page by another spelling and reads two things: the words drew, and the store stands no second wiki for them.
 *
 *   P1 a link in capitals opens the page        P4 a realm before the address opens the same page
 *   P2 an embed in capitals draws its words      P5 an address typed in capitals saves under the wiki's own word
 *   P3 the wiki's word opens it (CONTROL)        P6 a name nobody holds draws no words
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Page } from "playwright";
import { pageRested } from "./page-rest.js";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { LIMIT, reportsWaits, motionsRest } from "./walk-waits.js";

// The walk's pictures land in the package's ignored output folder, cleared as each run starts.
const SHOTS = resolve(import.meta.dirname, "../../test-results/a-name-opens-one-place");
const AT = "lar://lararium/#Room%204", WORDS = "the long hall";
type Tw = { $tw: any; lares: any };

let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;
let context: BrowserContext, page: Page;
const said: string[] = [];

const put = (...records: Array<Record<string, unknown>>): Promise<void> => page.evaluate((all) => {
  const { $tw } = window as unknown as Tw;
  for (const fields of all) $tw.wiki.addTiddler(new $tw.Tiddler(fields));
}, records);
const story = (...titles: string[]): Promise<void> => page.evaluate((list) => {
  const { $tw } = window as unknown as Tw;
  $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList(list) }));
}, titles);
const stood = (): Promise<unknown> => page.waitForFunction(() => document.querySelector(".tc-story-river .tc-tiddler-frame") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: LIMIT });
const frame = (title: string) => page.locator(`.tc-story-river [data-tiddler-title="${title}"]`).first();
/** Each wiki word the store holds an address under, and each wiki the page stands. */
const places = (): Promise<{ store: string[]; stands: string[] }> => page.evaluate(() => {
  const { $tw } = window as unknown as Tw, words = new Set<string>();
  for (const title of $tw.wiki.allTitles() as string[]) { const at = /^(?:[^:/]+:)?lar:\/\/([^/]+)\//.exec(title); if (at) words.add(at[1]!); }
  return { store: [...words].sort(), stands: [...words].filter((word) => $tw.lares.wikis.get(word) !== undefined).sort() };
});
const shot = async (name: string): Promise<void> => { await motionsRest(page); await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const drawsAt = (selector: string): Promise<void> => page.locator(selector, { hasText: WORDS }).first().waitFor({ state: "visible", timeout: LIMIT });
/** No spelling but the wiki's own word names a place. */
const onePlace = async (): Promise<void> => {
  const { store, stands } = await places();
  assert.deepEqual([...store, ...stands].filter((word) => word !== "lararium" && word !== "herm"), [], `the store: ${store.join(" ")} · standing: ${stands.join(" ")}`);
};
const step = (name: string, walk: () => Promise<void>): void => {
  test(name, async () => {
    try { await walk(); await shot(name.slice(0, 2)); }
    catch (error) {
      await shot(`failed-${name.slice(0, 2)}`).catch(() => {});
      const river = await page.locator(".tc-story-river").innerText().catch(() => "");
      throw new Error(`${error instanceof Error ? error.message : String(error)}\nthe river: ${river.slice(0, 500)}\nconsole: ${said.filter((l) => /error|warn|refus|fail|cannot/i.test(l)).slice(-12).map((l) => l.slice(0, 260)).join("\n")}`);
    }
  });
};

beforeAll(async () => {
  rmSync(SHOTS, { recursive: true, force: true }); mkdirSync(SHOTS, { recursive: true });
  const served = await standPreview();
  preview = served.child;
  browser = await chromium.launch({ headless: true });
  context = reportsWaits(await browser.newContext({ viewport: { width: 1500, height: 1000 }, reducedMotion: "reduce" }));
  await armTestCustody(context, "a-name-opens-one-place");
  page = await context.newPage();
  page.on("pageerror", (e) => said.push(`[pageerror] ${e.message}`));
  page.on("console", (m) => said.push(`[${m.type()}] ${m.text()}`));
  await page.goto(served.baseUrl); await stood();
  await Promise.all([page.waitForEvent("load"), page.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko"))]);
  await stood();
  await page.evaluate(() => { (window as unknown as Tw).$tw.lares.wikis.pin("lararium"); });
  await page.waitForFunction(() => (window as unknown as Tw).$tw.lares.wikis.get("lararium")?.status === "open", undefined, { timeout: LIMIT });
  await page.evaluate((words) => { const { $tw } = window as unknown as Tw, beside = $tw.lares.wikis.get("lararium").wiki; beside.addTiddler(new $tw.Tiddler({ title: "Room 4", text: words })); }, WORDS);
  await pageRested(page);
  await page.evaluate(() => { (window as unknown as Tw).$tw.lares.wikis.unpin("lararium"); });
  await put({ title: "$:/config/AnimationDuration", text: "0" });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

step("P1 a link in capitals opens the page", async () => {
  await put({ title: "Capital link", text: "Go to [[the hall|lar://Lararium/#Room%204]]." });
  await story("Capital link");
  await frame("Capital link").locator(".tc-tiddler-body a").first().click({ timeout: LIMIT });
  await drawsAt(`.lar-address-tiddler[data-lar-address="${AT}"]`);
  await onePlace();
});

step("P2 an embed in capitals draws the page's words", async () => {
  await put({ title: "Capital embed", text: "<div class='probe-embed'>{{lar://LARARIUM/#Room%204}}</div>" }, { title: "Capital widget", text: `<div class="probe-widget"><$lar-wiki address="lar://Lararium/"><$transclude $tiddler="Room 4"/></$lar-wiki></div>` });
  await story("Capital embed");
  await drawsAt(".probe-embed");
  await story("Capital widget");
  await drawsAt(".probe-widget");
  await put({ title: "Capital word", text: `<div class="probe-word"><$lar-wiki address="Lararium"><$transclude $tiddler="Room 4"/></$lar-wiki></div>` });
  await story("Capital word");
  await drawsAt(".probe-word");
  await onePlace();
});

step("P3 CONTROL: the wiki's own word opens and embeds it", async () => {
  await put({ title: "Plain embed", text: `<div class='probe-plain'>{{${AT}}}</div>` });
  await story("Plain embed");
  await drawsAt(".probe-plain");
  await onePlace();
});

step("P4 a realm before the address opens the same page", async () => {
  await put({ title: "Realm link", text: "Go to [[the hall|lararium:lar:///#Room%204]] and <div class='probe-realm'>{{Lararium:lar:///#Room%204}}</div>" });
  await story("Realm link");
  await drawsAt(".probe-realm");
  await frame("Realm link").locator(".tc-tiddler-body a").first().click({ timeout: LIMIT });
  await drawsAt(`.lar-address-tiddler[data-lar-address="${AT}"]`);
  await onePlace();
});

step("P5 an address typed in capitals saves under the wiki's own word", async () => {
  await put({ title: "Letter", text: "See " });
  await story("Letter");
  await frame("Letter").locator(`button[class*="Buttons%2Fedit"]`).first().click({ timeout: LIMIT });
  const draft = String(await (await page.waitForFunction(() => (window as unknown as Tw).$tw.wiki.findDraft("Letter"), undefined, { timeout: LIMIT })).jsonValue());
  const edit = page.locator(`.tc-tiddler-edit-frame[data-tiddler-title="${draft}"]`);
  await edit.frameLocator("iframe.tc-edit-texteditor").locator("textarea").click({ timeout: LIMIT });
  await page.keyboard.press("Control+End");
  await page.keyboard.type("[[lar://Lararium/#Room%204]] and {{Lararium:lar:///#Room%204}}");
  await page.waitForFunction((t) => String((window as unknown as Tw).$tw.wiki.getTiddlerText(t)).endsWith("}}"), draft, { timeout: LIMIT });
  await edit.locator(`button[class*="Buttons%2Fsave"]`).first().click({ timeout: LIMIT });
  await page.waitForFunction(() => (window as unknown as Tw).$tw.wiki.findDraft("Letter") === undefined, undefined, { timeout: LIMIT });
  assert.equal(await page.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddlerText("Letter")), `See [[${AT}]] and {{${AT}}}`);
  await onePlace();
});

step("P6 a name nobody holds draws no words of that page", async () => {
  await put({ title: "Stray", text: "<div class='probe-stray'>{{lar://nowhere-here/#Room%204}}</div><div class='probe-end'>end</div>" });
  await story("Stray");
  await page.locator(".probe-end").first().waitFor({ state: "visible", timeout: LIMIT });
  assert.ok(!(await page.locator(".probe-stray").first().innerText()).includes(WORDS));
  console.log(`P6 a stray name reads: ${JSON.stringify(await page.locator(".probe-stray").first().innerText())} · ${JSON.stringify(await places())}`);
});
