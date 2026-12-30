/**
 * e2e/faced-walk — ONE PERSON'S WALK WITH A FACE WORN AND A SECOND WIKI OPEN BESIDE IT, in a real Chromium on a scratch profile.
 * Every step presses what a person presses, and every wait rests on a word the page shows or a state it names.
 *
 *   F0  the Control Panel's Face tab makes a face named `gecko`; the page stands again on that face's daemon wiki, and its thread
 *       fetches no vessel module (the vessel runs in its own worker).
 *   F1  an address bar that names the herm's page draws it beside the face, and that page's permalink names the herm.
 *   F2  the + button, a typed title and body, the confirm button: the tiddler rests across a reload and the saving line goes quiet.
 *   F3  the preview pane draws the draft, and a press on its link opens the target while the draft stands.
 *   F4  the palette runs one act to its answer; a terminal act's card says so and copies its line.
 *   F5  chosen words on the face's own page take a note, which rests in the daemon wiki.
 *   F6  a link into the herm leaves it beneath with no "let go"; the wiki `lararium`, pinned by its word, takes an edit in its own
 *       working bag, and neither the herm nor the face holds a copy.
 *   F7  a house glyph draws in the text and on a tag pill.
 *   F8  a second face founds by the same form; each face shows its own words alone. No press on the page wears another face yet
 *       (`persona-wear` posts `wearNext`, which the page leaves unread), so this step writes the tab's own key.
 *
 * Run (needs a built dist): LAR_BROWSER=1 pnpm exec vitest run tests/e2e/faced-walk.e2e.test.ts --maxWorkers=1
 * `LAR_FACED_SHOTS=<folder>` leaves one screenshot per step.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Locator, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { named, pageRested } from "./page-rest.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

const SHOTS = process.env["LAR_FACED_SHOTS"];
type Tw = { $tw: any; lares: any };
const PAGE = "ha.ka.ba/lares/api/pono/local-first", CANON = `lar:///${PAGE}`, AT_HERM = `lar://herm/${PAGE}`, AT_LARARIUM = `lar://lararium/${PAGE}`;
const HOME = "lar:///ha.ka.ba/lares/docs/welcome", MINE = "A walk with a face", OWN_PAGE = "lar:///walk.notes.words/page";
// clockless: H — every wait below rests on the page's own word; Playwright demands a number, and zero names no limit.

let preview: ChildProcess | undefined, browser: Awaited<ReturnType<typeof chromium.launch>>, context: BrowserContext, page: Page, baseUrl = "";

beforeAll(async () => {
  const house = await standPreview();
  preview = house.child; baseUrl = house.baseUrl;
  browser = await chromium.launch({ headless: true });
  context = reportsWaits(await browser.newContext({ viewport: { width: 1500, height: 1000 }, permissions: ["clipboard-read", "clipboard-write"] }));
  await armTestCustody(context, "faced-walk");
  page = await context.newPage();
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

/** The page stands and has painted, or this names the line it fell with. */
const stood = async (): Promise<void> => {
  const said = await page.waitForFunction(() => {
    const house = (window as unknown as Tw).lares;
    if (document.querySelector(".tc-story-river") !== null && house?.page !== undefined) return "stood";
    const line = document.querySelector("[data-lar-boot-line]")?.textContent ?? "";
    return /did not stand/.test(line) ? line : false;
  }, undefined, { timeout: LIMIT }).then((handle) => handle.jsonValue());
  assert.equal(said, "stood");
  await page.evaluate(() => (window as unknown as Tw).lares.painted);
};
const hermOpen = () => page.waitForFunction(() => (window as unknown as Tw).$tw.lares.wikis?.get("herm")?.status === "open", undefined, { timeout: LIMIT });
/** Nothing waits to leave on any port, and the saving line shows no word. */
const quiet = (): Promise<void> => pageRested(page, { line: true });
const story = (...list: string[]) => page.evaluate((titles) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: titles })); }, list);
const storyList = (): Promise<string[]> => page.evaluate(() => (window as unknown as Tw).$tw.wiki.getTiddlerList("$:/StoryList"));
const alerts = (): Promise<string[]> => page.evaluate(() => { const { $tw } = window as unknown as Tw; return $tw.wiki.filterTiddlers("[tag[$:/tags/Alert]]").map((t: string) => $tw.wiki.getTiddlerText(t)); });
/** Where a title rests in one wiki: whether a record stands there, its bag, and its words. */
const rests = (wiki: string, title: string) => page.evaluate(([word, t]) => { const { $tw } = window as unknown as Tw, store = word === "daemon" ? $tw.wiki : $tw.lares.wikis.get(word).wiki;
  return { stands: store.tiddlerExists(t) as boolean, bag: store.filterTiddlers(`[[${t}]lar.bag[]]`) as string[], text: String(store.getTiddlerText(t) ?? "") }; }, [wiki, title] as const);
