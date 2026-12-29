/**
 * e2e/a-key-reads-as-my-name — THE RECORDS KEEP KEYS, AND THE PAGE DRAWS THE READER'S NAMES
 * (lar:///ha.ka.ba/course/names-at-the-shore).
 *
 * The built page boots in a real Chromium on a fresh origin. N1 to N7 found no face: a page that wears none holds no
 * `$:/status/UserName`, so they write a scratch key there, where a worn face's key would rest. N8 founds a face on its scratch
 * house. One page walks each test's steps in order, and the first failing step ends it, naming the step, with the picture.
 *
 *   N1 the book names a key; a bare link draws the name     N5 a raw view of a title shows the key
 *   N2 a draft's title, linked, draws the name in it        N6 a typed name saves as the bare key, and a second page draws the name
 *   N3 the info fields draw creator and modifier            N7 under a wiki beside, the same key draws the same name
 *   N4 the sidebar Drafts tab draws the reader's own draft
 *   N8 a worn face's key rests as UserName; its own draft lists under Drafts with no name, and a key the book names draws it
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { mkdirSync } from "node:fs";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Page } from "playwright";
import { pageRested } from "./page-rest.js";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

const SHOTS = process.env["LAR_SHOTS"];
const FRIEND = "123456789abc", NAME = "Tita", MINE = "Me Myself";

let baseUrl = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;
beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

type Tw = {
  lares: { page?: unknown; foundFace(name: string): Promise<unknown> };
  $tw: { wiki: { addTiddler(tiddler: unknown): void; getTiddlerText(title: string): string | null; findDraft(title: string): string | undefined }; lares: { trailKey(): string }; Tiddler: new (fields: Record<string, unknown>) => unknown; utils: { stringifyList(list: string[]): string } };
};

const put = (page: Page, ...records: Array<Record<string, unknown>>): Promise<void> => page.evaluate((all) => {
  const { $tw } = window as unknown as Tw;
  for (const fields of all) $tw.wiki.addTiddler(new $tw.Tiddler(fields));
}, records);
const story = (page: Page, ...titles: string[]): Promise<void> => page.evaluate((list) => {
  const { $tw } = window as unknown as Tw;
  $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList(list) }));
}, titles);
const stood = (page: Page): Promise<unknown> => page.waitForFunction(() => document.querySelector(".tc-story-river .tc-tiddler-frame") !== null && (window as unknown as Tw).lares.page !== undefined, undefined, { timeout: LIMIT });
const frame = (page: Page, title: string) => page.locator(`.tc-story-river [data-tiddler-title="${title}"]`).first();
const reads = async (page: Page, selector: string, words: string): Promise<void> => {
  await page.locator(selector, { hasText: words }).first().waitFor({ state: "visible", timeout: LIMIT });
};

test("N1-N7: keys rest, names draw, and a typed name saves as its key", async () => {
  const context = reportsWaits(await browser.newContext({ viewport: { width: 1500, height: 1000 }, reducedMotion: "reduce" }));
  await armTestCustody(context, "key-reads-as-name");
  const said: string[] = [];
  const open = async (): Promise<Page> => {
    const page = await context.newPage();
    page.on("pageerror", (e) => said.push(`[pageerror] ${e.message}`));
    page.on("console", (m) => said.push(`[${m.type()}] ${m.text()}`));
    page.on("dialog", (dialog) => void dialog.accept());
    await page.goto(baseUrl);
    await stood(page);
    return page;
  };
  let page = await open(), step = "N0 the page stands";
  /** The picture waits for the story's motion to end; a motion that never rests draws as it stands. */
  const shot = async (name: string): Promise<void> => {
    if (!SHOTS) return;
    await page.waitForFunction(() => document.getAnimations().every((motion) => motion.playState !== "running"), undefined, { timeout: 5000 }).catch(() => undefined);
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  };
  try {
    const unfaced = await page.evaluate(() => ({ name: (window as unknown as Tw).$tw.wiki.getTiddlerText("$:/status/UserName"), draft: (window as unknown as { $tw: { wiki: { generateDraftTitle(title: string): string } } }).$tw.wiki.generateDraftTitle("Probe") }));
    console.log(`unfaced page: UserName=${JSON.stringify(unfaced.name)} draft title=${JSON.stringify(unfaced.draft)}`);
    const me = "fedcba987654";
    await put(page, { title: "$:/status/UserName", text: me });
    const theirs = `Draft of 'Soup' by ${FRIEND}`, ownDraft = `Draft of 'Stew' by ${me}`;
    await put(page,
      { title: `$:/lares/names/${FRIEND}`, text: NAME }, { title: `$:/lares/names/${me}`, text: MINE },
      { title: "Soup", text: "soup" }, { title: theirs, "draft.of": "Soup", "draft.title": "Soup", text: "soup, seasoned" },
      { title: "Stew", text: "stew" }, { title: ownDraft, "draft.of": "Stew", "draft.title": "Stew", text: "stew, thicker" },
      { title: "Note", text: `Ask [[${FRIEND}]].`, creator: FRIEND, modifier: FRIEND, created: "20261229000000000", modified: "20261229000000000" },
      { title: "Linked", text: `[[${theirs}]]` },
      { title: "Raw", text: `<$view tiddler="${theirs}" field="title"/>` },
      { title: "$:/config/AnimationDuration", text: "0" },
      { title: "Letter", text: "Dear " });
    await story(page, "Note", "Linked", "Raw");

    step = "N1 a bare link draws the name";
    await reads(page, `.tc-story-river [data-tiddler-title="Note"] .tc-tiddler-body a.tc-tiddlylink`, NAME);
    assert.equal((await frame(page, "Note").locator(".tc-tiddler-body a.tc-tiddlylink").first().innerText()).trim(), NAME);
    step = "N2 a draft's title draws the name in it";
    await reads(page, `.tc-story-river [data-tiddler-title="Linked"] .tc-tiddler-body a`, `draft of Soup by ${NAME}`);
    step = "N5 a raw view of the title shows the key";
    assert.equal((await frame(page, "Raw").locator(".tc-tiddler-body").innerText()).trim(), theirs);
    await shot("n1-n2-n5-links-and-raw");

    step = "N3 the info fields draw creator and modifier";
    await put(page, { title: "$:/config/ViewToolbarButtons/Visibility/$:/core/ui/Buttons/info", text: "show" });
    await frame(page, "Note").locator(`button[class*="Buttons%2Finfo"]`).first().click({ timeout: LIMIT });
    await page.locator(`.tc-tiddler-info button`, { hasText: "Fields" }).first().click({ timeout: LIMIT });
    await reads(page, ".tc-tiddler-info .tc-view-field-table", NAME);
    const fields = await page.locator(".tc-tiddler-info .tc-view-field-table").first().innerText();
    assert.match(fields, new RegExp(`creator:?\\s+${NAME}`), fields);
    assert.match(fields, new RegExp(`modifier:?\\s+${NAME}`), fields);
    assert.ok(!fields.includes(FRIEND), `no raw key in the fields: ${fields}`);
    await shot("n3-info-fields");

    step = "N4 the sidebar Drafts tab draws the reader's own draft";
    await page.locator(".tc-sidebar-lists button", { hasText: /^More$/ }).first().click({ timeout: LIMIT });
    await page.locator(".tc-sidebar-lists button", { hasText: /^Drafts$/ }).first().click({ timeout: LIMIT });
    await reads(page, ".tc-sidebar-lists a.tc-tiddlylink", "draft of Stew");
    const tab = await page.locator(".tc-sidebar-lists").first().innerText();
    assert.ok(!tab.includes(me), `no raw key on the tab: ${tab}`);
    assert.equal(await page.locator(".tc-sidebar-lists a.tc-tiddlylink", { hasText: "Soup" }).count(), 0, "another hand's draft stays off the reader's tab");
    await shot("n4-drafts-tab");

    step = "N6 a typed name in a link saves as the bare key";
    await story(page, "Letter");
    await frame(page, "Letter").locator(`button[class*="Buttons%2Fedit"]`).first().click({ timeout: LIMIT });
    const draft = String(await (await page.waitForFunction(() => (window as unknown as Tw).$tw.wiki.findDraft("Letter"), undefined, { timeout: LIMIT })).jsonValue());
    const edit = page.locator(`.tc-tiddler-edit-frame[data-tiddler-title="${draft}"]`);
    const box = edit.frameLocator("iframe.tc-edit-texteditor").locator("textarea");
    await box.click({ timeout: LIMIT });
    await page.keyboard.press("Control+End");
    await page.keyboard.type(`[[${NAME}]]`);
    await page.waitForFunction(({ t, w }) => String((window as unknown as Tw).$tw.wiki.getTiddlerText(t)).includes(w), { t: draft, w: `[[${NAME}]]` }, { timeout: LIMIT });
    await shot("n6a-typed");
    await edit.locator(`button[class*="Buttons%2Fsave"]`).first().click({ timeout: LIMIT });
    await page.waitForFunction((w) => (window as unknown as Tw).$tw.wiki.getTiddlerText("Letter") === w, `Dear [[${FRIEND}]]`, { timeout: LIMIT });
    await reads(page, `.tc-story-river [data-tiddler-title="Letter"] .tc-tiddler-body a`, NAME);
    await pageRested(page);
    await page.close();
    page = await open();
    await put(page, { title: "$:/status/UserName", text: me });
    await story(page, "Letter");
    await page.waitForFunction((w) => (window as unknown as Tw).$tw.wiki.getTiddlerText("Letter") === w, `Dear [[${FRIEND}]]`, { timeout: LIMIT });
    await reads(page, `.tc-story-river [data-tiddler-title="Letter"] .tc-tiddler-body a`, NAME);
    await shot("n6b-reopened");

    step = "N7 under a wiki beside, the key draws the same name";
    await put(page, { title: "Beside", text: `<$lar-wiki address="lar://herm/">\n\n[[${FRIEND}]]\n\n</$lar-wiki>` });
    await story(page, "Beside");
    await reads(page, `.tc-story-river [data-tiddler-title="Beside"] .tc-tiddler-body a`, NAME);
    await shot("n7-beside");
  } catch (error) {
    await shot("failed");
    throw new Error(`${step}: ${error instanceof Error ? error.message : String(error)}\nconsole: ${said.filter((l) => /error|warn|refus|fail|cannot/i.test(l)).slice(-25).map((l) => l.slice(0, 300)).join("\n")}`);
  } finally { await context.close(); }
});

