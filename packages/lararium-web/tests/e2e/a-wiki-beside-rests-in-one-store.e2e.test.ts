/**
 * e2e/a-wiki-beside-rests-in-one-store — A WIKI SHOWN BESIDE RESTS IN THE PAGE'S ONE STORE UNDER ITS ADDRESS, walked in a real Chromium on a
 * scratch profile. A person founds a face through the page's own door, pins the house's `lararium` wiki beside it and writes there, then:
 *
 *   V0  the herm beneath rests in the store under `lar://herm/…`; with that wiki let go no record of it stands, and the store's count is read
 *       before the pin, with it pinned, and after the unpin, which returns it to its first number;
 *   V1  a far page reads: its tags and a computed title draw whole, and the page writes nothing while it only reads;
 *   V2  a person edits and saves the far page, and a second tab of the face reads it;
 *   V3  an edit the house refuses rests in a draft of the far page under an alert, and a line another tab wrote leaves both tabs;
 *   V4  a search lists the far page under "In other wikis", and Recent leaves it out;
 *   V5  a delete inside the wiki beside asks with that wiki's name, and yes takes the page;
 *   V6  a far page in its own window reads its words, wears its toolbar, and asks its delete question there;
 *   V6b a far page renamed with Relink ticked turns the link that a second far page holds;
 *   V7  a notice draws on the corner's quiet mark; the board and the reload bar cover no river, no sidebar title and no mark;
 *   V7b a waiting release, an unacceptable one and a refused file draw on the board in the house's dress;
 *   N1  two hands write at one place: the later save stands, the other hand's line rests in a kept copy, the corner counts the save on its
 *       way and the person's line stays put;
 *   N2  a save the far wiki refuses rests as a draft under a far-write notice;
 *   N3  a delete the far wiki keeps stands under a far-stays notice (its Hide press shows only where the mark lands in a person's own layer,
 *       which no wiki of a scratch face holds: `a-far-save-crosses-by-the-call.test.ts` presses it);
 *   N4  a notice a wiki beside raises closes from the board;
 *   N5  Change the passphrase raises the ceremony ask on the tab that pressed;
 *   C1  closing a tab while its save travels raises the browser's own question, and staying lands the words;
 *   C1b a tab that falls as its save leaves keeps the words in a draft, and where they landed after all one press ends it;
 *   C2  a tab that closes while its save waits leaves the words in a draft, and the person's own press sends them;
 *   V8  the unpin returns the count.
 *
 * The steps run in order on one face, leaving pictures and console lines. P1 to P4 press the delete and rename laws on pages of their own.
 */
import assert from "node:assert/strict";
import { execFileSync, type ChildProcess } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Page } from "playwright";
import { standPreview, vite } from "./preview.js";
import { pageRested } from "./page-rest.js";
import { reportsWaits } from "./walk-waits.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";

const root = resolve(import.meta.dirname, "../../../..");
// The walk's pictures and its console lines land in the package's ignored output folder, cleared as each run starts.
const OUT = resolve(root, "packages/lararium-web/test-results/a-wiki-beside-rests-in-one-store"), SAID = resolve(OUT, "console.txt");
type Tw = { $tw: any; lares: any; __saves: number; __answers: unknown[]; __asked: unknown[]; __hold?: Promise<void>; __release?: () => void; __lost: string[] };

let baseUrl = "", walkOut = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;
let context: BrowserContext, one: Page, two: Page;
const said: string[] = [];
const counts: Record<string, number> = {};

beforeAll(async () => {
  rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
  walkOut = mkdtempSync(resolve(tmpdir(), "lar-view-walk-"));
  execFileSync(process.execPath, [vite, "build", "--outDir", walkOut, "--emptyOutDir"], { cwd: resolve(root, "packages/lararium-web"), stdio: "ignore" });
  const stood = await standPreview(walkOut);
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
  context = reportsWaits(await browser.newContext({ viewport: { width: 1500, height: 1000 } }));
  await armTestCustody(context, "view-seat");
});
afterAll(async () => {
  writeFileSync(SAID, `${said.join("\n")}\n${JSON.stringify(counts)}\n`);
  await browser?.close(); preview?.kill("SIGTERM"); if (walkOut) rmSync(walkOut, { recursive: true, force: true });
});

// Each line lands in the file as it arrives, so a walk stopped from outside still leaves what its pages said.
const note = (line: string): void => { said.push(line); appendFileSync(SAID, `${line}\n`); };
const hear = (page: Page, tab: string): void => {
  page.on("console", (message) => note(`[${tab}] ${message.type()}: ${message.text().slice(0, 600)}`));
  page.on("pageerror", (error) => note(`[${tab}] PAGEERROR ${error.message.slice(0, 600)}`));
};
const stood = async (page: Page): Promise<void> => {
  await page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined);
  await page.evaluate(() => (window as unknown as Tw).lares.painted);
  // A save to a wiki beside leaves by the house's door (`tw.lares.crossingDoor`), which this page's saves read at each send.
  await page.evaluate(() => {
    const at = window as unknown as Tw, lares = at.$tw.lares, door = lares.crossingDoor;
    at.__saves ??= 0;
    at.__answers ??= [];
    at.__asked ??= [];
    // A step may hold the door (`__hold`), so a save travels for as long as the step reads the page; each answer stays for the step to read.
    lares.crossingDoor = async (word: string, params: unknown) => {
      at.__saves++;
      at.__asked.push({ word, params, held: Boolean(at.__hold) });
      const sent = params as Record<string, string>;
      if (/#(Log|Roll|Dropped)$/.test(sent["title"] ?? "")) console.log(`[sent] ${word} held=${Boolean(at.__hold)} text=${JSON.stringify(sent["text"])} base=${String(sent["base"]).slice(0, 90)} once=${sent["once"]} fields=${sent["fields"]}`);
      if (at.__hold) await at.__hold;
      const answer = await door(word, params);
      at.__answers.push({ word, answer });
      return answer;
    };
  });
};
const shot = async (page: Page, name: string): Promise<void> => {
  await page.screenshot({ path: resolve(OUT, `${name}.png`) });
};
const step = (name: string, walk: () => Promise<void>): void => {
  test(name, async () => {
    try { await walk(); }
    catch (error) {
      await shot(one, `FAILED-${name.slice(0, 2)}-tab-one`).catch(() => {});
      if (two) await shot(two, `FAILED-${name.slice(0, 2)}-tab-two`).catch(() => {});
      throw error;
    }
  });
};

