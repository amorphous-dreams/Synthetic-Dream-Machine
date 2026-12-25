/**
 * e2e/faced-page — A PERSON FOUNDS A FACE THROUGH THE PAGE, walked in a real Chromium on a scratch profile.
 *
 *   F1  the founding boot's ask stands where a person can press it: the splash covers the whole page while the wiki boots, and
 *       the ask's button answers a press all the same. The page stands again with the face made.
 *   F2  the herm window answers as the plugin's shadow alone, and a tiddler a person adds rests across a reload.
 *
 * WHAT THIS WALK LEAVES UNASSERTED: which wiki the faced page stands in. The vessel answers the page's own ask (`herm`) as its
 * active wiki with a face worn too, so `$:/temp/lares/wikis` reads `here: herm` after a founding.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";

let baseUrl = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

type Tw = { $tw: any; lares: any };
const NOTE = "A note typed on the faced page", WINDOW = "lar:///ha.ka.ba/lararium/tw5/ui/glass/herm-window";

test("F1 · F2 a founding's ask answers a press above the splash; the faced page keeps a typed tiddler across a reload", async () => {
  const context = await browser.newContext();
  await armTestCustody(context, "faced-page");
  const page = await context.newPage();
  // The test door presses the ask's button as a person would; a press the splash swallows surfaces here as a page error.
  const faulted = new Promise<never>((_, reject) => page.on("pageerror", reject));
  faulted.catch(() => { /* read by the races below */ });
  // clockless: H — each wait rests on the page's own word; Playwright demands a number, and zero names no limit.
  const stood = (): Promise<unknown> => Promise.race([faulted, page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: 0 })
    .then(() => page.evaluate(() => (window as unknown as Tw).lares.painted))]);
  await page.goto(baseUrl);
  await stood();
  const asked = new Set<string>();
  context.on("page", (rite) => asked.add(new URL(rite.url()).pathname));
  await Promise.all([page.waitForEvent("load"), page.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko"))]);
  await stood();
  assert.deepEqual([...asked], ["/ceremony.html"], "the founding asked through the ceremony document, and each press reached its button");
  const shadow = await page.evaluate((title) => { const { $tw } = window as unknown as Tw; return { shadow: $tw.wiki.isShadowTiddler(title), own: $tw.wiki.tiddlerExists(title) }; }, WINDOW);
  assert.deepEqual(shadow, { shadow: true, own: false }, "the herm window answers as the plugin's shadow alone");
  await page.evaluate((title) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title, text: "kept" }, $tw.wiki.getCreationFields(), $tw.wiki.getModificationFields())); }, NOTE);
  await page.waitForFunction(() => (window as unknown as Tw).lares.page.adaptor.quiescent(), undefined, { timeout: 0 });
  await page.reload();
  await stood();
  assert.equal(await page.evaluate((title) => (window as unknown as Tw).$tw.wiki.getTiddlerText(title), NOTE), "kept", "the typed tiddler rests across a reload");
  await context.close();
});
