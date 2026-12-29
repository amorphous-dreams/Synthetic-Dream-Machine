/**
 * e2e/meme-view — A MEME IN THE STORY RIVER READS LIKE ITS FILE (lar:///ha.ka.ba/memory/rulings/a-meme-reads-like-its-file), walked
 * in a real Chromium on a faceless page standing in the herm.
 *
 *   M1  a canon page draws whole between its file's marks: the declaration, the head and the body's opening mark above its words,
 *       the closing mark and the release beneath, each section under its own mark. Hovering a mark shows the literal sigil the
 *       file holds there, and no meta fence draws.
 *   M2  a press on a red mark unfolds that tiddler's info panel beneath the mark, every tab the core tags; a second press folds
 *       it. The page's own marks open the page's panel, a section's mark the section's.
 *   M3  a section's pencil opens its editor in place, under the mark its page draws; the river holds the page, and cancel leaves nothing.
 *   M4  a palette a person chooses paints the next page load from its first paint, and no alert speaks of it.
 *   CONTROL: a plain tiddler draws no mark.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { pageRested } from "./page-rest.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

let baseUrl = "";
/** Where the walk leaves its screenshots, where a harness names a folder; absent, it leaves none. */
const SHOTS = process.env["LAR_MEME_SHOTS"];
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

type Tw = { $tw: any; lares: any };
const CANON = "lar:///ha.ka.ba/lares/api/pono/local-first", SECTION = `${CANON}#/head`;
const shot = async (page: Page, name: string): Promise<void> => {
  if (!SHOTS) return;
  await page.waitForFunction(() => document.getAnimations().every((motion) => motion.playState !== "running"), undefined, { timeout: 5000 }).catch(() => { /* a motion that never rests draws as it stands */ });
  await page.screenshot({ path: `${SHOTS}/meme-${name}.png` });
};