const AT = "lar://lararium/#Room%204";
const herm = (page: Page) => page.waitForFunction(() => (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/wikis/herm")?.fields.status === "open");
const campOpen = (page: Page) => page.waitForFunction(() => (window as unknown as Tw).$tw.lares.wikis.get("lararium")?.status === "open");
const size = (page: Page) => page.evaluate(() => (window as unknown as Tw).$tw.wiki.allTitles().length);
const under = (page: Page, word: string) => page.evaluate((w) => (window as unknown as Tw).$tw.wiki.allTitles().filter((t: string) => t.startsWith(`lar://${w}/`)).length, word);
const campText = (page: Page, title: string) => page.evaluate((t) => { const camp = (window as unknown as Tw).$tw.lares.wikis.get("lararium")?.wiki; return camp?.tiddlerExists(t) ? String(camp.getTiddlerText(t)) : null; }, title);
const campWaits = (page: Page, title: string, text: string | null) => page.waitForFunction(([t, x]) => { const camp = (window as unknown as Tw).$tw.lares.wikis.get("lararium")?.wiki; return x === null ? camp && !camp.tiddlerExists(t) : camp?.tiddlerExists(t!) && camp.getTiddlerText(t!) === x; }, [title, text] as const);
const campWrite = async (page: Page, fields: Record<string, string>): Promise<void> => {
  await page.evaluate((f) => { const { $tw } = window as unknown as Tw, camp = $tw.lares.wikis.get("lararium").wiki; camp.addTiddler(new $tw.Tiddler(camp.getTiddler(f["title"]) ?? {}, f)); }, fields);
  await pageRested(page);
};
const show = (page: Page, title: string) => page.evaluate((t) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([t]) })); }, title);
/** Which of these the box of `selector` covers: the river, the sidebar's title, the corner's notice mark. */
const covers = (page: Page, selector: string) => page.evaluate((s) => {
  const box = document.querySelector(s)!.getBoundingClientRect();
  const meets = (other: string): boolean => [...document.querySelectorAll(other)].some((at) => {
    const r = at.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.left < box.right && box.left < r.right && r.top < box.bottom && box.top < r.bottom;
  });
  return [".tc-story-river .tc-tiddler-frame", ".tc-sidebar-header .tc-site-title", ".lar-notices-mark"].filter(meets);
}, selector);
const far = (page: Page) => page.locator(`.lar-address-tiddler[data-lar-address="${AT}"]`);
const writes = (page: Page) => page.evaluate(() => (window as unknown as Tw).__saves);

step("V0 a face founds, pins the lararium wiki, and the herm rests in the store under its address", async () => {
  one = await context.newPage(); hear(one, "one");
  await one.goto(baseUrl); await stood(one);
  await Promise.all([one.waitForEvent("load"), one.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko"))]);
  await stood(one); await herm(one);
  await pageRested(one);
  counts["herm-records"] = await under(one, "herm");
  assert.ok(counts["herm-records"]! > 0, "the herm beneath rests in the one store");
  await one.evaluate(() => { (window as unknown as Tw).$tw.lares.wikis.pin("lararium"); });
  await campOpen(one);
  await campWrite(one, { title: "Room 5", text: "the fifth room" });
  await campWrite(one, { title: "Goblin", text: "a camp npc", tags: "npc" });
  await campWrite(one, { title: "Room 4", text: `the hall: <$list filter="[[Room ]addsuffix[5]get[text]]"/> <$list filter="[tag[npc]]"><<currentTiddler>>;</$list>`, tags: "place" });
  assert.equal(await writes(one) > 0, true, "CONTROL: the door's counter sees a save leave");
  await one.evaluate(() => { (window as unknown as Tw).$tw.lares.wikis.unpin("lararium"); });
  await one.waitForFunction(() => (window as unknown as Tw).$tw.wiki.allTitles().every((t: string) => !t.startsWith("lar://lararium/")));
  await pageRested(one);
  await one.reload(); await stood(one); await herm(one); await pageRested(one);
  counts["before-pin"] = await size(one);
  await one.evaluate(() => { (window as unknown as Tw).$tw.lares.wikis.pin("lararium"); });
  await campOpen(one); await campWaits(one, "Room 5", "the fifth room"); await pageRested(one);
  counts["pinned"] = await size(one);
  counts["beside-records"] = await under(one, "lararium");
  assert.ok(counts["beside-records"]! >= 3, "the lararium wiki's records rest under its address");
});

step("V1 a far page reads whole, and the page writes nothing while it reads", async () => {
  await one.reload(); await stood(one); await herm(one); await campOpen(one); await pageRested(one);
  await show(one, AT);
  await far(one).locator(".tc-tiddler-body", { hasText: "the fifth room" }).waitFor();
  assert.match(await far(one).innerText(), /Goblin;/, "the tag list reads the lararium wiki's own");
  assert.match(await far(one).innerText(), /place/, "the far page's tag draws");
  await pageRested(one);
  assert.equal(await writes(one), 0, "a page that only reads writes nothing");
  two = await context.newPage(); hear(two, "two");
  await two.goto(baseUrl); await stood(two); await herm(two); await campOpen(two); await pageRested(two);
  await show(two, AT);
  await far(two).locator(".tc-tiddler-body", { hasText: "the fifth room" }).waitFor();
  assert.equal(await writes(two), 0, "nor does a second tab");
});

/** The person presses Edit on the far page, and types over `word` in the draft's box. */
async function retype(page: Page, word: string, words: string, at = AT): Promise<void> {
  const far = (p: Page) => p.locator(`.lar-address-tiddler[data-lar-address="${at}"]`);
  await far(page).locator('button[class*="Buttons%2Fedit"]').first().click();
  const frame = far(page).locator("iframe.tc-edit-texteditor"), plain = far(page).locator("textarea.tc-edit-texteditor");
  await far(page).locator("iframe.tc-edit-texteditor, textarea.tc-edit-texteditor:not([hidden])").first().waitFor();
  const box = (await frame.count()) > 0 ? far(page).frameLocator("iframe.tc-edit-texteditor").locator("textarea") : plain;
  await box.click();
  await box.evaluate((area, w) => { const at = (area as HTMLTextAreaElement).value.indexOf(w); (area as HTMLTextAreaElement).setSelectionRange(at, at + w.length); }, word);
  await page.keyboard.type(words);
}
const press = (page: Page, button: "save" | "delete" | "cancel", at = AT) => page.locator(`.lar-address-tiddler[data-lar-address="${at}"]`).locator(`button[class*="Buttons%2F${button}"]`).first().click();

step("V2 an edit saved in the far page reaches a second tab", async () => {
  await retype(one, "hall", "great hall");
  await press(one, "save");
  await pageRested(one);
  await two.waitForFunction(() => String((window as unknown as Tw).$tw.lares.wikis.get("lararium").wiki.getTiddlerText("Room 4")).includes("great hall"));
  await far(two).locator(".tc-tiddler-body", { hasText: "great hall" }).waitFor();
});

step("V3 a refused edit rests in a draft of the far page; a deleted line leaves both tabs", async () => {
  const before = await campText(one, "Room 5");
  await one.evaluate(() => { const { $tw } = window as unknown as Tw, camp = $tw.lares.wikis.get("lararium").wiki;
    camp.addTiddler(new $tw.Tiddler(camp.getTiddler("Room 5"), Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`f${i}`, "x"])), { text: "too many fields" })); });
  await one.waitForFunction(() => (window as unknown as Tw).$tw.wiki.filterTiddlers("[has[draft.of]field:draft.of[lar://lararium/#Room%205]]").length === 1
    && (window as unknown as Tw).$tw.wiki.filterTiddlers("[prefix[$:/temp/lares/alert/far/]]").length === 1);
  await campWaits(one, "Room 5", before);
  await one.evaluate(() => { const { $tw } = window as unknown as Tw;
    for (const title of $tw.wiki.filterTiddlers("[has[draft.of]] [prefix[$:/temp/lares/alert/far/]]")) $tw.wiki.deleteTiddler(title); });
  await pageRested(one);
  await campWrite(two, { title: "Line", text: "a line tab two wrote" });
  await campWaits(one, "Line", "a line tab two wrote");
  await one.evaluate(() => { (window as unknown as Tw).$tw.lares.wikis.get("lararium").wiki.deleteTiddler("Line"); });
  await pageRested(one);
  await campWaits(two, "Line", null);
  assert.equal(await campText(one, "Line"), null);
});

step("V4 search finds the far page under In other wikis, and Recent leaves it out", async () => {
  await one.locator(".tc-sidebar-search input").first().fill("Goblin");
  await one.locator(`.lar-far-hit[data-lar-address="lar://lararium/#Goblin"]`).first().waitFor();
  const recent = await one.evaluate(() => { const { $tw } = window as unknown as Tw; return $tw.wiki.filterTiddlers($tw.wiki.getTiddler("$:/core/Filters/RecentTiddlers").fields.filter).filter((t: string) => t.startsWith("lar://")); });
  assert.deepEqual(recent, []);
  await one.locator(".tc-sidebar-search input").first().fill("");
});

