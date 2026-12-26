/**
 * e2e/notes-beside — A NOTE RESTS BESIDE THE TEXT, AND NEVER DROPS OUT OF SIGHT (lar:///ha.ka.ba/course/notes-rest-beside-the-text),
 * walked in a real Chromium on a faceless page standing in the herm.
 *
 *   N1  a person drags the mouse over words of a canon meme's section and presses "Note this": a small card opens in the margin,
 *       level with the words and over none of the text, one box with Save and Let go. A reload mid-writing keeps the card and its
 *       typing. Save tints the words, seats a badge in the frame's right margin level with them, and leaves the story river and the
 *       meme's own text as they stood.
 *   N2  the page reloads: the badge stands again, a press on it unfolds the note in the margin and moves no word of the text, and a
 *       second press folds it. A press on the tinted words unfolds it too.
 *   N7  five notes on one line fan as three badges and a count; the count unfolds them all, none over another. A house Persona's
 *       line inside a note leads with its glyph.
 *   N8  a narrow window seats the badge at the end of its words, and an unfolded note lines the foot of the screen.
 *   N5  a drag from one section into the next reads "A note rests in one section; select within one".
 *   N6  an edit beside the noted words leaves the light on them, and the opened note says the words around it changed.
 *   N3  the sentence changes: the light leaves, and the note stands beneath the page under "This note lost its place", naming the
 *       words it pointed at.
 *   N4  a fresh selection offers to place that note again, and a press does.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Locator, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";

let baseUrl = "";
const WAIT = Number(process.env["LAR_PAGE_WAIT"] ?? 240_000), STEP = 30_000;
/** Where the walk leaves its screenshots, where a harness names a folder; absent, it leaves none. */
const SHOTS = process.env["LAR_NOTE_SHOTS"];
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;
beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

