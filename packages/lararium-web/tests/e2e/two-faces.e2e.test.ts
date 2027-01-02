/**
 * e2e/two-faces — ONE PERSON, TWO TABS, TWO FACES, in a real Chromium on a scratch profile
 * (lar:///ha.ka.ba/memory/rulings/a-tab-wears-the-vessel-lights).
 *
 *   W1  two tabs of one browser stand side by side, one wearing `gecko` and one `newt`; each writes a tiddler in its own daemon wiki
 *       and neither holds the other's.
 *   W2  the vessel's worker lives in the tab that opened first. That tab chooses newt by `vessel choose` and loads again, so the worker
 *       ends with its page and the other tab stands the vessel again. The other tab loads nothing, and its open draft saves.
 *   W3  the first tab, now beside the host, turns back to gecko. The host's tab loads nothing, hears not one word, and its draft saves.
 *   W4  both tabs load again and both faces' words rest, each in its own wiki.
 *   W5  a third face gets made in one tab while the other stands open. The other tab loads nothing, hears no close, and what it saves
 *       afterwards stands after its own reload.
 *   W6  a face stands open while a tab wears it: the other tab reads its page by address. Once that tab closes, the face locks and the
 *       same ask hears so.
 *
 * Run (needs a built dist): LAR_BROWSER=1 pnpm exec vitest run tests/e2e/two-faces.e2e.test.ts --maxWorkers=1
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { appendFileSync } from "node:fs";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { pageRested } from "./page-rest.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

type Tw = { $tw: any; lares: any; heard?: string[] };
// clockless: H — every wait below rests on the page's own word; Playwright demands a number, and zero names no limit.
let preview: ChildProcess | undefined, browser: Awaited<ReturnType<typeof chromium.launch>>, context: BrowserContext, one: Page, two: Page, baseUrl = "";
/** `LAR_WALK_SAYS=<file>` keeps each step and each page's console line as it lands. */
const say = (line: string): void => { if (process.env["LAR_WALK_SAYS"]) appendFileSync(process.env["LAR_WALK_SAYS"], `${line}\n`); };
const loads = new Map<Page, number>();

const open = async (): Promise<Page> => {
  const page = await context.newPage();
  page.on("load", () => loads.set(page, loads.get(page)! + 1));
  page.on("console", (m) => say(`[${page === two ? "two" : "one"}] ${m.text().slice(0, 400)}`));
  return page;
};
const stood = async (page: Page): Promise<void> => {
  const said = await page.waitForFunction(() => {
    const house = (window as unknown as Tw).lares;
    if (document.querySelector(".tc-story-river") !== null && house?.page !== undefined) return "stood";
    const line = document.querySelector("[data-lar-boot-line]")?.textContent ?? "";
    return /did not stand/.test(line) ? line : false;
  }, undefined, { timeout: LIMIT }).then((handle) => handle.jsonValue());
  assert.equal(said, "stood");
  await page.evaluate(() => (window as unknown as Tw).lares.painted);
};
const quiet = (page: Page): Promise<void> => pageRested(page, { line: true });
const words = (page: Page, title: string): Promise<string | null> => page.evaluate((t) => { const { $tw } = window as unknown as Tw; return $tw.wiki.tiddlerExists(t) ? $tw.wiki.getTiddlerText(t) : null; }, title);
const write = async (page: Page, title: string, text: string): Promise<void> => {
  await page.evaluate(([t, x]) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: t, text: x }, $tw.wiki.getCreationFields())); }, [title, text] as const);
  await quiet(page);
};
const story = (page: Page, ...list: string[]) => page.evaluate((titles) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: titles })); }, list);
const alerts = (page: Page): Promise<string[]> => page.evaluate(() => { const { $tw } = window as unknown as Tw; return $tw.wiki.filterTiddlers("[tag[$:/tags/Alert]]").map((t: string) => $tw.wiki.getTiddlerText(t)); });
const verb = (page: Page, ...argv: string[]): Promise<any> => page.evaluate((line) => (window as unknown as Tw).lares.boot.state().stood.vessel.verb(line, location.origin), argv);
const worn = (page: Page): Promise<string | null> => page.evaluate(() => sessionStorage.getItem("lares:tab-face"));
/** Control Panel, Info, Face: type a pet name and press the button; the page loads again once. */
const foundByForm = async (page: Page, name: string): Promise<void> => {
  say(`-- founding ${name}`);
  await page.waitForFunction(() => { const { $tw, lares } = window as unknown as Tw; return lares.here === "herm" || $tw.lares.wikis?.get("herm")?.status === "open"; }, undefined, { timeout: LIMIT });
  await story(page, "$:/ControlPanel");
  const panel = page.locator('.tc-tiddler-frame[data-tiddler-title="$:/ControlPanel"]');
  await panel.locator(".tc-tab-buttons button", { hasText: /^Info$/ }).first().click();
  await panel.locator(".tc-tab-buttons button", { hasText: /^Face$/ }).first().click();
  await panel.locator('input[placeholder="a pet name"]').click(); await page.keyboard.type(name);
  await Promise.all([page.waitForEvent("load"), panel.locator("button", { hasText: "Make a face with this name" }).click()]);
  await stood(page); say(`-- founded ${name}`);
};
/** Press a face's line at the console door; the page that pressed loads again under it. */
const choose = async (page: Page, ordinal: number): Promise<void> => {
  const load = page.waitForEvent("load");
  await verb(page, "vessel", "choose", `h${ordinal}`).catch((err: unknown) => { if (!/context was destroyed|navigation/.test(String(err))) throw err; });
  await load; await stood(page);
};