const tile = (title: string): Locator => page.locator(`.tc-tiddler-frame[data-tiddler-title="${title}"]`);
const beside = (address: string): Locator => page.locator(`.lar-address-tiddler[data-lar-address="${address}"]`);
const press = (within: Locator, control: string) => within.locator(`button[class*="Buttons%2F${control}"]`).first().click();
/** Type at the end of a framed editor, and wait until the wiki's draft carries the words. */
const typeAtEnd = async (within: Locator, wiki: string, words: string): Promise<void> => {
  await within.frameLocator("iframe.tc-edit-texteditor").locator("textarea").click();
  await page.keyboard.press("Control+End"); await page.keyboard.type(words);
  console.log(`[walk] DRAFTS ${JSON.stringify(await page.evaluate(() => { const { $tw } = window as any; const held = (w: any) => w?.filterTiddlers("[has[draft.of]]").map((t: string) => { const f = w.getTiddler(t).getFieldStrings(); return { title: t, of: f["draft.of"], text: String(f.text ?? "").slice(-60) }; }); return { page: held($tw.wiki), herm: held($tw.lares.wikis?.get("herm")?.wiki), lararium: held($tw.lares.wikis?.get("lararium")?.wiki) }; }))}`);
  await page.waitForFunction(([word, w]) => { const { $tw } = window as unknown as Tw, store = word === "daemon" ? $tw.wiki : $tw.lares.wikis.get(word).wiki;
    return store.filterTiddlers("[has[draft.of]]").some((t: string) => store.getTiddlerText(t, "").includes(w)); }, [wiki, words.trim()] as const, { timeout: LIMIT });
};
const shot = async (name: string): Promise<void> => {
  if (!SHOTS) return;
  await page.waitForFunction(() => document.getAnimations().every((motion) => motion.playState !== "running"), undefined, { timeout: 5000 }).catch(() => { /* a motion that never rests draws as it stands */ });
  await page.screenshot({ path: `${SHOTS}/walk-${name}.png` });
};
/** Control Panel, Info, Face: type a pet name and press the button; the page loads again once. */
const foundByForm = async (name: string): Promise<void> => {
  await story("$:/ControlPanel");
  const panel = tile("$:/ControlPanel");
  await panel.locator(".tc-tab-buttons button", { hasText: /^Info$/ }).first().click();
  await panel.locator(".tc-tab-buttons button", { hasText: /^Face$/ }).first().click();
  await panel.locator('input[placeholder="a pet name"]').click(); await page.keyboard.type(name);
  await Promise.all([page.waitForEvent("load"), panel.locator("button", { hasText: "Make a face with this name" }).click()]);
  await stood(); await hermOpen();
};
const faces = (): Promise<{ worn: string; named: string[] }> => page.evaluate(async () => (await (window as unknown as Tw).lares.boot.state().stood.vessel.verb(["vessel", "read"], location.origin)).faces);
const tab = (caption: string) => page.locator(".tc-sidebar-scrollable button", { hasText: new RegExp(`^${caption}$`) }).click();

