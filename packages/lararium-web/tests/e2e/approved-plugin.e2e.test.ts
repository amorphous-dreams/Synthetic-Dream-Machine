/**
 * e2e/approved-plugin — A PERSON APPROVES CODE ON THEIR OWN PAGE, AND TIDDLYWIKI'S RELOAD BAR SAYS WHAT COMES NEXT, walked in a real
 * Chromium on a scratch profile.
 *
 *   A1  a startup module a person writes in their daemon wiki rests as words and runs nothing; the approvals panel lists it.
 *   A2  the approve press asks for the person's password, and the page keeps its engine and an unfinished word: the core's own reload
 *       bar stands, and nothing reloads by itself.
 *   A3  the bar's own button reloads the page, and the approved module runs there. CONTROL: a second module nobody approved stays still.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";

type Tw = { $tw: any; lares: any };
const PANEL = "$:/lares/ui/promote", BAR = ".tc-plugin-reload-warning";
const APPROVED = "$:/walk/startup-approved", LEFT = "$:/walk/startup-left", RAN = "$:/temp/walk/ran/";
// clockless: H — every wait below rests on the page's own word; Playwright demands a number, and zero names no limit.
const FOREVER = { timeout: 0 };
let baseUrl = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

test("A1 · A2 · A3 an approved startup module waits for the person's reload, and the core's own bar offers it", async () => {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  await armTestCustody(context, "approved-plugin");
  const page = await context.newPage(), said: string[] = [];
  page.on("console", (line) => said.push(line.text()));
  const faulted = new Promise<never>((_, reject) => page.on("pageerror", reject));
  faulted.catch(() => { /* read by the races below */ });
  const stood = () => Promise.race([faulted, page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, FOREVER)
    .then(() => page.evaluate(() => (window as unknown as Tw).lares.painted))]);
  const rested = () => page.waitForFunction(() => (window as unknown as Tw).lares.page.unkept().length === 0, undefined, FOREVER);
  const ran = (title: string) => page.evaluate((mark) => (window as unknown as Tw).$tw.wiki.getTiddlerText(mark) ?? "", RAN + title);
  await page.goto(baseUrl);
  await stood();
  await Promise.all([page.waitForEvent("load"), page.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko"))]);
  await stood();
  assert.equal(await page.evaluate(() => (window as unknown as Tw).$tw.lares.here), "daemon", "the page stands the face's own wiki");

  await page.evaluate(({ titles, mark }) => {
    const { $tw } = window as unknown as Tw;
    for (const title of titles) $tw.wiki.addTiddler(new $tw.Tiddler({ title, type: "application/javascript", "module-type": "startup",
      text: `exports.name = ${JSON.stringify(title)}; exports.after = ["startup"]; exports.synchronous = true; exports.startup = function () { $tw.wiki.addTiddler({ title: ${JSON.stringify(mark + title)}, text: "yes" }); };` }, $tw.wiki.getCreationFields()));
    $tw.wiki.addTiddler({ title: "$:/StoryList", list: ["$:/lares/ui/promote"] });
  }, { titles: [APPROVED, LEFT], mark: RAN });
  await rested();
  await page.waitForSelector(`[data-tiddler-title="${PANEL}"]`, FOREVER);
  await page.locator(`[data-tiddler-title="${PANEL}"] button`, { hasText: "refresh" }).click(FOREVER);
  const waiting = page.locator(`[data-tiddler-title="${PANEL}"] section[data-wiki] div`, { hasText: APPROVED });
  await waiting.locator(`button[data-act="commit"]`).waitFor(FOREVER);
  assert.deepEqual([await ran(APPROVED), await ran(LEFT), await page.locator(BAR).count()], ["", "", 0], "words nobody approved run nothing and raise no bar");

  await page.evaluate(() => { const w = window as unknown as Tw & { __same?: boolean }; w.__same = true; w.$tw.wiki.addTiddler({ title: "Draft of 'Soup'", "draft.of": "Soup", "draft.title": "Soup", text: "half a line" }); });
  await waiting.locator(`button[data-act="commit"]`).click(FOREVER);
  await page.locator(BAR).waitFor(FOREVER);
  assert.deepEqual(await page.evaluate(() => { const w = window as unknown as Tw & { __same?: boolean }; return [w.__same, w.$tw.wiki.getTiddlerText("Draft of 'Soup'")]; }), [true, "half a line"], "the page kept its engine and the unfinished line");
  assert.equal(await ran(APPROVED), "", "an approval runs nothing in the engine that stands");

  await rested();
  await Promise.all([page.waitForEvent("load"), page.locator(`${BAR} button[aria-label="refresh"]`).click(FOREVER)]);
  await stood();
  assert.deepEqual([await ran(APPROVED), await ran(LEFT)], ["yes", ""], `the approved module runs after the reload, and the other stays still; said: ${said.filter((line) => /promot|plugin|refus/i.test(line)).slice(-6).join(" | ")}`);
  await context.close();
});
