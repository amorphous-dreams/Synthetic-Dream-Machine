/**
 * e2e/a-draft-meets-its-moved-page — A DRAFT ON THE SERVED PAGE HEARS ITS PAGE MOVE, walked in a real Chromium on a scratch profile. The person
 * founds a face through the page's own door; two tabs of that face each stand the daemon wiki on an engine of their own, over one vessel's
 * documents.
 *
 *   a  the road to a draft: a page opens its draft through the frame and saves it (boot, reload and two tabs stand in page-stands);
 *   b  a draft stands open in tab one, tab two changes another line: the notice, the preview, accept, save, and both hands' words stand;
 *   c  both change one line: accept keeps the draft's line, a kept copy waits, and Edit opens the person's own draft;
 *   d  a draft with no known beginning shows the quiet line and saves ungated.
 *
 * The steps run in order on one face, and a run stops at the first that fails (`--bail=1`), leaving its picture and the tabs' console lines.
 */
import assert from "node:assert/strict";
import { execFileSync, type ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Page } from "playwright";
import { standPreview, vite } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { LIMIT, reportsWaits, motionsRest } from "./walk-waits.js";

const root = resolve(import.meta.dirname, "../../../..");
/** Where the walk leaves its pictures, and where it leaves the tabs' console lines; absent, it leaves none. */
const SHOTS = process.env["LAR_FORK_SHOTS"], SAID = process.env["LAR_FORK_CONSOLE"];
type Tw = { $tw: any; lares: any };

let baseUrl = "", walkOut = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;
let context: BrowserContext, one: Page, two: Page;
const said: string[] = [];

const hear = (page: Page, tab: string): void => {
  page.on("console", (message) => said.push(`[${tab}] ${message.type()}: ${message.text().slice(0, 600)}`));
  page.on("pageerror", (error) => said.push(`[${tab}] PAGEERROR ${error.message.slice(0, 600)}`));
  page.on("dialog", (dialog) => { said.push(`[${tab}] dialog: ${dialog.message()}`); void dialog.accept(); });
};
const stood = async (page: Page): Promise<void> => {
  await page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: LIMIT });
  await page.evaluate(() => (window as unknown as Tw).lares.painted);
};
/** Every write of the page rests at the vessel: its own unsaved mark reads empty, asked after TiddlyWiki told its listeners. */
const rested = (page: Page): Promise<unknown> => page.evaluate(() => new Promise<void>((told) => { setTimeout(told, 0); }))
  .then(() => page.waitForFunction(() => (window as unknown as Tw).lares.page.unkept().length === 0, undefined, { timeout: LIMIT }));
const textOf = (page: Page, title: string): Promise<string | null> =>
  page.evaluate((t) => { const { $tw } = window as unknown as Tw; return $tw.wiki.tiddlerExists(t) ? String($tw.wiki.getTiddlerText(t)) : null; }, title);
const waitText = (page: Page, title: string, text: string): Promise<unknown> =>
  page.waitForFunction(([t, x]) => (window as unknown as Tw).$tw.wiki.getTiddlerText(t) === x, [title, text], { timeout: LIMIT });
