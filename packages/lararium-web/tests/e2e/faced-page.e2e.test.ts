/**
 * e2e/faced-page — A PERSON FOUNDS A FACE THROUGH THE PAGE, AND A PAGE ON THE DAEMON WIKI READS THE HERM BENEATH IT, walked in a
 * real Chromium on a scratch profile.
 *
 *   F1  the founding boot's ask stands where a person can press it: the splash covers the whole page while the wiki boots, and
 *       the ask's button answers a press all the same. The page stands again with the face made.
 *   F2  the herm window answers as the plugin's shadow alone, and a tiddler a person adds rests across a reload.
 *
 *   N   the worn face's key rests as `$:/status/UserName`; its own draft lists under Drafts with no name, and a key the reader's
 *       book names draws that name.
 *   F3  a faceless page stands in the herm with a single store; the founded page stands on the face's daemon wiki, and a
 *       reload keeps it there.
 *
 * THE READ ROAD TO THE HERM. A vessel that wears a face names the face's daemon wiki for its page (`vessel-host.ts`,
 * `vesselStatus`), so this walk rides the default build with no seam. On the daemon wiki:
 *   T1  the herm opens beneath: `$:/temp/lares/wikis` names it, and its state reaches `open` at rank `beneath`.
 *   T2  a canon title the daemon wiki lacks says the herm still opens, then offers the herm's address; a press draws the page
 *       under that address. CONTROL: a title neither wiki holds keeps the core's missing text and offers nothing.
 *   T3  a search lists this wiki's own pages first; the herm's section stands apart, says its count, and lists each hit by
 *       its herm address.
 *   T4  an edit of the herm's page leaves on the herm's port: it reads back after a reload, and the daemon wiki holds no record.
 *   T5  a setting the herm holds reads in the daemon wiki as a shadow of the herm's bundle; the daemon wiki's own answers above.
 *   T6  a second tab opens on the daemon wiki too, and a change it makes in the herm reaches this page's herm store with no reload.
 *   T8  the herm's port says `held` or `edited` beside each record: the drawn page shows the word, and no saved record carries it.
 *   T9  `lar.bag[]` names each title's bag by its lar: address, on the page's own wiki and on the herm beneath.
 *   T7  the Edit button on a `lar://herm/…` frame, typed words and the confirm button write the herm's record alone.
 *   T10 the "Let this edit go" buttons beside the mark call the engine's own delete: canon's words stand again, one edit at a time.
 *   T11 a section the herm hid over canon offers "Show canon's <slot> again": the press lowers the kāpae and canon's section stands.
 */
import assert from "node:assert/strict";
import { execFileSync, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Page } from "playwright";
import { standPreview, vite } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";

const root = resolve(import.meta.dirname, "../../../..");
/** Where a walk leaves its screenshots and its cost reading, where a harness names a folder; absent, it leaves none. */
const SHOTS = process.env["LAR_FACED_SHOTS"];
let baseUrl = "", walkOut = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  walkOut = mkdtempSync(resolve(tmpdir(), "lar-faced-walk-"));
  execFileSync(process.execPath, [vite, "build", "--outDir", walkOut, "--emptyOutDir"],
    { cwd: resolve(root, "packages/lararium-web"), stdio: "ignore" });
  const stood = await standPreview(walkOut);
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); if (walkOut) rmSync(walkOut, { recursive: true, force: true }); });

type Tw = { $tw: any; lares: any };
const NOTE = "A note typed on the faced page", WINDOW = "lar:///ha.ka.ba/lararium/tw5/ui/glass/herm-window";
const CANON = "lar:///ha.ka.ba/lares/api/pono/local-first", AT_HERM = "lar://herm/ha.ka.ba/lares/api/pono/local-first";
const NOWHERE = "lar:///ha.ka.ba/walk/nobody-holds-this", HERM_STATE = "$:/temp/lares/wikis/herm";
// clockless: H — every wait below rests on the page's own word; Playwright demands a number, and zero names no limit.
const FOREVER = { timeout: 0 };

/** Every write of the page rests at the vessel: its own unsaved mark reads empty, asked after TiddlyWiki told its listeners. */
const landed = (page: Page, what: string): Promise<unknown> =>
  page.evaluate(() => new Promise<void>((told) => { setTimeout(told, 0); }))
    .then(() => page.waitForFunction(() => (window as unknown as Tw).lares.page.unkept().length === 0, undefined, { timeout: 60_000 }))
    .catch(async () => { throw new Error(`${what}: still only in this page: ${JSON.stringify(await page.evaluate(() => (window as unknown as Tw).lares.page.unkept()))}`); });
/** The page's writes and those of each wiki beside it rest at the vessel. */
const rested = (page: Page, what: string): Promise<unknown> =>
  landed(page, what).then(() => page.waitForFunction(() => (window as unknown as Tw).$tw.lares.wikis.unkept().length === 0, undefined, { timeout: 60_000 }));
