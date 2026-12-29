/**
 * e2e/a-safe-boot-keeps-the-heads — `#:safe` ON THE SERVED PAGE, walked in a real Chromium on a scratch profile. A person covers a shipped page
 * with their own words, which leaves the page drawing those words alone; safe mode sets the cover aside in the tab and writes nothing.
 *
 * Two pins: the working and personal documents' heads read equal before the safe load and after it paints (each read through the page's
 * own door, `get`, whose answer names the heads of the layer that holds the record; the door spells no `put`); and a plain reload brings the cover back.
 */
import assert from "node:assert/strict";
import { type ChildProcess, execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Page } from "playwright";
import { standPreview, vite } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

const root = resolve(import.meta.dirname, "../../../..");
const SHOTS = process.env["LAR_FORK_SHOTS"], SAID = process.env["LAR_FORK_CONSOLE"];
type Tw = { $tw: any; lares: any };

let baseUrl = "", walkOut = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;
let context: BrowserContext, one: Page;
const said: string[] = [];

const hear = (page: Page): void => {
  page.on("console", (message) => said.push(`${message.type()}: ${message.text().slice(0, 600)}`));
  page.on("pageerror", (error) => said.push(`PAGEERROR ${error.message.slice(0, 600)}`));
  page.on("dialog", (dialog) => { said.push(`dialog: ${dialog.message()}`); void dialog.accept(); });
};
const stood = async (page: Page): Promise<void> => {
  await page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: LIMIT });
  await page.evaluate(() => (window as unknown as Tw).lares.painted);
};
/** Every write of the page rests at the vessel: its own unsaved mark reads empty, asked after TiddlyWiki told its listeners. */
const rested = (page: Page): Promise<unknown> => page.evaluate(() => new Promise<void>((told) => { setTimeout(told, 0); }))
  .then(() => page.waitForFunction(() => (window as unknown as Tw).lares.page.unkept().length === 0, undefined, { timeout: LIMIT }));
const textOf = (page: Page, title: string): Promise<string | null> =>
  page.evaluate((t) => { const { $tw } = window as unknown as Tw; return $tw.wiki.tiddlerExists(t) || $tw.wiki.isShadowTiddler(t) ? String($tw.wiki.getTiddlerText(t)) : null; }, title);
const write = async (page: Page, fields: Record<string, string>): Promise<void> => {
  await page.evaluate((f) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler($tw.wiki.getTiddler(f["title"]) ?? {}, f, $tw.wiki.getModificationFields())); }, fields);
  await rested(page);
};
const show = (page: Page, title: string): Promise<void> => page.evaluate((t) => { const { $tw } = window as unknown as Tw;
  $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: $tw.utils.stringifyList([t]) })); }, title);