test("F0 the Face tab makes a face, and the page stands again on that face's daemon wiki", async () => {
  await page.goto(baseUrl); await stood();
  assert.equal(await page.evaluate(() => (window as unknown as Tw).lares.here), "herm", "CONTROL: with no face worn the page stands in the herm");
  await foundByForm("gecko");
  assert.equal(await page.evaluate(() => (window as unknown as Tw).lares.here), "daemon");
  assert.ok(page.workers().some((worker) => /\/vessel\.worker-/.test(worker.url())), "the vessel runs in its own worker");
  const scripts = await page.evaluate(() => performance.getEntriesByType("resource").map((entry) => entry.name).filter((name) => name.endsWith(".js")));
  assert.ok(scripts.some((url) => /\/assets\/index-/.test(url)), `CONTROL: the page's own timeline reads its entry chunk (${scripts.join(", ")})`);
  assert.deepEqual(scripts.filter((url) => /\/assets\/(?:vessel-host|slim|wasm-base64)-/.test(url)), [], "the page's thread fetches no vessel module (F0 waits on the forges arm: known and uncured)");
  await shot("f0-faced");
});

test("F1 an address that names the herm's page draws it beside the face, and its permalink names the herm", async () => {
  await page.goto(`${baseUrl}/#${AT_HERM}`); await page.reload(); await stood(); await hermOpen();
  assert.deepEqual(await storyList(), [AT_HERM]);
  await beside(AT_HERM).locator(".lar-meme").first().waitFor();
  assert.deepEqual(await alerts(), []);
  await beside(AT_HERM).locator('button[class*="more-tiddler-actions"]').first().click();
  await page.locator('button[class*="Buttons%2Fpermalink"]:visible').first().click();
  await page.waitForFunction((address) => decodeURIComponent(location.hash.slice(1)) === address, AT_HERM, { timeout: LIMIT });
  await shot("f1-herm-address");
});

test("F2 · F3 a typed tiddler previews, follows its own link, and rests across a reload", async () => {
  await page.goto(`${baseUrl}/#`); await page.reload(); await stood(); await hermOpen();
  await page.locator('.tc-sidebar-scrollable button[class*="new-tiddler"]').first().click();
  const draft = page.locator(".tc-tiddler-edit-frame").first();
  await draft.locator("input.tc-titlebar").fill(MINE);
  await draft.frameLocator("iframe.tc-edit-texteditor").locator("textarea").fill("");
  await typeAtEnd(draft, "daemon", `Words with a [[link home|${HOME}]] and ''strong'' marks.`);
  await draft.locator('.tc-editor-toolbar button[title*="preview" i]').first().click();
  const pane = draft.locator(".tc-tiddler-preview-preview");
  assert.equal(await pane.locator("strong").innerText(), "strong", "the pane draws the draft's marks");
  await shot("f3-preview");
  await pane.locator("a", { hasText: "link home" }).click();
  await page.waitForFunction((home) => (window as unknown as Tw).$tw.wiki.getTiddler("$:/HistoryList")?.fields["current-tiddler"] === home, HOME, { timeout: LIMIT });
  assert.equal(await draft.count(), 1, "the draft stands while its link opens");
  await press(draft, "save");
  await tile(MINE).locator("strong").waitFor(); await quiet();
  await page.reload(); await stood();
  const kept = await rests("daemon", MINE);
  assert.match(kept.text, /''strong'' marks\.$/); assert.deepEqual(kept.bag, ["lar:///ha.ka.ba/wikis/daemon/working"]);
  assert.deepEqual(await alerts(), []);
  await story(MINE); await tile(MINE).locator("strong").waitFor(); await shot("f2-after-reload");
});

