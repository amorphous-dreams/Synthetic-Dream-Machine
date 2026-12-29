/**
 * e2e/approved-plugin — A PERSON SETS CODE ASIDE ON THEIR OWN PAGE, AND TIDDLYWIKI'S RELOAD BAR SAYS WHAT COMES NEXT, walked in a real
 * Chromium on a scratch profile.
 *
 *   A1  two startup modules a person writes in their daemon wiki run at the next load, as TiddlyWiki runs them; the panel lists both as
 *       running and asks approval for neither: the herm alone holds code back (lar:///ha.ka.ba/lares/docs/pono/memory-stage#/promote).
 *   A2  the set-aside press asks for the person's password, and the page keeps its engine and an unfinished word: the core's own reload
 *       bar stands, and nothing reloads by itself.
 *   A3  the bar's own button reloads the page: the module set aside stays still and readable, its neighbour runs, and "let it run again"
 *       brings it back at the load after.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium } from "playwright";
import { standPreview } from "./preview.js";
import { named } from "./page-rest.js";
import { reportsWaits } from "./walk-waits.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";

type Tw = { $tw: any; lares: any };
const PANEL = "$:/lares/ui/promote", BAR = ".tc-plugin-reload-warning";
const STILL = "$:/walk/startup-aside", LEFT = "$:/walk/startup-left", RAN = "$:/temp/walk/ran/";
let baseUrl = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

test("A1 · A2 · A3 a startup module set aside stays still from the person's reload, and the core's own bar offers it", async () => {
  const context = reportsWaits(await browser.newContext({ viewport: { width: 1500, height: 1000 } }));
  await armTestCustody(context, "approved-plugin");
  const page = await context.newPage(), said: string[] = [];
  page.on("console", (line) => said.push(line.text()));
  const faulted = new Promise<never>((_, reject) => page.on("pageerror", reject));
  faulted.catch(() => { /* read by the races below */ });
  const stood = () => Promise.race([faulted, page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined)
    .then(() => page.evaluate(() => (window as unknown as Tw).lares.painted))]);
  const rested = () => page.waitForFunction(() => (window as unknown as Tw).lares.page.unkept().length === 0);
  const ran = (title: string) => page.evaluate((mark) => (window as unknown as Tw).$tw.wiki.getTiddlerText(mark) ?? "", RAN + title);
  await page.goto(baseUrl);
  await stood();
  await Promise.all([page.waitForEvent("load"), named("the new face gets founded", page.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko")))]);
  await stood();
  assert.equal(await page.evaluate(() => (window as unknown as Tw).$tw.lares.here), "daemon", "the page stands the face's own wiki");

  await page.evaluate(({ titles, mark }) => {
    const { $tw } = window as unknown as Tw;
    for (const title of titles) $tw.wiki.addTiddler(new $tw.Tiddler({ title, type: "application/javascript", "module-type": "startup",
      text: `exports.name = ${JSON.stringify(title)}; exports.after = ["startup"]; exports.synchronous = true; exports.startup = function () { $tw.wiki.addTiddler({ title: ${JSON.stringify(mark + title)}, text: "yes" }); };` }, $tw.wiki.getCreationFields()));
  }, { titles: [STILL, LEFT], mark: RAN });
  assert.deepEqual([await ran(STILL), await ran(LEFT), await page.locator(BAR).count()], ["", "", 0], "a module written into a standing engine runs nothing and raises no bar");
  await rested();
  await Promise.all([page.waitForEvent("load"), page.reload()]);
  await stood();
  assert.deepEqual([await ran(STILL), await ran(LEFT)], ["yes", "yes"], "a face's own wiki runs its own modules at a load");

  const listed = page.locator(`[data-tiddler-title="${PANEL}"] section[data-wiki="daemon"] div`, { hasText: STILL });
  const press = async (act: "raise" | "lower"): Promise<void> => {
    await page.evaluate((panel) => { (window as unknown as Tw).$tw.wiki.addTiddler({ title: "$:/StoryList", list: [panel] }); }, PANEL);
    await page.waitForSelector(`[data-tiddler-title="${PANEL}"]`);
    await page.locator(`[data-tiddler-title="${PANEL}"] button`, { hasText: "refresh" }).click();
    await listed.locator(`button[data-act="${act}"]`).click();
  };
  const loadByTheBar = async (): Promise<void> => {
    await page.locator(BAR).waitFor();
    await rested();
    await Promise.all([page.waitForEvent("load"), page.locator(`${BAR} button[aria-label="refresh"]`).click()]);
    await stood();
  };
  const heard = () => `said: ${said.filter((line) => /promot|plugin|refus|kapae/i.test(line)).slice(-6).join(" | ")}`;

  await page.evaluate(() => { const w = window as unknown as Tw & { __same?: boolean }; w.__same = true; w.$tw.wiki.addTiddler({ title: "Draft of 'Soup'", "draft.of": "Soup", "draft.title": "Soup", text: "half a line" }); });
  await press("raise");
  await page.locator(BAR).waitFor();
  assert.equal(await page.locator(`[data-tiddler-title="${PANEL}"] section[data-wiki="daemon"] button[data-act="commit"]`).count(), 0, "a face's own wiki asks approval for nothing");
  assert.deepEqual(await page.evaluate(() => { const w = window as unknown as Tw & { __same?: boolean }; return [w.__same, w.$tw.wiki.getTiddlerText("Draft of 'Soup'")]; }), [true, "half a line"], "the page kept its engine and the unfinished line");
  await loadByTheBar();
  assert.deepEqual([await ran(STILL), await ran(LEFT)], ["", "yes"], `the module set aside stays still and its neighbour runs; ${heard()}`);
  assert.match(await page.evaluate((title) => (window as unknown as Tw).$tw.wiki.getTiddlerText(title) ?? "", STILL), /exports\.startup/, "its words stay readable");

  await press("lower");
  await listed.locator(`button[data-act="raise"]`).waitFor();
  await rested();
  await Promise.all([page.waitForEvent("load"), page.reload()]);
  await stood();
  assert.equal(await ran(STILL), "yes", `a module let go again runs at the next load; ${heard()}`);
  await context.close();
});
