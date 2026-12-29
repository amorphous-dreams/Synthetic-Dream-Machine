/**
 * e2e/joined-face — A FACE FROM ANOTHER BROWSER JOINS BY INVITATION AND OPENS BESIDE A LIT ONE, in two real Chromium profiles and no node
 * (lar:///ha.ka.ba/course/the-join-road · lar:///ha.ka.ba/memory/rulings/a-tab-wears-the-vessel-lights).
 *
 *   J1  a second person founded `kiwi` in a browser of their own. `gecko` stands lit in the first tab here. A second tab here takes
 *       kiwi's invitation, sends a reply back, takes the welcome, loads again and reads "You are in, as kiwi@daemon". The first tab loads
 *       nothing. Every step runs through the pane's own fields and buttons.
 *   J2  gecko writes a page in the herm, which every face here shares; kiwi's tab reads it and writes on in it; gecko's tab reads kiwi's
 *       words. CONTROL: what kiwi writes in its own daemon wiki reaches no tab of gecko's.
 *   J3  both tabs load again: each wears its own face, reads its own words, and both read the shared page.
 *
 * `entry.ts` seats no join pane yet, so `seat` hands `join-panel.ts`'s own function the page's engine after each load.
 *
 * Run (needs a built dist): LAR_BROWSER=1 pnpm exec vitest run tests/e2e/joined-face.e2e.test.ts --maxWorkers=1
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { appendFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";

type Tw = { $tw: any; lares: any; walkJoin?: any };
// clockless: H — every wait below rests on the page's own word; Playwright demands a number, and zero names no limit.
const FOREVER = { timeout: 0 };
let preview: ChildProcess | undefined, browser: Awaited<ReturnType<typeof chromium.launch>>, baseUrl = "", panel = "";
let theirs: Page, one: Page, two: Page, here: BrowserContext;
const say = (line: string): void => { if (process.env["LAR_WALK_SAYS"]) appendFileSync(process.env["LAR_WALK_SAYS"], `${line}\n`); };
const loads = new Map<Page, number>();

const open = async (context: BrowserContext, name: string): Promise<Page> => {
  const page = await context.newPage();
  page.setDefaultTimeout(0); loads.set(page, 0);
  page.on("load", () => { loads.set(page, loads.get(page)! + 1); say(`[${name}] loads`); });
  page.on("console", (m) => say(`[${name}] ${m.text().slice(0, 400)}`)); page.on("pageerror", (e) => say(`[${name} error] ${String(e).slice(0, 400)}`));
  return page;
};
/** The page stands, its herm answers, and the join pane's listener hears. */
const stood = async (page: Page): Promise<void> => {
  const said = await page.waitForFunction(() => {
    const house = (window as unknown as Tw).lares;
    if (document.querySelector(".tc-story-river") !== null && house?.page !== undefined) return "stood";
    const line = document.querySelector("[data-lar-boot-line]")?.textContent ?? "";
    return /did not stand/.test(line) ? line : false;
  }, undefined, FOREVER).then((handle) => handle.jsonValue());
  assert.equal(said, "stood");
  await page.evaluate(() => (window as unknown as Tw).lares.painted);
  await page.waitForFunction(() => { const { $tw, lares } = window as unknown as Tw; return lares.here === "herm" || $tw.lares.wikis?.get("herm")?.status === "open"; }, undefined, FOREVER);
  await page.evaluate(async (code) => {
    const { $tw, lares } = window as unknown as Tw;
    if (!(window as unknown as Tw).walkJoin) (window as unknown as Tw).walkJoin = new Function(`${code}; return walkJoin;`)();
    const { seatJoin, joinRoad } = (window as unknown as Tw).walkJoin, state = () => lares.boot.state();
    await seatJoin($tw, joinRoad({ port: () => state().stood?.vessel ?? null, face: () => state().status.face ?? null, joins: () => state().status.joins ?? [],
      wear: (face: string) => { sessionStorage.setItem("lares:tab-face", face); location.reload(); }, readFace: () => location.origin, storage: () => sessionStorage })).standing;
  }, panel);
};
const quiet = (page: Page) => page.waitForFunction(() => { const { $tw, lares } = window as unknown as Tw; return lares.page.adaptor.quiescent() && $tw.lares.wikis.unkept().length === 0; }, undefined, FOREVER);
type Wiki = "daemon" | "herm";
const words = (page: Page, wiki: Wiki, title: string): Promise<string | null> => page.evaluate(([w, t]) => { const { $tw } = window as unknown as Tw, store = w === "daemon" ? $tw.wiki : $tw.lares.wikis.get(w).wiki;
  return store.tiddlerExists(t) ? store.getTiddlerText(t) : null; }, [wiki, title] as const);
