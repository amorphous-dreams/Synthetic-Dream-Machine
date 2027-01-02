/**
 * e2e/a-declined-face-keeps-the-others — A PERSON WHO TURNS BACK FROM A SECOND FACE STANDS AS BEFORE, in a real Chromium
 * (lar:///ha.ka.ba/kina/a-declined-second-face-reads-as-a-broken-house).
 *
 *   D1  gecko stands and writes a page. A second face gets asked for, and the card window gets `not now`. The splash says the faces
 *       here stay, offers one press that goes on with them, and offers no reset. The press stands gecko again, her page whole.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody, blankPaper } from "../../../lararium-node/probes/browser-test-custody.js";
import { pageRested } from "./page-rest.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

type Tw = { $tw: any; lares: any };
const AGAIN = "[data-lar-boot-again]", RESET = "[data-lar-boot-reset]", LINE = "[data-lar-boot-line]";
const paper = blankPaper();
let preview: ChildProcess | undefined, browser: Awaited<ReturnType<typeof chromium.launch>>, page: Page, baseUrl = "";

const stood = async (): Promise<void> => {
  await page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: LIMIT });
  await page.evaluate(() => (window as unknown as Tw).lares.painted);
};
/** Ask for a face by the form, and leave the page loading for it. */
const asks = async (name: string): Promise<void> => {
  await page.waitForFunction(() => { const { $tw, lares } = window as unknown as Tw; return lares.here === "herm" || $tw.lares.wikis?.get("herm")?.status === "open"; }, undefined, { timeout: LIMIT });
  await page.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: ["$:/ControlPanel"] })); });
  const panel = page.locator('.tc-tiddler-frame[data-tiddler-title="$:/ControlPanel"]');
  await panel.locator(".tc-tab-buttons button", { hasText: /^Info$/ }).first().click();
  await panel.locator(".tc-tab-buttons button", { hasText: /^Face$/ }).first().click();
  await panel.locator('input[placeholder="a pet name"]').click(); await page.keyboard.type(name);
  await Promise.all([page.waitForEvent("load"), panel.locator("button", { hasText: "Make a face with this name" }).click()]);
};

beforeAll(async () => {
  const house = await standPreview();
  preview = house.child; baseUrl = house.baseUrl;
  browser = await chromium.launch({ headless: true });
  const context = reportsWaits(await browser.newContext({ viewport: { width: 1300, height: 900 } }));
  await armTestCustody(context, "a-declined-face", paper);
  page = await context.newPage();
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

test("D1 a declined second face leaves the first one standing, and the splash leads back to her", async () => {
  await page.goto(baseUrl); await stood();
  await asks("gecko"); await stood();
  const gecko = await page.evaluate(() => sessionStorage.getItem("lares:tab-face"));
  await page.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "Gecko's own", text: "a gecko wrote this" }, $tw.wiki.getCreationFields())); });
  await pageRested(page, { line: true });

  // The paper lies elsewhere: the door finds no card to type, the window keeps its form, and the person presses `not now`.
  paper.card = "";
  const windowOf = page.context().waitForEvent("page", { predicate: async (p) => { await p.locator('#ceremony-form[data-kind="card"]').waitFor({ state: "visible", timeout: LIMIT }).catch(() => undefined); return p.url().includes("/ceremony.html") && await p.locator('#ceremony-form[data-kind="card"]').isVisible().catch(() => false); }, timeout: LIMIT });
  await asks("newt");
  // The custody door's own hand moves the one mouse of this same window, and two hands on one mouse lose a press: this one needs none.
  await (await windowOf).locator("#ceremony-decline").dispatchEvent("click");

  await page.locator(AGAIN).waitFor({ state: "visible", timeout: LIMIT });
  assert.match(await page.locator(LINE).innerText(), /newt@daemon was not made: .*The faces already here stay as they were/s);
  assert.equal(await page.locator(RESET).isVisible(), false, "no reset stands beside a face that stays whole");
  assert.equal(await page.locator(AGAIN).innerText(), "Go on with the faces already here");

  await Promise.all([page.waitForEvent("load"), page.locator(AGAIN).click()]); await stood();
  assert.equal(await page.evaluate(() => sessionStorage.getItem("lares:tab-face")), gecko);
  assert.equal(await page.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddlerText("Gecko's own")), "a gecko wrote this");
});
