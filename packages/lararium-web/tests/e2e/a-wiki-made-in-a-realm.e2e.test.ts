/**
 * e2e/a-wiki-made-in-a-realm — a person makes a wiki from the page, and says which realm it stands in: a real Chromium on a
 * scratch profile, the buttons pressed by hand.
 *
 *   1  a fresh face sees one button, a new realm of the word it typed; the press lists the wiki and its realm
 *   2  the next wiki offers that realm by its word, and stands in it
 *   3  a word a wiki already wears offers no button and says so, and a reload keeps both wikis in their realm
 */
import { execFileSync, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { chromium, type Page } from "playwright";
import { standPreview, vite } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { motionsRest } from "./walk-waits.js";

const root = resolve(import.meta.dirname, "../../../.."), SHOTS = process.env["LAR_FACED_SHOTS"];
type Tw = { $tw: any; lares: any };
// clockless: H — every wait below rests on the page's own word; Playwright demands a number, and zero names no limit.
const FOREVER = { timeout: 0 };
let baseUrl = "", walkOut = "", preview: ChildProcess | undefined, browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  walkOut = mkdtempSync(resolve(tmpdir(), "lar-realm-walk-"));
  execFileSync(process.execPath, [vite, "build", "--outDir", walkOut, "--emptyOutDir"], { cwd: resolve(root, "packages/lararium-web"), stdio: "ignore" });
  ({ child: preview, baseUrl } = await standPreview(walkOut));
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); if (walkOut) rmSync(walkOut, { recursive: true, force: true }); });

/** What the page says of the wikis and realms: each button's words, each listed wiki, and the realm each wiki's own page wears. */
const reads = (page: Page) => page.evaluate(() => {
  const { $tw } = window as unknown as Tw, words = (css: string) => [...document.querySelectorAll(css)].map((at) => (at.textContent ?? "").replace(/\s+/g, " ").trim());
  const called = (title: string) => String($tw.wiki.getTiddler(title)?.fields.caption ?? title), book = $tw.wiki.filterTiddlers("[prefix[$:/lares/names/]field:names[wiki]]") as string[];
  return { offers: words(".lares-wiki-new-btn"), wikis: words(".lares-switch-btn"), why: words(".lares-wiki-new-why"), refused: words(".lares-switcher-refused"),
    standsIn: Object.fromEntries(book.map((title) => [called(title), ($tw.wiki.getTiddler(title).fields.tags ?? []).map(called)])) as Record<string, string[]>,
    realms: ($tw.wiki.filterTiddlers("[prefix[$:/lares/names/]field:names[realm]]") as string[]).map(called) };
});

test("a wiki made from the page stands in the realm its maker pressed, and a reload keeps it there", async () => {
  const context = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  await armTestCustody(context, "a-wiki-made-in-a-realm");
  const page = await context.newPage(), faults: string[] = [];
  page.on("pageerror", (fault) => faults.push(fault.message));
  const stood = () => page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, FOREVER)
    .then(() => page.evaluate(() => (window as unknown as Tw).lares.painted));
  const shot = async (name: string) => { if (SHOTS) { await motionsRest(page); await page.screenshot({ path: `${SHOTS}/realm-${name}.png` }); } };
  const daemon = async () => { await page.locator('[data-lares-summon="daemon"]').first().click(FOREVER); await page.locator(".lares-wiki-new input").waitFor(FOREVER); };
  const types = async (word: string) => { await page.locator(".lares-wiki-new input").fill(word, FOREVER); };
  const listed = (word: string) => page.waitForFunction((w) => [...document.querySelectorAll(".lares-switch-btn")].some((at) => (at.textContent ?? "").includes(w)) || document.querySelector(".lares-switcher-refused") !== null, word, FOREVER);

  await page.goto(baseUrl); await stood();
  await Promise.all([page.waitForEvent("load"), page.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko"))]);
  await stood(); await daemon(); await shot("1-empty");

  await types("garden"); await page.locator(".lares-wiki-new-btn").first().waitFor(FOREVER); await shot("2-typed");
  const first = await reads(page);
  expect(first.offers, "a fresh face owns no realm, so one button offers a new one").toEqual(["in a new realm, garden"]);
  await page.locator("[data-lares-new-realm]").click(FOREVER); await listed("garden"); await shot("3-garden");
  const garden = await reads(page);
  expect(garden.refused).toEqual([]);
  expect(garden.realms).toEqual(["garden"]);
  expect(garden.wikis, "the list says the word, never the id").toContain("garden");
  expect(garden.standsIn, "a realm's page answers for its own home wiki").toEqual({});
  expect(garden.offers, "the word stands now, so nothing offers it").toEqual([]);

  await types("seeds"); await page.locator("[data-lares-in-realm]").first().waitFor(FOREVER); await shot("4-two-offers");
  expect((await reads(page)).offers).toEqual(["in garden", "in a new realm, seeds"]);
  await page.locator("[data-lares-in-realm]").first().click(FOREVER); await listed("seeds"); await shot("5-seeds");
  const seeds = await reads(page);
  expect(seeds.standsIn).toEqual({ seeds: ["garden"] });
  expect(seeds.wikis).toEqual(expect.arrayContaining(["garden", "seeds"]));
  expect(seeds.realms, "no second realm came").toEqual(["garden"]);

  await types("garden"); await page.locator(".lares-wiki-new-why").waitFor(FOREVER); await shot("6-taken");
  const taken = await reads(page);
  expect(taken.offers).toEqual([]);
  expect(taken.why.join(" ")).toContain("stands already");

  await page.waitForFunction(() => (window as unknown as Tw).lares.page.unkept().length === 0, undefined, FOREVER);
  await page.reload(); await stood(); await daemon(); await listed("seeds"); await shot("7-reloaded");
  const after = await reads(page);
  expect(after.standsIn).toEqual({ seeds: ["garden"] });
  expect(after.wikis).toEqual(expect.arrayContaining(["garden", "seeds"]));
  expect(after.realms).toEqual(["garden"]);
  expect(faults).toEqual([]);
  await context.close();
});