step("V5 a delete inside the wiki beside asks with that wiki's name, and yes takes the page", async () => {
  await show(one, "lar://lararium/#Goblin");
  const goblin = one.locator(`.lar-address-tiddler[data-lar-address="lar://lararium/#Goblin"]`);
  await goblin.locator('button[class*="Buttons%2Fedit"]').first().click();
  await goblin.locator('button[class*="Buttons%2Fdelete"]').first().click();
  const asked = one.locator(".lar-far-question");
  await asked.locator(".tc-confirm-message").waitFor();
  assert.match(await asked.locator(".tc-confirm-message").evaluate((at) => getComputedStyle(at, "::before").content), /In .*lararium/, "the dialog names the wiki");
  assert.equal(await asked.count(), 1, "one question, drawn once");
  await shot(one, "look-far-question");
  await asked.locator(".tc-confirm-accept").click();
  await campWaits(one, "Goblin", null);
  await pageRested(one);
  await campWaits(two, "Goblin", null);
});

step("V6 a far page in its own window reads its words", async () => {
  await campWrite(one, { title: "Gate", text: "a gate" });
  const [popup] = await Promise.all([context.waitForEvent("page"),
    one.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.rootWidget.dispatchEvent({ type: "tm-open-window", param: "lar://lararium/#Gate", tiddlerTitle: "lar://lararium/#Gate", paramObject: {} }); })]);
  hear(popup, "window");
  await popup.locator("body", { hasText: "a gate" }).waitFor();
  const controls = popup.locator(`.lar-address-tiddler[data-lar-address="lar://lararium/#Gate"] .tc-tiddler-controls`);
  await controls.locator('button[class*="Buttons%2Fedit"]').first().waitFor();
  await shot(popup, "look-far-window");
  // The delete button stands on the edit frame; its question draws in this window, inside that wiki's scope.
  await controls.locator('button[class*="Buttons%2Fedit"]').first().click();
  await popup.locator('button[class*="Buttons%2Fdelete"]').first().click();
  const asked = popup.locator(".lar-far-question");
  await asked.locator(".tc-confirm-message").waitFor();
  await shot(popup, "look-far-window-question");
  await asked.locator(".tc-confirm-decline").click();
  await asked.waitFor({ state: "detached" });
  await popup.locator('button[class*="Buttons%2Fcancel"]').first().click();
  await controls.locator('button[class*="Buttons%2Fedit"]').first().waitFor();
  assert.equal(await campText(one, "Gate"), "a gate", "the page stands");
  await popup.close();
  await campWrite(one, { title: "Gate", text: "a gate, read" });
  await pageRested(one);
});

step("V6b a rename with Relink ticked turns the link a second far page holds", async () => {
  await campWrite(one, { title: "Lamp", text: "a lamp" });
  await campWrite(one, { title: "Shelf", text: "the shelf holds [[Lamp]]" });
  await one.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList(["lar://lararium/#Lamp", "lar://lararium/#Shelf"]) })); });
  const lamp = one.locator(`.lar-address-tiddler[data-lar-address="lar://lararium/#Lamp"]`);
  const shelf = one.locator(`.lar-address-tiddler[data-lar-address="lar://lararium/#Shelf"]`);
  await shelf.locator(".tc-tiddler-body a", { hasText: "Lamp" }).waitFor();
  await lamp.locator('button[class*="Buttons%2Fedit"]').first().click();
  // The title box draws as the core's plain input or as its framed editor; the walk takes whichever the page drew.
  await lamp.locator("iframe.tc-titlebar, input.tc-titlebar").first().waitFor();
  const framed = (await lamp.locator("iframe.tc-titlebar").count()) > 0;
  await (framed ? lamp.frameLocator("iframe.tc-titlebar").locator("input") : lamp.locator("input.tc-titlebar")).fill("Lantern");
  await lamp.locator('input[type="checkbox"]').first().check();
  await lamp.locator('button[class*="Buttons%2Fsave"]').first().click();
  await campWaits(one, "Lantern", "a lamp");
  await campWaits(one, "Shelf", "the shelf holds [[Lantern]]");
  await shelf.locator(".tc-tiddler-body a", { hasText: "Lantern" }).waitFor();
  await pageRested(one);
  await campWaits(two, "Shelf", "the shelf holds [[Lantern]]");
});

step("V7 a notice draws on the corner's mark and over no part of the river", async () => {
  await one.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/temp/lares/alert/far/walk", tags: "$:/tags/Alert", component: "lararium", "alert-kind": "far-stays", modified: new Date(), text: `The page stands. <$button class="walk-act"><$action-setfield $tiddler="$:/temp/walk/pressed" text="yes"/>Hide it</$button>` })); });
  const mark = one.locator(".lar-notices-mark:visible").first();
  await mark.waitFor();
  assert.equal(await one.locator(".tc-alerts .tc-alert").count(), 0, "the core's rail draws no notice");
  await mark.click();
  const board = one.locator(".lar-notices-board");
  await board.waitFor();
  const at = await board.boundingBox(), river = await one.locator(".tc-story-river").boundingBox();
  assert.ok(at && river && at.x > river.x + river.width / 2, `the board stands in the corner, clear of the river's top left (${JSON.stringify([at, river])})`);
  await shot(one, "look-notices-board");
  assert.deepEqual(await covers(one, ".lar-notices-board"), [], "the board covers no page, no sidebar title and no mark");
  await board.locator(".walk-act").click();
  await one.waitForFunction(() => (window as unknown as Tw).$tw.wiki.getTiddlerText("$:/temp/walk/pressed") === "yes");
  await one.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.deleteTiddler("$:/temp/lares/alert/far/walk"); $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/status/RequireReloadDueToPluginChange", text: "yes" })); });
  const bar = one.locator(".tc-plugin-reload-warning");
  await bar.waitFor();
  // The unsaved mark stays lit until the vessel says the words rest, so the clean reading waits on the page's rest.
  await pageRested(one);
  const barAt = await bar.boundingBox();
  assert.ok(barAt && barAt.x > 700 && barAt.width < 700, `the reload bar stands in the corner (${JSON.stringify(barAt)})`);
  await shot(one, "look-reload-bar");
  assert.deepEqual(await covers(one, ".tc-plugin-reload-warning"), [], "the bar covers no page, no sidebar title and no mark");
  assert.equal(await bar.locator('button[aria-label="refresh"]').count(), 1, "the bar holds the refresh button");
  assert.deepEqual([await bar.locator(".lar-reload-rested").isVisible(), await bar.locator(".lar-reload-owed").isVisible()], [true, false], "a clean page says its words rest");
  await one.evaluate(() => { document.body.classList.add("tc-dirty"); });
  assert.deepEqual([await bar.locator(".lar-reload-rested").isVisible(), await bar.locator(".lar-reload-owed").isVisible()], [false, true], "a dirty page says its words wait");
  await one.evaluate(() => { document.body.classList.remove("tc-dirty"); });
  await one.evaluate(() => { (window as unknown as Tw).$tw.wiki.deleteTiddler("$:/status/RequireReloadDueToPluginChange"); });
});