beforeAll(async () => {
  const house = await standPreview();
  preview = house.child; baseUrl = house.baseUrl;
  browser = await chromium.launch({ headless: true });
  context = reportsWaits(await browser.newContext({ viewport: { width: 1300, height: 900 } }));
  await armTestCustody(context, "two-faces");
  // Each page keeps the kinds of word its vessel says to it; a heartbeat and the wait board speak to every tab.
  await context.addInitScript(() => {
    const at = window as unknown as Tw; at.heard = [];
    const kinds = ["ended", "status", "home", "phase", "ask", "port:refused", "port-msg"];
    for (const road of [MessagePort, Worker]) {
      const add = road.prototype.addEventListener;
      road.prototype.addEventListener = function (this: MessagePort & Worker, kind: string, hear: any, opts?: any) {
        if (kind === "message") add.call(this, kind, (e: any) => { if (kinds.includes(e.data?.t)) at.heard!.push(e.data.t); });
        return add.call(this, kind, hear, opts);
      } as never;
    }
  });
  context.on("page", (p) => { say(`-- a page opens ${p.url()}`); p.on("console", (m) => { if (p !== one && p !== two) say(`[window] ${m.text().slice(0, 300)}`); }); p.on("pageerror", (e) => say(`[error] ${String(e).slice(0, 300)}`)); });
  one = await open();
  if (process.env["LAR_WALK_SAYS"]) watch = setInterval(() => { for (const [name, page] of context.pages().map((p, i) => [`${i}`, p] as const)) void page.screenshot({ path: `${process.env["LAR_WALK_SAYS"]}.${name}.png`, timeout: LIMIT }).catch(() => undefined); }, 15_000);
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); clearInterval(watch); });
let watch: ReturnType<typeof setInterval> | undefined;

let gecko = "", newt = "";

test("W1 two tabs stand under two faces, and each writes in its own daemon wiki", async () => {
  await one.goto(baseUrl); await stood(one);
  await foundByForm(one, "gecko");
  gecko = (await verb(one, "vessel", "read")).faces.worn;
  await foundByForm(one, "newt");
  newt = (await worn(one))!;
  assert.notEqual(newt, gecko);
  // One tab goes back to gecko; a second tab wears newt beside it.
  await one.evaluate((face) => sessionStorage.setItem("lares:tab-face", face), gecko); await one.reload(); await stood(one);
  two = await open();
  await two.goto(baseUrl); await stood(two);
  assert.ok((await two.evaluate(() => (window as unknown as Tw).heard!)).length > 0, "CONTROL: the page hears its vessel");
  if ((await worn(two)) !== newt) { await two.evaluate((face) => sessionStorage.setItem("lares:tab-face", face), newt); await two.reload(); await stood(two); }
  assert.deepEqual([await worn(one), await worn(two)], [gecko, newt]);
  assert.deepEqual([await one.evaluate(() => (window as unknown as Tw).lares.here), await two.evaluate(() => (window as unknown as Tw).lares.here)], ["daemon", "daemon"]);
  await write(one, "Gecko's own", "a gecko wrote this"); await write(two, "Newt's own", "a newt wrote this");
  assert.deepEqual([await words(one, "Gecko's own"), await words(one, "Newt's own")], ["a gecko wrote this", null]);
  assert.deepEqual([await words(two, "Gecko's own"), await words(two, "Newt's own")], [null, "a newt wrote this"]);
  assert.deepEqual([await alerts(one), await alerts(two)], [[], []]);
});

/** Press the draft's own save, and read what rests. */
const saveDraft = async (page: Page, title: string): Promise<string | null> => {
  await page.locator('.tc-tiddler-edit-frame button[class*="Buttons%2Fsave"]').first().click();
  await page.waitForFunction((t) => (window as unknown as Tw).$tw.wiki.tiddlerExists(t), title, { timeout: LIMIT }); await quiet(page);
  return words(page, title);
};
const draft = async (page: Page, title: string, text: string): Promise<void> => {
  await page.evaluate(([t, x]) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: `Draft of '${t}'`, "draft.of": t, "draft.title": t, text: x })); }, [title, text] as const);
  await story(page, `Draft of '${title}'`); await page.locator(".tc-tiddler-edit-frame").first().waitFor(); await quiet(page);
};
const ordinalOf = async (page: Page, face: string): Promise<number> => (await verb(page, "vessel", "read")).faces.named.indexOf(face);

