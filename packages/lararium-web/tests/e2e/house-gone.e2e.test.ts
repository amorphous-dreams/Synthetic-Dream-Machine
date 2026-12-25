/**
 * e2e/house-gone — A PAGE THAT VISITED ONCE STARTS, READS AND WRITES WITH ITS HOUSE GONE
 * (lar:///ha.ka.ba/lares/api/pono/local-first; lar:///ha.ka.ba/kina/a-page-cannot-start-without-the-house-that-served-it).
 *
 * The house here stands as the preview that serves the built page. It leaves by a kill, so each later request to that origin
 * finds no listener. One real Chromium, one fresh origin.
 *
 *   CONTROL — the house standing: the page paints, a tiddler lands, the browser keeps the whole visit, and no house alert shows
 *   G1 — the house gone, a reload paints: the broker answers the document from the kept visit, and the splash leaves
 *   G2 — the tiddler written before stands
 *   G3 — one calm alert on the core's rail says the house does not answer and the page stands on what this device holds
 *   G4 — a second tiddler lands with the house gone, and one more reload shows both
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import { afterAll, beforeAll, test } from "vitest";
import { chromium } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";

let baseUrl = "";
const WAIT = Number(process.env["LAR_PAGE_WAIT"] ?? 240_000);
let house: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  const stood = await standPreview();
  house = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
}, 60_000);
afterAll(async () => { await browser?.close(); house?.kill("SIGTERM"); });

type Note = { readonly tone: "info" | "warn"; readonly text: string };
type PageHouse = {
  lares: { page?: { adaptor: { quiescent(): boolean } }; boot: { state(): { notes: { "kept-visit"?: Note }; houseSilent: string | null; phases: string[]; ended: unknown } } };
  $tw: { wiki: { addTiddler(fields: Record<string, string>): void; getTiddlerText(title: string): string | null; tiddlerExists(title: string): boolean; filterTiddlers(filter: string): string[] } };
};
type Walked = Awaited<ReturnType<Awaited<ReturnType<typeof browser.newContext>>["newPage"]>>;

const HOUSE_ALERT = "$:/temp/lares/alert/page/house";

/** The stock story painted and the port adaptor seated. */
const stands = (page: Walked): Promise<unknown> =>
  page.waitForFunction(() => document.querySelector(".tc-story-river .tc-tiddler-frame") !== null && (window as unknown as PageHouse).lares.page !== undefined, undefined, { timeout: WAIT });
const write = (page: Walked, title: string, text: string): Promise<void> =>
  page.evaluate(([t, x]) => { (window as unknown as PageHouse).$tw.wiki.addTiddler({ title: t!, text: x! }); }, [title, text]);
/** The page's writes all landed at the vessel: nothing pends and nothing waits its turn. */
const landed = (page: Walked, what: string): Promise<unknown> =>
  page.waitForFunction(() => (window as unknown as PageHouse).lares.page!.adaptor.quiescent(), undefined, { timeout: 60_000 })
    .catch(() => { throw new Error(`${what}: the write never landed at the vessel (the adaptor still holds it)`); });
const textOf = (page: Walked, title: string): Promise<string | null> =>
  page.evaluate((t) => { const wiki = (window as unknown as PageHouse).$tw.wiki; return wiki.tiddlerExists(t) ? wiki.getTiddlerText(t) : null; }, title);
const houseAlert = (page: Walked): Promise<string | null> =>
  page.evaluate((title) => {
    const wiki = (window as unknown as PageHouse).$tw.wiki;
    return wiki.filterTiddlers("[all[tiddlers]tag[$:/tags/Alert]]").includes(title) ? wiki.getTiddlerText(title) : null;
  }, HOUSE_ALERT);