step("V7b a release, an unacceptable release and a refused file wear the house's dress on the board", async () => {
  const RELEASE = "$:/temp/lares/alert/release-waiting/walk", STANDING = "$:/temp/lares/canon/standing", FILE = "$:/temp/lares/alert/refused-file//walk/notes/soup.tid";
  const held = await one.evaluate((t) => (window as unknown as Tw).$tw.wiki.getTiddler(t)?.fields["release-stop"] ?? "", STANDING);
  assert.equal(held, "", "this scratch face follows no Nexus, so no reason of the vessel's own stands");
  await one.evaluate(([release, standing, file]) => {
    const { $tw } = window as unknown as Tw, add = (fields: Record<string, unknown>) => $tw.wiki.addTiddler(new $tw.Tiddler(fields));
    add({ title: release, tags: ["$:/tags/Alert"], component: "lararium", modified: new Date(), text: `''The Nexus you follow released a newer house canon.'' An accept goes forward only.\n\n<$button message="tm-lares-accept-release" param="walk">Accept this release</$button>` });
    add({ title: standing!, "release-stop": "Release walk follows another line than the one this browser accepted, so it takes no press here." });
    add({ title: file, tags: ["$:/tags/Alert"], component: "lararium", modified: new Date(), "alert-kind": "refused-file", path: "/walk/notes/soup.tid", uri: "lar:///ha.ka.ba/notes/soup", bag: "lar:///ha.ka.ba/bags/working", text: "the header holds two titles" });
  }, [RELEASE, STANDING, FILE] as const);
  const board = await noticesBoard(one);
  await board.locator('.lar-notice[data-lar-alert-kind="release-waiting"] button', { hasText: "Accept this release" }).waitFor();
  await board.locator('.lar-notice[data-lar-alert-kind="release-stop"]', { hasText: "takes no press here" }).waitFor();
  assert.equal(await board.locator('.lar-notice[data-lar-alert-kind="release-stop"] button').count(), 0);
  await board.locator('.lar-notice[data-lar-alert-kind="refused-file"]', { hasText: "/walk/notes/soup.tid" }).waitFor();
  assert.equal(await one.locator(".tc-alerts .tc-alert").count(), 0, "the core's rail draws none of them");
  await shot(one, "look-release-and-file");
  await one.evaluate((titles) => { const { $tw } = window as unknown as Tw; for (const title of titles) $tw.wiki.deleteTiddler(title); }, [RELEASE, STANDING, FILE]);
  await board.locator('.lar-notice[data-lar-alert-kind="release-waiting"]').waitFor({ state: "detached" });
});

const LOG = "lar://lararium/#Log";
const MINE = "hand one's line", THEIRS = "hand two's line";
const alertAt = (page: Page, kind: string) => page.evaluate((k) => { const { $tw } = window as unknown as Tw;
  return $tw.wiki.filterTiddlers("[prefix[$:/temp/lares/alert/far/]]").filter((t: string) => $tw.wiki.getTiddler(t).fields["alert-kind"] === k).map((t: string) => String($tw.wiki.getTiddlerText(t))); }, kind);
const answers = (page: Page) => page.evaluate(() => JSON.stringify((window as unknown as Tw).__answers.slice(-4)));
/** The person presses the corner's notice mark, and the board stands. */
async function noticesBoard(page: Page) {
  const mark = page.locator(".lar-notices-mark:visible").first(), board = page.locator(".lar-notices-board");
  await mark.waitFor();
  if ((await board.count()) === 0) await mark.click();
  await board.waitFor();
  return board;
}

/** From here to the merged copy, every change of the page and of its store gets read: any reading without the person's line stays. */
const watchLine = (page: Page, address: string, words: string) => page.evaluate(([at, line]) => {
  const w = window as unknown as Tw;
  w.__lost = [];
  const look = (): void => {
    const body = document.querySelector(`.lar-address-tiddler[data-lar-address="${at}"] .tc-tiddler-body`);
    if (body && !body.textContent!.includes(line!)) w.__lost.push(`page: ${body.textContent}`);
    const held = w.$tw.wiki.getTiddler(at);
    if (!held || !String(held.fields.text).includes(line!)) w.__lost.push(`store: ${held?.fields.text}`);
  };
  new MutationObserver(look).observe(document.body, { subtree: true, childList: true, characterData: true });
  w.$tw.wiki.addEventListener("change", look);
  look();
}, [address, words] as const);
const lost = (page: Page) => page.evaluate(() => (window as unknown as Tw).__lost);

step("N1 two hands write at one place: the person's line stays on the page while the save travels, and the other hand's rests in a kept copy", async () => {
  await campWrite(one, { title: "Log", text: "first line\nlast line" });
  await campWaits(two, "Log", "first line\nlast line");
  await show(one, LOG);
  const log = one.locator(`.lar-address-tiddler[data-lar-address="${LOG}"]`);
  await log.locator(".tc-tiddler-body", { hasText: "last line" }).waitFor();
  await one.evaluate(() => { const at = window as unknown as Tw; at.__hold = new Promise<void>((free) => { at.__release = free; }); });
  try {
    await retype(one, "first line", `first line\n${MINE}`, LOG);
    const sent = await writes(one);
    await press(one, "save", LOG);
    await one.waitForFunction((n) => (window as unknown as Tw).__saves > n, sent);
    await log.locator(".tc-tiddler-body", { hasText: MINE }).waitFor();
    await watchLine(one, LOG, MINE);
    const mark = one.locator(".lar-waits-mark:visible").first();
    await mark.waitFor();
    const counted = await mark.innerText();
    await mark.click();
    const waits = one.locator(".lar-wait-board");
    await waits.waitFor();
    console.log(`[view-walk] the corner counts ${JSON.stringify(counted)}; the board reads ${JSON.stringify(await waits.innerText())}`);
    assert.match(await waits.innerText(), /the wiki lararium/, "the wait board names it");
    await shot(one, "look-far-wait");
    assert.match(counted, /^\S\s*1$/, `one save counts one wait (${JSON.stringify(counted)})`);
    await mark.click();
    await waits.waitFor({ state: "detached" });
    await campWrite(two, { title: "Log", text: `first line\n${THEIRS}\nlast line` });
    await campWrite(two, { title: "Marker", text: "after the other hand" });
    await campWaits(one, "Marker", "after the other hand");
    assert.ok((await log.locator(".tc-tiddler-body").innerText()).includes(MINE), "the other hand's arrival leaves the waiting page alone");
    await pageRested(two);
    console.log(`[view-walk] before the release tab two reads ${JSON.stringify(await campText(two, "Log"))}; its answers ${JSON.stringify(await two.evaluate(() => (window as unknown as Tw).__answers.slice(-1).map((a: any) => [a.word, a.answer.status, a.answer.answer?.title, a.answer.answer?.decision, a.answer.answer?.changed])))}; its drafts and notices ${JSON.stringify(await two.evaluate(() => (window as unknown as Tw).$tw.wiki.filterTiddlers("[has[draft.of]] [prefix[$:/temp/lares/alert/far/]]")))}`);
  } finally {
    await one.evaluate(() => { const at = window as unknown as Tw; at.__release?.(); delete at.__hold; });
  }
  await pageRested(one);
  // The port carries one wiki's records in order: once this later mark reads in tab one, the landed save reads there too.
  await campWrite(two, { title: "Marker", text: "after the release" });
  await campWaits(one, "Marker", "after the release");
  const read = [await campText(one, "Log"), await campText(two, "Log")];
  console.log(`[view-walk] both hands, tab one and tab two: ${JSON.stringify(read)}; readings without the person's line: ${JSON.stringify(await lost(one))}`);
  // TWO HANDS AT ONE PLACE: the later save stands on the page, and the other hand's words rest in a kept copy of it in that wiki.
  for (const text of read) assert.ok(text?.includes(MINE), `the person's line stands (${JSON.stringify(read)})`);
  assert.deepEqual(await lost(one), [], "the person's line never left the page");
  for (const tab of [one, two]) {
    const kept = await tab.evaluate(() => { const camp = (window as unknown as Tw).$tw.lares.wikis.get("lararium").wiki;
      return camp.allTitles().filter((t: string) => camp.getTiddler(t).fields["draft.of"] === "Log").map((t: string) => [t.replace(/ by .*/, ""), camp.getTiddlerText(t)]); });
    console.log(`[view-walk] kept copies of Log: ${JSON.stringify(kept)}; the page names one: ${(await tab.locator("body").innerText()).includes("kept copy of Log in lararium")}`);
    assert.ok(kept.some(([, text]: string[]) => text!.includes(THEIRS)), `the other hand's line rests in a kept copy (${JSON.stringify([read, kept])})`);
    assert.ok((await tab.locator("body").innerText()).includes("kept copy of Log in lararium"), "the page names the kept copy");
  }
  assert.equal(await one.evaluate(() => (window as unknown as Tw).$tw.wiki.filterTiddlers("[prefix[$:/temp/lares/alert/far/]] [prefix[$:/temp/lares/far-waits/]]").length), 0, "no notice or wait stays");
});

