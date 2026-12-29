/**
 * e2e/a-copy-hears-its-shipped-page — THE SHIPPED PAGE MOVES UNDER A PERSON'S COPY, walked in a real Chromium on a scratch profile. The preview
 * serves a scratch copy of the genesis; the walk then serves a second cut whose two pages differ, the page offers that canon, the person takes
 * it, and the note above each copy offers its three presses: see what differs, keep yours, use the shipped page.
 *
 * `LAR_GENESIS` names the genesis the page founds on, and `LAR_GENESIS_MOVED` the later cut whose two pages differ.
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

const KEPT = "lar:///ha.ka.ba/lares/ref/RFC-4151", TAKEN = "lar:///ha.ka.ba/lares/ref/RFC-6962", MINE = "my own words over the shipped page", MOVED = "the shipped page says more";
const note = (page: Page, title: string) => frameOf(page, title).locator(".lar-beneath-moved").first();
const press = (page: Page, title: string, words: string) => note(page, title).getByRole("button", { name: words, exact: true }).click({ timeout: LIMIT });
let serving = "";
beforeAll(async () => {
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  walkOut = mkdtempSync(resolve(tmpdir(), "lar-fork-walk-"));
  serving = resolve(walkOut, "genesis");
  assert.ok(process.env["LAR_GENESIS"] && process.env["LAR_GENESIS_MOVED"], "both cuts stand named");
  cpSync(process.env["LAR_GENESIS"]!, serving, { recursive: true });
  process.env["LAR_GENESIS"] = serving;
  execFileSync(process.execPath, [vite, "build", "--outDir", resolve(walkOut, "page"), "--emptyOutDir"], { cwd: resolve(root, "packages/lararium-web"), stdio: "ignore" });
  const stand = await standPreview(resolve(walkOut, "page"));
  preview = stand.child; baseUrl = stand.baseUrl;
  browser = await chromium.launch({ headless: true });
  context = reportsWaits(await browser.newContext({ viewport: { width: 1400, height: 1000 } }));
  await armTestCustody(context, "a-copy-hears-its-shipped-page");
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

step("n1: a person's copy over a shipped page draws no note while the shipped page stands", async () => {
  for (const title of [KEPT, TAKEN]) {
    await one.waitForFunction((t) => (window as unknown as Tw).$tw.wiki.getTiddler(t) !== undefined, title, { timeout: LIMIT });
    await write(one, { title, text: `${await textOf(one, title)}\n\n${MINE}` });
  }
  await show(one, KEPT);
  await frameOf(one, KEPT).waitFor({ state: "visible", timeout: LIMIT });
  assert.equal(await frameOf(one, KEPT).locator(".lar-beneath-moved").count(), 0);
  await shot(one, "n1-a-copy-no-note");
});

step("n2: the served canon moves, the person takes it, and the note stands above the copy", async () => {
  rmSync(serving, { recursive: true, force: true });
  cpSync(process.env["LAR_GENESIS_MOVED"]!, serving, { recursive: true });
  await one.reload();
  await stood(one);
  const alert = one.locator(".tc-alert", { hasText: /canon/i }).first();
  await alert.waitFor({ state: "visible", timeout: LIMIT });
  said.push(`walk: the offer says ${await alert.innerText()}`);
  await shot(one, "n2-the-offer");
  await Promise.all([one.waitForEvent("load", { timeout: LIMIT }), alert.locator("button").last().click({ timeout: LIMIT })]);
  await stood(one);
  await show(one, KEPT);
  await note(one, KEPT).waitFor({ state: "visible", timeout: LIMIT });
  assert.match(await note(one, KEPT).innerText(), /the shipped page changed beneath your copy/);
  assert.match(String(await textOf(one, KEPT)), new RegExp(MINE), "the copy's words stand");
  await shot(one, "n3-the-note");
});

step("n3: see what differs shows the shipped words beside the copy", async () => {
  await press(one, KEPT, "see what differs");
  await note(one, KEPT).locator(".lar-beneath-differs", { hasText: MOVED }).waitFor({ state: "visible", timeout: LIMIT });
  await shot(one, "n4-what-differs");
});

step("n4: keep yours rests the note and leaves the copy", async () => {
  await press(one, KEPT, "keep yours");
  await note(one, KEPT).waitFor({ state: "detached", timeout: LIMIT });
  assert.match(String(await textOf(one, KEPT)), new RegExp(MINE));
  await rested(one);
  await one.reload();
  await stood(one);
  await show(one, KEPT);
  await frameOf(one, KEPT).locator(".tc-tiddler-body").waitFor({ state: "visible", timeout: LIMIT });
  assert.equal(await frameOf(one, KEPT).locator(".lar-beneath-moved").count(), 0, "a reload keeps the note rested");
  await shot(one, "n5-kept");
});

step("n5: use the shipped page lets the copy go and the shipped page shows", async () => {
  await show(one, TAKEN);
  await note(one, TAKEN).waitFor({ state: "visible", timeout: LIMIT });
  await press(one, TAKEN, "use the shipped page");
  await one.waitForFunction(([t, mine, moved]) => { const text = (window as unknown as Tw).$tw.wiki.getTiddlerText(t) ?? ""; return text.includes(moved!) && !text.includes(mine!); }, [TAKEN, MINE, MOVED], { timeout: LIMIT });
  await note(one, TAKEN).waitFor({ state: "detached", timeout: LIMIT });
  await rested(one);
  await shot(one, "n6-the-shipped-page");
});