const write = async (page: Page, wiki: Wiki, title: string, text: string): Promise<void> => {
  await page.evaluate(([w, t, x]) => { const { $tw } = window as unknown as Tw, store = w === "daemon" ? $tw.wiki : $tw.lares.wikis.get(w).wiki;
    store.addTiddler(new $tw.Tiddler(store.getCreationFields(), store.getTiddler(t), { title: t, text: x })); }, [wiki, title, text] as const);
  await quiet(page);
};
const reads = (page: Page, title: string, text: string) => page.waitForFunction(([t, x]) => (window as unknown as Tw).$tw.lares.wikis.get("herm")?.wiki.getTiddlerText(t) === x, [title, text] as const, FOREVER);
const worn = (page: Page): Promise<string | null> => page.evaluate(() => sessionStorage.getItem("lares:tab-face"));
const verb = (page: Page, ...argv: string[]): Promise<any> => page.evaluate((line) => (window as unknown as Tw).lares.boot.state().stood.vessel.verb(line, location.origin), argv);

/** Control Panel, Info, then one tab of it. */
const pane = async (page: Page, tab: string) => {
  await page.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: ["$:/ControlPanel"] })); });
  const at = page.locator('.tc-tiddler-frame[data-tiddler-title="$:/ControlPanel"]');
  await at.locator(".tc-tab-buttons button", { hasText: /^Info$/ }).first().click();
  await at.locator(".tc-tab-buttons button", { hasText: new RegExp(`^${tab}$`) }).first().click();
  return at;
};
const found = async (page: Page, name: string): Promise<string> => {
  const at = await pane(page, "Face");
  await at.locator('input[placeholder="a pet name"]').click(); await page.keyboard.type(name);
  await Promise.all([page.waitForEvent("load"), at.locator("button", { hasText: "Make a face with this name" }).click()]);
  await stood(page);
  return (await verb(page, "vessel", "read")).faces.worn as string;
};
const press = async (page: Page, words: string): Promise<void> => { await page.locator('.tc-tiddler-frame[data-tiddler-title="$:/ControlPanel"] button', { hasText: words }).click(); };
/** The text a press lets the person send on, or the pane's own refusal. */
const shown = async (page: Page, name: string): Promise<string> => {
  const handle = await page.waitForFunction((n) => { const { $tw } = window as unknown as Tw, at = "$:/temp/lares/join/", said = $tw.wiki.getTiddler(`${at}said`);
    return said?.fields.outcome === "refused" ? `REFUSED ${said.fields.text}` : $tw.wiki.getTiddlerText(`${at}${n}`) || false; }, name, FOREVER);
  const text = await handle.jsonValue() as string;
  assert.doesNotMatch(text, /^REFUSED/);
  return text;
};
const paste = (page: Page, placeholder: string, text: string) => page.locator(`textarea[placeholder="${placeholder}"]`).fill(text);

