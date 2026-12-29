/**
 * e2e/palette-acts — THE COMMAND PALETTE LISTS THE HOUSE (lar:///ha.ka.ba/course/the-palette-lists-every-affordance), walked in a
 * real Chromium on a founded face, whose daemon wiki holds no carrier and reads the house's acts from the herm beneath.
 *
 *   P1  the palette opens by its own key, and part of an act's name lists it by bearing with its one line; the wiki open beside
 *       the face lists too.
 *   P2  choosing a read that needs no word runs it through the herm's call door and shows its answer.
 *   P3  a half-remembered word ("summon") finds spirit om, marked `terminal` with the raw mark on hover; its card says it runs at
 *       a terminal, offers no Run, and Copy puts the line with the typed words on the clipboard. A seat's act says the same of
 *       its seat.
 *   P4  the page's own acts: the Notes tab turns and the palette switches; before the founding, on the herm page, Note this lays a
 *       card on selected words.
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
const SHOTS = process.env["LAR_PALETTE_SHOTS"];
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;
beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

type Tw = { $tw: any; lares: any };
const shot = async (page: Page, name: string): Promise<void> => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/palette-${name}.png` }); };

test("P1–P4 the palette lists every house act, runs one through the call door, and holds the page's own acts", async () => {
  const context = reportsWaits(await browser.newContext({ viewport: { width: 1500, height: 1000 } }));
  await armTestCustody(context, "palette-acts");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const page = await context.newPage();
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(e.message));
  const stood = (): Promise<unknown> => page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: LIMIT })
    .then(() => page.evaluate(() => (window as unknown as Tw).lares.painted));
  await page.goto(baseUrl);
  await stood();
  const palette = page.locator(".commandpalette"), lines = palette.locator(".commandpaletteresult");
  const card = page.locator(".lar-act-call").first();
  /** Open the palette by its command-mode key and search. */
  const search = async (terms: string): Promise<void> => {
    await page.keyboard.press("Control+Shift+P");
    await palette.locator("input").waitFor({ state: "visible", timeout: LIMIT });
    await page.keyboard.type(terms);
  };
  const choose = async (line: string): Promise<void> => {
    const at = await lines.allInnerTexts();
    const want = at.findIndex((text) => text.startsWith(line));
    assert.ok(want >= 0, `the palette lists ${line}; it lists ${at.slice(0, 8).join(" | ")}`);
    await lines.nth(want).click();
    await palette.waitFor({ state: "hidden", timeout: LIMIT });
  };

  // P0: Note this, on words selected in a canon section, on the faceless page standing in the herm.
  const CANON = "lar:///ha.ka.ba/lares/api/pono/local-first";
  await page.evaluate((t) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([t]) })); }, CANON);
  const words = page.locator(`.tc-tiddler-frame[data-tiddler-title="${CANON}"] .lar-ahu[data-uri="${CANON}#/head"] .dynannotate-chunk p`).first();
  await words.waitFor({ state: "visible", timeout: LIMIT });
  await words.scrollIntoViewIfNeeded();
  // The page rests before the hand measures it: every motion ended, and two frames, one after the other, that agree.
  let at = (await words.boundingBox())!;
  for (let before = ""; before !== JSON.stringify(at); at = (await words.boundingBox())!) {
    before = JSON.stringify(at);
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    // A motion with no end (the HUD mark breathes for as long as it stands) is not one a walk waits out.
    await page.waitForFunction(() => document.getAnimations().every((motion) => motion.playState !== "running" || motion.effect?.getComputedTiming().endTime === Infinity), undefined, { timeout: LIMIT });
  }
  await page.mouse.move(at.x + 2, at.y + 8); await page.mouse.down();
  await page.mouse.move(at.x + 260, at.y + 8, { steps: 12 }); await page.mouse.up();
  await page.locator(".lar-note-this").waitFor({ state: "visible", timeout: LIMIT });
  await search("Note this");
  await choose("Note this");
  await page.waitForFunction((t) => (window as unknown as Tw).$tw.wiki.filterTiddlers("[[]lar.notes:every,writing[]get[note-of]]").some((of: string) => of.startsWith(t)), CANON, { timeout: LIMIT });
  await shot(page, "0-note-this");

  await Promise.all([page.waitForEvent("load"), page.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko"))]);
  await stood();
  await page.waitForFunction(() => (window as unknown as Tw).$tw.lares.wikis?.get("herm")?.status === "open", undefined, { timeout: LIMIT });

  // P1
  await search("status.foll");
  const found = await lines.allInnerTexts();
  assert.match(found[0] ?? "", /^engine\.status\.follows · \S/, "the act lists by bearing with its one line");
  await shot(page, "1-found");
  // P2
  await choose("engine.status.follows");
  await card.locator(".lar-call-band-answered, .lar-call-band-void").first().waitFor({ state: "visible", timeout: LIMIT });
  assert.equal(await card.locator(".lar-call-band-answered").count(), 1, `P2 waits on the forges arm's card (the events verb): the card reads ${await card.innerText()}`);
  assert.match(await card.locator("pre").innerText(), /\S/, "the answer shows");
  await shot(page, "2-answer");
  await search("wiki he");
  assert.ok((await lines.allInnerTexts()).includes("wiki herm · open beside this page"), "the open wiki lists");
  await shot(page, "3-wikis");
  await page.keyboard.press("Escape");

  // P3
  await search("summon");
  const summoned = await lines.allInnerTexts();
  assert.ok(summoned.some((text) => /^face\.spirit\.wakes · [^\[]* · terminal$/.test(text)), `summon finds spirit om, marked: ${summoned.join(" | ")}`);
  const mark = lines.filter({ hasText: "face.spirit.wakes" }).first();
  assert.equal(await mark.getAttribute("title"), "handler/host", "the raw mark stays on hover");
  await shot(page, "4-summon");
  await choose("face.spirit.wakes");
  assert.equal(await card.locator(".lar-act-where").innerText(), "This act runs at a terminal. This page cannot run it.");
  assert.equal(await card.locator(".lar-act-run").count(), 0, "no Run where the page cannot run the act");
  await card.locator(".lar-act-arg", { hasText: "pet" }).locator("input").first().fill("tern");
  await page.waitForFunction(() => document.querySelector(".lar-act-line")?.textContent === "lares spirit om tern", undefined, { timeout: LIMIT });
  await card.locator(".lar-act-copy").click();
  await page.waitForFunction(() => navigator.clipboard.readText().then((text) => text === "lares spirit om tern"), undefined, { timeout: LIMIT });
  assert.equal(await card.locator(".lar-call-card").count(), 0, "nothing was called, so nothing reads answered");
  await shot(page, "5-spirit-om");
  await search("engine.work.reads");
  await choose("engine.work.reads");
  assert.match(await card.locator(".lar-act-where").innerText(), /^This act runs in an AI session's seat/);
  assert.equal(await card.locator(".lar-act-line").innerText(), 'act(address="lar:///engine.work.reads")');
  await shot(page, "6-seat");

  // P4
  await search("Notes tab");
  await choose("Notes tab");
  await page.locator(".tc-sidebar-lists").getByText("No notes stand in this wiki.").waitFor({ state: "visible", timeout: LIMIT });
  const paletteNow = (): Promise<string> => page.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddlerText("$:/palette") ?? "");
  const before = await paletteNow();
  await search("Palette: switch");
  await choose("Palette: switch");
  assert.notEqual(await paletteNow(), before, "the palette switched");
  assert.deepEqual(faults, [], "no page error");
}, 0);
