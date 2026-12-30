/**
 * e2e/notes-beside — A NOTE RESTS BESIDE THE TEXT, AND NEVER DROPS OUT OF SIGHT (lar:///ha.ka.ba/course/notes-rest-beside-the-text),
 * walked in a real Chromium: first on a faceless page standing in the herm, then on a founded face whose page draws the same canon
 * page in the herm beneath it. A note rides the breath door and an answer the msg door
 * (lar:///ha.ka.ba/memory/rulings/a-margin-note-rides-msg-or-ah).
 *
 *   N0  with no face worn, Save answers "Wear a face to leave a note", keeps the words, and lands no note.
 *   N1  a person drags the mouse over words of a canon meme's section and presses "Note this": a small card opens in the margin,
 *       level with the words and over none of the text, one box with Save and Let go. A reload mid-writing keeps the card and its
 *       typing. Save lands an `ah` on the person's trail, tints the words, seats a badge in the frame's right margin level with
 *       them, clears the draft, and leaves the story river and the meme's own text as they stood. The same words again read
 *       "This same note already stands".
 *   N2  the page reloads: the badge stands again, a press on it unfolds the note in the margin and moves no word of the text, and a
 *       second press folds it. A press on the tinted words unfolds it too, and a press outside the note folds it.
 *   N9  on a page in the person's own wiki, "Answer" lands a msg naming the note, and it stacks under the note; no second badge
 *       stands. The answer leaves by its own press, and then the note does.
 *   N10 "Let this note go" shows on the person's own note, by the trail key the vessel names, and the delete door takes it.
 *   N11 a note in the herm, the wiki beside the face, offers "Answer" too: the answer lands there, on the trail its note stands on,
 *       carrying the passage, and outlives a reload; the person's own answer leaves by its press, and an answer that left another
 *       trail, a Spirit's or another face's, offers none.
 *   N7  notes past three on one line fan as three badges and a count; each press on the count unfolds the next of the rest, one at a
 *       time, bounded in height with its own scroll. A house Persona's line inside a note leads with its glyph.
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
import { pageRested } from "./page-rest.js";
import { LIMIT, reportsWaits, motionsRest } from "./walk-waits.js";

let baseUrl = "";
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

/** `herm` names the store the canon page draws from: the page's own with no face worn, else the one beneath it. */
type Tw = { $tw: any; lares: any; herm: any };
const CANON = "lar:///ha.ka.ba/lares/api/pono/local-first", AT_HERM = "lar://herm/ha.ka.ba/lares/api/pono/local-first", SECTION = `${CANON}#/head`, WORDS = "the walk's own note";
const shot = async (page: Page, name: string): Promise<void> => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/note-${name}.png` }); };

test("N0–N11 a note rests as a badge beside the words, outlives a reload, refuses two sections, and shows itself when the sentence changes", async () => {
  const context = reportsWaits(await browser.newContext({ viewport: { width: 1500, height: 1100 } }));
  await armTestCustody(context, "notes-beside");
  const page = await context.newPage();
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(e.message));
  page.on("console", (said) => { if (said.text().startsWith("[walk]")) console.log(said.text()); });
  const frame = page.locator(`.tc-tiddler-frame[data-tiddler-title="${CANON}"]`);
  const body = frame.locator(`.lar-ahu[data-uri="${SECTION}"] .dynannotate-chunk`).first();
  const light = body.locator(".tc-dynannotation-annotation-overlay").first();
  /** Open the page and rest it alone in the river. */
  let faced = false;
  const open = async (): Promise<void> => {
    await page.goto(`${baseUrl}/#lar://herm/ha.ka.ba/lares/api/pono/local-first`);
    // A faced page draws canon from the herm beneath it, once that wiki stands open.
    if (faced) {
      await page.waitForFunction(() => (window as unknown as Tw).$tw?.lares?.wikis?.get("herm")?.status === "open", undefined, { timeout: LIMIT });
      await page.evaluate((t) => { const { $tw } = window as unknown as Tw; console.info(`[walk] the address alone gave ${JSON.stringify($tw.wiki.getTiddlerList("$:/StoryList"))}`); $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([t]) })); }, AT_HERM);
    }
    await body.waitFor({ state: "visible", timeout: LIMIT }).catch(async (late: unknown) => {
      await shot(page, "canon-never-drew");
      throw new Error(`the canon page never drew: ${JSON.stringify(await page.evaluate(() => { const { $tw, lares } = window as unknown as Tw; return { here: $tw?.lares?.here, herm: $tw?.lares?.wikis?.get("herm")?.status, story: $tw?.wiki?.getTiddlerList("$:/StoryList"), frames: [...document.querySelectorAll(".tc-tiddler-frame")].map((at) => (at as HTMLElement).dataset["tiddlerTitle"]), phases: lares?.boot?.state?.()?.phases?.slice(-4), says: document.body.innerText.slice(0, 600) }; }))}`, { cause: late });
    });
    await page.evaluate((t) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([t]) })); }, faced ? AT_HERM : CANON);
    await page.evaluate(() => { (window as unknown as { herm: unknown }).herm = (window as unknown as Tw).$tw.lares.wikis?.open("herm")?.wiki ?? (window as unknown as Tw).$tw.wiki; });
    await body.waitFor({ state: "visible", timeout: LIMIT });
  };
  type Box = { x: number; y: number; width: number; height: number };
  /** Where the first run of five words in a section stands on the screen (its first and last line boxes), and the words. */
  const measure = (at: Locator): Promise<{ words: string; first: Box; last: Box }> => at.evaluate((el) => {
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
  /** The same measure once the page rests: every motion ended, and two frames, one after the other, that agree. */
  const run = async (at: Locator): ReturnType<typeof measure> => {
    for (let before = ""; ;) {
      const now = await measure(at), said = JSON.stringify(now);
      if (said === before) return now;
      before = said;
      await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
      await motionsRest(page);
    }
  };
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
  const textOf = (title: string): Promise<string> => page.evaluate((t) => (window as unknown as Tw).herm.getTiddlerText(t) as string, title);

  const offer = body.locator("xpath=..").locator(".lar-note-this");
  const rail = body.locator("xpath=..").locator(":scope > .lar-note-rail");
  const badge = rail.locator(".lar-note-badge"), aside = rail.locator(".lar-note-aside"), card = rail.locator(".lar-note-card");
  const said = (code: string): Locator => rail.locator(`.lar-note-said[data-code="${code}"]`);
  /** The door's answer as the card shows it: the first line past the wait, asserted by its code. */
  const answers = async (code: string): Promise<void> => {
    const line = card.locator('.lar-note-said:not([data-code="owed"])').first();
    await line.waitFor({ state: "visible", timeout: LIMIT }).catch(async (late: unknown) => { throw new Error(`the card still reads: ${await rail.innerText()}`, { cause: late }); });
    assert.equal(await line.getAttribute("data-code"), code, await line.innerText());
  };
  /** Press Save and wait for the landed note to take the card's place; a card that stays says what it reads and what the door answered. */
  const save = async (): Promise<void> => {
    await card.locator(".lar-note-save").click();
    await card.waitFor({ state: "detached", timeout: LIMIT }).catch(async (late: unknown) => {
      await shot(page, "save-stays");
      const door = await page.evaluate(() => { const { herm, $tw } = window as unknown as Tw; return { key: herm.getTiddlerText("$:/status/UserName"), answers: herm.filterTiddlers("[prefix[$:/temp/lares/note/answer/]]").map((t: string) => herm.getTiddler(t).getFieldStrings()), notes: herm.filterTiddlers("[has[note-of]]"), unkept: $tw.lares.wikis.unkept() }; });
      throw new Error(`the card stays: ${await rail.innerText()} ${JSON.stringify(door)}`, { cause: late });
    });
  };
  const standing = (): Promise<string[]> => page.evaluate(() => (window as unknown as Tw).herm.filterTiddlers("[[]lar.notes:every[]]") as string[]);
  // N0
  await open();
  await select();
  await offer.click();
  await card.locator("textarea").click();
  await page.keyboard.type(WORDS);
  await card.locator(".lar-note-save").click();
  await answers("speaker-unknown");
  assert.match(await said("speaker-unknown").innerText(), /^Wear a face to leave a note\. Your words stay here\./);
  assert.equal(await card.locator("textarea").inputValue(), WORDS);
  assert.deepEqual(await standing(), []);
  await shot(page, "n0-faceless");
  await card.locator(".lar-note-drop").click();
  await card.waitFor({ state: "detached", timeout: LIMIT });
  await pageRested(page);
  await Promise.all([page.waitForEvent("load"), page.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko"))]);
  await page.waitForFunction(() => (window as unknown as Tw).$tw?.lares?.wikis?.get("herm")?.status === "open", undefined, { timeout: LIMIT });
  faced = true;
  await page.goto("about:blank");
  await open();
  const before = await textOf(SECTION);
  // N1, a hand that rests before it lets go: the offer shows while the button is still down, and the release leaves it standing.
  const slow = await run(body);
  await page.mouse.move(slow.first.x + 1, slow.first.y + slow.first.height / 2); await page.mouse.down();
  await page.mouse.move(slow.last.x + slow.last.width - 1, slow.last.y + slow.last.height / 2, { steps: 12 });
  await offer.waitFor({ state: "visible", timeout: LIMIT });
  await page.mouse.up();
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  assert.equal(await offer.isVisible(), true, "the offer outlives the release");
  await page.mouse.click(5, 900);
  await offer.waitFor({ state: "hidden", timeout: LIMIT });
  // N1
  const { words: picked, top } = await select();
  await offer.waitFor({ state: "visible", timeout: LIMIT });
  await shot(page, "n1-offer");
  await offer.click();
  const box = async (at: Locator): Promise<Box> => (await at.boundingBox())!;
  /** Both boxes share some of the screen. */
  const meets = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  await card.waitFor({ state: "visible", timeout: LIMIT });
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
  // The typed words reach the herm's copy on this page a beat after the box takes them: the walk waits for the draft beneath the card, and a
  // draft that never arrives leaves the walk waiting here by name (the card drew and its words rest nowhere).
  await page.waitForFunction((words) => { const { herm } = window as unknown as Tw; const at = herm.filterTiddlers("[has[lar-note-card]]")[0]; return at !== undefined && herm.getTiddler(at)?.fields?.text === words; }, WORDS, { timeout: LIMIT });
  const draft = await page.evaluate(() => { const { herm } = window as unknown as Tw; return herm.getTiddler(herm.filterTiddlers("[has[lar-note-card]]")[0]).fields as Record<string, string>; });
  assert.equal(draft["note-of"], SECTION); assert.equal(draft["annotate-text"], picked); assert.equal(draft["text"], WORDS);
  assert.equal(await page.locator(".lar-note-refused").count(), 0, "typing in the box raises no popup");
  await pageRested(page);
  await page.goto("about:blank");
  await open();
  await card.waitFor({ state: "visible", timeout: LIMIT });
  assert.equal(await card.locator("textarea").inputValue(), WORDS, "a reload keeps the typing");
  const storyBefore = await page.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddlerText("$:/StoryList"));
  await save();
  assert.equal(await page.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddlerText("$:/StoryList")), storyBefore, "saving a note keeps the story river in place");
  await light.waitFor({ state: "visible", timeout: LIMIT });
  await badge.waitFor({ state: "visible", timeout: LIMIT });
  const [mine] = await standing();
  assert.match(mine ?? "", /^lar:\/\/\/ha\.ka\.ba\/shrine\/daemon\/[^/]+\/ah\/[0-9a-f]{8}$/, "the note stands on the person's trail");
  /** The badge stands in the frame's right margin, level with the first tinted line. */
  const level = async (): Promise<void> => {
    const at = await box(badge), words = await box(light), page = await box(frame), text = await box(body);
    assert.ok(Math.abs(at.y + at.height / 2 - words.y - words.height / 2) < 3, `level with its words: ${at.y} against ${words.y}`);
    assert.ok(at.x >= text.x + text.width - 1 && at.x + at.width <= page.x + page.width, `inside the margin: ${at.x} against ${text.x + text.width} and ${page.x + page.width}`);
  };
  await level();
  assert.equal(await textOf(SECTION), before, "the meme's own words stand as they stood");
  await pageRested(page);
  // N2
  await page.goto("about:blank");
  await open();
  await light.waitFor({ state: "visible", timeout: LIMIT });
  await badge.scrollIntoViewIfNeeded();
  await level();
  // The same words on the same passage.
  await select();
  await offer.click();
  await card.locator("textarea").fill(WORDS);
  await card.locator(".lar-note-save").click();
  await answers("note-stands");
  assert.deepEqual(await standing(), [mine]);
  await shot(page, "n1-already-stands");
  await card.locator(".lar-note-drop").click();
  await card.waitFor({ state: "detached", timeout: LIMIT });
  // N10
  await select();
  await offer.click();
  await card.locator("textarea").fill("a passing thought");
  await save();
  const passing = rail.locator(`.lar-note-badge:not([data-lar-note="${mine}"])`);
  await passing.click();
  await aside.locator(".lar-note-release").waitFor({ state: "visible", timeout: LIMIT });
  await shot(page, "n10-let-go-offered");
  await aside.locator(".lar-note-release").click();
  await passing.waitFor({ state: "detached", timeout: LIMIT }).catch(async (late: unknown) => {
    await shot(page, "note-stays");
    throw new Error(`the note stays: ${await aside.innerText()} ${JSON.stringify(await page.evaluate(() => (window as unknown as Tw).herm.filterTiddlers("[prefix[$:/temp/lares/note/leave/]]").map((t: string) => (window as unknown as Tw).herm.getTiddler(t).getFieldStrings())))}`, { cause: late });
  });
  assert.deepEqual(await standing(), [mine]);
  await pageRested(page);
  const held = await box(body);
  await badge.click();
  await aside.waitFor({ state: "visible", timeout: LIMIT });
  assert.match(await aside.innerText(), new RegExp(WORDS));
  assert.deepEqual(await box(body), held, "unfolding moves no word of the text");
  assert.ok(!meets(await box(aside), held), "the unfolded note covers none of the text");
  await shot(page, "n2-unfolded-after-reload");
  // N11
  const trail = mine!.replace(/\/ah\/.*$/, "");
  await aside.locator(".lar-note-answer").click();
  await aside.locator("textarea").fill("The walk answers beside the note.");
  await aside.locator(".lar-note-send").click();
  const beside = aside.locator(".lar-note-reply");
  await beside.waitFor({ state: "visible", timeout: LIMIT }).catch(async (late: unknown) => { await shot(page, "n11-answer-stays"); throw new Error(`the answer's card stays: ${await aside.innerText()} ${JSON.stringify(await page.evaluate(() => (window as unknown as Tw).herm.filterTiddlers("[prefix[$:/temp/lares/note/]]").map((t: string) => (window as unknown as Tw).herm.getTiddler(t).getFieldStrings())))}`, { cause: late }); });
  await aside.locator("textarea").waitFor({ state: "detached", timeout: LIMIT });
  const said11 = (await beside.getAttribute("data-lar-note"))!;
  assert.ok(said11.startsWith(`${trail}/msg/hear/`), `the answer stands on its note's trail: ${said11}`);
  const held11 = await page.evaluate((t) => { const { $tw, herm } = window as unknown as Tw; return { fields: herm.getTiddler(t).getFieldStrings() as Record<string, string>, face: $tw.wiki.filterTiddlers("[!is[system]has[note-of]]") as string[] }; }, said11);
  assert.deepEqual(["text", "msg-from", "caused-by", "note-of", "annotate-text"].map((name) => held11.fields[name]), ["The walk answers beside the note.", trail, mine, SECTION, picked]);
  assert.deepEqual(held11.face, [], "the face's own wiki holds no answer");
  await shot(page, "n11-answer-beside");
  await pageRested(page);
  await page.goto("about:blank");
  await open();
  await badge.click();
  await beside.waitFor({ state: "visible", timeout: LIMIT });
  assert.match(await beside.innerText(), /The walk answers beside the note\./, "the answer outlives a reload");
  await page.evaluate(([own, spirit, other]) => {
    const { $tw, herm } = window as unknown as Tw, at = herm.getTiddler(own);
    herm.addTiddler(new $tw.Tiddler(at, { title: spirit, stream: "tern", text: "A Spirit answers here.", "msg-from": "gecko:lar:///ha.ka.ba/shrine/spirit/tern/river.runs.on" }));
    herm.addTiddler(new $tw.Tiddler(at, { title: other, stream: "daemon-0123456789ab", text: "Another face answers here.", "msg-from": "lar:///ha.ka.ba/shrine/daemon/0123456789ab" }));
  }, [said11, `${trail}/msg/hear/walk-spirit`, `${trail}/msg/hear/walk-other`]);
  const from = (title: string): Locator => aside.locator(`.lar-note-reply[data-lar-note="${title}"]`);
  for (const title of [`${trail}/msg/hear/walk-spirit`, `${trail}/msg/hear/walk-other`]) {
    await from(title).waitFor({ state: "visible", timeout: LIMIT });
    assert.equal(await from(title).locator(".lar-note-release").count(), 0, "another trail's answer offers no way to let it go");
    assert.equal(await from(title).locator(".lar-note-stays").count(), 0, "and speaks no word of a note's own face");
  }
  assert.equal(await from(said11).locator(".lar-note-release").count(), 1);
  await shot(page, "n11-only-mine-lets-go");
  await page.evaluate((titles) => { for (const title of titles) (window as unknown as Tw).herm.deleteTiddler(title); }, [`${trail}/msg/hear/walk-spirit`, `${trail}/msg/hear/walk-other`]);
  await from(said11).locator(".lar-note-release").click();
  await beside.waitFor({ state: "detached", timeout: LIMIT }).catch(async (late: unknown) => { await shot(page, "n11-will-not-go"); throw new Error(`the answer stays: ${await aside.innerText()}`, { cause: late }); });
  assert.deepEqual(await standing(), [mine]);
  await shot(page, "n11-answer-gone");
  await pageRested(page);
  await badge.click();
  await aside.waitFor({ state: "detached", timeout: LIMIT });
  const tinted = await box(light);
  await page.mouse.click(tinted.x + 20, tinted.y + tinted.height / 2);
  await aside.waitFor({ state: "visible", timeout: LIMIT });
  await page.mouse.click(held.x + 10, held.y + held.height + 4);
  await aside.waitFor({ state: "detached", timeout: LIMIT });
  // N7
  await page.evaluate((title) => {
    const { $tw, herm } = window as unknown as Tw, first = herm.getTiddler(title);
    const says = ["a second", "a third", "Map-Wisp (Scryer): the crossing shortens by two days.\n\nLares (Stranger): For whom?", Array.from({ length: 60 }, (_, i) => `Line ${i}.`).join("\n\n")];
    says.forEach((text, i) => herm.addTiddler(new $tw.Tiddler(first, { title: `lar:///ha.ka.ba/shrine/daemon/fan/ah/0000000${i}`, text })));
  }, mine!);
  const count = rail.locator(".lar-note-count");
  await count.waitFor({ state: "visible", timeout: LIMIT });
  assert.equal(await count.innerText(), "+2");
  assert.equal(await rail.locator(".lar-note-badge:visible").count(), 3);
  await shot(page, "n7-fan");
  const read = new Set<string>();
  for (let press = 0; press < 2; press++) {
    await count.click();
    await page.waitForFunction((seen) => { const at = document.querySelectorAll(".lar-note-aside"); return at.length === 1 && !seen.includes((at[0] as HTMLElement).dataset["larNote"]!); }, [...read], { timeout: LIMIT });
    read.add((await aside.getAttribute("data-lar-note"))!);
    assert.equal(await aside.locator(".lar-note-release").count(), 0, "another trail's note offers no way to let it go");
    const at = await box(aside);
    assert.ok(at.height <= 1100 * 0.4 + 1, `bounded in height: ${at.height}`);
    await shot(page, `n7-unfolded-${press}`);
  }
  assert.equal(read.size, 2, "each press reads another note");
  await page.evaluate(() => { const { herm } = window as unknown as Tw; herm.addTiddler({ title: "$:/temp/lares/note/open", text: (herm.getTiddlerText("$:/temp/lares/note/open") as string).replace(/ .*$/, " lar:///ha.ka.ba/shrine/daemon/fan/ah/00000002") }); });
  await aside.locator(".lar-glyph-persona").first().waitFor({ state: "visible", timeout: LIMIT });
  assert.equal(await aside.locator(".lar-glyph-persona").count(), 2, "each Persona's line leads with its glyph");
  await page.evaluate(() => { const { herm } = window as unknown as Tw; for (const title of herm.filterTiddlers("[prefix[lar:///ha.ka.ba/shrine/daemon/fan/]]")) herm.deleteTiddler(title); });
  await count.waitFor({ state: "detached", timeout: LIMIT });
  await aside.waitFor({ state: "detached", timeout: LIMIT });
  await badge.click();
  // N8
  await page.setViewportSize({ width: 600, height: 900 });
  await page.waitForFunction(() => document.querySelector('.lar-note-rail[data-lar-badges="inline"]') !== null, undefined, { timeout: LIMIT });
  await badge.scrollIntoViewIfNeeded();
  const end = await body.locator(".tc-dynannotation-annotation-overlay").last().boundingBox(), small = await box(badge);
  assert.ok(Math.abs(small.x - end!.x - end!.width) < 6 && Math.abs(small.y - end!.y) < 12, `at the end of its words: ${JSON.stringify([small, end])}`);
  const sheet = await box(aside);
  assert.ok(Math.abs(sheet.y + sheet.height - 900) < 2 && sheet.width >= 580, `along the screen's foot: ${JSON.stringify(sheet)}`);
  await shot(page, "n8-narrow");
  await aside.locator(".lar-note-fold").click();
  await aside.waitFor({ state: "detached", timeout: LIMIT });
  await page.setViewportSize({ width: 1500, height: 1100 });
  await page.waitForFunction(() => document.querySelector('.lar-note-rail[data-lar-badges="inline"]') === null, undefined, { timeout: LIMIT });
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
  await refused.waitFor({ state: "visible", timeout: LIMIT });
  assert.equal(await refused.innerText(), "A note rests in one section; select within one");
  await page.waitForTimeout(1500);
  assert.ok(await refused.isVisible(), "the sentence stays");
  assert.equal(await frame.locator(".lar-note-this:visible").count(), 0, "no note on offer");
  await shot(page, "n5-two-sections");
  await page.mouse.click(5, 5);
  // N6
  const whole = await textOf(SECTION);
  await page.evaluate(([t, words]) => { const { $tw, herm } = window as unknown as Tw; const at = herm.getTiddler(t); herm.addTiddler(new $tw.Tiddler(at, { text: (at.fields.text as string).replace(words!, `Lately, ${words}`) })); }, [SECTION, picked]);
  await light.waitFor({ state: "visible", timeout: LIMIT });
  await light.scrollIntoViewIfNeeded();
  await badge.click();
  await aside.locator(".lar-note-moved").waitFor({ state: "visible", timeout: LIMIT });
  await shot(page, "n6-words-alone");
  assert.notEqual(await textOf(SECTION), whole);
  // N3
  await page.evaluate(([t, words]) => { const { $tw, herm } = window as unknown as Tw; const at = herm.getTiddler(t); const first = words!.split(" ")[0]!; herm.addTiddler(new $tw.Tiddler(at, { text: (at.fields.text as string).replace(words!, `Changed${first} words now stand in this place`) })); }, [SECTION, picked]);
  const lost = frame.locator(".lar-note-lost");
  await lost.waitFor({ state: "visible", timeout: LIMIT });
  const words = await lost.innerText();
  assert.match(words, /This note lost its place/); assert.ok(words.includes(picked) && words.includes(WORDS), words);
  assert.equal(await light.count(), 0, "no light stands over words that changed");
  assert.equal(await badge.count(), 0, "and no badge beside them");
  assert.ok(await lost.locator(".lar-note-badge-hollow").isVisible(), "the lost note draws a hollow badge");
  await lost.scrollIntoViewIfNeeded();
  await shot(page, "n3-lost");
  // N4
  await select();
  const again = body.locator("xpath=..").locator(".lar-note-replace");
  await again.waitFor({ state: "visible", timeout: LIMIT });
  await again.click();
  await lost.waitFor({ state: "detached", timeout: LIMIT });
  await light.waitFor({ state: "visible", timeout: LIMIT });
  await shot(page, "n4-placed-again");
  // N9
  const OWN = "lar:///walk.keeps.notes/page";
  await page.evaluate((title) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title, type: "text/memetic-wikitext+tiddlywiki", text: "This page rests in the wiki of the person who wrote it." })); new $tw.Story({ wiki: $tw.wiki }).navigateTiddler(title); $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([title]) })); }, OWN);
  const mineAt = page.locator(`.dynannotate-chunk[id="lar-note:${OWN}"]`).first(), own = mineAt.locator("xpath=..");
  await mineAt.waitFor({ state: "visible", timeout: LIMIT });
  await pageRested(page);
  const { first, last } = await run(mineAt);
  await drag({ x: first.x + 1, y: first.y + first.height / 2 }, { x: last.x + last.width - 1, y: last.y + last.height / 2 });
  await own.locator(".lar-note-this").waitFor({ state: "visible", timeout: LIMIT }).catch(async (late: unknown) => { await shot(page, "own-page-offers-nothing"); throw new Error(`no offer: ${JSON.stringify(await page.evaluate(() => { const { $tw } = window as unknown as Tw; return { held: document.getSelection()!.toString(), said: $tw.wiki.filterTiddlers("[prefix[$:/temp/lares/note/]]").map((t: string) => $tw.wiki.getTiddler(t).getFieldStrings()) }; }))} ${await own.innerText()}`, { cause: late }); });
  await own.locator(".lar-note-this").click();
  await own.locator("textarea").fill("A question on my own page?");
  await own.locator(".lar-note-save").click();
  // The press ends in the badge or in the door's refusal, so the wait reads both and the red names the refusal.
  const told = await page.waitForFunction((of) => { const { $tw } = window as unknown as Tw; if (document.querySelector(`.dynannotate-chunk[id="lar-note:${of}"]`)?.parentElement?.querySelector(".lar-note-badge")) return "badge";
    const no = $tw.wiki.filterTiddlers("[prefix[$:/temp/lares/note/answer/]]").map((t: string) => $tw.wiki.getTiddler(t).getFieldStrings()).find((f: Record<string, string>) => f["band"] === "void" && String(f["params"]).includes(of));
    return no ? `${no["word"]} refused ${no["refused"]}: ${no["text"]}` : false; }, OWN, { timeout: LIMIT }).then((handle) => handle.jsonValue());
  assert.equal(told, "badge", "N9: the note on the person's own page draws its badge");
  await own.locator(".lar-note-badge").waitFor({ state: "visible", timeout: LIMIT }).catch(async (late: unknown) => { await shot(page, "own-page-no-badge"); throw new Error(`no badge: ${JSON.stringify(await page.evaluate(() => { const { $tw } = window as unknown as Tw; return $tw.wiki.filterTiddlers("[prefix[$:/temp/lares/note/]] [has[note-of]]").map((t: string) => $tw.wiki.getTiddler(t).getFieldStrings()); }))} ${await own.innerText()}`, { cause: late }); });
  await own.locator(".lar-note-badge").click();
  await own.locator(".lar-note-answer").click();
  await own.locator("textarea").fill("The walk answers itself.");
  await own.locator(".lar-note-send").click();
  const reply = own.locator(".lar-note-reply");
  await reply.waitFor({ state: "visible", timeout: LIMIT }).catch(async (late: unknown) => { await shot(page, "answer-stays"); throw new Error(`the card stays: ${await own.innerText()}`, { cause: late }); });
  assert.match(await reply.innerText(), /The walk answers itself\./);
  assert.equal(await own.locator(".lar-note-badge").count(), 1, "one badge stands for the note and its answer");
  await own.locator("textarea").waitFor({ state: "detached", timeout: LIMIT });
  await shot(page, "n9-answer");
  assert.match((await reply.getAttribute("data-lar-note"))!, /^lar:\/\/\/ha\.ka\.ba\/shrine\/daemon\/[^/]+\/msg\/hear\/[^/]+$/, "the answer stands on its note's trail");
  assert.match(await own.locator(".lar-note-foot").first().innerText(), /An answer names this, so it stays/);
  await reply.locator(".lar-note-release").click();
  await reply.waitFor({ state: "detached", timeout: LIMIT });
  await own.locator(".lar-note-release").click();
  await own.locator(".lar-note-badge").waitFor({ state: "detached", timeout: LIMIT });
  await pageRested(page);
  assert.deepEqual(faults, [], "the page raised no error");
  await context.close();
});