/** A context whose page founds the face `gecko` through the page's own door; the test door answers each ceremony. */
async function founded(label: string): Promise<{ context: BrowserContext; page: Page; stood: (on?: Page) => Promise<unknown>; asked: Set<string>; faceless: { here: unknown; list: string[]; said: unknown; stores: number } }> {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  await armTestCustody(context, label);
  const page = await context.newPage();
  // The test door presses each ask's button as a person would; a press the splash swallows surfaces here as a page error.
  const faulted = new Promise<never>((_, reject) => page.on("pageerror", reject));
  faulted.catch(() => { /* read by the races below */ });
  const stood = (on: Page = page): Promise<unknown> => Promise.race([faulted, on.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, FOREVER)
    .then(() => on.evaluate(() => (window as unknown as Tw).lares.painted))]);
  await page.goto(baseUrl);
  await stood();
  // F3, first half: with no face worn the page stands in the herm, one store and no wiki beside it.
  const faceless = await where(page);
  const asked = new Set<string>();
  context.on("page", (rite) => asked.add(new URL(rite.url()).pathname));
  await Promise.all([page.waitForEvent("load"), page.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko"))]);
  await stood();
  return { context, page, stood, asked, faceless };
}
/** Where a page stands: the wiki it draws, the wikis beside it, and what it says of a fall. */
const where = (page: Page) => page.evaluate(() => { const { $tw } = window as unknown as Tw; const at = $tw.wiki.getTiddler("$:/temp/lares/wikis");
  return { here: at?.fields.here, list: $tw.wiki.getTiddlerList("$:/temp/lares/wikis"), said: at?.fields.text ?? "", stores: 1 + $tw.lares.wikis.list().length }; });
/** A screenshot of the page at rest: a frame the story still slides in or out would draw across the page it leaves. */
const shot = async (page: Page, name: string): Promise<void> => {
  if (!SHOTS) return;
  await page.waitForFunction(() => document.getAnimations().every((motion) => motion.playState !== "running"), undefined, { timeout: 5000 }).catch(() => { /* a motion that never rests draws as it stands */ });
  await page.screenshot({ path: `${SHOTS}/faced-${name}.png` });
};
/** The words of the story frame titled `title`, and whether it holds an offer. */
const frame = (page: Page, title: string) => page.evaluate((t) => {
  const at = [...document.querySelectorAll(".tc-tiddler-frame")].find((f) => f.getAttribute("data-tiddler-title") === t);
  return { words: (at?.textContent ?? "").replace(/\s+/g, " "), offers: at?.querySelector(".lar-missing-offer") != null };
}, title);
const show = (page: Page, title: string) => page.evaluate((t) => { const { $tw } = window as unknown as Tw; new $tw.Story({ wiki: $tw.wiki }).navigateTiddler(t); }, title);
const hermOpen = (page: Page) => page.waitForFunction((t) => (window as unknown as Tw).$tw.wiki.getTiddler(t)?.fields.status === "open", HERM_STATE, FOREVER);

test("F1 · F2 a founding's ask answers a press above the splash; the faced page keeps a typed tiddler across a reload", async () => {
  const { context, page, stood, asked, faceless } = await founded("faced-page");
  assert.deepEqual(faceless, { here: "herm", list: [], said: "", stores: 1 }, "a faceless page stands in the herm with a single store");
  assert.deepEqual(await where(page), { here: "daemon", list: ["herm"], said: "", stores: 2 }, "the founded page stands on the face's daemon wiki, the herm beneath");
  assert.deepEqual([...asked], ["/ceremony.html"], "the founding asked through the ceremony document, and each press reached its button");
  const shadow = await page.evaluate((title) => { const { $tw } = window as unknown as Tw; return { shadow: $tw.wiki.isShadowTiddler(title), own: $tw.wiki.tiddlerExists(title) }; }, WINDOW);
  assert.deepEqual(shadow, { shadow: true, own: false }, "the herm window answers as the plugin's shadow alone");
  await page.evaluate((title) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title, text: "kept" }, $tw.wiki.getCreationFields(), $tw.wiki.getModificationFields())); }, NOTE);
  await landed(page, "F2");
  await page.reload();
  await stood();
  assert.equal(await page.evaluate((title) => (window as unknown as Tw).$tw.wiki.getTiddlerText(title), NOTE), "kept", "the typed tiddler rests across a reload");
  assert.equal((await where(page)).here, "daemon", "a reload keeps the face's page");
  // N: A WORN FACE SIGNS BY ITS KEY, AND THE READER DRAWS NAMES. The face's key rests in `$:/status/UserName`, its own draft lists
  // under Drafts with no name and no key, and a key the book names draws that name.
  const FRIEND = "123456789abc";
  const me = await page.evaluate(() => { const { $tw } = window as unknown as Tw; return { name: String($tw.wiki.getTiddlerText("$:/status/UserName") ?? ""), key: $tw.lares.trailKey() }; });
  assert.match(me.name, /^[0-9a-f]{12}$/, "the worn face's key rests as UserName");
  assert.equal(me.name, me.key, "and it reads as the key the page's trail wears");
  await page.evaluate((friend) => { const { $tw } = window as unknown as Tw;
    for (const fields of [{ title: `$:/lares/names/${friend}`, text: "Tita" }, { title: "Stew", text: "stew" }, { title: "Friends", text: `Ask [[${friend}]].` },
      { title: `Draft of 'Soup' by ${friend}`, "draft.of": "Soup", "draft.title": "Soup", text: "soup, seasoned" }]) $tw.wiki.addTiddler(new $tw.Tiddler(fields));
    $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList(["Stew", "Friends"]) })); }, FRIEND);
  await page.locator(`.tc-story-river .tc-tiddler-frame[data-tiddler-title="Stew"] button[class*="Buttons%2Fedit"]`).first().click();
  const draft = await page.waitForFunction(() => (window as unknown as Tw).$tw.wiki.findDraft("Stew"), undefined, FOREVER).then((handle) => handle.jsonValue());
  assert.equal(draft, `Draft of 'Stew' by ${me.name}`, "the face's own draft names its key");
  await page.locator(`[data-tiddler-title="Friends"] .tc-tiddler-body a`, { hasText: "Tita" }).waitFor({ state: "visible", ...FOREVER });
  await page.locator(".tc-sidebar-lists button", { hasText: /^More$/ }).first().click();
  await page.locator(".tc-sidebar-lists button", { hasText: /^Drafts$/ }).first().click();
  await page.locator(".tc-sidebar-lists a.tc-tiddlylink", { hasText: "draft of Stew" }).first().waitFor({ state: "visible", ...FOREVER });
  const tab = await page.locator(".tc-sidebar-lists").first().innerText();
  assert.ok(!tab.includes(me.name) && !tab.includes("Soup"), `the tab lists the face's own draft alone, with no key: ${tab}`);
  await context.close();
});