const write = async (page: Page, fields: Record<string, string>): Promise<void> => {
  await page.evaluate((f) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler($tw.wiki.getTiddler(f["title"]) ?? {}, f, $tw.wiki.getModificationFields())); }, fields);
  await rested(page);
};
/** The river shows `title` alone. A frame that leaves goes on fading for a moment, so a draft opened again meanwhile would stand there twice. */
const show = async (page: Page, title: string): Promise<void> => {
  await page.evaluate((t) => { const { $tw } = window as unknown as Tw;
    $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([t]) })); }, title);
  await page.waitForFunction((t) => { const drawn = [...document.querySelectorAll(".tc-story-river .tc-tiddler-frame")].map((frame) => frame.getAttribute("data-tiddler-title"));
    return drawn.length === 1 && drawn[0] === t; }, title, { timeout: LIMIT });
};
const frameOf = (page: Page, title: string) => page.locator(`.tc-tiddler-frame[data-tiddler-title="${title}"]`);
const press = (page: Page, title: string, button: "edit" | "save") => frameOf(page, title).locator(`button[class*="Buttons%2F${button}"]`).first().click({ timeout: LIMIT });
/** The person opens `title` and presses its Edit button; the answer names the draft the pencil opened. */
async function edit(page: Page, title: string): Promise<string> {
  await show(page, title);
  await press(page, title, "edit");
  const found = await page.waitForFunction((t) => (window as unknown as Tw).$tw.wiki.findDraft(t), title, { timeout: LIMIT });
  const draft = String(await found.jsonValue());
  await frameOf(page, draft).waitFor({ state: "visible", timeout: LIMIT });
  return draft;
}
/** The person selects `word` in the draft's box and types over it. */
async function retype(page: Page, draft: string, word: string, words: string): Promise<void> {
  const frame = frameOf(page, draft), framed = (await frame.locator("iframe.tc-edit-texteditor").count()) > 0;
  const box = framed ? frame.frameLocator("iframe.tc-edit-texteditor").locator("textarea") : frame.locator("textarea.tc-edit-texteditor");
  await box.click({ timeout: LIMIT });
  await box.evaluate((area, w) => { const at = (area as HTMLTextAreaElement).value.indexOf(w); (area as HTMLTextAreaElement).setSelectionRange(at, at + w.length); }, word);
  await page.keyboard.type(words);
}
const notice = (page: Page, draft: string) => frameOf(page, draft).locator(".lar-draft-notice");
const choose = (page: Page, draft: string, words: string) => notice(page, draft).getByRole("button", { name: words, exact: true }).click({ timeout: LIMIT });
const shot = async (page: Page, name: string): Promise<void> => {
  if (!SHOTS) return;
  await motionsRest(page);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
/** A step of the walk: where it fails, both tabs leave a picture and every console line rests beside them. */
const step = (name: string, walk: () => Promise<void>): void => {
  test(name, async () => {
    try { await walk(); }
    catch (error) {
      await shot(one, `FAILED-${name.slice(0, 1)}-tab-one`).catch(() => {});
      if (two) await shot(two, `FAILED-${name.slice(0, 1)}-tab-two`).catch(() => {});
      throw error;
    } finally { if (SAID) writeFileSync(SAID, said.join("\n")); }
  });
};

beforeAll(async () => {
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  walkOut = mkdtempSync(resolve(tmpdir(), "lar-fork-walk-"));
  execFileSync(process.execPath, [vite, "build", "--outDir", walkOut, "--emptyOutDir"], { cwd: resolve(root, "packages/lararium-web"), stdio: "ignore" });
  const stand = await standPreview(walkOut);
  preview = stand.child; baseUrl = stand.baseUrl;
  browser = await chromium.launch({ headless: true });
  context = reportsWaits(await browser.newContext({ viewport: { width: 1400, height: 1000 } }));
  await armTestCustody(context, "a-draft-meets-its-moved-page");
  one = await context.newPage(); hear(one, "one");
  await one.goto(baseUrl);
  await stood(one);
  await Promise.all([one.waitForEvent("load", { timeout: LIMIT }), one.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko"))]);
  await stood(one);
  assert.equal(await one.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/wikis")?.fields.here), "daemon", "the founded page stands on the face's daemon wiki");
});
afterAll(async () => {
  if (SAID) writeFileSync(SAID, said.join("\n"));
  await context?.close(); await browser?.close(); preview?.kill("SIGTERM");
  if (walkOut) rmSync(walkOut, { recursive: true, force: true });
});

const LINES = "one\ntwo\nthree\nfour";

step("a: the daemon wiki's page opens a draft through its frame and saves it", async () => {
  await write(one, { title: "Soup", text: LINES });
  const draft = await edit(one, "Soup");
  await shot(one, "a1-the-draft-open");
  await retype(one, draft, "one", "ONE");
  await press(one, draft, "save");
  await waitText(one, "Soup", "ONE\ntwo\nthree\nfour");
  await rested(one);
});

step("b: a draft hears another tab change another line, takes it, and saves both hands' words", async () => {
  await write(one, { title: "Stew", text: LINES });
  two = await context.newPage(); hear(two, "two");
  await two.goto(baseUrl);
  await stood(two);
  await waitText(two, "Stew", LINES);
  const draft = await edit(one, "Stew");
  await retype(one, draft, "two", "TWO mine");
  await rested(one);
  await write(two, { title: "Stew", text: "one\ntwo\nthree\nFOUR theirs" });
  await waitText(one, "Stew", "one\ntwo\nthree\nFOUR theirs");
  await notice(one, draft).locator(".lar-draft-mark").waitFor({ state: "visible", timeout: LIMIT });
  await shot(one, "b1-the-notice");
  // A standing wait stays quiet: its mark in the corner, no board over the frame until a person asks, and the walk ends no wait.
  assert.equal(await one.locator(".lar-wait-board").count(), 0, "no wait board covers the frame");
  const waits = one.locator(".lar-waits-mark").locator("visible=true");
  said.push(`[one] walk: ${await waits.count()} wait mark(s) stand at the notice`);
  if ((await waits.count()) > 0) {
    said.push(`[one] walk: the mark says ${await waits.first().getAttribute("aria-label")}`);
    await waits.first().click({ timeout: LIMIT });
    await one.locator(".lar-wait-board").waitFor({ state: "visible", timeout: LIMIT });
    await shot(one, "w1-the-board-a-person-opened");
    await waits.first().click({ timeout: LIMIT });
    await one.locator(".lar-wait-board").waitFor({ state: "detached", timeout: LIMIT });
  }
  await notice(one, draft).locator(".lar-draft-mark").click();
  await notice(one, draft).locator(".lar-draft-preview").waitFor({ state: "visible", timeout: LIMIT });
  await shot(one, "b2-the-preview");
  await choose(one, draft, "accept");
  await waitText(one, draft, "one\nTWO mine\nthree\nFOUR theirs");
  await shot(one, "b3-accepted");
  await press(one, draft, "save");
  await waitText(one, "Stew", "one\nTWO mine\nthree\nFOUR theirs");
  await rested(one);
  await waitText(two, "Stew", "one\nTWO mine\nthree\nFOUR theirs");
  await show(one, "Stew");
  await shot(one, "b4-both-hands-saved");
  // Tab one loads anew: both hands' words stand in what the vessel holds, and no draft of the page waits.
  await one.reload();
  await stood(one);
  await waitText(one, "Stew", "one\nTWO mine\nthree\nFOUR theirs");
  assert.equal(await one.evaluate(() => (window as unknown as Tw).$tw.wiki.findDraft("Stew") ?? null), null, "the saved draft left");
  await show(one, "Stew");
  await frameOf(one, "Stew").locator(".tc-tiddler-body", { hasText: "FOUR theirs" }).waitFor({ state: "visible", timeout: LIMIT });
  await shot(one, "b5-after-a-reload");
});

step("c: both change one line, accept keeps the draft's line, a kept copy waits, and Edit opens the person's own draft", async () => {
  await write(one, { title: "Broth", text: LINES });
  await waitText(two, "Broth", LINES);
  const draft = await edit(one, "Broth");
  await retype(one, draft, "two", "TWO mine");
  await rested(one);
  await write(two, { title: "Broth", text: "one\nTWO theirs\nthree\nfour" });
  await waitText(one, "Broth", "one\nTWO theirs\nthree\nfour");
  await notice(one, draft).locator(".lar-draft-mark").click({ timeout: LIMIT });
  await shot(one, "c1-the-clash-preview");
  await choose(one, draft, "accept");
  await notice(one, draft).locator(".lar-draft-second").waitFor({ state: "visible", timeout: LIMIT });
  assert.equal(await textOf(one, draft), "one\nTWO mine\nthree\nfour", "the draft keeps its own line");
  await shot(one, "c2-a-kept-copy-waits");
  const mine = String(await textOf(one, "$:/status/UserName")), links = await notice(one, draft).locator(".lar-draft-second").evaluateAll((all) => all.map((link) => decodeURIComponent(link.getAttribute("href") ?? "")));
  assert.equal(links.length, 1, "the notice links one kept copy");
  assert.ok(mine !== "" && links[0]!.includes(`by ${mine} #`), "and that copy is this person's own");
  await rested(one);
  const copies = await one.evaluate(() => (window as unknown as Tw).$tw.wiki.filterTiddlers("[all[tiddlers]has[lar-conflict-words]field:draft.of[Broth]]") as string[]);
  assert.equal(copies.length, 1, "one kept copy stands");
  assert.match(String(await textOf(one, copies[0]!)), /TWO theirs/, "the kept copy holds the other hand's line");
  const me = String(await textOf(one, "$:/status/UserName"));
  assert.ok(copies[0]!.startsWith(`Draft of 'Broth' by ${me} #`), "the kept copy's title names whoever accepted");
  assert.equal(await edit(one, "Broth"), draft, "Edit opens the person's own draft");
  await shot(one, "c3-edit-opens-mine");
  // The kept copy reads as itself: in words on the frame's glyph, in the drafts line, and in the sidebar's Drafts tab, apart from the draft.
  const second = notice(one, draft).locator(".lar-draft-second");
  said.push(`[one] walk: the kept copy's glyph draws ${JSON.stringify(await second.innerText())} and says ${JSON.stringify(await second.getAttribute("title"))}`);
  assert.equal(await second.getAttribute("title"), "the other words wait in a kept copy");
  const line = one.locator(".tc-drafts-list .lar-draft-line", { hasText: "kept copy of Broth" });
  await line.waitFor({ state: "visible", timeout: LIMIT });
  assert.match(await line.innerText(), /⋔\s*kept copy of Broth/);
  assert.equal((await one.locator(".lar-hud-glyph").locator("visible=true").first().locator(".lar-hud-count").innerText()).trim(), "1", "the corner counts the draft alone");
  await one.locator(".tc-sidebar-lists button", { hasText: /^More$/ }).first().click({ timeout: LIMIT });
  await one.locator(".tc-sidebar-lists button", { hasText: /^Drafts$/ }).first().click({ timeout: LIMIT });
  const tab = one.locator(".tc-sidebar-lists .tc-menu-list-item", { hasText: "kept copy of Broth" });
  await tab.waitFor({ state: "visible", timeout: LIMIT });
  assert.match(await tab.innerText(), /⋔\s*kept copy of Broth/);
  await shot(one, "c4-the-kept-copy-in-the-lists");
  await one.locator(".lar-hud-glyph").locator("visible=true").first().click({ timeout: LIMIT });
  await one.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/temp/lares/aperture/hud", text: "arc" })); });
  const drafts = one.locator(".lar-hud-drafts");
  await drafts.waitFor({ state: "visible", timeout: LIMIT });
  assert.match((await drafts.innerText()).replace(/\s+/g, " "), /draft of Broth.*⋔ ?kept copy of Broth/);
  await shot(one, "c5-the-panel-lists-the-copy-beneath");
});

step("d: a draft with no known beginning shows the quiet line and saves ungated", async () => {
  await write(one, { title: "Porridge", text: LINES });
  const draft = String(await one.evaluate(() => (window as unknown as Tw).$tw.wiki.generateDraftTitle("Porridge")));
  await write(one, { title: draft, "draft.of": "Porridge", "draft.title": "Porridge", text: "words that began nowhere" });
  await show(one, draft);
  const line = notice(one, draft).locator(".lar-draft-line-quiet");
  await line.waitFor({ state: "visible", timeout: LIMIT });
  assert.equal((await line.innerText()).trim(), "the page may have changed since");
  await shot(one, "d1-the-quiet-line");
  await press(one, draft, "save");
  await waitText(one, "Porridge", "words that began nowhere");
  await rested(one);
  await show(one, "Porridge");
  await shot(one, "d2-saved-ungated");
});
