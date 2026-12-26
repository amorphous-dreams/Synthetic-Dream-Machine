/**
 * e2e/notes-beside — A NOTE RESTS BESIDE THE TEXT, AND NEVER DROPS OUT OF SIGHT (lar:///ha.ka.ba/course/notes-rest-beside-the-text),
 * walked in a real Chromium on a faceless page standing in the herm.
 *
 *   N1  a person selects a sentence of a canon meme's section, presses "Note this", writes and saves; the words light, and the
 *       meme's own text holds nothing new.
 *   N2  the page reloads: the words light again, and a press on them opens the note.
 *   N3  the sentence changes: the light leaves, and the note stands beneath the page under "This note lost its place", naming the
 *       words it pointed at.
 *   N4  a fresh selection offers to place that note again, and a press does.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Page } from "playwright";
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

test("N1 · N2 · N3 · N4 a note on a sentence outlives a reload, and shows itself when the sentence changes", async () => {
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
  /** Select the first run of at least five words in the section, as a hand would, and answer the words. */
  const select = (): Promise<string> => body.evaluate((at) => {
    const walk = document.createTreeWalker(at, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const found = /\S+(?:[ ]\S+){4}/.exec(node.textContent ?? "");
      if (!found || (node.parentElement as HTMLElement).closest(".lar-mark, h1, h2, h3") !== null) continue;
      const range = document.createRange();
      range.setStart(node, found.index); range.setEnd(node, found.index + found[0].length);
      const selection = document.getSelection()!;
      selection.removeAllRanges(); selection.addRange(range);
      return found[0];
    }
    throw new Error("the section draws no run of five words");
  });
  const textOf = (title: string): Promise<string> => page.evaluate((t) => (window as unknown as Tw).$tw.wiki.getTiddlerText(t) as string, title);

  await open();
  const before = await textOf(SECTION);
  // N1
  const picked = await select();
  const offer = body.locator("xpath=..").locator(".lar-note-this");
  await offer.waitFor({ state: "visible", timeout: STEP });
  await shot(page, "n1-offer");
  await offer.click();
  const draft = page.locator(".tc-tiddler-edit-frame");
  await draft.waitFor({ state: "visible", timeout: STEP });
  const titled = await page.evaluate(() => { const { $tw } = window as unknown as Tw; return $tw.wiki.getTiddler($tw.wiki.filterTiddlers("[is[draft]]")[0]).fields as Record<string, string>; });
  assert.equal(titled["note-of"], SECTION); assert.equal(titled["annotate-text"], picked);
  await page.evaluate((words) => { const { $tw } = window as unknown as Tw; const at = $tw.wiki.filterTiddlers("[is[draft]]")[0]; $tw.wiki.addTiddler(new $tw.Tiddler($tw.wiki.getTiddler(at), { text: words })); }, WORDS);
  await draft.locator('button[class*="Buttons%2Fsave"]').first().click();
  await draft.waitFor({ state: "detached", timeout: STEP });
  await light.waitFor({ state: "visible", timeout: STEP });
  assert.equal(await textOf(SECTION), before, "the meme's own words stand as they stood");
  await landed(page);
  // N2
  await page.goto("about:blank");
  await open();
  await light.waitFor({ state: "visible", timeout: STEP });
  await light.click();
  const card = body.locator("xpath=..").locator(".lar-note-popup .lar-note");
  await card.waitFor({ state: "visible", timeout: STEP });
  assert.match(await card.innerText(), new RegExp(WORDS));
  await shot(page, "n2-read-after-reload");
  await page.mouse.click(5, 5);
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
