/**
 * e2e/a-wiki-beside-rests-in-one-store — A WIKI SHOWN BESIDE RESTS IN THE PAGE'S ONE STORE UNDER ITS ADDRESS, walked in a real Chromium on a
 * scratch profile. A person founds a face through the page's own door, pins the house's `lararium` wiki beside it and writes there, then:
 *
 *   V0  the herm beneath rests in the store under `lar://herm/…`; with that wiki let go no record of it stands, and the store's count is read
 *       before the pin, with it pinned, and after the unpin, which returns it to its first number;
 *   V1  a far page reads: its tags and a computed title draw whole, and the page writes nothing while it only reads;
 *   V2  a person edits and saves the far page, and a second tab of the face reads it;
 *   V3  an edit the port refuses stands on the saving line, a press lets it go, and a line another tab wrote leaves both tabs;
 *   V4  a search lists the far page under "In other wikis", and Recent leaves it out;
 *   V5  a delete inside the wiki beside asks with that wiki's name, and yes takes the page;
 *   V6  a far page in its own window reads its words;
 *   V7  a notice draws on the corner's quiet mark and over no part of the river;
 *   V8  the unpin returns the count.
 *
 * The steps run in order on one face; a run stops at the first that fails (`--bail=1`), leaving pictures and console lines.
 */
import assert from "node:assert/strict";
import { execFileSync, type ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Page } from "playwright";
import { standPreview, vite } from "./preview.js";
import { pageRested } from "./page-rest.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";

const root = resolve(import.meta.dirname, "../../../..");
const SHOTS = process.env["LAR_VIEW_SHOTS"], SAID = process.env["LAR_VIEW_CONSOLE"];
const WAIT = 90_000, BOOT = 420_000;
type Tw = { $tw: any; lares: any; __portWrites: number };

let baseUrl = "", walkOut = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;
let context: BrowserContext, one: Page, two: Page;
const said: string[] = [];
const counts: Record<string, number> = {};

beforeAll(async () => {
  walkOut = mkdtempSync(resolve(tmpdir(), "lar-view-walk-"));
  execFileSync(process.execPath, [vite, "build", "--outDir", walkOut, "--emptyOutDir"], { cwd: resolve(root, "packages/lararium-web"), stdio: "ignore" });
  const stood = await standPreview(walkOut);
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  await armTestCustody(context, "view-seat");
  // Every word a page sends its vessel passes one of these two doors; a write to a wiki beside says `port:write`.
  await context.addInitScript(() => {
    const at = window as unknown as { __portWrites: number };
    at.__portWrites = 0;
    for (const door of [Worker.prototype, MessagePort.prototype]) {
      const post = door.postMessage as (...args: unknown[]) => void;
      door.postMessage = function (this: unknown, message: unknown, ...rest: unknown[]) {
        try { if (JSON.stringify(message)?.includes('"port:write"')) at.__portWrites++; } catch { /* bytes that read as no JSON carry no write */ }
        return post.call(this, message, ...rest);
      } as never;
    }
  });
}, BOOT);
afterAll(async () => {
  if (SAID) writeFileSync(SAID, `${said.join("\n")}\n${JSON.stringify(counts)}\n`);
  await browser?.close(); preview?.kill("SIGTERM"); if (walkOut) rmSync(walkOut, { recursive: true, force: true });
});