test("T1–T11 a page on the daemon wiki opens the herm beneath, offers its page on a miss, searches it, edits it in place, and lets an edit go", async () => {
  const { context, page, stood } = await founded("faced-daemon");
  const cdp = await context.newCDPSession(page);
  const heap = async (): Promise<number> => { await cdp.send("HeapProfiler.collectGarbage"); return (await cdp.send("Runtime.getHeapUsage")).usedSize; };
  await page.reload();
  await stood();
  const paintedAt = Date.now(), heapAtPaint = await heap();
  // T2, first half: asked while the herm still opens, the missing frame says so.
  await show(page, CANON);
  await page.waitForFunction((t) => [...document.querySelectorAll(".tc-tiddler-frame")].some((f) => f.getAttribute("data-tiddler-title") === t), CANON, FOREVER);
  const early = await page.evaluate((t) => (window as unknown as Tw).$tw.wiki.getTiddler(t)?.fields.status, HERM_STATE);
  if (early === "opening") assert.match((await frame(page, CANON)).words, /The herm still opens/, "a miss while the herm opens says the herm still opens");
  await shot(page, "t2-herm-opens");
  // T1: the herm stands beneath.
  await hermOpen(page);
  const openMs = Date.now() - paintedAt, heapOpen = await heap();
  const wikis = await page.evaluate((t) => { const { $tw } = window as unknown as Tw; return { here: $tw.wiki.getTiddler("$:/temp/lares/wikis")?.fields.here, list: $tw.wiki.getTiddlerList("$:/temp/lares/wikis"), rank: $tw.wiki.getTiddler(t)?.fields.rank,
    held: $tw.lares.wikis.get("herm").wiki.filterTiddlers("[all[tiddlers]]").length, own: $tw.wiki.filterTiddlers("[all[tiddlers]]").length }; }, HERM_STATE);
  assert.equal(wikis.here, "daemon"); assert.deepEqual(wikis.list, ["herm"]); assert.equal(wikis.rank, "beneath");
  const cost = { hermOpenedAfterPaintMs: openMs, heapAtPaintBytes: heapAtPaint, heapWithHermBytes: heapOpen, hermRecords: wikis.held, daemonRecords: wikis.own, saidOpeningFirst: early === "opening" };
  console.log(`[faced-page] cost ${JSON.stringify(cost)}`);
  if (SHOTS) writeFileSync(`${SHOTS}/faced-cost.json`, JSON.stringify(cost, null, 1));
  // T2: the miss offers the herm's address, and a press draws the page under it.
  await page.waitForFunction((t) => [...document.querySelectorAll(".tc-tiddler-frame")].some((f) => f.getAttribute("data-tiddler-title") === t && /holds a tiddler of this title/.test(f.textContent ?? "")), CANON, FOREVER);
  const offered = await frame(page, CANON);
  assert.doesNotMatch(offered.words, /Missing tiddler|still opens/, "where the herm holds the title the offer speaks alone");
  await shot(page, "t2-miss-offer");
  await page.locator(`.tc-tiddler-frame[data-tiddler-title="${CANON}"] .lar-missing-offer a`).first().click();
  await page.waitForFunction((address) => [...document.querySelectorAll(".lar-address-tiddler")].some((drawn) => drawn.getAttribute("data-lar-address") === address && /Local-First Software/.test(drawn.textContent ?? "")), AT_HERM, FOREVER);
  assert.ok((await page.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddlerList("$:/StoryList"))).includes(AT_HERM), "the story holds the herm's address");
  // T8, first half: canon's own page reads held, and the frame says so lightly.
  const canonOf = (title: string) => page.evaluate((t) => { const herm = (window as unknown as Tw).$tw.lares.wikis.get("herm").wiki; return { word: herm.canonOf(t), field: Object.keys(herm.getTiddler(t)?.fields ?? {}).includes("canon") }; }, title);
  const SECTION = `${CANON}#/head`;
  assert.deepEqual([await canonOf(CANON), await canonOf(SECTION)], [{ word: "held", field: false }, { word: "held", field: false }], "canon's page and its section read held, beside their fields");
  const drawnMark = page.locator(`.lar-address-tiddler[data-lar-address="${AT_HERM}"] .lar-canon-mark`);
  assert.equal((await drawnMark.first().innerText()).trim(), "canon");
  await shot(page, "t2-herm-page");
  // T7: the frame's own Edit button, typed words and the confirm button, as a person presses them.
  const drawn = page.locator(`.lar-address-tiddler[data-lar-address="${AT_HERM}"]`);
  await drawn.locator('button[class*="Buttons%2Fedit"]').first().click();
  await drawn.locator(".tc-tiddler-edit-frame").waitFor({ state: "visible", ...FOREVER });
  const framed = drawn.frameLocator("iframe.tc-edit-texteditor").locator("textarea");
  const body = (await drawn.locator("iframe.tc-edit-texteditor").count()) > 0 ? framed : drawn.locator("textarea.tc-edit-texteditor");
  await body.first().click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\n\nA line a person typed.");
  const drafts = await page.evaluate(() => { const { $tw } = window as unknown as Tw; return { own: $tw.wiki.filterTiddlers("[has[draft.of]]").length, herm: $tw.lares.wikis.get("herm").wiki.filterTiddlers("[has[draft.of]]").length }; });
  assert.deepEqual(drafts, { own: 0, herm: 1 }, "the draft stands in the herm's store, never in the daemon wiki");
  await shot(page, "t7-editing");
  await drawn.locator('button[class*="Buttons%2Fsave"]').first().click();
  await page.waitForFunction((t) => String((window as unknown as Tw).$tw.lares.wikis.get("herm").wiki.getTiddlerText(t)).includes("A line a person typed."), CANON, FOREVER);
  await rested(page, "T7");
  assert.match(await drawn.innerText(), /A line a person typed\./, "the frame draws the saved words");
  // T8, second half: the saved page reads edited and its frame says so; the section nobody touched still reads held, so the save
  // rewrote the one title it carried; no field named canon rests in the saved record.
  await page.waitForFunction((address) => document.querySelector(`.lar-address-tiddler[data-lar-address="${address}"] .lar-canon-mark`)?.getAttribute("data-lar-canon") === "edited", AT_HERM, FOREVER);
  assert.match((await drawnMark.first().innerText()).trim(), /^edited here · Let this edit go$/, "the edited page says so and offers to let the edit go");
  assert.deepEqual([await canonOf(CANON), await canonOf(SECTION)], [{ word: "edited", field: false }, { word: "held", field: false }], "the saved page reads edited; its untouched section reads held");
  await shot(page, "t7-saved");
  // CONTROL: a title neither wiki holds keeps the core's missing text and offers nothing.
  await show(page, NOWHERE);
  await page.waitForFunction((t) => [...document.querySelectorAll(".tc-tiddler-frame")].some((f) => f.getAttribute("data-tiddler-title") === t), NOWHERE, FOREVER);
  const none = await frame(page, NOWHERE);
  assert.match(none.words, /Missing tiddler/); assert.equal(none.offers, false, "a title nobody holds offers nothing");
  // T3: the search's Herm tab lists the page by its herm address.
  await page.locator(".tc-sidebar-search input[type=search], .tc-search input").first().fill("local-first");
  // The first tab lists this wiki's own hits alone; the herm's section stands apart and says its count on its tab.
  const tab = page.locator(".tc-search-results .tc-tab-buttons button", { hasText: /The herm finds \d+/ });
  await tab.waitFor({ state: "visible", ...FOREVER });
  assert.doesNotMatch(await page.locator(".tc-search-results").innerText(), /lar:\/\/herm\//, "the wiki's own list names no herm page");
  await shot(page, "t3-search-own");
  await tab.click();
  await page.waitForFunction(() => document.querySelector(".lar-herm-hit") !== null, undefined, FOREVER);
  const hits = await page.evaluate(() => [...document.querySelectorAll(".lar-herm-hit")].map((hit) => hit.textContent!.trim()));
  const HIT = CANON.replace("lar:///", "");
  assert.ok(hits.includes(HIT), `the Herm tab lists the page by its path (${hits.slice(0, 5).join(", ")})`);
  assert.ok(hits.every((hit) => !hit.startsWith("lar://herm/")), "no hit repeats the herm's prefix");
  assert.equal(await page.locator(`.lar-herm-hit[data-lar-address="${AT_HERM}"]`).count(), 1, "the hit keeps its whole address as its target");
  const fits = await page.evaluate(() => { const box = document.querySelector(".tc-search-drop-down, .tc-block-dropdown")!.getBoundingClientRect(); return [...document.querySelectorAll(".lar-herm-hit a")].every((a) => a.getBoundingClientRect().right <= box.right + 1); });
  assert.ok(fits, "every hit stays inside the dropdown's right edge");
  assert.match(await page.locator(".lar-herm-finds").innerText(), new RegExp(`The herm finds ${hits.length} by the same words`));
  await shot(page, "t3-search");
  // T9: `lar.bag[]` answers a title with the lar: address of the bag its copy rests in, on the page's own wiki and on the herm
  // beneath; a title the page just made, with no answer from its island yet, says nothing.
  const bags = await page.evaluate((canon) => { const { $tw } = window as unknown as Tw;
    $tw.wiki.addTiddler(new $tw.Tiddler({ title: "A page for the bag walk", text: "typed" }, $tw.wiki.getCreationFields()));
    return { fresh: $tw.wiki.filterTiddlers("[[A page for the bag walk]lar.bag[]]"), herm: $tw.lares.wikis.get("herm").wiki.filterTiddlers(`[[${canon}]lar.bag[]]`), short: $tw.lares.wikis.get("herm").wiki.filterTiddlers("[all[tiddlers]!is[system]] :filter[lar.bag[]!prefix[lar:]]").length }; }, CANON);
  assert.deepEqual(bags.fresh, [], "a title the page made and has heard no answer for names no bag");
  assert.equal(bags.herm.length, 1); assert.match(bags.herm[0]!, /^lar:\/\/\//, `the herm's page names its bag by address (${bags.herm[0]})`);
  assert.equal(bags.short, 0, "no herm title names a bag by a short word");
  await landed(page, "T9");
  const own = await page.evaluate(() => { const { $tw } = window as unknown as Tw; return { made: $tw.wiki.filterTiddlers("[[A page for the bag walk]lar.bag[]]"), all: $tw.wiki.filterTiddlers("[all[tiddlers]lar.bag[]]"), short: $tw.wiki.filterTiddlers("[all[tiddlers]] :filter[lar.bag[]!prefix[lar:]]").length }; });
  assert.equal(own.made.length, 1); assert.match(own.made[0]!, /^lar:\/\/\/ha\.ka\.ba\/wikis\/daemon\//, `the page's own tiddler names its bag by address (${own.made[0]})`);
  assert.equal(own.short, 0, "no title of the daemon wiki names a bag by a short word");
  console.log(`[faced-page] bags own=${own.made[0]} herm=${bags.herm[0]} distinct=${[...new Set(own.all)].join(" ")}`);
  if (SHOTS) writeFileSync(`${SHOTS}/faced-bags.json`, JSON.stringify({ own: own.made[0], herm: bags.herm[0], daemonDistinct: [...new Set(own.all)] }, null, 1));
  // T5: a setting the herm holds falls through as a shadow of the herm's bundle; the daemon wiki's own record answers above it.
  const SETTING = "$:/config/WalkProbe/Setting";
  await page.evaluate((t) => { const { $tw } = window as unknown as Tw; $tw.lares.wikis.get("herm").wiki.addTiddler(new $tw.Tiddler({ title: t, text: "the herm's choice" })); }, SETTING);
  await page.waitForFunction((t) => (window as unknown as Tw).$tw.wiki.getTiddlerText(t) === "the herm's choice", SETTING, FOREVER);
  assert.deepEqual(await page.evaluate((t) => { const { $tw } = window as unknown as Tw; return { own: $tw.wiki.tiddlerExists(t), from: $tw.wiki.getShadowSource(t) }; }, SETTING), { own: false, from: "$:/temp/lares/bundle/herm" });
  await page.evaluate((t) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: t, text: "the face's choice" })); }, SETTING);
  assert.equal(await page.evaluate((t) => (window as unknown as Tw).$tw.wiki.getTiddlerText(t), SETTING), "the face's choice");
  // T4: an edit of the herm's page leaves on the herm's port.
  await page.evaluate((t) => { const { $tw } = window as unknown as Tw; const herm = $tw.lares.wikis.get("herm").wiki; const held = herm.getTiddler(t); herm.addTiddler(new $tw.Tiddler(held, { text: `${held.fields.text}\n\nA line the walk added.` })); }, CANON);
  await rested(page, "T4");
  // T6: a second tab opens on the daemon wiki too, and changes a page of the herm beneath it.
  const second = await context.newPage();
  await second.goto(baseUrl);
  await stood(second);
  assert.deepEqual(await where(second), { here: "daemon", list: ["herm"], said: "", stores: 2 }, "a second tab opens at home");
  await hermOpen(second);
  await second.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.lares.wikis.get("herm").wiki.addTiddler(new $tw.Tiddler({ title: "A page the second tab wrote", text: "fresh" })); });
  await page.waitForFunction(() => (window as unknown as Tw).$tw.lares.wikis.get("herm").wiki.getTiddlerText("A page the second tab wrote") === "fresh", undefined, FOREVER);
  await second.close();
  // T4, second half: the edit reads back after a reload, in the herm alone.
  await page.reload();
  await stood();
  await hermOpen(page);
  const after = await page.evaluate((t) => { const { $tw } = window as unknown as Tw; return { herm: String($tw.lares.wikis.get("herm").wiki.getTiddlerText(t)).includes("A line the walk added."), typed: String($tw.lares.wikis.get("herm").wiki.getTiddlerText(t)).includes("A line a person typed."),
    own: $tw.wiki.tiddlerExists(t), drafts: $tw.wiki.filterTiddlers("[has[draft.of]]").length + $tw.lares.wikis.get("herm").wiki.filterTiddlers("[has[draft.of]]").length }; }, CANON);
  assert.deepEqual([await canonOf(CANON), await canonOf(SECTION)], [{ word: "edited", field: false }, { word: "held", field: false }], "the marks read the same after a reload");
  assert.deepEqual(after, { herm: true, typed: true, own: false, drafts: 0 }, "the edit rests in the herm, and the daemon wiki holds no record of the page");
  // T10: beside "edited here" stand the buttons that let an edit go. A section's button lets that copy alone go: canon's words
  // stand in it again and the page's own edit stays. The page's button lets the rest go, and the mark reads held.
  const hermRead = (title: string) => page.evaluate((t) => { const herm = (window as unknown as Tw).$tw.lares.wikis.get("herm").wiki; return { text: String(herm.getTiddlerText(t) ?? ""), own: herm.canonOf(t, true) as string | undefined, whole: herm.canonOf(t) as string | undefined }; }, title);
  const sectionCanon = (await hermRead(SECTION)).text;
  await page.evaluate((t) => { const { $tw } = window as unknown as Tw; const herm = $tw.lares.wikis.get("herm").wiki; const held = herm.getTiddler(t); herm.addTiddler(new $tw.Tiddler(held, { text: `${held.fields.text}\n\nA line typed into the section.` })); }, SECTION);
  await page.waitForFunction((t) => (window as unknown as Tw).$tw.lares.wikis.get("herm").wiki.canonOf(t, true) === "edited", SECTION, FOREVER);
  // The herm's frame stands alone in the story, so a picture of it shows the mark and its buttons with nothing drawn over them.
  const alone = () => page.evaluate((address) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([address]) })); }, AT_HERM);
  await alone();
  const undo = (name: string) => page.locator(`.lar-address-tiddler[data-lar-address="${AT_HERM}"] .lar-canon-undo[data-lar-undo="${name}"]`);
  await undo(SECTION).waitFor({ state: "visible", ...FOREVER });
  assert.equal(await undo("page").count(), 1, "the edited page offers one button for the page whole");
  assert.match(await undo("page").innerText(), /Let this edit go/);
  await undo(SECTION).hover();
  await shot(page, "t10-undo-offered");
  await undo(SECTION).click();
  await page.waitForFunction((t) => (window as unknown as Tw).$tw.lares.wikis.get("herm").wiki.canonOf(t, true) === "held", SECTION, FOREVER);
  const sectionBack = await hermRead(SECTION), pageKept = await hermRead(CANON);
  assert.equal(sectionBack.text, sectionCanon, "canon's words stand again in the section");
  assert.equal(await undo(SECTION).count(), 0, "the section's button leaves with its edit");
  assert.ok(pageKept.text.includes("A line the walk added.") && pageKept.own === "edited", "the other edit on the same page stays");
  await undo("page").click();
  await page.waitForFunction((address) => document.querySelector(`.lar-address-tiddler[data-lar-address="${address}"] .lar-canon-mark`)?.getAttribute("data-lar-canon") === "held", AT_HERM, FOREVER);
  const pageBack = await hermRead(CANON);
  assert.ok(!pageBack.text.includes("A line the walk added.") && !pageBack.text.includes("A line a person typed.") && /Local-First Software/.test(await page.locator(`.lar-address-tiddler[data-lar-address="${AT_HERM}"]`).innerText()), "canon's words stand again in the page");
  assert.deepEqual([pageBack.own, pageBack.whole, await page.locator(".lar-canon-undo").count()], ["held", "held", 0], "the mark reads held and offers nothing more");
  await shot(page, "t10-undo-done");
  // T11: a section canon holds and the herm hid holds no copy here, so no delete reaches it. Its page reads edited and offers
  // "Show canon's <slot> again": the press lowers the kāpae through the herm's own door, and canon's section stands again. The
  // offer stands after a reload too, since the herm's snapshot names each title it hides over canon.
  console.log("[faced-page] t11 raising");
  const hidSection = await page.evaluate((t) => (window as unknown as Tw).$tw.lares.wikis.get("herm").wiki.raiseKapae(t), SECTION);
  assert.equal(hidSection.status, "answered", `the herm's own door raises the kāpae (${JSON.stringify(hidSection)})`);
  const again = page.locator(`.lar-address-tiddler[data-lar-address="${AT_HERM}"] .lar-canon-show[data-lar-show="${SECTION}"]`);
  console.log(`[faced-page] t11 raised ${JSON.stringify(hidSection)}`);
  await again.waitFor({ state: "visible", ...FOREVER });
  console.log("[faced-page] t11 offered");
  assert.match(await again.innerText(), /^Show canon's head again$/);
  assert.equal(await page.evaluate((t) => (window as unknown as Tw).$tw.lares.wikis.get("herm").wiki.tiddlerExists(t), SECTION), false, "the hidden section holds no copy in the herm's store");
  await rested(page, "T11");
  await page.reload();
  await stood();
  await hermOpen(page);
  await alone();
  console.log("[faced-page] t11 reloaded");
  await again.waitFor({ state: "visible", ...FOREVER });
  assert.equal(await undo("page").count(), 0, "a page whose one change hides a section offers the way back there alone");
  await again.hover();
  await shot(page, "t11-show-offered");
  await again.click();
  // The press ends one of two ways, each read off the page: canon's section stands, or the door's refusal rests in the call's record.
  const pressed = await page.waitForFunction((t) => { const herm = (window as unknown as Tw).$tw.lares.wikis.get("herm").wiki; const call = herm.getTiddler(`$:/temp/lares/canon-shown/${t}`)?.fields;
    return herm.tiddlerExists(t) ? "stands" : call?.band === "void" ? `refused ${call.refused}: ${call.text}` : false; }, SECTION, FOREVER).then((handle) => handle.jsonValue());
  console.log(`[faced-page] t11 pressed ${pressed}`);
  assert.equal(pressed, "stands", "the press lowers the kāpae");
  await page.waitForFunction((address) => document.querySelector(`.lar-address-tiddler[data-lar-address="${address}"] .lar-canon-mark`)?.getAttribute("data-lar-canon") === "held", AT_HERM, FOREVER);
  const shown = await hermRead(SECTION);
  assert.deepEqual([shown.text === sectionCanon, shown.own, await page.locator(".lar-canon-show, .lar-canon-undo").count()], [true, "held", 0], "canon's section stands again, the page reads held and offers nothing more");
  await shot(page, "t11-show-done");
  // A page with nothing beneath it leaves by the same delete; a kāpae on a title the floor holds hides it. Both read so after a reload.
  const floorHeld = await page.evaluate(() => { const { $tw } = window as unknown as Tw; return $tw.wiki.filterTiddlers("[all[tiddlers]!is[system]] :filter[lar.bag[]match[lar:///ha.ka.ba/bags/floor]] +[limit[2]]"); });
  assert.equal(floorHeld.length, 2, "the daemon wiki holds two pages on the floor for the two deletes");
  const [HIDDEN, PLAIN] = floorHeld as [string, string];
  await page.evaluate(([plain]) => { const { $tw } = window as unknown as Tw; $tw.lares.wikis.get("herm").wiki.deleteTiddler("A page the second tab wrote"); $tw.wiki.deleteTiddler(plain); }, [PLAIN]);
  const hid = await page.evaluate((t) => (window as unknown as Tw).$tw.lares.callDoor({ address: "lar:///engine.record.removes", params: { title: t, way: "kapae" } }), HIDDEN);
  await rested(page, "the deletes");
  await page.reload();
  await stood();
  await hermOpen(page);
  const ends = await page.evaluate(([hidden, plain, canon]) => { const { $tw } = window as unknown as Tw; const herm = $tw.lares.wikis.get("herm").wiki;
    return { second: herm.tiddlerExists("A page the second tab wrote"), hidden: $tw.wiki.tiddlerExists(hidden), plain: $tw.wiki.tiddlerExists(plain), word: herm.canonOf(canon), walked: String(herm.getTiddlerText(canon)).includes("A line the walk added.") }; }, [HIDDEN, PLAIN, CANON]);
  console.log(`[faced-page] undo ${JSON.stringify({ hid, HIDDEN, PLAIN, ...ends })}`);
  if (SHOTS) writeFileSync(`${SHOTS}/faced-undo.json`, JSON.stringify({ hid, HIDDEN, PLAIN, ...ends }, null, 1));
  assert.equal(ends.second, false, "a deleted page with nothing beneath it leaves");
  assert.equal(ends.hidden, false, "a kāpae hides a page the floor holds");
  assert.deepEqual([ends.word, ends.walked], ["held", false], "the page let go reads held after a reload");
  await context.close();
});