test("W2 the tab that hosts the vessel changes face; the other loads nothing, keeps its draft and saves it", async () => {
  await draft(two, "Half a thought", "still typing");
  const before = loads.get(two)!;
  await choose(one, await ordinalOf(one, newt));
  assert.equal(await worn(one), newt);
  assert.deepEqual([await words(one, "Newt's own"), await words(one, "Gecko's own")], ["a newt wrote this", null]);
  assert.equal(loads.get(two), before, "the other tab loads nothing");
  assert.equal(await words(two, "Draft of 'Half a thought'"), "still typing");
  assert.equal(await saveDraft(two, "Half a thought"), "still typing");
  assert.deepEqual([await alerts(one), await alerts(two)], [[], []]);
});

test("W3 a tab beside the host changes face; the host's tab loads nothing, hears nothing, keeps its draft and saves it", async () => {
  await draft(two, "A second thought", "typing on");
  const before = loads.get(two)!, to = await ordinalOf(one, gecko);
  await two.evaluate(() => { (window as unknown as Tw).heard = []; });
  await choose(one, to);
  assert.equal(await worn(one), gecko);
  assert.equal(await words(one, "Gecko's own"), "a gecko wrote this");
  assert.equal(loads.get(two), before, "the quiet tab loads nothing");
  assert.deepEqual(await two.evaluate(() => (window as unknown as Tw).heard), [], "the quiet tab hears nothing");
  assert.equal(await saveDraft(two, "A second thought"), "typing on");
  assert.deepEqual([await alerts(one), await alerts(two)], [[], []]);
});

test("W4 every face's words rest across a load of both tabs", async () => {
  await Promise.all([one.reload(), two.reload()]); await stood(one); await stood(two);
  assert.deepEqual([await words(one, "Gecko's own"), await words(one, "Half a thought"), await words(one, "A second thought")], ["a gecko wrote this", null, null]);
  assert.deepEqual([await words(two, "Newt's own"), await words(two, "Half a thought"), await words(two, "A second thought"), await words(two, "Gecko's own")], ["a newt wrote this", "still typing", "typing on", null]);
});

test("W5 a face made in one tab closes no other tab's wiki: a later save there stands after a reload", async () => {
  const before = loads.get(two)!;
  await two.evaluate(() => { (window as unknown as Tw).heard = []; });
  await foundByForm(one, "skink");
  const skink = await worn(one);
  assert.ok(skink !== null && skink !== gecko && skink !== newt, "the asking tab wears the face it made");
  assert.equal(loads.get(two), before, "the other tab loads nothing");
  assert.equal(await worn(two), newt);
  assert.ok(!(await two.evaluate(() => (window as unknown as Tw).heard!)).includes("ended"), "the other tab's wiki stays open");
  await write(two, "After skink", "a newt went on writing"); await write(one, "Skink's own", "a skink wrote this");
  assert.deepEqual([await alerts(one), await alerts(two)], [[], []]);
  await Promise.all([one.reload(), two.reload()]); await stood(one); await stood(two);
  assert.deepEqual([await words(two, "After skink"), await words(two, "Newt's own"), await words(two, "Skink's own")], ["a newt went on writing", "a newt wrote this", null]);
  assert.deepEqual([await words(one, "Skink's own"), await words(one, "After skink"), await words(one, "Newt's own")], ["a skink wrote this", null, null]);
});

test("W6 a face answers by its address while a tab wears it, and locks as that tab closes", async () => {
  const asks = async (request: string): Promise<{ band: string; text: string }> => {
    const at = `$:/temp/walk/${request}`;
    await one.evaluate(([result, id]) => (window as unknown as Tw).$tw.rootWidget.invokeActionString(`<$action-call $word="get" title="newt:lar:///#After%20skink" $result="${result}" $request="${id}"/>`), [at, request] as const);
    await one.waitForFunction((t) => { const band = (window as unknown as Tw).$tw.wiki.getTiddler(t)?.fields.band; return band !== undefined && band !== "owed"; }, at, { timeout: LIMIT });
    return one.evaluate((t) => { const { band, text } = (window as unknown as Tw).$tw.wiki.getTiddler(t).fields; return { band, text }; }, at);
  };
  assert.equal((await asks("open")).band, "answered");
  await two.close();
  const shut = await asks("shut");
  assert.equal(shut.band, "void");
  assert.match(shut.text, /newt, which stands locked/);
});