test("F4 the palette runs an act to its answer, and a terminal act's card copies its line", async () => {
  await hermOpen();
  const palette = page.locator(".commandpalette"), card = page.locator(".lar-act-call").first();
  const choose = async (typed: string, act: string): Promise<void> => {
    await page.keyboard.press("Control+Shift+P"); await palette.locator("input").waitFor({ state: "visible" }); await page.keyboard.type(typed);
    await palette.locator(".commandpaletteresult", { hasText: act }).first().click(); await palette.waitFor({ state: "hidden" });
  };
  await choose("status.foll", "engine.status.follows");
  await card.locator(".lar-call-band-answered, .lar-call-band-void").first().waitFor(); await shot("f4-answer");
  assert.equal(await card.locator(".lar-call-band-answered").count(), 1, `F4 waits on the forges arm's card (the events verb): the card reads ${await card.innerText()}`);
  await choose("summon", "face.spirit.wakes");
  await card.getByText("This act runs at a terminal.").first().waitFor();
  await card.locator(".lar-act-copy").click();
  await page.waitForFunction(async () => /^lares spirit om/.test(await navigator.clipboard.readText()), undefined, { timeout: LIMIT });
  await shot("f4-terminal");
});


test("F5 chosen words on the face's own page take a note that rests in the daemon wiki", async () => {
  await page.evaluate((title) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title, type: "text/memetic-wikitext+tiddlywiki", text: "These plain words of mine wait for a note beside them, on a page the face owns." }, $tw.wiki.getCreationFields())); }, OWN_PAGE);
  await story(OWN_PAGE);
  const chunk = tile(OWN_PAGE).locator(".dynannotate-chunk").first(); await named("the own page's first annotation chunk", chunk.waitFor());
  // A motion with no end (the HUD mark breathes for as long as it stands) is not one a walk waits out.
  await named("every running animation to finish", page.waitForFunction(() => document.getAnimations().every((motion) => motion.playState !== "running" || motion.effect?.getComputedTiming().endTime === Infinity), undefined, { timeout: LIMIT }));
  const at = await chunk.evaluate((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let node = walker.nextNode();
    while (node && !(node.textContent ?? "").includes("plain words")) node = walker.nextNode();
    const range = document.createRange(), from = node!.textContent!.indexOf("plain words"); range.setStart(node!, from); range.setEnd(node!, from + "plain words".length);
    const box = range.getBoundingClientRect(); return { left: box.left + 1, right: box.right - 1, y: box.top + box.height / 2 };
  });
  await page.mouse.move(at.left, at.y); await page.mouse.down(); await page.mouse.move(at.right, at.y, { steps: 12 }); await page.mouse.up();
  await named("the Note this button", page.locator(".lar-note-this:visible").first().click());
  const card = page.locator(".lar-note-card").first();
  await named("the note card's box", card.locator("textarea").click()); await page.keyboard.type("The faced walk's note.");
  await named("a draft whose text holds the typed note", page.waitForFunction(() => { const { $tw } = window as unknown as Tw; return $tw.wiki.filterTiddlers("[all[tiddlers]has[draft.of]]").some((t: string) => $tw.wiki.getTiddlerText(t, "") === "The faced walk's note."); }, undefined, { timeout: LIMIT }));
  await named("the card's Save button", card.locator(".lar-note-save").click());
  // The press ends in the badge or in the door's refusal, so the wait reads both and the red names the refusal.
  const told = await page.waitForFunction((of) => { const { $tw } = window as unknown as Tw; if (document.querySelector(".lar-note-badge") !== null) return "badge";
    const no = $tw.wiki.filterTiddlers("[prefix[$:/temp/lares/note/answer/]]").map((t: string) => $tw.wiki.getTiddler(t)!.getFieldStrings() as Record<string, string>).find((f: Record<string, string>) => f["band"] === "void" && String(f["params"]).includes(of));
    return no ? `${no["word"]} refused ${no["refused"]}: ${no["text"]}` : false; }, OWN_PAGE, { timeout: LIMIT }).then((handle) => handle.jsonValue());
  assert.equal(told, "badge", "F5: the note draws its badge");
  await named("the landed note's badge", page.locator(".lar-note-badge").first().waitFor()); await quiet(); await shot("f5-note");
  const notes: string[] = await page.evaluate(() => (window as unknown as Tw).$tw.wiki.filterTiddlers("[[]lar.notes:every[]]"));
  assert.equal(notes.length, 1);
  assert.deepEqual(await rests("daemon", notes[0]!), { stands: true, bag: ["lar:///ha.ka.ba/wikis/daemon/working"], text: "The faced walk's note." });
});

