/**
 * e2e/edit-box — THE EDIT BOX SPEAKS `#/slot`, AND THE DRAFT HOLDS WHOLE ADDRESSES (lar:///ha.ka.ba/memory/rulings/a-meme-reads-like-its-file),
 * walked in a real Chromium on a scratch profile: a faceless page standing in the herm, then a page wearing a face.
 *
 *   B1  a canon page's draft opens with its own section calls short in the box; a new call typed in the middle of the text keeps
 *       the caret under the hand through the draft's screen refresh, and the draft holds every call whole.
 *   B2  the preview beside the box links a standing section and offers to create the missing one; a press opens its draft, and
 *       both saves rest with whole addresses.
 *   B3  a section's draft previews a nested call against the page, and a new title typed by hand moves the draft's calls.
 *   B4  on a face's page the same holds inside a page of the herm drawn under its address: the press opens the section's draft in
 *       the herm's store, and the face's wiki takes nothing.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Locator, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { LIMIT, reportsWaits, motionsRest } from "./walk-waits.js";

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
const CANON = "lar:///ha.ka.ba/lares/api/pono/local-first", NEW = `${CANON}#/walk-costs`;
const CARRIER = "text/memetic-wikitext+tiddlywiki";
const call = (slot: string): string => `<<~ kahea ahu slot=\`${slot}\`>>`;
/** Longer than the core holds a draft's screen refresh back while a person types (`$:/config/Drafts/TypingTimeout`). */
const REFRESHED = 1200;

const textOf = (page: Page, title: string): Promise<string> => page.evaluate((t) => String((window as unknown as Tw).$tw.wiki.getTiddlerText(t) ?? ""), title);
const draftOf = async (page: Page, title: string): Promise<string> => {
  const found = await page.waitForFunction((t) => (window as unknown as Tw).$tw.wiki.findDraft(t), title, { timeout: LIMIT });
  return String(await found.jsonValue());
};
const frameOf = (page: Page, draft: string): Locator => page.locator(`.tc-tiddler-edit-frame[data-tiddler-title="${draft}"]`);
const boxOf = (frame: Locator): Locator => frame.frameLocator("iframe.tc-edit-texteditor").locator("textarea");
const caret = (box: Locator): Promise<{ value: string; at: number }> => box.evaluate((area) => ({ value: (area as HTMLTextAreaElement).value, at: (area as HTMLTextAreaElement).selectionStart }));
const press = (frame: Locator, button: string): Promise<void> => frame.locator(`button[class*="Buttons%2F${button}"]`).first().click();
const shot = async (page: Page, name: string): Promise<void> => {
  if (!SHOTS) return;
  await motionsRest(page);
  await page.screenshot({ path: `${SHOTS}/edit-box-${name}.png` });
};