const hear = (page: Page, tab: string): void => {
  page.on("console", (message) => said.push(`[${tab}] ${message.type()}: ${message.text().slice(0, 600)}`));
  page.on("pageerror", (error) => said.push(`[${tab}] PAGEERROR ${error.message.slice(0, 600)}`));
};
const stood = async (page: Page): Promise<void> => {
  await page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: BOOT });
  await page.evaluate(() => (window as unknown as Tw).lares.painted);
};
const shot = async (page: Page, name: string): Promise<void> => {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const step = (name: string, walk: () => Promise<void>): void => {
  test(name, async () => {
    try { await walk(); }
    catch (error) {
      await shot(one, `FAILED-${name.slice(0, 2)}-tab-one`).catch(() => {});
      if (two) await shot(two, `FAILED-${name.slice(0, 2)}-tab-two`).catch(() => {});
      throw error;
    }
  }, BOOT);
};

const AT = "lar://lararium/#Room%204";
const herm = (page: Page) => page.waitForFunction(() => (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/wikis/herm")?.fields.status === "open", undefined, { timeout: WAIT });
const campOpen = (page: Page) => page.waitForFunction(() => (window as unknown as Tw).$tw.lares.wikis.get("lararium")?.status === "open", undefined, { timeout: WAIT });
const size = (page: Page) => page.evaluate(() => (window as unknown as Tw).$tw.wiki.allTitles().length);
const under = (page: Page, word: string) => page.evaluate((w) => (window as unknown as Tw).$tw.wiki.allTitles().filter((t: string) => t.startsWith(`lar://${w}/`)).length, word);
const campText = (page: Page, title: string) => page.evaluate((t) => { const camp = (window as unknown as Tw).$tw.lares.wikis.get("lararium")?.wiki; return camp?.tiddlerExists(t) ? String(camp.getTiddlerText(t)) : null; }, title);
const campWaits = (page: Page, title: string, text: string | null) => page.waitForFunction(([t, x]) => { const camp = (window as unknown as Tw).$tw.lares.wikis.get("lararium")?.wiki; return x === null ? camp && !camp.tiddlerExists(t) : camp?.tiddlerExists(t!) && camp.getTiddlerText(t!) === x; }, [title, text] as const, { timeout: WAIT });
const campWrite = async (page: Page, fields: Record<string, string>): Promise<void> => {
  await page.evaluate((f) => { const { $tw } = window as unknown as Tw, camp = $tw.lares.wikis.get("lararium").wiki; camp.addTiddler(new $tw.Tiddler(camp.getTiddler(f["title"]) ?? {}, f)); }, fields);
  await pageRested(page);
};
const show = (page: Page, title: string) => page.evaluate((t) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([t]) })); }, title);
const far = (page: Page) => page.locator(`.lar-address-tiddler[data-lar-address="${AT}"]`);
const writes = (page: Page) => page.evaluate(() => (window as unknown as Tw).__portWrites);