test("M1 · M2 · M3 a canon page reads like its file: quiet marks in file order, literal sigils on hover, a mark unfolds its info panel and a pencil edits its section in place", async () => {
  const context = reportsWaits(await browser.newContext({ viewport: { width: 1500, height: 1000 } }));
  await armTestCustody(context, "meme-view");
  const page = await context.newPage();
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(e.message));
  await page.goto(`${baseUrl}/#lar://herm/ha.ka.ba/lares/api/pono/local-first`);
  const meme = page.locator(`.tc-tiddler-frame[data-tiddler-title="${CANON}"] .lar-meme`);
  await meme.waitFor({ state: "visible", timeout: LIMIT }).catch(async () => {
    if (process.env["LAR_SHOTS"]) await page.screenshot({ path: `${process.env["LAR_SHOTS"]}/meme-view-never-drew.png` });
    const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
    throw new Error(`the canon meme never drew; the page reads "Local-First Software": ${text.includes("Local-First Software")}; faults: ${faults.join(" | ")}; page: ${text.slice(0, 600)}`);
  });
  await page.evaluate((t) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([t]) })); }, CANON);
  // M1: the file the records recompose to, asked of the page's own wiki, measures what the page draws.
  const drawn = await page.evaluate((t) => {
    const { $tw } = window as unknown as Tw;
    const at = [...document.querySelectorAll(".tc-tiddler-frame")].find((f) => f.getAttribute("data-tiddler-title") === t)!.querySelector(".lar-meme")!;
    return {
      file: $tw.wiki.filterTiddlers("[<t>meme-project[mem]]", { getVariable: (name: string) => (name === "t" ? t : undefined) })[0] as string,
      words: [...at.querySelectorAll(".lar-mark-word")].map((word) => word.textContent),
      tips: [...at.querySelectorAll(".lar-mark-sigil")].map((tip) => tip.textContent ?? ""),
      shown: [...at.querySelectorAll(".lar-mark-sigil")].filter((tip) => getComputedStyle(tip).display !== "none").length,
      sections: [...at.querySelectorAll(".lar-ahu")].map((part) => part.getAttribute("data-uri")),
      panels: at.querySelectorAll(".lar-mark-info").length,
      fences: at.querySelectorAll(".lar-meme-meta").length,
    };
  }, CANON);
  assert.ok(drawn.file.length > 0, "the page's wiki recomposes the meme's file");
  assert.deepEqual(drawn.words.slice(0, 3), ["!DOCTYPE", "SOH", "STX"], "the opening line names what the file holds above the words");
  assert.deepEqual(drawn.words.slice(-2), ["ETX", "EOT"], "the closing line names the closing mark and the release");
  assert.ok(drawn.sections.includes(SECTION), `the page draws its sections in place (${drawn.sections.join(", ")})`);
  assert.equal(drawn.shown, 0, "no sigil shows until a hand hovers its mark");
  assert.equal(drawn.panels, 0, "every info panel rests folded");
  assert.equal(drawn.fences, 0, "no meta fence draws");
  // Every hover text stands in the file, in the file's order; the closing mark alone draws bare, since the file's own carries the check.
  const measure = drawn.file.replace(/^(<<\^ code=`&#x0003;`) bcc=`[^`]+`>>$/m, "$1>>");
  let offset = 0;
  for (const tip of drawn.tips) {
    const found = measure.indexOf(tip, offset);
    assert.ok(found >= 0, `the file holds ${JSON.stringify(tip)} after offset ${offset}`);
    offset = found + tip.length;
  }
  const head = meme.locator(".lar-meme-open .lar-mark").nth(1);
  await head.hover();
  const tip = head.locator(".lar-mark-sigil");
  await tip.waitFor({ state: "visible", timeout: LIMIT });
  assert.match(await tip.innerText(), /^<<\^ code=`&#x0001;`.* to=`lar:\/\/\/ha\.ka\.ba\/lares\/api\/pono\/local-first`>>$/, "hovering the head's mark shows the head sigil the file holds");
  await shot(page, "m1-head-hovered");
  // M2: a red mark unfolds its own tiddler's info panel, and folds it again.
  const mark = meme.locator(`.lar-ahu[data-uri="${SECTION}"] > header .lar-mark`);
  const tabs = await page.evaluate(() => (window as unknown as Tw).$tw.wiki.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/TiddlerInfo]!has[draft.of]]").length as number);
  for (const { title, word, name } of [{ title: CANON, word: head.locator(".lar-mark-word"), name: "m2-page-panel" }, { title: SECTION, word: mark.locator(".lar-mark-word"), name: "m2-section-panel" }]) {
    await word.click();
    const panel = meme.locator(`.lar-mark-info[data-lar-info="${title}"]`);
    await panel.waitFor({ state: "visible", timeout: LIMIT });
    assert.equal(await meme.locator(".lar-mark-info").count(), 1, "one press unfolds one panel");
    assert.equal(await panel.locator(".tc-tab-buttons").first().locator("button").count(), tabs, "the panel holds every tab the core tags");
    const below = (await panel.boundingBox())!.y >= (await word.boundingBox())!.y;
    assert.ok(below, "the panel stands beneath its mark");
    await panel.locator(".tc-tab-buttons button", { hasText: "Fields" }).first().click();
    const shown = await page.evaluate((t) => Object.keys((window as unknown as Tw).$tw.wiki.getTiddler(t).fields).filter((f) => f !== "text"), title);
    const drawnFields = await panel.locator(".tc-view-field-name").allInnerTexts();
    assert.deepEqual(drawnFields.map((field) => field.trim()).sort(), [...shown].sort(), "the Fields tab draws that tiddler's own fields");
    await page.mouse.move(0, 0);
    await word.scrollIntoViewIfNeeded();
    await shot(page, name);
    await word.click();
    await panel.waitFor({ state: "detached", timeout: LIMIT });
  }
  // The marks wear the palette's rubric.
  const rubric = await page.evaluate(() => { const { $tw } = window as unknown as Tw;
    const probe = document.body.appendChild(document.createElement("i")); probe.style.color = $tw.wiki.getTiddlerDataCached($tw.wiki.getTiddlerText("$:/palette"))["lar-rubric"];
    const want = getComputedStyle(probe).color; probe.remove();
    return { want, words: [...new Set([...document.querySelectorAll(".lar-meme .lar-mark-word")].map((w) => getComputedStyle(w).color))] }; });
  assert.deepEqual(rubric.words, [rubric.want], "every mark wears the palette's rubric");
  // M3: the section's pencil opens its editor in place: the river stays, the mark stands over the box, and cancel leaves no draft.
  const opener = await mark.locator(".lar-mark-sigil").textContent();
  const section = meme.locator(`.lar-ahu[data-uri="${SECTION}"]`);
  await section.locator("> header .lar-mark-pencil").click();
  // The framed engine seats a hidden textarea beside its iframe, so the box reads as the iframe or a textarea that shows.
  const box = section.locator("> header ~ * textarea:not([hidden]), > header ~ * iframe.tc-edit-texteditor").first();
  await box.waitFor({ state: "visible", timeout: LIMIT });
  assert.deepEqual(await page.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddlerList("$:/StoryList")), [CANON], "the river holds the page alone");
  assert.deepEqual(await page.evaluate(() => { const { $tw } = window as unknown as Tw; return $tw.wiki.filterTiddlers("[is[draft]get[draft.of]]"); }), [SECTION]);
  const above = section.locator("> header .lar-mark");
  assert.equal(await above.locator(".lar-mark-word").innerText(), "#/head");
  assert.equal(await above.locator(".lar-mark-sigil").textContent(), opener, "the editor stands under the mark its page draws");
  await above.hover();
  await shot(page, "m3-section-draft");
  await section.locator(".lar-ahu-cancel").click();
  await box.waitFor({ state: "detached", timeout: LIMIT });
  assert.equal(await page.evaluate(() => (window as unknown as Tw).$tw.wiki.filterTiddlers("[is[draft]]").length), 0, "cancel leaves no draft");
  // CONTROL: a plain tiddler draws no mark.
  await page.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "A plain note", type: "text/vnd.tiddlywiki", text: "plain words" })); new $tw.Story({ wiki: $tw.wiki }).navigateTiddler("A plain note"); });
  const plain = page.locator('.tc-tiddler-frame[data-tiddler-title="A plain note"]');
  await plain.waitFor({ state: "visible", timeout: LIMIT });
  assert.equal(await plain.locator(".tc-tiddler-body .lar-mark, .lar-meme").count(), 0, "a plain tiddler's body draws no mark");
  assert.deepEqual(faults, [], "the page raised no error");
  await context.close();
});

