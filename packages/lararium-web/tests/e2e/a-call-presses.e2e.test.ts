/**
 * e2e/a-call-presses — A `lares` CALL WRITTEN IN A PAGE'S WORDS, PRESSED BY A HAND (lar:///ha.ka.ba/course/the-grammar-stands-on-a-raw-wiki),
 * walked in a real Chromium on the page standing in the herm. The grammar's sigil reads the call's keys; the house's press
 * (templates/sigil/lares-press) draws the button and the answer card under it.
 *
 *   C1  a page whose words hold one call draws one button; a press lays an answered card under it that names the page asked for (the page itself, or the house's word that it still travels).
 *   C2  a call written in another call's label draws its own button, and a press on it lays its own card: two answers, two places.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

let baseUrl = "";
/** Where the walk leaves its screenshots, where a harness names a folder; absent, it leaves none. */
const SHOTS = process.env["LAR_CALL_SHOTS"];
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;
beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

type Tw = { $tw: any; lares: any };
const shot = async (page: Page, name: string): Promise<void> => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/call-${name}.png` }); };
const ASKED = "lar:///ha.ka.ba/lares/api/pono/local-first";

test("C1 · C2 a call in a page's words draws its button, and a press lays its answer under it", async () => {
  const context = reportsWaits(await browser.newContext({ viewport: { width: 1500, height: 1000 } }));
  await armTestCustody(context, "a-call-presses");
  const page = await context.newPage();
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(e.message));
  await page.goto(baseUrl);
  await page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: LIMIT });
  await page.evaluate(() => (window as unknown as Tw).lares.painted);
  /** Lay a page of plain words holding `text`, and open it alone in the story. */
  const open = async (title: string, text: string): Promise<void> => {
    await page.evaluate(([t, words]) => {
      const { $tw } = window as unknown as Tw;
      $tw.wiki.addTiddler(new $tw.Tiddler({ title: t, type: "text/vnd.tiddlywiki", text: words }));
      $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([t]) }));
    }, [title, text] as const);
    await page.locator(`.tc-tiddler-frame[data-tiddler-title="${title}"]`).waitFor({ state: "visible", timeout: LIMIT });
  };

  // C1: one call, one button, one answered card.
  await open("A page that asks", `The house holds a page on working local-first: <<~ lares get=\`${ASKED}\`>>`);
  const frame = page.locator('.tc-tiddler-frame[data-tiddler-title="A page that asks"]');
  const buttons = frame.locator("button.lar-lares-call");
  await buttons.first().waitFor({ state: "visible", timeout: LIMIT });
  assert.equal(await buttons.count(), 1, "one call draws one button");
  assert.equal(await frame.locator(".lar-call-card").count(), 0, "nothing was pressed, so no card stands");
  await buttons.first().click();
  const card = frame.locator(".lar-call-card.lar-call-band-answered");
  await card.waitFor({ state: "visible", timeout: LIMIT });
  assert.match(await card.innerText(), /local-first/i, "the card names the page asked for");
  await shot(page, "c1-answered");

  // C2: a call in a call's label keeps its own button and its own answer.
  await open("A page that asks twice", `<<~ lares act=<<~ lares get=\`${ASKED}\`>> >>`);
  const twice = page.locator('.tc-tiddler-frame[data-tiddler-title="A page that asks twice"]');
  const both = twice.locator("button.lar-lares-call");
  await both.first().waitFor({ state: "visible", timeout: LIMIT });
  assert.equal(await both.count(), 2, "the call in the label draws a button of its own");
  await both.nth(1).click();
  await twice.locator(".lar-call-card").first().waitFor({ state: "visible", timeout: LIMIT });
  const inner = await twice.locator(".lar-call-card").count();
  await both.first().click({ position: { x: 3, y: 3 } });
  await page.waitForFunction((n) => document.querySelectorAll('.tc-tiddler-frame[data-tiddler-title="A page that asks twice"] .lar-call-card').length > n, inner, { timeout: LIMIT });
  await shot(page, "c2-two-answers");
  assert.deepEqual(faults, [], "the page threw nothing");
  await context.close();
});