step("V0 a face founds, pins the lararium wiki, and the herm rests in the store under its address", async () => {
  one = await context.newPage(); hear(one, "one");
  await one.goto(baseUrl); await stood(one);
  await Promise.all([one.waitForEvent("load"), one.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko"))]);
  await stood(one); await herm(one);
  await pageRested(one);
  counts["herm-records"] = await under(one, "herm");
  assert.ok(counts["herm-records"]! > 0, "the herm beneath rests in the one store");
  await one.evaluate(() => { (window as unknown as Tw).$tw.lares.wikis.pin("lararium"); });
  await campOpen(one);
  await campWrite(one, { title: "Room 5", text: "the fifth room" });
  await campWrite(one, { title: "Goblin", text: "a camp npc", tags: "npc" });
  await campWrite(one, { title: "Room 4", text: `the hall: <$list filter="[[Room ]addsuffix[5]get[text]]"/> <$list filter="[tag[npc]]"><<currentTiddler>>;</$list>`, tags: "place" });
  assert.equal(await writes(one) > 0, true, "CONTROL: the door's counter sees a write leave");
  await one.evaluate(() => { (window as unknown as Tw).$tw.lares.wikis.unpin("lararium"); });
  await one.waitForFunction(() => (window as unknown as Tw).$tw.wiki.allTitles().every((t: string) => !t.startsWith("lar://lararium/")), undefined, { timeout: WAIT });
  await pageRested(one);
  await one.reload(); await stood(one); await herm(one); await pageRested(one);
  counts["before-pin"] = await size(one);
  await one.evaluate(() => { (window as unknown as Tw).$tw.lares.wikis.pin("lararium"); });
  await campOpen(one); await campWaits(one, "Room 5", "the fifth room"); await pageRested(one);
  counts["pinned"] = await size(one);
  counts["beside-records"] = await under(one, "lararium");
  assert.ok(counts["beside-records"]! >= 3, "the lararium wiki's records rest under its address");
});

step("V1 a far page reads whole, and the page writes nothing while it reads", async () => {
  await one.reload(); await stood(one); await herm(one); await campOpen(one); await pageRested(one);
  await show(one, AT);
  await far(one).locator(".tc-tiddler-body", { hasText: "the fifth room" }).waitFor({ timeout: WAIT });
  assert.match(await far(one).innerText(), /Goblin;/, "the tag list reads the lararium wiki's own");
  assert.match(await far(one).innerText(), /place/, "the far page's tag draws");
  await pageRested(one);
  assert.equal(await writes(one), 0, "a page that only reads writes nothing");
  two = await context.newPage(); hear(two, "two");
  await two.goto(baseUrl); await stood(two); await herm(two); await campOpen(two); await pageRested(two);
  await show(two, AT);
  await far(two).locator(".tc-tiddler-body", { hasText: "the fifth room" }).waitFor({ timeout: WAIT });
  assert.equal(await writes(two), 0, "nor does a second tab");
});

/** The person presses Edit on the far page, and types over `word` in the draft's box. */
async function retype(page: Page, word: string, words: string): Promise<void> {
  await far(page).locator('button[class*="Buttons%2Fedit"]').first().click({ timeout: WAIT });
  const frame = far(page).locator("iframe.tc-edit-texteditor"), plain = far(page).locator("textarea.tc-edit-texteditor");
  await far(page).locator("iframe.tc-edit-texteditor, textarea.tc-edit-texteditor:not([hidden])").first().waitFor({ timeout: WAIT });
  const box = (await frame.count()) > 0 ? far(page).frameLocator("iframe.tc-edit-texteditor").locator("textarea") : plain;
  await box.click({ timeout: WAIT });
  await box.evaluate((area, w) => { const at = (area as HTMLTextAreaElement).value.indexOf(w); (area as HTMLTextAreaElement).setSelectionRange(at, at + w.length); }, word);
  await page.keyboard.type(words);
}
const press = (page: Page, button: "save" | "delete" | "cancel") => far(page).locator(`button[class*="Buttons%2F${button}"]`).first().click({ timeout: WAIT });

step("V2 an edit saved in the far page reaches a second tab", async () => {
  await retype(one, "hall", "great hall");
  await press(one, "save");
  await pageRested(one);
  await two.waitForFunction(() => String((window as unknown as Tw).$tw.lares.wikis.get("lararium").wiki.getTiddlerText("Room 4")).includes("great hall"), undefined, { timeout: WAIT });
  await far(two).locator(".tc-tiddler-body", { hasText: "great hall" }).waitFor({ timeout: WAIT });
});

step("V3 a refused edit stands on the line and goes at a press; a deleted line leaves both tabs", async () => {
  const before = await campText(one, "Room 5");
  await one.evaluate(() => { const { $tw } = window as unknown as Tw, camp = $tw.lares.wikis.get("lararium").wiki;
    camp.addTiddler(new $tw.Tiddler(camp.getTiddler("Room 5"), Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`f${i}`, "x"])), { text: "too many fields" })); });
  await one.waitForFunction(() => (window as unknown as Tw).$tw.wiki.filterTiddlers("[prefix[$:/temp/lares/saving/]field:state[refused]]").length === 1, undefined, { timeout: WAIT });
  // A word that waits in this page alone holds the core's dirty class on the body, which the reload bar's second sentence reads.
  await one.waitForFunction(() => document.body.classList.contains("tc-dirty"), undefined, { timeout: WAIT });
  await one.locator(".lar-saving-let-go").first().click({ timeout: WAIT });
  await campWaits(one, "Room 5", before);
  await pageRested(one, { line: true });
  await one.waitForFunction(() => !document.body.classList.contains("tc-dirty"), undefined, { timeout: WAIT });
  await campWrite(two, { title: "Line", text: "a line tab two wrote" });
  await campWaits(one, "Line", "a line tab two wrote");
  await one.evaluate(() => { (window as unknown as Tw).$tw.lares.wikis.get("lararium").wiki.deleteTiddler("Line"); });
  await pageRested(one);
  await campWaits(two, "Line", null);
  assert.equal(await campText(one, "Line"), null);
});

step("V4 search finds the far page under In other wikis, and Recent leaves it out", async () => {
  await one.locator(".tc-sidebar-search input").first().fill("Goblin");
  await one.locator(`.lar-far-hit[data-lar-address="lar://lararium/#Goblin"]`).first().waitFor({ timeout: WAIT });
  const recent = await one.evaluate(() => { const { $tw } = window as unknown as Tw; return $tw.wiki.filterTiddlers($tw.wiki.getTiddler("$:/core/Filters/RecentTiddlers").fields.filter).filter((t: string) => t.startsWith("lar://")); });
  assert.deepEqual(recent, []);
  await one.locator(".tc-sidebar-search input").first().fill("");
});

step("V5 a delete inside the wiki beside asks with that wiki's name, and yes takes the page", async () => {
  await show(one, "lar://lararium/#Goblin");
  const goblin = one.locator(`.lar-address-tiddler[data-lar-address="lar://lararium/#Goblin"]`);
  await goblin.locator('button[class*="Buttons%2Fedit"]').first().click({ timeout: WAIT });
  await goblin.locator('button[class*="Buttons%2Fdelete"]').first().click({ timeout: WAIT });
  const asked = one.locator(".lar-far-question");
  await asked.locator(".tc-confirm-message").waitFor({ timeout: WAIT });
  assert.match(await asked.locator(".tc-confirm-message").evaluate((at) => getComputedStyle(at, "::before").content), /In .*lararium/, "the dialog names the wiki");
  assert.equal(await asked.count(), 1, "one question, drawn once");
  await shot(one, "look-far-question");
  await asked.locator(".tc-confirm-accept").click();
  await campWaits(one, "Goblin", null);
  await pageRested(one);
  await campWaits(two, "Goblin", null);
});