test("G1-G4: the house gone, a reload paints, the earlier tiddler stands, one alert says so, and a second tiddler lands", { timeout: 900_000 }, async () => {
  const context = await browser.newContext();
  await armTestCustody(context, "house-gone");
  const page = await context.newPage();
  const said: string[] = [];
  page.on("console", (m) => { said.push(`${m.type()} ${m.text()}`.slice(0, 260)); });
  page.on("pageerror", (e) => { said.push(`pageerror ${e.message}`); });
  let leg = "arrival";
  // Each answer for the page's own document, by the leg it came in and whether the broker gave it.
  const documents: Array<{ leg: string; kept: boolean }> = [];
  page.on("response", (response) => {
    if (response.request().isNavigationRequest() && new URL(response.url()).pathname === "/") documents.push({ leg, kept: response.fromServiceWorker() });
  });
  try {
    await page.goto(baseUrl);
    await stands(page);

    leg = "CONTROL";
    await write(page, "Before Dark", "written while the house stood");
    await landed(page, "CONTROL");
    // The visit rests whole before the house leaves: the boot's own note says so, or names why it kept none.
    await page.waitForFunction(() => (window as unknown as PageHouse).lares.boot.state().notes["kept-visit"] !== undefined, undefined, { timeout: WAIT });
    const kept = await page.evaluate(() => (window as unknown as PageHouse).lares.boot.state().notes["kept-visit"]!);
    assert.equal(kept.tone, "info", `the browser keeps the whole visit (${kept.text})`);
    assert.equal(await houseAlert(page), null, "CONTROL: the house standing, no house alert shows");
    assert.equal(await page.evaluate(() => (window as unknown as PageHouse).lares.boot.state().houseSilent), null, "CONTROL: the boot reads the house as answering");
    await page.waitForTimeout(2_000);   // the save rests

    leg = "G1";
    house!.kill("SIGTERM");
    await once(house!, "exit");
    await page.reload();
    await stands(page);
    assert.ok(documents.some((d) => d.leg === "G1" && d.kept), `G1: the broker answers the document from the kept visit (${JSON.stringify(documents)})`);
    assert.equal(await page.evaluate(() => document.querySelectorAll(".tc-remove-when-wiki-loaded").length), 0, "G1: the splash left");

    leg = "G2";
    assert.equal(await textOf(page, "Before Dark"), "written while the house stood", "G2: the tiddler written before stands");

    leg = "G3";
    const words = await houseAlert(page);
    assert.ok(words?.includes("The house does not answer.") && words.includes("This page stands on what this device holds."), `G3: the house alert says so (${String(words)})`);
    await page.waitForFunction(() => [...document.querySelectorAll(".tc-alert")].some((alert) => alert.textContent?.includes("The house does not answer.")), undefined, { timeout: 30_000 });
    assert.equal(await page.evaluate(() => [...document.querySelectorAll(".tc-alert")].filter((alert) => alert.textContent?.includes("The house does not answer.")).length), 1, "G3: one alert, no more");

    leg = "G4";
    await write(page, "While Dark", "written with the house gone");
    await landed(page, "G4");
    await page.waitForTimeout(2_000);   // the save rests
    await page.reload();
    await stands(page);
    assert.equal(await textOf(page, "While Dark"), "written with the house gone", "G4: the tiddler written with the house gone stands after one more reload");
    assert.equal(await textOf(page, "Before Dark"), "written while the house stood", "G4: the earlier tiddler stands beside it");
  } catch (error) {
    const state = await page.evaluate(() => {
      const boot = (window as unknown as Partial<PageHouse>).lares?.boot?.state();
      return { phases: boot?.phases, ended: boot?.ended, houseSilent: boot?.houseSilent, kept: boot?.notes["kept-visit"], line: document.querySelector("[data-lar-boot-line]")?.textContent };
    }).catch(() => null);
    throw new Error(`${leg}: ${(error as Error).message}\npage: ${JSON.stringify(state)}\ndocuments: ${JSON.stringify(documents)}\nsaid:\n${said.slice(-40).join("\n")}`);
  } finally { await context.close(); }
});
