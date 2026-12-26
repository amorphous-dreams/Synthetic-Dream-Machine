/**
 * e2e/notes-beside — A NOTE RESTS BESIDE THE TEXT, AND NEVER DROPS OUT OF SIGHT (lar:///ha.ka.ba/course/notes-rest-beside-the-text),
 * walked in a real Chromium on a faceless page standing in the herm.
 *
 *   N1  a person drags the mouse over words of a canon meme's section and presses "Note this": a small card opens beside the words,
 *       one box with Save and Let go. A reload mid-writing keeps the card and its typing. Save lights the words, and the meme's
 *       own text holds nothing new.
 *   N2  the page reloads: the words light again, and a press on them opens the note.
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

test("N1–N6 a note card beside the words outlives a reload, refuses two sections, and shows itself when the sentence changes", async () => {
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
  const select = async (): Promise<{ words: string; bottom: number }> => {
    const { words, first, last } = await run(body);
    await drag({ x: first.x + 1, y: first.y + first.height / 2 }, { x: last.x + last.width - 1, y: last.y + last.height / 2 });
    const held = await page.evaluate(() => document.getSelection()!.toString());
    assert.equal(held.replace(/\s+/g, " ").trim(), words, "the drag holds the words");
    return { words, bottom: last.y + last.height };
  };
  const textOf = (title: string): Promise<string> => page.evaluate((t) => (window as unknown as Tw).$tw.wiki.getTiddlerText(t) as string, title);

  await open();
  const before = await textOf(SECTION);
  // N1
  const { words: picked, bottom } = await select();
  const offer = body.locator("xpath=..").locator(".lar-note-this");
  await offer.waitFor({ state: "visible", timeout: STEP });
  await shot(page, "n1-offer");
  await offer.click();
  const card = body.locator("xpath=..").locator(".lar-note-card");
  await card.waitFor({ state: "visible", timeout: STEP });
  assert.equal(await page.locator(".tc-tiddler-edit-frame").count(), 0, "no full draft opens");
  assert.equal(await card.locator("textarea").count(), 1);
  assert.equal(await card.locator("input").count(), 0);
  const stood = (await card.boundingBox())!;
  assert.ok(stood.y >= bottom - 2 && stood.y - bottom < 40, `the card stands under its words: ${stood.y} against ${bottom}`);
  assert.ok(stood.width < 500, `a small card: ${stood.width}`);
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
  await card.locator(".lar-note-save").click();
  await card.waitFor({ state: "detached", timeout: STEP });
  await light.waitFor({ state: "visible", timeout: STEP });
  assert.equal(await textOf(SECTION), before, "the meme's own words stand as they stood");
  await landed(page);
  // N2
  await page.goto("about:blank");
  await open();
  await light.waitFor({ state: "visible", timeout: STEP });
  await light.scrollIntoViewIfNeeded();
  await light.click();
  const opened = body.locator("xpath=..").locator(".lar-note-popup .lar-note");
  await opened.waitFor({ state: "visible", timeout: STEP });
  assert.match(await opened.innerText(), new RegExp(WORDS));
  await shot(page, "n2-read-after-reload");
  await page.mouse.click(5, 5);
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
  await light.click();
  await body.locator("xpath=..").locator(".lar-note-moved").waitFor({ state: "visible", timeout: STEP });
  await shot(page, "n6-words-alone");
  await page.mouse.click(5, 5);
  assert.notEqual(await textOf(SECTION), whole);
  // N3
  await page.evaluate(([t, words]) => { const { $tw } = window as unknown as Tw; const at = $tw.wiki.getTiddler(t); const first = words!.split(" ")[0]!; $tw.wiki.addTiddler(new $tw.Tiddler(at, { text: (at.fields.text as string).replace(words!, `Changed${first} words now stand in this place`) })); }, [SECTION, picked]);
  const lost = frame.locator(".lar-note-lost");
  await lost.waitFor({ state: "visible", timeout: STEP });
  const said = await lost.innerText();
  assert.match(said, /This note lost its place/); assert.ok(said.includes(picked) && said.includes(WORDS), said);
  assert.equal(await light.count(), 0, "no light stands over words that changed");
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
