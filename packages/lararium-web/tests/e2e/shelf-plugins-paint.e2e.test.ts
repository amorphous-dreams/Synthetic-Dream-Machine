/**
 * e2e/shelf-plugins-paint — A REAL WORKER ISLAND STANDS WITH EVERY SHELF PLUGIN THE BAKED FLOOR CARRIES, AND THE PAGE PAINTS
 * (lar:///ha.ka.ba/kina/a-page-widget-sinks-a-worker-island).
 *
 * The gap this closes: once every wiki took the shelf six, a browser island rendered a page widget into its worker's fake
 * document and never reached ea; a fresh Chromium profile sat on the splash. The node suites only resolved the boot set. Here
 * the built page boots in a real Chromium, on a fresh origin, over the baked floor the preview serves, with real Workers.
 *
 *   S1 — the baked seed names each pinned shelf plugin as a recipe plugin (the walk reads the seed the page reads; a floor
 *        that carried none would prove nothing, and this refuses by name).
 *   S2 — the page says `painted`: `window.lares.painted` answers `{ painted: true }`, never `{ fault }`. The page's engine
 *        takes its boot set from the herm island's handoff, so a paint means that island reached ea.
 *   S3 — the page's engine holds every pinned shelf plugin, and the phases tiddler carries a `painted` mark and no `fault`.
 *   S4 — no console line names an island fault, the daemon island's included.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { chromium } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { LIMIT, reportsWaits, standingWaits } from "./walk-waits.js";

const root = resolve(import.meta.dirname, "../../../..");
const pins = JSON.parse(readFileSync(resolve(root, "packages/lararium-node/scripts/shelf-plugin-pins.json"), "utf8")) as ReadonlyArray<{ id: string; sha256: string }>;

let baseUrl = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

type Outcome = { painted?: true; fault?: { wiki: string; error: string } };
type PageHouse = {
  lares: { painted: Promise<Outcome> };
  $tw: { wiki: { filterTiddlers(filter: string): string[]; getTiddlerText(title: string): string | null } };
};

test("S1-S4: over the baked floor with every shelf plugin, the islands stand in real Workers and the page paints", async () => {
  // S1: the seed the page reads names each pinned plugin, by the pin's own sha256.
  const seed = await (await fetch(`${baseUrl}/genesis/seed.json`)).json() as { blobs?: Record<string, { sha256?: string; kind?: string }> };
  assert.equal(pins.length, 6, "the pins name the shelf six");
  for (const pin of pins) {
    assert.equal(seed.blobs?.[pin.id]?.sha256, pin.sha256, `the baked seed carries ${pin.id} by its pinned hash`);
    assert.equal(seed.blobs?.[pin.id]?.kind, "recipe-plugin", `${pin.id} rides as a recipe plugin`);
  }

  const context = reportsWaits(await browser.newContext());
  await armTestCustody(context, "shelf-plugins-paint");
  const page = await context.newPage();
  const said: string[] = [];
  page.on("console", (m) => { said.push(`${m.type()} ${m.text()}`.slice(0, 300)); });
  page.on("pageerror", (e) => { said.push(`pageerror ${e.message}`); });
  try {
    await page.goto(baseUrl);
    // S2: the page's own word. A fault answers at once with its wiki and line, so a sunk island never waits out the limit.
    await page.waitForFunction(() => (window as unknown as Partial<PageHouse>).lares?.painted !== undefined, undefined, { timeout: LIMIT });
    const outcome = await Promise.race([
      page.evaluate(() => (window as unknown as PageHouse).lares.painted),
      page.waitForTimeout(LIMIT).then(async (): Promise<Outcome> => ({ fault: { wiki: "this walk", error: `still waiting on the page to say painted or fault; the splash stays\n${await standingWaits(page)}` } })),
    ]);
    assert.deepEqual(outcome, { painted: true }, `the page painted${outcome.fault ? `; it said: fault ${outcome.fault.wiki}: ${outcome.fault.error}` : ""}`);
    assert.ok(await page.locator(".tc-story-river .tc-tiddler-frame").count() > 0, "the story river holds a tiddler frame");

    // S3: the page's engine holds the six, and its phases carry the paint and no fault.
    const read = await page.evaluate(() => {
      const wiki = (window as unknown as PageHouse).$tw.wiki;
      return { plugins: wiki.filterTiddlers("[plugin-type[plugin]]"), phases: JSON.parse(wiki.getTiddlerText("$:/temp/lares/vessel/phases") ?? "[]") as Array<{ p: string }> };
    });
    for (const pin of pins) assert.ok(read.plugins.includes(pin.id), `the page's engine holds ${pin.id}; it holds: ${read.plugins.join(", ")}`);
    assert.ok(read.phases.some((phase) => phase.p === "painted"), "the phases carry the paint");
    assert.deepEqual(read.phases.filter((phase) => phase.p === "fault"), [], "the phases carry no fault");

    // S4: no island said a fault, the daemon's included.
    assert.deepEqual(said.filter((line) => /island fault for|manifest handler threw|does not stand yet/.test(line)), [], "no island faulted");
  } catch (error) {
    console.error(said.slice(-40).join("\n"));
    throw error;
  } finally { await context.close(); }
});