type Tw = { $tw: any; lares: any };
const CANON = "lar:///ha.ka.ba/lares/api/pono/local-first", SECTION = `${CANON}#/head`, WORDS = "the walk's own note";
const shot = async (page: Page, name: string): Promise<void> => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/note-${name}.png` }); };
const landed = (page: Page): Promise<unknown> => page.waitForFunction(() => (window as unknown as Tw).lares.page.adaptor.quiescent(), undefined, { timeout: 60_000 });

test("N1–N8 a note rests as a badge beside the words, outlives a reload, refuses two sections, and shows itself when the sentence changes", async () => {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1100 } });
  await armTestCustody(context, "notes-beside");
  const page = await context.newPage();
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(e.message));
  const frame = page.locator(`.tc-tiddler-frame[data-tiddler-title="${CANON}"]`);
  const body = frame.locator(`.lar-ahu[data-uri="${SECTION}"] .dynannotate-chunk`).first();
  const light = body.locator(".tc-dynannotation-annotation-overlay").first();
  /** Open the page and rest it alone in the river. */
  const open = async (): Promise<void> => {
    await page.goto(`${baseUrl}/#lar://herm/ha.ka.ba/lares/api/pono/local-first`);
    await body.waitFor({ state: "visible", timeout: WAIT });
    await page.evaluate((t) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([t]) })); }, CANON);
  };
  type Box = { x: number; y: number; width: number; height: number };
  /** Where the first run of five words in a section stands on the screen (its first and last line boxes), and the words. */
  const run = (at: Locator): Promise<{ words: string; first: Box; last: Box }> => at.evaluate((el) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const found = /\S+(?:[ ]\S+){4}/.exec(node.textContent ?? "");
      if (!found || (node.parentElement as HTMLElement).closest(".lar-mark, h1, h2, h3") !== null) continue;
      const range = document.createRange();
      range.setStart(node, found.index); range.setEnd(node, found.index + found[0].length);
      (node.parentElement as HTMLElement).scrollIntoView({ block: "center" });
      const rects = [...range.getClientRects()].map((r) => ({ x: r.x, y: r.y, width: r.width, height: r.height }));
      return { words: found[0], first: rects[0]!, last: rects[rects.length - 1]! };
    }
    throw new Error("the section draws no run of five words");
  });
  /** Drag the mouse as a hand does, press at one point and release at another. */
  const drag = async (from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> => {
    await page.mouse.move(from.x, from.y); await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 }); await page.mouse.up();
  };
  const select = async (): Promise<{ words: string; top: number }> => {
    const { words, first, last } = await run(body);
    await drag({ x: first.x + 1, y: first.y + first.height / 2 }, { x: last.x + last.width - 1, y: last.y + last.height / 2 });
    const held = await page.evaluate(() => document.getSelection()!.toString());
    assert.equal(held.replace(/\s+/g, " ").trim(), words, "the drag holds the words");
    return { words, top: first.y };
  };
  const textOf = (title: string): Promise<string> => page.evaluate((t) => (window as unknown as Tw).$tw.wiki.getTiddlerText(t) as string, title);

  await open();
  const before = await textOf(SECTION);
  // N1
  const { words: picked, top } = await select();
  const offer = body.locator("xpath=..").locator(".lar-note-this");
  await offer.waitFor({ state: "visible", timeout: STEP });
  await shot(page, "n1-offer");
  await offer.click();
  const rail = body.locator("xpath=..").locator(":scope > .lar-note-rail");
  const badge = rail.locator(".lar-note-badge"), aside = rail.locator(".lar-note-aside");
  const box = async (at: Locator): Promise<Box> => (await at.boundingBox())!;
  /** Both boxes share some of the screen. */
  const meets = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  const card = rail.locator(".lar-note-card");
  await card.waitFor({ state: "visible", timeout: STEP });
  assert.equal(await page.locator(".tc-tiddler-edit-frame").count(), 0, "no full draft opens");
  assert.equal(await card.locator("textarea").count(), 1);
  assert.equal(await card.locator("input").count(), 0);
  const stood = await box(aside);
  assert.ok(Math.abs(stood.y - top) < 6, `the card stands level with its words: ${stood.y} against ${top}`);
  assert.ok(!meets(stood, await box(body)), "the card covers none of the text");
  assert.ok(stood.x + stood.width <= 1500 && stood.width < 500, `the card stands whole on the screen: ${stood.x} ${stood.width}`);
  await card.locator("textarea").click();
  await page.keyboard.type(WORDS, { delay: 20 });
  await shot(page, "n1-card");
  const draft = await page.evaluate(() => { const { $tw } = window as unknown as Tw; return $tw.wiki.getTiddler($tw.wiki.filterTiddlers("[has[lar-note-card]]")[0]).fields as Record<string, string>; });
  assert.equal(draft["note-of"], SECTION); assert.equal(draft["annotate-text"], picked); assert.equal(draft["text"], WORDS);
  assert.equal(await page.locator(".lar-note-refused").count(), 0, "typing in the box raises no popup");
  await landed(page);
  await page.goto("about:blank");
  await open();
  await card.waitFor({ state: "visible", timeout: STEP });
  assert.equal(await card.locator("textarea").inputValue(), WORDS, "a reload keeps the typing");
  const storyBefore = await page.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddlerText("$:/StoryList"));
  await card.locator(".lar-note-save").click();
  await card.waitFor({ state: "detached", timeout: STEP });
  assert.equal(await page.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddlerText("$:/StoryList")), storyBefore, "saving a note keeps the story river in place");
  await light.waitFor({ state: "visible", timeout: STEP });
  await badge.waitFor({ state: "visible", timeout: STEP });
  /** The badge stands in the frame's right margin, level with the first tinted line. */
  const level = async (): Promise<void> => {
    const at = await box(badge), words = await box(light), page = await box(frame), text = await box(body);
    assert.ok(Math.abs(at.y + at.height / 2 - words.y - words.height / 2) < 3, `level with its words: ${at.y} against ${words.y}`);
    assert.ok(at.x >= text.x + text.width - 1 && at.x + at.width <= page.x + page.width, `inside the margin: ${at.x} against ${text.x + text.width} and ${page.x + page.width}`);
  };
  await level();
  assert.equal(await textOf(SECTION), before, "the meme's own words stand as they stood");
  await landed(page);
  // N2
  await page.goto("about:blank");
  await open();
  await light.waitFor({ state: "visible", timeout: STEP });
  await badge.scrollIntoViewIfNeeded();
  await level();
  const held = await box(body);
  await badge.click();
  await aside.waitFor({ state: "visible", timeout: STEP });
  assert.match(await aside.innerText(), new RegExp(WORDS));
  assert.deepEqual(await box(body), held, "unfolding moves no word of the text");
  assert.ok(!meets(await box(aside), held), "the unfolded note covers none of the text");
  await shot(page, "n2-unfolded-after-reload");
  await badge.click();
  await aside.waitFor({ state: "detached", timeout: STEP });
  const tinted = await box(light);
  await page.mouse.click(tinted.x + 20, tinted.y + tinted.height / 2);
  await aside.waitFor({ state: "visible", timeout: STEP });
  await aside.locator(".lar-note-fold").click();
  await aside.waitFor({ state: "detached", timeout: STEP });
  // N7
  await page.evaluate(() => {
    const { $tw } = window as unknown as Tw, first = $tw.wiki.getTiddler($tw.wiki.filterTiddlers("[tag[$:/tags/lares/Note]!has[draft.of]]")[0]);
    const says = ["Map-Wisp (Scryer): the crossing shortens by two days.\n\nLares (Stranger): For whom?", "a third", "a fourth", "a fifth"];
    says.forEach((text, i) => $tw.wiki.addTiddler(new $tw.Tiddler(first, { title: `Fan ${i}`, text })));
  });
  const count = rail.locator(".lar-note-count");
  await count.waitFor({ state: "visible", timeout: STEP });
  assert.equal(await count.innerText(), "+2");
  assert.equal(await rail.locator(".lar-note-badge:visible").count(), 3);
  await shot(page, "n7-fan");
  await count.click();
  await aside.nth(4).waitFor({ state: "visible", timeout: STEP });
  const unfolded = await Promise.all((await aside.all()).map(box));
  for (const [i, a] of unfolded.entries()) for (const b of unfolded.slice(i + 1)) assert.ok(!meets(a, b), "no unfolded note covers another");
  assert.equal(await aside.locator(".lar-glyph-persona").count(), 2, "each Persona's line leads with its glyph");
  await shot(page, "n7-unfolded");
  await page.evaluate(() => { const { $tw } = window as unknown as Tw; for (const title of $tw.wiki.filterTiddlers("[prefix[Fan ]]")) $tw.wiki.deleteTiddler(title); });
  await count.waitFor({ state: "detached", timeout: STEP });
  // N8
  await page.setViewportSize({ width: 600, height: 900 });
  await page.waitForFunction(() => document.querySelector('.lar-note-rail[data-lar-badges="inline"]') !== null, undefined, { timeout: STEP });
  await badge.scrollIntoViewIfNeeded();
  const end = await body.locator(".tc-dynannotation-annotation-overlay").last().boundingBox(), small = await box(badge);
  assert.ok(Math.abs(small.x - end!.x - end!.width) < 6 && Math.abs(small.y - end!.y) < 12, `at the end of its words: ${JSON.stringify([small, end])}`);
  const sheet = await box(aside);
  assert.ok(Math.abs(sheet.y + sheet.height - 900) < 2 && sheet.width >= 580, `along the screen's foot: ${JSON.stringify(sheet)}`);
  await shot(page, "n8-narrow");
  await aside.locator(".lar-note-fold").click();
  await aside.waitFor({ state: "detached", timeout: STEP });
  await page.setViewportSize({ width: 1500, height: 1100 });
  await page.waitForFunction(() => document.querySelector('.lar-note-rail[data-lar-badges="inline"]') === null, undefined, { timeout: STEP });
  // N5
  const sections = frame.locator(".lar-ahu[data-uri] > .lar-ahu-body .dynannotate-chunk");
  const here = await run(body);
  const next = await sections.nth(1).evaluate((el) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      if ((node.textContent ?? "").trim().length < 8 || (node.parentElement as HTMLElement).closest(".lar-mark") !== null) continue;
      const range = document.createRange();
      range.setStart(node, 0); range.setEnd(node, 8);
      const r = range.getClientRects()[0];
      if (r) return { x: r.x + r.width, y: r.y + r.height / 2 };
    }
    throw new Error("the second section draws no words");
  });
  assert.ok(next.y > here.first.y && next.y < 1100, `both ends stand on screen: ${here.first.y} ${next.y}`);
  await drag({ x: here.first.x + 1, y: here.first.y + here.first.height / 2 }, next);
  const refused = frame.locator('.lar-note-refused[data-code="two-sections"]');
  await refused.waitFor({ state: "visible", timeout: STEP });
  assert.equal(await refused.innerText(), "A note rests in one section; select within one");
  await page.waitForTimeout(1500);
  assert.ok(await refused.isVisible(), "the sentence stays");
  assert.equal(await frame.locator(".lar-note-this:visible").count(), 0, "no note on offer");
  await shot(page, "n5-two-sections");
  await page.mouse.click(5, 5);
  // N6
  const whole = await textOf(SECTION);
  await page.evaluate(([t, words]) => { const { $tw } = window as unknown as Tw; const at = $tw.wiki.getTiddler(t); $tw.wiki.addTiddler(new $tw.Tiddler(at, { text: (at.fields.text as string).replace(words!, `Lately, ${words}`) })); }, [SECTION, picked]);
  await light.waitFor({ state: "visible", timeout: STEP });
  await light.scrollIntoViewIfNeeded();
  await badge.click();
  await aside.locator(".lar-note-moved").waitFor({ state: "visible", timeout: STEP });
  await shot(page, "n6-words-alone");
  assert.notEqual(await textOf(SECTION), whole);
  // N3
  await page.evaluate(([t, words]) => { const { $tw } = window as unknown as Tw; const at = $tw.wiki.getTiddler(t); const first = words!.split(" ")[0]!; $tw.wiki.addTiddler(new $tw.Tiddler(at, { text: (at.fields.text as string).replace(words!, `Changed${first} words now stand in this place`) })); }, [SECTION, picked]);
  const lost = frame.locator(".lar-note-lost");
  await lost.waitFor({ state: "visible", timeout: STEP });
  const said = await lost.innerText();
  assert.match(said, /This note lost its place/); assert.ok(said.includes(picked) && said.includes(WORDS), said);
  assert.equal(await light.count(), 0, "no light stands over words that changed");
  assert.equal(await badge.count(), 0, "and no badge beside them");
  assert.ok(await lost.locator(".lar-note-badge-hollow").isVisible(), "the lost note draws a hollow badge");
  await lost.scrollIntoViewIfNeeded();
  await shot(page, "n3-lost");
  // N4
  await select();
  const again = body.locator("xpath=..").locator(".lar-note-replace");
  await again.waitFor({ state: "visible", timeout: STEP });
  await again.click();
  await lost.waitFor({ state: "detached", timeout: STEP });
  await light.waitFor({ state: "visible", timeout: STEP });
  await shot(page, "n4-placed-again");
  assert.deepEqual(faults, [], "the page raised no error");
  await context.close();
});