const frameOf = (page: Page, title: string) => page.locator(`.tc-tiddler-frame[data-tiddler-title="${title}"]`);
const shot = async (page: Page, name: string): Promise<void> => {
  if (!SHOTS) return;
  await page.waitForFunction(() => document.getAnimations().every((motion) => motion.playState !== "running"), undefined, { timeout: 5000 }).catch(() => { /* a motion that never rests draws as it stands */ });
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const step = (name: string, walk: () => Promise<void>): void => {
  test(name, async () => {
    try { await walk(); }
    catch (error) { await shot(one, `FAILED-${name.slice(0, 2)}`).catch(() => {}); throw error; }
    finally { if (SAID) writeFileSync(SAID, said.join("\n")); }
  });
};

const COVER = "$:/core/ui/PageTemplate", WORDS = "a page a person wrote over the shipped one";
/** The heads of the document that holds `title`, as the page's own door answers them. */
const heads = (page: Page, title: string): Promise<string> => page.evaluate(async (t) => {
  const answer = await (window as unknown as Tw).$tw.lares.call("get", { title: t });
  return `${answer.tiddler?.bag} ${answer.tiddler?.base}`;
}, title);
const both = async (page: Page): Promise<string[]> => [await heads(page, pins[0]!), await heads(page, pins[1]!)];
const pins = ["Pin Working", ""];
let before: string[] = [];
beforeAll(async () => {
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  walkOut = mkdtempSync(resolve(tmpdir(), "lar-fork-walk-"));
  execFileSync(process.execPath, [vite, "build", "--outDir", resolve(walkOut, "page"), "--emptyOutDir"], { cwd: resolve(root, "packages/lararium-web"), stdio: "ignore" });
  const stand = await standPreview(resolve(walkOut, "page"));
  preview = stand.child; baseUrl = stand.baseUrl;
  browser = await chromium.launch({ headless: true });
  context = reportsWaits(await browser.newContext({ viewport: { width: 1400, height: 1000 } }));
  await armTestCustody(context, "a-safe-boot-keeps-the-heads");
  one = await context.newPage(); hear(one);
  await one.goto(baseUrl);
  await stood(one);
  await Promise.all([one.waitForEvent("load", { timeout: LIMIT }), one.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko"))]);
  await stood(one);
});
afterAll(async () => {
  if (SAID) writeFileSync(SAID, said.join("\n"));
  await context?.close(); await browser?.close(); preview?.kill("SIGTERM");
  if (walkOut) rmSync(walkOut, { recursive: true, force: true });
});

step("s1: a person covers the page, and both documents' heads read", async () => {
  await write(one, { title: "Pin Working", text: "held in working" });
  // The page's door spells no `put`, so the personal pin is a record the founding already rests in the personal layer.
  const personal = await one.evaluate(() => {
    const { $tw } = window as unknown as Tw;
    return ($tw.wiki.filterTiddlers("[all[tiddlers]] :filter[lar.bag[]regexp[/personal$]]") as string[]).sort();
  });
  said.push(`walk: the personal layer holds ${JSON.stringify(personal.slice(0, 12))}`);
  assert.ok(personal.length > 0, "a record rests in the personal layer");
  pins[1] = personal[0]!;
  await write(one, { title: COVER, text: WORDS });
  await one.locator("body", { hasText: WORDS }).waitFor({ state: "visible", timeout: LIMIT });
  assert.equal(await one.locator(".tc-story-river").count(), 0, "the cover stands for the whole page");
  await shot(one, "s1-the-cover");
  // The reading stands once the page's stack spells `get`; the walk says what it holds where it never does.
  let spelled = false;
  for (let asked = 0; asked < 45 && !spelled; asked++) {
    spelled = await one.evaluate(() => (window as unknown as Tw).$tw.lares.call("get", { title: "Pin Working" }).then(() => true, () => false));
    if (!spelled) await one.waitForTimeout(2000);
  }
  if (!spelled) said.push(`walk: no get after 90 s; [reads carrier held, engine carriers, lares carriers] ${JSON.stringify(await one.evaluate(() => { const { $tw } = window as unknown as Tw; return [$tw.wiki.getTiddler("lar:///engine.record.reads") !== undefined, $tw.wiki.filterTiddlers("[all[tiddlers+shadows]prefix[lar:///engine.]]").length, $tw.wiki.filterTiddlers("[all[tiddlers+shadows]prefix[lar:///ha.ka.ba/lares/]]").length]; }))}`);
  before = await both(one);
  said.push(`walk: heads before ${JSON.stringify(before)}`);
  assert.match(before[0]!, /working heads:/);
  assert.match(before[1]!, /personal heads:/);
});

step("s2: safe mode paints the story with the cover set aside, and neither document moved", async () => {
  await one.evaluate(() => { location.hash = "#:safe"; });
  await one.reload();
  await stood(one);
  await rested(one);
  assert.equal(await textOf(one, `SAFE: ${COVER}`), WORDS, "the cover stands aside in the tab");
  await shot(one, "s2-safe-mode");
  const after = await both(one);
  said.push(`walk: heads in safe mode ${JSON.stringify(after)}`);
  assert.deepEqual(after, before);
});

step("s3: a plain reload brings the cover back", async () => {
  await one.goto(baseUrl);
  await one.reload();
  await one.waitForFunction((words) => (window as unknown as Tw).lares?.page !== undefined && document.body.innerText.includes(words), WORDS, { timeout: LIMIT });
  assert.equal(await textOf(one, COVER), WORDS);
  assert.equal(await textOf(one, `SAFE: ${COVER}`), null);
  await shot(one, "s3-the-cover-again");
  const after = await both(one);
  said.push(`walk: heads after the plain reload ${JSON.stringify(after)}`);
  assert.deepEqual(after, before);
});