/**
 * C1 — FOUR STARTS BESIDE A PEER THAT DELIVERS DURING LOAD. One tab stays open on the faced profile; a second tab starts four
 * times beside it, so a sibling delivers the profile's documents while each start still loads them from the store. After each
 * start the walk reads the browser's own store: per document, how many whole copies (`snapshot` chunks) and how many chunks rest.
 */
test("C1 four starts beside an open tab leave each document one whole copy at rest", async () => {
  const { context, page, stood } = await founded("faced-copies");
  await page.reload();
  await stood();
  await hermOpen(page);
  await rested(page, "C1 start");
  const census = () => page.evaluate(async () => {
    const ask = <T,>(request: IDBRequest<T>) => new Promise<T>((done, fail) => { request.onsuccess = () => done(request.result); request.onerror = () => fail(request.error); });
    const out: Array<{ db: string; store: string; docs: number; chunks: number; bytes: number; wholeCopies: number; mostCopies: number; sample: string }> = [];
    for (const { name } of await indexedDB.databases()) {
      if (!name) continue;
      const db = await ask(indexedDB.open(name));
      for (const store of [...db.objectStoreNames]) {
        const at = db.transaction(store, "readonly").objectStore(store);
        const keys = await ask(at.getAllKeys()), values = await ask(at.getAll());
        const copies = new Map<string, number>(), docs = new Set<string>();
        let bytes = 0;
        keys.forEach((key, i) => {
          const parts = Array.isArray(key) ? key.map(String) : [String(key)];
          const kind = parts.findIndex((part) => part === "snapshot" || part === "incremental");
          const doc = kind > 0 ? parts.slice(0, kind).join("/") : parts[0]!;
          docs.add(doc);
          if (kind > 0 && parts[kind] === "snapshot") copies.set(doc, (copies.get(doc) ?? 0) + 1);
          const value = values[i] as { binary?: { byteLength: number } } | { byteLength?: number } | undefined;
          bytes += (value as { binary?: { byteLength: number } })?.binary?.byteLength ?? (value as { byteLength?: number })?.byteLength ?? 0;
        });
        out.push({ db: name, store, docs: docs.size, chunks: keys.length, bytes, wholeCopies: [...copies.values()].reduce((sum, n) => sum + n, 0), mostCopies: Math.max(0, ...copies.values()), sample: JSON.stringify(keys[0] ?? null).slice(0, 120) });
      }
      db.close();
    }
    return out;
  });
  const readings: Array<{ start: number; stores: Awaited<ReturnType<typeof census>> }> = [{ start: 0, stores: await census() }];
  for (let start = 1; start <= 4; start++) {
    const tab = await context.newPage();
    await tab.goto(baseUrl);
    await stood(tab);
    await hermOpen(tab);
    await rested(tab, `C1 tab ${start}`);
    await tab.close();
    await rested(page, `C1 page ${start}`);
    readings.push({ start, stores: await census() });
  }
  for (const { start, stores } of readings) console.log(`[faced-page] copies start=${start} ${JSON.stringify(stores)}`);
  for (const { start, stores } of readings) for (const store of stores) assert.ok(store.mostCopies <= 1, `after start ${start}, no document of ${store.db}/${store.store} rests more than one whole copy (${store.mostCopies})`);
  if (SHOTS) writeFileSync(`${SHOTS}/faced-copies-${process.env["LAR_COPIES_LABEL"] ?? "run"}.json`, JSON.stringify(readings, null, 1));
  await context.close();
});