test("M4 a chosen palette paints the next load from its first paint, and no alert speaks of it", async () => {
  const LIGHT = "lar:///ha.ka.ba/lararium/tw5/palette/gruvbox-light#/palette";
  const context = reportsWaits(await browser.newContext({ viewport: { width: 1500, height: 1000 } }));
  await armTestCustody(context, "meme-view-palette");
  const page = await context.newPage();
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(e.message));
  page.on("dialog", (dialog) => void dialog.accept());
  // Every ground the body wears, from the first paint of each load on.
  await page.addInitScript(() => {
    const grounds: string[] = []; (window as unknown as { grounds: string[] }).grounds = grounds;
    const look = (): void => { if (document.querySelector(".tc-page-container")) { const at = getComputedStyle(document.body).backgroundColor; if (grounds.at(-1) !== at) grounds.push(at); } requestAnimationFrame(look); };
    requestAnimationFrame(look);
  });
  await page.goto(`${baseUrl}/#lar://herm/ha.ka.ba/lares/api/pono/local-first`);
  await page.locator(".lar-meme").first().waitFor({ state: "visible", timeout: LIMIT });
  const stock = await page.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddlerText("$:/palette") as string);
  assert.notEqual(stock, LIGHT, "CONTROL: the page starts on the stock palette");
  await page.evaluate((text) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/palette", text })); }, LIGHT);
  await pageRested(page);
  await page.reload();
  await page.locator(".lar-meme").first().waitFor({ state: "visible", timeout: LIMIT });
  const back = await page.evaluate(() => { const { $tw } = window as unknown as Tw;
    return { palette: $tw.wiki.getTiddlerText("$:/palette") as string, refused: $tw.wiki.filterTiddlers("[prefix[$:/temp/lares/alert/refused/]]") as string[], grounds: (window as unknown as { grounds: string[] }).grounds }; });
  assert.equal(back.palette, LIGHT, "the choice stands after the reload");
  assert.deepEqual(back.refused, [], "no alert speaks of the choice");
  assert.equal(back.grounds.length, 1, `one ground from the first paint on (${back.grounds.join(" -> ")})`);
  await shot(page, "m4-light");
  assert.deepEqual(faults, [], "the page raised no error");
  await context.close();
});