beforeAll(async () => {
  // Vite carries esbuild; the walk packs the pane's own module for a page that does not seat it yet.
  const { build } = createRequire(createRequire(import.meta.url).resolve("vite"))("esbuild") as { build(o: Record<string, unknown>): Promise<{ outputFiles: Array<{ text: string }> }> };
  const root = resolve(import.meta.dirname, "../..");
  panel = (await build({ entryPoints: [resolve(root, "src/page/join-panel.ts")], bundle: true, write: false, format: "iife", globalName: "walkJoin", platform: "browser", absWorkingDir: root })).outputFiles[0]!.text;
  const house = await standPreview();
  preview = house.child; baseUrl = house.baseUrl;
  browser = await chromium.launch({ headless: true });
  const context = async (label: string) => { const c = await browser.newContext({ viewport: { width: 1300, height: 900 } }); await armTestCustody(c, label); return c; };
  here = await context("joined-here");
  theirs = await open(await context("joined-theirs"), "theirs"); one = await open(here, "one");
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

let gecko = "", kiwi = "";
const SHARED = "What we keep together";

test("J1 a second person's face joins by invitation in a second tab, beside the first person's lit face", async () => {
  await theirs.goto(baseUrl); await stood(theirs); kiwi = await found(theirs, "kiwi");
  await one.goto(baseUrl); await stood(one); gecko = await found(one, "gecko");
  await write(one, "daemon", "Gecko's own", "a gecko wrote this");
  two = await open(here, "two"); await two.goto(baseUrl); await stood(two);
  assert.equal(await worn(two), gecko, "CONTROL: the second tab opens under the face that stands here");
  const before = loads.get(one)!;

  await pane(theirs, "Join"); await press(theirs, "Make an invitation");
  const invitation = await shown(theirs, "invitation");
  await pane(two, "Join"); await paste(two, "the invitation", invitation);
  await two.locator('input[placeholder="a pet name"]').fill("kiwi"); await press(two, "Take this invitation");
  const reply = await shown(two, "request");
  await paste(theirs, "their reply", reply); await press(theirs, "Make their welcome");
  const welcome = await shown(theirs, "welcome");
  await paste(two, "the welcome", welcome);
  say("-- the welcome lands");
  await Promise.all([two.waitForEvent("load"), press(two, "Come in")]);
  await stood(two);
  assert.equal(await worn(two), kiwi);
  await pane(two, "Join");
  assert.match(await two.locator('.tc-tiddler-frame[data-tiddler-title="$:/ControlPanel"]').innerText(), /You are in, as kiwi@daemon/);
  assert.equal(loads.get(one), before, "the first tab loads nothing");
  assert.equal(await worn(one), gecko);
  assert.equal(await words(two, "daemon", "Gecko's own"), null, "kiwi's tab reads nothing of gecko's own wiki");
});

test("J2 the joined face reads a page of the shared herm, writes on in it, and the first tab reads the words", async () => {
  await write(one, "herm", SHARED, "gecko begins"); await reads(two, SHARED, "gecko begins");
  await write(two, "herm", SHARED, "gecko begins\nkiwi goes on"); await reads(one, SHARED, "gecko begins\nkiwi goes on");
  await write(two, "daemon", "Kiwi's own", "a kiwi wrote this");
  assert.equal(await words(one, "daemon", "Kiwi's own"), null, "CONTROL: a face's own wiki stays its own");
});

test("J3 both tabs load again, each under its own face, and every word stands", async () => {
  await Promise.all([one.reload(), two.reload()]); await stood(one); await stood(two);
  assert.deepEqual([await worn(one), await worn(two)], [gecko, kiwi]);
  await reads(one, SHARED, "gecko begins\nkiwi goes on"); await reads(two, SHARED, "gecko begins\nkiwi goes on");
  assert.deepEqual([await words(one, "daemon", "Gecko's own"), await words(one, "daemon", "Kiwi's own")], ["a gecko wrote this", null]);
  assert.deepEqual([await words(two, "daemon", "Kiwi's own"), await words(two, "daemon", "Gecko's own")], ["a kiwi wrote this", null]);
  await write(two, "herm", SHARED, "gecko begins\nkiwi goes on\nand again"); await reads(one, SHARED, "gecko begins\nkiwi goes on\nand again");
});
