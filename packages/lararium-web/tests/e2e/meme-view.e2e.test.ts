/**
 * e2e/meme-view — A MEME IN THE STORY RIVER READS LIKE ITS FILE (lar:///ha.ka.ba/memory/rulings/a-meme-reads-like-its-file), walked
 * in a real Chromium on a faceless page standing in the herm.
 *
 *   M1  a canon page draws whole between its file's marks: the declaration, the head and the body's opening mark above its words,
 *       the closing mark and the release beneath, each section under its own mark. Hovering a mark shows the literal sigil the
 *       file holds there, and the root's meta fence rests folded until a press opens it.
 *   M2  a press on a section's mark opens that section's draft beneath the page, the same mark above its box; cancel leaves nothing.
 *   CONTROL: a plain tiddler draws no mark.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";

let baseUrl = "";
const WAIT = Number(process.env["LAR_PAGE_WAIT"] ?? 240_000);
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

test("M1 · M2 a canon page reads like its file: quiet marks in file order, literal sigils on hover, and a mark edits its section", async () => {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  await armTestCustody(context, "meme-view");
  const page = await context.newPage();
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(e.message));
  await page.goto(`${baseUrl}/#lar://herm/ha.ka.ba/lares/api/pono/local-first`);
  const meme = page.locator(`.tc-tiddler-frame[data-tiddler-title="${CANON}"] .lar-meme`);
  await meme.waitFor({ state: "visible", timeout: WAIT });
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
      folded: at.querySelector<HTMLDetailsElement>("details.lar-meme-meta")?.open,
    };
  }, CANON);
  assert.ok(drawn.file.length > 0, "the page's wiki recomposes the meme's file");
  assert.deepEqual(drawn.words.slice(0, 4), ["!DOCTYPE", "SOH", "STX", "meta"], "the opening line names what the file holds above the words");
  assert.deepEqual(drawn.words.slice(-2), ["ETX", "EOT"], "the closing line names the closing mark and the release");
  assert.ok(drawn.sections.includes(SECTION), `the page draws its sections in place (${drawn.sections.join(", ")})`);
  assert.equal(drawn.shown, 0, "no sigil shows until a hand hovers its mark");
  assert.equal(drawn.folded, false, "the meta fence rests folded");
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
  await tip.waitFor({ state: "visible", timeout: 10_000 });
  assert.match(await tip.innerText(), /^<<\^ code=`&#x0001;`.* to=`lar:\/\/\/ha\.ka\.ba\/lares\/api\/pono\/local-first`>>$/, "hovering the head's mark shows the head sigil the file holds");
  await shot(page, "m1-head-hovered");
  await meme.locator("details.lar-meme-meta summary").click();
  assert.match(await meme.locator("details.lar-meme-meta pre").innerText(), /^```toml meta\n[\s\S]*```$/, "a press opens the meta fence in the file's own words");
  await shot(page, "m1-meta-open");
  await meme.locator("details.lar-meme-meta summary").click();
  // M2: a press on the section's mark opens its draft beneath the page, the same mark above its box.
  const mark = meme.locator(`.lar-ahu[data-uri="${SECTION}"] > header .lar-mark`);
  const opener = await mark.locator(".lar-mark-sigil").textContent();
  await mark.locator(".lar-mark-word").click();
  const draft = page.locator(".tc-tiddler-edit-frame");
  await draft.waitFor({ state: "visible", timeout: 30_000 });
  const story = await page.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddlerList("$:/StoryList"));
  assert.equal(story[0], CANON); assert.match(story[1] ?? "", /^Draft of /, `the draft stands beneath its page (${story.join(" | ")})`);
  assert.equal(await page.evaluate((t) => (window as unknown as Tw).$tw.wiki.getTiddler(t)?.fields["draft.of"], story[1]!), SECTION);
  const above = draft.locator("div.lar-marks.lar-ahu-slot .lar-mark");
  assert.equal(await above.locator(".lar-mark-word").innerText(), "#/head");
  assert.equal(await above.locator(".lar-mark-sigil").textContent(), opener, "the draft wears the mark its page draws");
  await above.hover();
  await shot(page, "m2-section-draft");
  await draft.locator('button[class*="Buttons%2Fcancel"]').first().click();
  await draft.waitFor({ state: "detached", timeout: 30_000 });
  assert.equal(await page.evaluate(() => (window as unknown as Tw).$tw.wiki.filterTiddlers("[is[draft]]").length), 0, "cancel leaves no draft");
  // CONTROL: a plain tiddler draws no mark.
  await page.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "A plain note", type: "text/vnd.tiddlywiki", text: "plain words" })); new $tw.Story({ wiki: $tw.wiki }).navigateTiddler("A plain note"); });
  const plain = page.locator('.tc-tiddler-frame[data-tiddler-title="A plain note"]');
  await plain.waitFor({ state: "visible", timeout: 30_000 });
  assert.equal(await plain.locator(".tc-tiddler-body .lar-mark, .lar-meme").count(), 0, "a plain tiddler's body draws no mark");
  assert.deepEqual(faults, [], "the page raised no error");
  await context.close();
});
