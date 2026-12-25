/**
 * e2e/house-gone — A VESSEL THAT BOOTED ONCE STARTS, READS AND WRITES WITH ITS SEEDING PEER GONE
 * (lar:///ha.ka.ba/lares/api/pono/local-first; lar:///ha.ka.ba/kina/a-page-cannot-start-without-the-house-that-served-it).
 *
 * The seeding peer here stands as the preview that serves the built page. It leaves by a kill, so each later request to that
 * origin finds no listener. One real Chromium, one fresh origin. A preview answers no arrival descriptor, so this vessel never
 * dials, and the walk reads the law for a vessel that never dialed: it says nothing of a peer it never met.
 *
 *   CONTROL — the peer standing: the page paints, a tiddler lands, the vessel keeps its own code (a build stands, none waits),
 *             and a reload with the peer still standing already takes its document from the kept build
 *   G1 — the peer gone, a reload paints: the broker answers the document from the kept build, and the splash leaves
 *   G2 — the tiddler written before stands
 *   G3 — the boot reads that no peer served its seed, and raises NO alert, since this vessel never dialed
 *   G4 — a second tiddler lands with the peer gone, and one more reload shows both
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
  lares: { page?: { adaptor: { quiescent(): boolean } }; boot: { state(): { notes: { "kept-build"?: Note }; seed: string | null; peerAway: string | null; build: { standing: string | null; waiting: unknown } | null; phases: string[]; ended: unknown } } };
  $tw: { wiki: { addTiddler(fields: Record<string, string>): void; getTiddlerText(title: string): string | null; tiddlerExists(title: string): boolean; filterTiddlers(filter: string): string[] } };
};
type Walked = Awaited<ReturnType<Awaited<ReturnType<typeof browser.newContext>>["newPage"]>>;

const PEER_ALERT = "$:/temp/lares/alert/page/peer";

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
const peerAlert = (page: Walked): Promise<string | null> =>
  page.evaluate((title) => {
    const wiki = (window as unknown as PageHouse).$tw.wiki;
    return wiki.filterTiddlers("[all[tiddlers]tag[$:/tags/Alert]]").includes(title) ? wiki.getTiddlerText(title) : null;
  }, PEER_ALERT);

test("G1-G4: the seeding peer gone, a reload paints from the kept build, the earlier tiddler stands, no alert shows, and a second tiddler lands", { timeout: 900_000 }, async () => {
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
    // The vessel's own code rests whole before the peer leaves: the boot's own note says so, or names why it kept none.
    await page.waitForFunction(() => (window as unknown as PageHouse).lares.boot.state().notes["kept-build"] !== undefined, undefined, { timeout: WAIT });
    const kept = await page.evaluate(() => (window as unknown as PageHouse).lares.boot.state().notes["kept-build"]!);
    assert.equal(kept.tone, "info", `the vessel keeps its own code (${kept.text})`);
    const build = await page.evaluate(() => (window as unknown as PageHouse).lares.boot.state().build);
    assert.ok(build?.standing && build.waiting === null, `CONTROL: one build stands and none waits (${JSON.stringify(build)})`);
    assert.equal(await page.evaluate(() => (window as unknown as PageHouse).lares.boot.state().seed), "served", "CONTROL: the peer served the seed");
    assert.equal(await peerAlert(page), null, "CONTROL: the peer standing, no alert shows");
    await page.waitForTimeout(2_000);   // the save rests
    // OWN CODE FIRST: the peer still stands, and the reload's document already comes from the kept build.
    await page.reload();
    await stands(page);
    assert.ok(documents.some((d) => d.leg === "CONTROL" && d.kept), `CONTROL: with the peer standing, the document comes from the kept build (${JSON.stringify(documents)})`);
    assert.equal(await textOf(page, "Before Dark"), "written while the house stood", "CONTROL: the tiddler stands after a reload");

    leg = "G1";
    house!.kill("SIGTERM");
    await once(house!, "exit");
    await page.reload();
    await stands(page);
    assert.ok(documents.some((d) => d.leg === "G1" && d.kept), `G1: the broker answers the document from the kept build (${JSON.stringify(documents)})`);
    assert.equal(await page.evaluate(() => document.querySelectorAll(".tc-remove-when-wiki-loaded").length), 0, "G1: the splash left");

    leg = "G2";
    assert.equal(await textOf(page, "Before Dark"), "written while the house stood", "G2: the tiddler written before stands");

    leg = "G3";
    const after = await page.evaluate(() => { const state = (window as unknown as PageHouse).lares.boot.state(); return { seed: state.seed, peerAway: state.peerAway }; });
    assert.ok(after.seed === "kept" || after.seed === "held", `G3: the boot reads that no peer served its seed (${JSON.stringify(after)})`);
    assert.equal(after.peerAway, null, "G3: a vessel that never dialed holds no line about a peer");
    assert.equal(await peerAlert(page), null, "G3: no alert shows");
    assert.equal(await page.evaluate(() => [...document.querySelectorAll(".tc-alert")].filter((alert) => alert.textContent?.includes("does not answer")).length), 0, "G3: the rail shows no such line");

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
      return { phases: boot?.phases, ended: boot?.ended, seed: boot?.seed, peerAway: boot?.peerAway, build: boot?.build, kept: boot?.notes["kept-build"], line: document.querySelector("[data-lar-boot-line]")?.textContent };
    }).catch(() => null);
    throw new Error(`${leg}: ${(error as Error).message}\npage: ${JSON.stringify(state)}\ndocuments: ${JSON.stringify(documents)}\nsaid:\n${said.slice(-40).join("\n")}`);
  } finally { await context.close(); }
});