step("N1b two hands write at two lines, one save travelling while the other lands, and both lines stand", async () => {
  await campWrite(one, { title: "Roll", text: "first line\nmiddle line\nlast line" });
  await campWaits(two, "Roll", "first line\nmiddle line\nlast line");
  const roll = "lar://lararium/#Roll";
  await show(one, roll);
  const page = one.locator(`.lar-address-tiddler[data-lar-address="${roll}"]`);
  await page.locator(".tc-tiddler-body", { hasText: "last line" }).waitFor();
  await one.evaluate(() => { const at = window as unknown as Tw; at.__hold = new Promise<void>((free) => { at.__release = free; }); });
  try {
    await retype(one, "first line", `first line, ${MINE}`, roll);
    const sent = await writes(one);
    await press(one, "save", roll);
    await one.waitForFunction((n) => (window as unknown as Tw).__saves > n, sent);
    await page.locator(".tc-tiddler-body", { hasText: MINE }).waitFor();
    await watchLine(one, roll, MINE);
    await campWrite(two, { title: "Roll", text: `first line\nmiddle line\nlast line, ${THEIRS}` });
    await campWrite(two, { title: "Marker", text: "after the second roll hand" });
    await campWaits(one, "Marker", "after the second roll hand");
  } finally {
    await one.evaluate(() => { const at = window as unknown as Tw; at.__release?.(); delete at.__hold; });
  }
  await pageRested(one);
  await campWrite(two, { title: "Marker", text: "after the roll release" });
  await campWaits(one, "Marker", "after the roll release");
  const read = [await campText(one, "Roll"), await campText(two, "Roll")];
  console.log(`[view-walk] two lines, tab one and tab two: ${JSON.stringify(read)}`);
  for (const text of read) assert.ok(text?.includes(MINE) && text.includes(THEIRS), `both lines stand (${JSON.stringify(read)})`);
  await page.locator(".tc-tiddler-body", { hasText: THEIRS }).waitFor();
  assert.deepEqual(await lost(one), [], "the person's line never left the page");
});

step("N2 a save the far wiki refuses rests as a draft, under a far-write notice on the corner's mark and the board", async () => {
  await campWrite(one, { title: "Ledger", text: "the standing words" });
  await one.evaluate(() => { const { $tw } = window as unknown as Tw, camp = $tw.lares.wikis.get("lararium").wiki;
    camp.addTiddler(new $tw.Tiddler(camp.getTiddler("Ledger"), Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`f${i}`, "x"])), { text: "words the wiki refuses" })); });
  const ledger = "lar://lararium/#Ledger";
  await one.waitForFunction((at) => { const { $tw } = window as unknown as Tw;
    return $tw.wiki.filterTiddlers("[has[draft.of]]").some((t: string) => $tw.wiki.getTiddler(t).fields["draft.of"] === at && $tw.wiki.getTiddlerText(t) === "words the wiki refuses")
      && $tw.wiki.getTiddler(`$:/temp/lares/alert/far/${at}`)?.fields["alert-kind"] === "far-write"; }, ledger);
  await campWaits(one, "Ledger", "the standing words");
  const board = await noticesBoard(one);
  const notice = board.locator('.lar-notice[data-lar-alert-kind="far-write"]');
  await notice.waitFor();
  console.log(`[view-walk] far-write notice: ${JSON.stringify(await notice.innerText())}`);
  assert.match(await notice.innerText(), /did not land/);
  await shot(one, "look-far-write");
  await notice.locator(".tc-alert-toolbar button").click();
  await one.waitForFunction((at) => !(window as unknown as Tw).$tw.wiki.tiddlerExists(`$:/temp/lares/alert/far/${at}`), ledger);
  await one.evaluate(() => { const { $tw } = window as unknown as Tw; for (const title of $tw.wiki.filterTiddlers("[has[draft.of]]")) $tw.wiki.deleteTiddler(title); });
  await pageRested(one);
});

step("N3 a delete the far wiki keeps stands under a far-stays notice on the board", async () => {
  const title = await one.evaluate(() => { const camp = (window as unknown as Tw).$tw.lares.wikis.get("lararium").wiki;
    const all: string[] = camp.allTitles(), canon = all.filter((t) => t.startsWith("lar:///") && !t.includes("#")).sort();
    return canon.find((t) => !all.some((o) => o.startsWith(`${t}#/`))) ?? canon[0] ?? null; });
  assert.ok(title, "the lararium wiki holds a page that came with it");
  console.log(`[view-walk] deletes the shipped page ${title}`);
  await one.evaluate((t) => { (window as unknown as Tw).$tw.lares.wikis.get("lararium").wiki.deleteTiddler(t); }, title!);
  await pageRested(one);
  const said = await alertAt(one, "far-stays");
  console.log(`[view-walk] delete answers ${await answers(one)}; far-stays ${JSON.stringify(said)}; far-write ${JSON.stringify(await alertAt(one, "far-write"))}; the page stands: ${(await campText(one, title!)) !== null}`);
  assert.equal(said.length, 1, "one far-stays notice");
  assert.notEqual(await campText(one, title!), null, "the page stands");
  const board = await noticesBoard(one);
  const notice = board.locator('.lar-notice[data-lar-alert-kind="far-stays"]');
  await notice.waitFor();
  await shot(one, "look-far-stays");
  assert.equal(await notice.locator("button", { hasText: "Hide it from my view" }).count(), 0, "a mark in a shared layer would hide the page from everybody, so no press stands");
  await notice.locator(".tc-alert-toolbar button").click();
  await notice.waitFor({ state: "detached" });
});

step("N4 a notice a wiki beside raises closes from the board, inside that wiki", async () => {
  const RAISED = "$:/temp/lares/alert/far/camp-walk";
  await one.evaluate((t) => { const { $tw } = window as unknown as Tw; $tw.lares.wikis.get("lararium").wiki.addTiddler(new $tw.Tiddler({ title: t, tags: "$:/tags/Alert", component: "lararium", "alert-kind": "far-stays", modified: new Date(), text: "A line the lararium wiki raised." })); }, RAISED);
  const board = await noticesBoard(one);
  const notice = board.locator('.lar-notice[data-lar-wiki="lararium"]', { hasText: "A line the lararium wiki raised." });
  await notice.waitFor();
  await shot(one, "look-wiki-notice");
  await notice.locator(".tc-alert-toolbar button").click();
  await one.waitForFunction((t) => !(window as unknown as Tw).$tw.lares.wikis.get("lararium").wiki.tiddlerExists(t), RAISED);
  await notice.waitFor({ state: "detached" });
});