test("N8: a worn face signs by its key, and its own draft lists with no name", async () => {
  const context = reportsWaits(await browser.newContext({ viewport: { width: 1500, height: 1000 }, reducedMotion: "reduce" }));
  await armTestCustody(context, "key-reads-as-name-worn");
  const said: string[] = [];
  const page = await context.newPage();
  page.on("pageerror", (e) => said.push(`[pageerror] ${e.message}`));
  page.on("console", (m) => said.push(`[${m.type()}] ${m.text()}`));
  let step = "N8 the face founds";
  try {
    await page.goto(baseUrl);
    await stood(page);
    await Promise.all([page.waitForEvent("load"), page.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko"))]);
    await stood(page);
    step = "N8 the worn face's key rests as UserName";
    const me = await page.evaluate(() => { const { $tw } = window as unknown as Tw; return { name: String($tw.wiki.getTiddlerText("$:/status/UserName") ?? ""), key: $tw.lares.trailKey() }; });
    assert.match(me.name, /^[0-9a-f]{12}$/);
    assert.equal(me.name, me.key, "it reads as the key the page's trail wears");
    step = "N8 the face's own draft names its key";
    await put(page, { title: `$:/lares/names/${FRIEND}`, text: NAME }, { title: "Stew", text: "stew" }, { title: "Friends", text: `Ask [[${FRIEND}]].` },
      { title: `Draft of 'Soup' by ${FRIEND}`, "draft.of": "Soup", "draft.title": "Soup", text: "soup, seasoned" }, { title: "$:/config/AnimationDuration", text: "0" });
    await story(page, "Stew", "Friends");
    await frame(page, "Stew").locator(`button[class*="Buttons%2Fedit"]`).first().click({ timeout: LIMIT });
    const draft = String(await (await page.waitForFunction(() => (window as unknown as Tw).$tw.wiki.findDraft("Stew"), undefined, { timeout: LIMIT })).jsonValue());
    assert.equal(draft, `Draft of 'Stew' by ${me.name}`);
    await reads(page, `.tc-story-river [data-tiddler-title="Friends"] .tc-tiddler-body a`, NAME);
    step = "N8 the Drafts tab draws the face's own draft with no name";
    await page.locator(".tc-sidebar-lists button", { hasText: /^More$/ }).first().click({ timeout: LIMIT });
    await page.locator(".tc-sidebar-lists button", { hasText: /^Drafts$/ }).first().click({ timeout: LIMIT });
    await reads(page, ".tc-sidebar-lists a.tc-tiddlylink", "draft of Stew");
    const tab = await page.locator(".tc-sidebar-lists").first().innerText();
    assert.ok(!tab.includes(me.name), `no key on the tab: ${tab}`);
    assert.equal(await page.locator(".tc-sidebar-lists a.tc-tiddlylink", { hasText: "Soup" }).count(), 0, "another hand's draft stays off the tab");
  } catch (error) {
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/failed-n8.png` });
    throw new Error(`${step}: ${error instanceof Error ? error.message : String(error)}\nconsole: ${said.filter((l) => /error|warn|refus|fail|cannot/i.test(l)).slice(-25).map((l) => l.slice(0, 300)).join("\n")}`);
  } finally { await context.close(); }
});