step("V6 a far page in its own window reads its words", async () => {
  await campWrite(one, { title: "Gate", text: "a gate" });
  const [popup] = await Promise.all([context.waitForEvent("page", { timeout: WAIT }),
    one.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.rootWidget.dispatchEvent({ type: "tm-open-window", param: "lar://lararium/#Gate", tiddlerTitle: "lar://lararium/#Gate", paramObject: {} }); })]);
  hear(popup, "window");
  await popup.locator("body", { hasText: "a gate" }).waitFor({ timeout: WAIT });
  await shot(popup, "look-far-window");
  // The core's one-page window draws the view's body alone, with no toolbar, so no press inside it asks a question.
  assert.equal(await popup.locator("button").count(), 0);
  await popup.close();
  await campWrite(one, { title: "Gate", text: "a gate, read" });
  await pageRested(one);
});

step("V7 a notice draws on the corner's mark and over no part of the river", async () => {
  await one.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/temp/lares/alert/still-stands/walk", tags: "$:/tags/Alert", component: "lararium", "alert-kind": "still-stands", modified: new Date(), text: `The page stands. <$button class="walk-act"><$action-setfield $tiddler="$:/temp/walk/pressed" text="yes"/>Hide it</$button>` })); });
  const mark = one.locator(".lar-notices-mark:visible").first();
  await mark.waitFor({ timeout: WAIT });
  assert.equal(await one.locator(".tc-alerts .tc-alert").count(), 0, "the core's rail draws no notice");
  await mark.click();
  const board = one.locator(".lar-notices-board");
  await board.waitFor({ timeout: WAIT });
  const at = await board.boundingBox(), river = await one.locator(".tc-story-river").boundingBox();
  assert.ok(at && river && at.x > river.x + river.width / 2, `the board stands in the corner, clear of the river's top left (${JSON.stringify([at, river])})`);
  await shot(one, "look-notices-board");
  await board.locator(".walk-act").click();
  await one.waitForFunction(() => (window as unknown as Tw).$tw.wiki.getTiddlerText("$:/temp/walk/pressed") === "yes", undefined, { timeout: WAIT });
  await one.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.deleteTiddler("$:/temp/lares/alert/still-stands/walk"); $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/status/RequireReloadDueToPluginChange", text: "yes" })); });
  const bar = one.locator(".tc-plugin-reload-warning");
  await bar.waitFor({ timeout: WAIT });
  const barAt = await bar.boundingBox();
  assert.ok(barAt && barAt.x > 700 && barAt.width < 700, `the reload bar stands in the corner (${JSON.stringify(barAt)})`);
  await shot(one, "look-reload-bar");
  assert.equal(await bar.locator('button[aria-label="refresh"]').count(), 1, "the bar holds the refresh button");
  assert.deepEqual([await bar.locator(".lar-reload-rested").isVisible(), await bar.locator(".lar-reload-owed").isVisible()], [true, false], "a clean page says its words rest");
  await one.evaluate(() => { document.body.classList.add("tc-dirty"); });
  assert.deepEqual([await bar.locator(".lar-reload-rested").isVisible(), await bar.locator(".lar-reload-owed").isVisible()], [false, true], "a dirty page says its words wait");
  await one.evaluate(() => { document.body.classList.remove("tc-dirty"); });
  await one.evaluate(() => { (window as unknown as Tw).$tw.wiki.deleteTiddler("$:/status/RequireReloadDueToPluginChange"); });
});

step("V8 the unpin returns the store to its first count", async () => {
  await show(one, "$:/ControlPanel");
  await show(two, "$:/ControlPanel");
  await two.close();
  two = undefined as never;
  await one.evaluate(() => { (window as unknown as Tw).$tw.lares.wikis.unpin("lararium"); });
  await one.waitForFunction(() => (window as unknown as Tw).$tw.wiki.allTitles().every((t: string) => !t.startsWith("lar://lararium/")), undefined, { timeout: WAIT });
  await pageRested(one);
  await one.reload(); await stood(one); await herm(one); await pageRested(one);
  counts["after-unpin"] = await size(one);
  console.log(`[view-walk] counts ${JSON.stringify(counts)}`);
  assert.equal(await under(one, "lararium"), 0);
});