step("N5 Change the passphrase raises the ceremony ask on the tab that pressed", async () => {
  assert.ok(await one.evaluate(() => { const { $tw } = window as unknown as Tw; return Boolean($tw.wiki.getTiddler("$:/lares/ui/persona-surface")); }), "the page seats the personas surface");
  await show(one, "$:/lares/ui/persona-surface");
  const button = one.locator(".tc-story-river .lares-persona-rekey-btn");
  await button.waitFor();
  const elsewhere: string[] = [];
  await two.exposeFunction("__larAskRose", (words: string) => { elsewhere.push(words); });
  await two.evaluate(() => { new MutationObserver(() => { const ask = document.querySelector(".ceremony-ask"); if (ask) void (window as unknown as { __larAskRose(w: string): void }).__larAskRose(ask.textContent ?? ""); }).observe(document.body, { subtree: true, childList: true }); });
  const rose = one.locator('.ceremony-ask[data-ask="hand"]').first().waitFor({ state: "attached" });
  await button.click();
  await rose;
  await shot(one, "look-rekey-ask");
  assert.deepEqual(await covers(one, ".lar-ask-rail .ceremony-ask"), [], "the ask covers no page, no sidebar title and no mark");
  assert.equal(await one.locator(".lar-hand-rail .tc-alert:visible").count(), 0, "the state rail rests while the ask stands");
  await one.waitForFunction(() => ["landed", "refused", "declined"].includes((window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/hand/vault rekey")?.fields.state));
  console.log(`[view-walk] rekey: ${await one.evaluate(() => { const f = (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/hand/vault rekey").fields; return `${f.state} ${f.code ?? ""} ${f.text}`; })}`);
  await shot(one, "look-rekey-end");
  assert.deepEqual(elsewhere, [], "no ask rises on the other tab");
});

step("C1 closing a tab while its save travels raises the browser's own question, and staying lands the words", async () => {
  const at = "lar://lararium/#Sent", three = await context.newPage(); hear(three, "three");
  await three.goto(baseUrl); await stood(three); await campOpen(three); await pageRested(three);
  await three.mouse.click(5, 5); // a browser asks nothing of a page nobody touched
  await three.evaluate((title) => {
    const { $tw } = window as unknown as Tw, at = window as unknown as Tw;
    at.__hold = new Promise((goes) => { at.__release = goes; });
    $tw.wiki.addTiddler(new $tw.Tiddler({ title, text: "sent as the tab closed" }));
  }, at);
  await three.waitForFunction(() => (window as unknown as Tw).__saves > 0);
  const asked = three.waitForEvent("dialog");
  void three.close({ runBeforeUnload: true });
  const question = await asked;
  assert.equal(question.type(), "beforeunload");
  await question.dismiss();
  const took = await three.evaluate(async () => {
    const page = window as unknown as Tw, began = performance.now();
    page.__release!(); delete page.__hold;
    while (page.__answers.length === 0) await new Promise((next) => { setTimeout(next, 1); });
    return Math.round(performance.now() - began);
  });
  console.log(`[view-walk] a save to a wiki beside took ${took} ms`);
  await campWaits(one, "Sent", "sent as the tab closed");
  await pageRested(three);
  await three.close();
});

step("C1b a tab that falls as its save leaves keeps the words in a draft; where they landed after all, one press ends it", async () => {
  const at = "lar://lararium/#Dropped", mine = `[field:draft.of[${at}]]`, three = await context.newPage(); hear(three, "three");
  await three.goto(baseUrl); await stood(three); await campOpen(three); await pageRested(three);
  await three.evaluate((title) => { const { $tw } = window as unknown as Tw; (window as unknown as Tw).__hold = new Promise(() => {}); $tw.wiki.addTiddler(new $tw.Tiddler({ title, text: "typed on the bus" })); }, at);
  await three.waitForFunction(() => (window as unknown as Tw).__saves > 0);
  const laid = await three.evaluate(async () => { const began = performance.now(), { lares } = window as unknown as Tw; while (lares.page.unkept().length > 0) await new Promise((next) => { setTimeout(next, 1); }); return Math.round(performance.now() - began); });
  console.log(`[view-walk] the draft rested ${laid} ms after the save left`);
  await three.close();
  const four = await context.newPage(); hear(four, "four");
  await four.goto(baseUrl); await stood(four); await campOpen(four); await pageRested(four);
  const drafts = () => four.evaluate((filter) => { const { $tw } = window as unknown as Tw; return $tw.wiki.filterTiddlers(filter).map((title: string) => [title, $tw.wiki.getTiddlerText(title)]); }, mine);
  const kept = await drafts();
  assert.deepEqual(kept.map(([, text]: string[]) => text), ["typed on the bus"]);
  assert.equal(await campText(four, "Dropped"), null);
  await campWrite(one, { title: "Dropped", text: "typed on the bus" });
  await campWaits(four, "Dropped", "typed on the bus");
  assert.deepEqual(await four.evaluate((draft) => (window as unknown as Tw).$tw.wiki.filterTiddlers(`[<draft>lar.draft.state[]]`, { getVariable: () => draft }), kept[0][0]), ["still"]);
  await show(four, kept[0][0]);
  await four.locator('.tc-tiddler-edit-frame button[class*="Buttons%2Fsave"]').first().click();
  await four.waitForFunction((filter) => (window as unknown as Tw).$tw.wiki.filterTiddlers(filter).length === 0, mine);
  await pageRested(four);
  assert.equal(await campText(four, "Dropped"), "typed on the bus");
  assert.deepEqual(await four.evaluate(() => (window as unknown as Tw).$tw.wiki.filterTiddlers("[prefix[$:/temp/lares/alert/far/]]")), []);
  await four.close();
});

step("C2 a tab that closes while its save waits leaves the words in a draft, and the person's own press sends them", async () => {
  const at = "lar://lararium/#Waited", mine = `[field:draft.of[${at}]]`, three = await context.newPage(); hear(three, "three");
  await three.goto(baseUrl); await stood(three);
  const status = await three.evaluate((title) => {
    const { $tw } = window as unknown as Tw; (window as unknown as Tw).__hold = new Promise(() => {});
    $tw.lares.wikis.unpin("lararium"); $tw.lares.wikis.pin("lararium"); // the wiki opens afresh, and the person types at once
    $tw.wiki.addTiddler(new $tw.Tiddler({ title, text: "typed while it woke" }));
    return $tw.lares.wikis.get("lararium")?.status;
  }, at);
  assert.equal(status, "opening", "CONTROL: the far wiki still opens as the person saves");
  await three.waitForFunction((filter) => { const { $tw, lares } = window as unknown as Tw; return $tw.wiki.filterTiddlers(filter).length === 1 && lares.page.unkept().length === 0; }, mine);
  await three.close();
  const four = await context.newPage(); hear(four, "four");
  await four.goto(baseUrl); await stood(four); await campOpen(four); await pageRested(four);
  const drafts = await four.evaluate((filter) => { const { $tw } = window as unknown as Tw; return $tw.wiki.filterTiddlers(filter).map((title: string) => [title, $tw.wiki.getTiddlerText(title)]); }, mine);
  assert.deepEqual(drafts.map(([, text]: string[]) => text), ["typed while it woke"]);
  assert.equal(await campText(four, "Waited"), null, "nothing crossed without the person");
  await show(four, drafts[0][0]);
  await shot(four, "look-waited-draft");
  await four.locator('.tc-tiddler-edit-frame button[class*="Buttons%2Fsave"]').first().click();
  await campWaits(one, "Waited", "typed while it woke");
  await pageRested(four);
  assert.deepEqual(await four.evaluate((filter) => (window as unknown as Tw).$tw.wiki.filterTiddlers(filter), mine), []);
  await four.close();
});

step("V8 the unpin returns the store to its first count", async () => {
  await show(one, "$:/ControlPanel");
  await show(two, "$:/ControlPanel");
  await two.close();
  two = undefined as never;
  await one.evaluate(() => { (window as unknown as Tw).$tw.lares.wikis.unpin("lararium"); });
  await one.waitForFunction(() => (window as unknown as Tw).$tw.wiki.allTitles().every((t: string) => !t.startsWith("lar://lararium/")));
  await pageRested(one);
  await one.reload(); await stood(one); await herm(one); await pageRested(one);
  counts["after-unpin"] = await size(one);
  console.log(`[view-walk] counts ${JSON.stringify(counts)}`);
  assert.equal(await under(one, "lararium"), 0);
});

/** The pages that came with the lararium wiki, in order, each with no section of its own: two serve as shared pages a person copies. */
const shipped = (page: Page) => page.evaluate(() => { const camp = (window as unknown as Tw).$tw.lares.wikis.get("lararium").wiki;
  const all: string[] = camp.allTitles();
  return all.filter((t) => t.startsWith("lar:///") && !t.includes("#") && !all.some((o) => o.startsWith(`${t}#/`)) && String(camp.getTiddlerText(t, "")).length > 0).sort(); });
const farOf = (title: string): string => title.startsWith("lar:///") ? `lar://lararium/${title.slice("lar:///".length)}` : `lar://lararium/#${encodeURIComponent(title)}`;
const holds = (page: Page) => page.evaluate(() => { const at = window as unknown as Tw; at.__hold = new Promise<void>((free) => { at.__release = free; }); });
const releases = (page: Page) => page.evaluate(() => { const at = window as unknown as Tw; at.__release?.(); delete at.__hold; });
/** The person presses Edit, then Delete, and says yes to the far wiki's question. */
const take = async (at: string): Promise<void> => {
  const page = one.locator(`.lar-address-tiddler[data-lar-address="${at}"]`);
  await page.locator('button[class*="Buttons%2Fedit"]').first().click();
  await page.locator('button[class*="Buttons%2Fdelete"]').first().click();
  await one.locator(".lar-far-question .tc-confirm-accept").click();
};
/** Each tab has read every record the far wiki sent before this mark. */
const marked = async (words: string): Promise<void> => { await campWrite(two, { title: "Marker", text: words }); await campWaits(one, "Marker", words); };

/** V8 closes the second tab and lets the lararium wiki go, so each press below stands both up first. */
const bothStand = async (): Promise<void> => {
  await one.evaluate(() => { (window as unknown as Tw).$tw.lares.wikis.pin("lararium"); });
  await campOpen(one); await pageRested(one);
  if (!two || two.isClosed()) {
    two = await context.newPage(); hear(two, "two");
    await two.goto(baseUrl); await stood(two); await herm(two);
  }
  await campOpen(two); await pageRested(two);
};

/** What both tabs hold of these pages, said before the step asserts, so a red press still tells what each tab showed. */
const seen = async (press: string, ...titles: string[]): Promise<void> => {
  const read = async (tab: Page) => Object.fromEntries(await Promise.all(titles.map(async (title) => [title, (await campText(tab, title))?.slice(0, 80) ?? null])));
  console.log(`[view-walk] ${press} shows ${JSON.stringify({ tabOne: await read(one), tabTwo: await read(two) })}`);
};

step("P1 a delete of an own copy over a shared page shows the shared page", async () => {
  await bothStand();
  const [title] = await shipped(one);
  assert.ok(title, "the lararium wiki holds a page that came with it");
  const shared = await campText(one, title!), at = farOf(title!);
  await campWrite(one, { title: title!, text: "my own words over the shared page" });
  await campWaits(two, title!, "my own words over the shared page");
  await show(one, at);
  await one.locator(`.lar-address-tiddler[data-lar-address="${at}"] .tc-tiddler-body`, { hasText: "my own words" }).waitFor();
  await take(at);
  await pageRested(one);
  await marked("after the copy left");
  await shot(one, "p1-shared-shows");
  await seen("P1", title!);
  console.log(`[view-walk] P1 ${title}: tab one reads the shared words again ${(await campText(one, title!)) === shared}; answers ${await answers(one)}`);
  for (const tab of [one, two]) await campWaits(tab, title!, shared);
});

step("P2 a page renamed by the check mark shows the shared page under its old name", async () => {
  await bothStand();
  const [, title] = await shipped(one);
  assert.ok(title, "the lararium wiki holds a second page that came with it");
  const shared = await campText(one, title!), at = farOf(title!), renamed = "A renamed copy";
  await campWrite(one, { title: title!, text: "words that leave with the new name" });
  await show(one, at);
  const page = one.locator(`.lar-address-tiddler[data-lar-address="${at}"]`);
  await page.locator(".tc-tiddler-body", { hasText: "leave with the new name" }).waitFor();
  await page.locator('button[class*="Buttons%2Fedit"]').first().click();
  await page.locator("iframe.tc-titlebar, input.tc-titlebar").first().waitFor();
  const framed = (await page.locator("iframe.tc-titlebar").count()) > 0;
  await (framed ? page.frameLocator("iframe.tc-titlebar").locator("input") : page.locator("input.tc-titlebar")).fill(renamed);
  await page.locator('button[class*="Buttons%2Fsave"]').first().click();
  await campWaits(one, renamed, "words that leave with the new name");
  await pageRested(one);
  await seen("P2", title!, renamed);
  // A refused rename leaves the old name's page as it stood, so the step reads the answer before it waits on the page.
  assert.doesNotMatch(await answers(one), /"word":"rename","answer":\{"status":"refused"/, "the far wiki takes the rename");
  await marked("after the rename");
  await shot(one, "p2-renamed");
  console.log(`[view-walk] P2 ${title}: the old name reads the shared words ${(await campText(one, title!)) === shared}; answers ${await answers(one)}`);
  for (const tab of [one, two]) { await campWaits(tab, title!, shared); await campWaits(tab, renamed, "words that leave with the new name"); }
});

step("P3 a delete pressed while the last save still travels takes the page, and it stays gone", async () => {
  await bothStand();
  await campWrite(one, { title: "Kite", text: "a kite" });
  await campWaits(two, "Kite", "a kite");
  const at = farOf("Kite");
  await show(one, at);
  await one.locator(`.lar-address-tiddler[data-lar-address="${at}"] .tc-tiddler-body`, { hasText: "a kite" }).waitFor();
  await holds(one);
  try {
    await retype(one, "a kite", "a red kite", at);
    const sent = await writes(one);
    await press(one, "save", at);
    await one.waitForFunction((n) => (window as unknown as Tw).__saves > n, sent);
    await take(at);
  } finally { await releases(one); }
  await pageRested(one);
  await marked("after the travelling save and the delete");
  await shot(one, "p3-gone");
  await seen("P3", "Kite");
  console.log(`[view-walk] P3 tab one ${JSON.stringify(await campText(one, "Kite"))}, tab two ${JSON.stringify(await campText(two, "Kite"))}; answers ${await answers(one)}`);
  for (const tab of [one, two]) await campWaits(tab, "Kite", null);
});

/** A page's kāpae press on the view toolbar, its question answered yes, then what each tab holds and draws. */
const hideFromMyView = async (press: string, title: string): Promise<void> => {
  const at = farOf(title);
  await show(one, at);
  await show(two, at);
  const frame = (tab: Page) => tab.locator(`.lar-address-tiddler[data-lar-address="${at}"]`);
  for (const tab of [one, two]) await frame(tab).locator(".tc-tiddler-controls").first().waitFor();
  await pageRested(one);
  const button = frame(one).locator('button[aria-label="Hide it from my view"]');
  console.log(`[view-walk] ${press} title ${title}; kāpae buttons on tab one's page ${await button.count()}`);
  const before = await callsSoFar(one);
  let native = "";
  const accept = (dialog: { message(): string; accept(): Promise<void> }): void => { native = dialog.message(); void dialog.accept(); };
  one.on("dialog", accept);
  await button.first().click();
  if (native === "") {
    const asked = one.locator(".tc-confirm-accept").first();
    await asked.waitFor();
    console.log(`[view-walk] ${press} question drawn: ${JSON.stringify(await one.locator(".tc-confirm-message").first().innerText())}`);
    await asked.click();
  } else console.log(`[view-walk] ${press} native question: ${JSON.stringify(native)}`);
  one.off("dialog", accept);
  const results = (tab: Page) => tab.evaluate(() => {
    const { $tw } = window as unknown as Tw, camp = $tw.lares.wikis.get("lararium").wiki;
    const of = (wiki: any) => wiki.allTitles().filter((t: string) => t.includes("$:/temp/lares/glass/kapae/")).map((t: string) => wiki.getTiddler(t).fields);
    return { face: of($tw.wiki), beside: of(camp) };
  });
  await one.waitForFunction(() => { const { $tw } = window as unknown as Tw, camp = $tw.lares.wikis.get("lararium").wiki;
    return [$tw.wiki, camp].some((wiki: any) => wiki.allTitles().some((t: string) => t.includes("$:/temp/lares/glass/kapae/") && wiki.getTiddler(t).fields.band !== "owed")); });
  await pageRested(one);
  await marked(`after ${press}`);
  console.log(`[view-walk] ${press} result tiddlers, tab one ${JSON.stringify(await results(one))}`);
  console.log(`[view-walk] ${press} door calls ${JSON.stringify(await callsSince(one, before))}`);
  const tabShows = async (tab: Page) => ({ store: await campText(tab, title), faceStoreAtAddress: await tab.evaluate((t) => (window as unknown as Tw).$tw.wiki.getTiddlerText(t) ?? null, at), drawn: (await frame(tab).count()) > 0 ? (await frame(tab).first().innerText()).slice(0, 400) : null });
  console.log(`[view-walk] ${press} shows ${JSON.stringify({ tabOne: await tabShows(one), tabTwo: await tabShows(two) })}`);
  console.log(`[view-walk] ${press} layers ${await one.evaluate(async (t) => { try { return JSON.stringify(await (window as unknown as Tw).$tw.lares.crossingDoor("lar:///engine.residency.resolves", { title: t })); } catch (fault) { return `no answer: ${String(fault)}`; } }, at)}`);
  await shot(one, `${press}-tab-one`);
  await shot(two, `${press}-tab-two`);
};
/** How many calls this tab's door has taken and answered so far, and those past such a count. */
const callsSoFar = (tab: Page) => tab.evaluate(() => ({ asked: (window as unknown as Tw).__asked.length, answered: (window as unknown as Tw).__answers.length }));
const callsSince = (tab: Page, from: { asked: number; answered: number }) => tab.evaluate((n) => ({ asked: (window as unknown as Tw).__asked.slice(n.asked), answered: (window as unknown as Tw).__answers.slice(n.answered) }), from);

step("K1 Hide it from my view, pressed on a shared wiki's page", async () => {
  await bothStand();
  await campWrite(one, { title: "Buoy", text: "a buoy of the walk's own" });
  await campWaits(two, "Buoy", "a buoy of the walk's own");
  await hideFromMyView("K1-own", "Buoy");
  const [, , title] = await shipped(one);
  assert.ok(title, "the lararium wiki holds a third page that came with it");
  const shared = await campText(one, title!);
  await campWrite(one, { title: title!, text: "my own words over the third shared page" });
  await campWaits(two, title!, "my own words over the third shared page");
  await hideFromMyView("K1-over-shared", title!);
  console.log(`[view-walk] K1-over-shared tab one holds the shared words ${(await campText(one, title!)) === shared}, tab two ${(await campText(two, title!)) === shared}`);
});

step("P4 words another hand wrote that the delete never read come back as a draft beside the page", async () => {
  await bothStand();
  await campWrite(one, { title: "Nest", text: "first words" });
  await campWaits(two, "Nest", "first words");
  const at = farOf("Nest");
  await show(one, at);
  await one.locator(`.lar-address-tiddler[data-lar-address="${at}"] .tc-tiddler-body`, { hasText: "first words" }).waitFor();
  const firstOne = await callsSoFar(one), firstTwo = await callsSoFar(two);
  await holds(one);
  try {
    await take(at);
    console.log(`[view-walk] P4 (1) tab one pressed delete, its door holds the card; tab two's calls since the step's page stood ${JSON.stringify(await callsSince(two, firstTwo))}; tab one's card ${JSON.stringify(await callsSince(one, firstOne))}`);
    await campWrite(two, { title: "Nest", text: "words the delete never read" });
    await two.waitForFunction((n) => (window as unknown as Tw).__answers.length > n, firstTwo.answered);
    console.log(`[view-walk] P4 (2) tab two's save answer, tab one's card still held: ${JSON.stringify(await callsSince(two, firstTwo))}`);
  } finally { await releases(one); }
  await pageRested(one);
  await marked("after the unread words");
  console.log(`[view-walk] P4 (3) tab one's delete answer ${JSON.stringify(await callsSince(one, firstOne))}`);
  /** The page as this tab's store beside holds it, each draft of it there and in the face's own wiki, and each far notice. */
  const stored = (tab: Page) => tab.evaluate((address) => {
    const { $tw } = window as unknown as Tw, camp = $tw.lares.wikis.get("lararium").wiki;
    const drafts = (wiki: any, of: string) => wiki.allTitles().filter((t: string) => wiki.getTiddler(t)?.fields["draft.of"] === of).map((t: string) => ({ title: t, text: wiki.getTiddlerText(t) }));
    return { page: camp.tiddlerExists("Nest") ? camp.getTiddlerText("Nest") : null, draftsBeside: drafts(camp, "Nest"), draftsInFace: drafts($tw.wiki, address),
      notices: $tw.wiki.allTitles().filter((t: string) => t.startsWith("$:/temp/lares/alert/far/")).map((t: string) => ({ title: t, text: $tw.wiki.getTiddlerText(t) })) };
  }, at);
  console.log(`[view-walk] P4 (4) stores ${JSON.stringify({ tabOne: await stored(one), tabTwo: await stored(two) })}`);
  const drafts = (tab: Page) => tab.evaluate(() => { const camp = (window as unknown as Tw).$tw.lares.wikis.get("lararium").wiki;
    return camp.allTitles().filter((t: string) => camp.getTiddler(t).fields["draft.of"] === "Nest").map((t: string) => String(camp.getTiddlerText(t))); });
  await seen("P4", "Nest");
  await one.waitForFunction(() => { const camp = (window as unknown as Tw).$tw.lares.wikis.get("lararium").wiki;
    return camp.allTitles().some((t: string) => camp.getTiddler(t).fields["draft.of"] === "Nest" && String(camp.getTiddlerText(t)).includes("never read")); });
  await shot(one, "p4-draft-beside");
  console.log(`[view-walk] P4 the page ${JSON.stringify(await campText(one, "Nest"))}; drafts beside it ${JSON.stringify([await drafts(one), await drafts(two)])}; answers ${await answers(one)}`);
});