test("B1 · B2 · B3 the box reads short, the draft holds whole, the caret holds, and the preview creates a missing section", async () => {
  const context = reportsWaits(await browser.newContext({ viewport: { width: 1600, height: 1100 } }));
  await armTestCustody(context, "edit-box");
  const page = await context.newPage();
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(e.message));
  page.on("dialog", (dialog) => void dialog.accept());
  await page.goto(`${baseUrl}/#lar://herm/ha.ka.ba/lares/api/pono/local-first`);
  const view = page.locator(`.tc-tiddler-frame[data-tiddler-title="${CANON}"]`);
  await view.locator(".lar-meme").waitFor({ state: "visible", timeout: LIMIT });
  await page.evaluate((t) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([t]) })); }, CANON);

  // B1: the page's Edit button, as a person presses it.
  const page0 = await textOf(page, CANON), short = page0.replaceAll(`slot=\`${CANON}#/`, "slot=`#/");
  await press(view, "edit");
  const draft = await draftOf(page, CANON), frame = frameOf(page, draft), box = boxOf(frame);
  await box.waitFor({ state: "visible", timeout: LIMIT });
  const opened = await caret(box);
  assert.ok(opened.value.includes(call("#/head")), "the box shows the page's own calls as #/slot");
  assert.ok(!opened.value.includes(`${CANON}#/`), "no own call shows its whole address in the box");
  assert.equal(opened.value, short, "the box holds the page's words, its own calls short");
  console.log(`[edit-box] the page's calls arrived ${page0.includes(`slot=\`${CANON}#/`) ? "whole" : "short"} from the floor`);

  // The caret goes between two calls, so the draft runs longer than the box on both sides of the hand.
  const first = opened.value.indexOf(call("#/head")) + call("#/head").length;
  assert.ok(opened.value.indexOf("<<~ kahea ahu", first) > first, "calls stand on both sides of the caret");
  await box.evaluate((area, at) => { (area as HTMLTextAreaElement).focus(); (area as HTMLTextAreaElement).setSelectionRange(at, at); }, first);
  let typed = "";
  const type = async (words: string, rest = 0): Promise<void> => {
    await page.keyboard.type(words, { delay: 15 });
    typed += words;
    if (rest > 0) await page.waitForTimeout(rest);
    assert.deepEqual(await caret(box), { value: opened.value.slice(0, first) + typed + opened.value.slice(first), at: first + typed.length }, `the box and the caret hold after ${JSON.stringify(words)}`);
  };
  await type("\n\nWords ");
  await type("<<~ kahea ahu slot=`#/walk", REFRESHED);
  await type("-costs`>>", REFRESHED);
  await type(" and more", REFRESHED);
  const held = await textOf(page, draft);
  assert.ok(held.includes(`Words ${call(NEW)} and more`), "the draft holds the typed call whole");
  assert.ok(held.includes(call(`${CANON}#/head`)) && !held.includes("kahea ahu slot=`#/"), "every own call in the draft holds its whole address");

  // B2: the preview, by its own toolbar button.
  await frame.locator('.tc-editor-toolbar button[title*="preview" i]').first().click();
  const pane = frame.locator(".tc-tiddler-preview-preview");
  const create = pane.locator(".lar-ahu-create");
  await create.waitFor({ state: "visible", timeout: LIMIT });
  assert.deepEqual(await create.allInnerTexts(), ["Create #/walk-costs"], "the one missing section offers its making");
  const head = pane.locator(`.lar-ahu[data-uri="${CANON}#/head"]`);
  assert.equal(await head.locator("> header a.lar-mark-word").innerText(), "#/head");
  assert.ok((await head.locator("> .lar-ahu-body").innerText()).trim().length > 0, "a standing section draws its words in place");
  await create.scrollIntoViewIfNeeded();
  await shot(page, "b2-preview-offers");
  await create.click();
  const made = await draftOf(page, NEW), madeFrame = frameOf(page, made);
  await boxOf(madeFrame).click();
  await page.keyboard.type("What the walk costs.");
  assert.equal(await page.evaluate((t) => (window as unknown as Tw).$tw.wiki.getTiddler(t).fields.type, made), CARRIER, "the new section carries its page's type");
  await press(madeFrame, "save");
  await page.waitForFunction((t) => (window as unknown as Tw).$tw.wiki.getTiddlerText(t) === "What the walk costs.", NEW, { timeout: LIMIT });
  await pane.locator(`.lar-ahu[data-uri="${NEW}"] > header a.lar-mark-word`).waitFor({ state: "visible", timeout: LIMIT });
  assert.equal(await create.count(), 0, "the section stands, so the preview links it");
  await press(frame, "save");
  await page.waitForFunction((t) => (window as unknown as Tw).$tw.wiki.filterTiddlers(`[all[tiddlers]field:draft.of[${t}]]`).length === 0, CANON, { timeout: LIMIT });
  const saved = await textOf(page, CANON);
  assert.ok(saved.includes(`Words ${call(NEW)} and more`) && !saved.includes("kahea ahu slot=`#/"), "the saved page holds whole addresses alone");
  assert.equal(saved.replaceAll(`slot=\`${CANON}#/`, "slot=`#/"), opened.value.slice(0, first) + typed + opened.value.slice(first), "nothing else in the text moved");
  await view.locator(`.lar-ahu[data-uri="${NEW}"]`).waitFor({ state: "visible", timeout: LIMIT });
  assert.match(await view.locator(`.lar-ahu[data-uri="${NEW}"]`).innerText(), /What the walk costs\./, "the saved page draws the new section in place");
  assert.ok((await view.locator(`.lar-ahu[data-uri="${CANON}#/head"]`).innerText()).includes("Local-First Software"), "the page's other sections still draw their words");
  await shot(page, "b2-saved");

  // B3: a section's own draft, holding a nested call.
  const PAGE = "lar:///walk.edits.boxes/nested", MOVED = "lar:///walk.edits.boxes/moved";
  await page.evaluate(({ t, type, root, one }) => { const { $tw } = window as unknown as Tw;
    $tw.wiki.addTiddler(new $tw.Tiddler({ title: t, type, text: root })); $tw.wiki.addTiddler(new $tw.Tiddler({ title: `${t}#/one`, type, text: one }));
    $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([`${t}#/one`, t]) }));
  }, { t: PAGE, type: CARRIER, root: call(`${PAGE}#/one`), one: `Nested: ${call(`${PAGE}#/one/edges`)}` });
  await press(page.locator(`.tc-tiddler-frame[data-tiddler-title="${PAGE}#/one"]`), "edit");
  const section = frameOf(page, await draftOf(page, `${PAGE}#/one`));
  await section.locator(".lar-ahu-create").waitFor({ state: "visible", timeout: LIMIT });
  assert.equal((await caret(boxOf(section))).value, `Nested: ${call("#/one/edges")}`);
  assert.equal(await section.locator(".lar-ahu-create").getAttribute("title"), `${PAGE}#/one/edges`, "the nested call names the page's section");
  await press(section, "cancel");
  await press(page.locator(`.tc-tiddler-frame[data-tiddler-title="${PAGE}"]`), "edit");
  const rootDraft = await draftOf(page, PAGE), rootFrame = frameOf(page, rootDraft), title = rootFrame.frameLocator("iframe.tc-titlebar").locator("input");
  const bar = (await title.count()) > 0 ? title : rootFrame.locator("input.tc-titlebar");
  await bar.click();
  await page.keyboard.press("Control+A");
  await page.keyboard.type(MOVED);
  await page.waitForFunction(({ t, text }) => (window as unknown as Tw).$tw.wiki.getTiddlerText(t) === text, { t: rootDraft, text: call(`${MOVED}#/one`) }, { timeout: LIMIT });
  assert.equal((await caret(boxOf(rootFrame))).value, call("#/one"), "the box reads the same under the new title");
  assert.deepEqual(faults, [], "the page raised no error");
  await context.close();
});