test("F6 the herm stays beneath through a link, and a wiki pinned by its word takes an edit in its own working bag", async () => {
  // The unfolded note of F5 draws over the sidebar at this width, so the story leaves it first.
  await story(AT_HERM); await beside(AT_HERM).locator(".lar-meme").first().waitFor();
  await tab("Wikis");
  const entry = (word: string) => page.locator(`.lar-wiki-switcher [data-lar-wiki="${word}"]`);
  await entry("herm").locator(".lar-wiki-status", { hasText: /^beneath,\s*open$/ }).waitFor();
  assert.equal(await entry("herm").locator(".lar-wiki-unpin").count(), 0, "nothing offers to close the wiki beneath");
  await page.locator("input.lar-wiki-word").fill("lararium"); await page.locator(".lar-wiki-open-word").click();
  await entry("lararium").locator(".lar-wiki-status", { hasText: /^pinned,\s*open$/ }).waitFor();
  assert.equal(await entry("lararium").locator(".lar-wiki-unpin").count(), 1, "CONTROL: a pinned wiki offers to leave");
  await story(AT_LARARIUM);
  await press(beside(AT_LARARIUM), "edit"); await typeAtEnd(beside(AT_LARARIUM), "lararium", "\n\nA line from a faced page.");
  await shot("f6-editing"); await press(beside(AT_LARARIUM), "save");
  await beside(AT_LARARIUM).getByText("A line from a faced page.").first().waitFor(); await quiet(); await shot("f6-lararium-saved");
  // The vessel names a new record's bag on the wave that follows its landing.
  await page.waitForFunction((t) => (window as unknown as Tw).$tw.lares.wikis.get("lararium").wiki.filterTiddlers(`[[${t}]lar.bag[]]`).length > 0, CANON, { timeout: LIMIT });
  const [there, herm, face] = [await rests("lararium", CANON), await rests("herm", CANON), await rests("daemon", CANON)];
  assert.match(there.text, /A line from a faced page\./); assert.deepEqual(there.bag, ["lar:///ha.ka.ba/wikis/lararium/working"]);
  assert.doesNotMatch(herm.text, /A line from a faced page\./); assert.equal(face.stands, false);
});

test("F7 a house glyph draws in the text and on a tag pill", async () => {
  await page.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "A glyph walk", tags: ["lar:///house.season.discord", "plain tag"], text: 'In words: <<glyph of:"lar:///house.tool.wand">>.' }, $tw.wiki.getCreationFields())); });
  await story("A glyph walk");
  await tile("A glyph walk").locator(".tc-tiddler-body svg").first().waitFor();
  const pills = tile("A glyph walk").locator(".tc-tags-wrapper .tc-tag-list-item");
  assert.equal(await pills.filter({ hasText: "house.season.discord" }).locator("svg").count(), 1);
  assert.equal(await pills.filter({ hasText: "plain tag" }).locator("svg").count(), 0, "CONTROL: a plain tag draws no glyph");
  await quiet(); await shot("f7-glyphs");
});

test("F8 a second face founds by the same form, and each face shows its own words alone", async () => {
  const gecko = (await faces()).worn;
  await foundByForm("newt");
  const both = await faces(), newt = both.named.find((face) => face !== gecko)!;
  assert.equal(both.named.length, 2);
  const wear = async (face: string): Promise<void> => { await page.evaluate((f) => sessionStorage.setItem("lares:tab-face", f), face); await page.reload(); await stood(); await hermOpen(); assert.equal((await faces()).worn, face); };
  await wear(newt);
  assert.equal((await rests("daemon", MINE)).stands, false, "newt's daemon wiki holds none of gecko's words");
  await page.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "Newt's own", text: "mine" }, $tw.wiki.getCreationFields())); });
  await quiet(); await shot("f8-newt");
  await wear(gecko);
  assert.equal((await rests("daemon", MINE)).stands, true); assert.equal((await rests("daemon", "Newt's own")).stands, false);
  await wear(newt);
  assert.equal((await rests("daemon", "Newt's own")).stands, true);
});