test("B4 inside a herm page drawn under its address, the press opens the section's draft in the herm's store", async () => {
  const AT_HERM = "lar://herm/ha.ka.ba/lares/api/pono/local-first", MADE = `${CANON}#/walk-beside`;
  const context = reportsWaits(await browser.newContext({ viewport: { width: 1600, height: 1100 } }));
  await armTestCustody(context, "edit-box-faced");
  const page = await context.newPage();
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(e.message));
  page.on("dialog", (dialog) => void dialog.accept());
  const stood = (): Promise<unknown> => page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: LIMIT });
  await page.goto(baseUrl);
  await stood();
  await Promise.all([page.waitForEvent("load", { timeout: LIMIT }), page.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko"))]);
  await stood();
  await page.waitForFunction(() => (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/wikis/herm")?.fields.status === "open", undefined, { timeout: LIMIT });
  await page.evaluate((at) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([at]) })); }, AT_HERM);
  const drawn = page.locator(`.lar-address-tiddler[data-lar-address="${AT_HERM}"]`);
  await drawn.locator(".lar-meme").waitFor({ state: "visible", timeout: LIMIT });
  await press(drawn, "edit");
  const box = boxOf(drawn);
  await box.waitFor({ state: "visible", timeout: LIMIT });
  assert.ok((await caret(box)).value.includes(call("#/head")), "the box of a herm page's draft reads short");
  await box.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(`\n\n${call("#/walk-beside")}`);
  const drafts = () => page.evaluate(() => { const { $tw } = window as unknown as Tw; const list = (wiki: any): string[] => wiki.filterTiddlers("[has[draft.of]get[draft.of]sort[]]"); return { face: list($tw.wiki), herm: list($tw.lares.wikis.get("herm").wiki) }; });
  if (await drawn.locator(".tc-tiddler-preview-preview").count() === 0) await drawn.locator('.tc-editor-toolbar button[title*="preview" i]').first().click();
  await drawn.locator(".lar-ahu-create").click({ timeout: LIMIT });
  const beside = page.locator(`.lar-address-tiddler[data-lar-address="${AT_HERM}#/walk-beside"]`);
  await boxOf(beside).waitFor({ state: "visible", timeout: LIMIT });
  // A far draft rests in the herm and shows on the page under its full address; a draft titled any other way would rest in the face's own wiki.
  const own = await page.evaluate(() => (window as unknown as Tw).$tw.wiki.filterTiddlers("[has[draft.of]!prefix[lar://herm/]]"));
  assert.deepEqual(own, [], "before any save the face's own wiki holds no draft");
  assert.deepEqual(await drafts(), { face: [AT_HERM, `${AT_HERM}#/walk-beside`], herm: [CANON, MADE] }, "both drafts stand in the herm's store, and the page shows each under its full address");
  await boxOf(beside).click();
  await page.keyboard.type("Beside the page.");
  await shot(page, "b4-beside");
  await press(beside, "save");
  // A section saved ahead of the page that calls it waits, and says so; the page's save carries it along and the line leaves.
  const waits = `$:/temp/lares/alert/far/${AT_HERM}#/walk-beside`;
  await page.waitForFunction((t) => String((window as unknown as Tw).$tw.wiki.getTiddlerText(t) ?? "").includes("waits for its page"), waits, { timeout: LIMIT });
  await press(drawn, "save");
  await page.waitForFunction((t) => (window as unknown as Tw).$tw.lares.wikis.get("herm").wiki.filterTiddlers("[has[draft.of]]").length === 0 && (window as unknown as Tw).$tw.lares.wikis.get("herm").wiki.getTiddlerText(t) === "Beside the page.", MADE, { timeout: LIMIT });
  const rest = await page.evaluate((t) => { const { $tw } = window as unknown as Tw; return { herm: String($tw.lares.wikis.get("herm").wiki.getTiddlerText(t)), own: $tw.wiki.tiddlerExists(t) }; }, CANON);
  assert.ok(rest.herm.includes(call(MADE)) && !rest.herm.includes("kahea ahu slot=`#/"), "the herm's page rests with whole addresses");
  assert.equal(rest.own, false, "the face's wiki holds no copy");
  await page.waitForFunction((t) => !(window as unknown as Tw).$tw.wiki.tiddlerExists(t), waits, { timeout: LIMIT });
  assert.deepEqual(faults, [], "the page raised no error");
  await context.close();
});
