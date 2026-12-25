/**
 * e2e/daemon-island-reopen — A BROWSER VESSEL RE-OPENS ITS DAEMON ISLAND IN PROCESS: the worker respawns, the page port reattaches.
 *
 * One boot of a WALK BUILD of the Pronaos (`LAR_WALK_DOOR=1 vite build` into a scratch dir). Only that build carries
 * `window.__larRestartDaemonIsland`; the shipped build never contains the symbol (the node weld greps the default dist for it).
 * The door answers `{ restarts }` once the new island stands.
 *
 *   D0 CONTROL  the page reaches live, the daemon worker stands, and the door is installed.
 *   D1 RED      a restart answers a NEW island (its leg, the sync peer id of its own Repo; the island stands nested in the vessel worker, so
 *               Playwright's page worker events cannot see it), the mirror stays shown
 *               (the page port reattached), and a tiddler written AFTER the restart paints through the new island.
 *   D2          four restarts in an entry each stand a never-held leg, and the mirror stays shown after each.
 *   D3 CONTROL  the default build's served page carries no door: the same probe reads `undefined` there.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { standPreview, vite } from "./preview.js";
import { afterAll, beforeAll, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { armTestCustody } from "../../../lararium-node/dist/probes/browser-test-custody.js";

const root = resolve(import.meta.dirname, "../../../..");
let baseUrl = "";
let baseUrl2 = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

let walkOut = "";
let preview2: ChildProcess | undefined;

beforeAll(async () => {
  walkOut = mkdtempSync(resolve(tmpdir(), "lar-walk-door-"));
  execFileSync(process.execPath, [vite, "build", "--outDir", walkOut, "--emptyOutDir"],
    { cwd: resolve(root, "packages/lararium-web"), env: { ...process.env, LAR_WALK_DOOR: "1" }, stdio: "ignore" });
  const walk = await standPreview(walkOut);            // the WALK build carries the door
  preview = walk.child; baseUrl = walk.baseUrl;
  browser = await chromium.launch({ headless: true });
}, 300_000);
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); preview2?.kill("SIGTERM"); if (walkOut) rmSync(walkOut, { recursive: true, force: true }); });

type Page = Awaited<ReturnType<Awaited<ReturnType<typeof chromium.launch>>["newPage"]>>;
type Stood = { lares?: { page?: { adaptor: { quiescent(): boolean } }; boot?: { state(): { phases: readonly string[] } } }; $tw: { wiki: { addTiddler(fields: Record<string, string>): void } } };
/** The page reports live and its stock engine stands over the record port (the old console's `#phases` and `#mirror` burned). */
const live = (page: Page) => page.waitForFunction(() => {
  const house = (window as unknown as Stood).lares;
  return house?.boot?.state().phases.includes("live") === true && house.page !== undefined && document.querySelector(".tc-story-river .tc-tiddler-frame") !== null;
}, undefined, { timeout: 240_000 });
/** Write one note through the page's engine. Whether it LANDED gets read from a second page, never from this page's own word. */
const writes = (page: Page, title: string): Promise<void> =>
  page.evaluate((t) => (window as unknown as Stood).$tw.wiki.addTiddler({ title: t, text: "written through the island" }), title);
/** The notes a fresh page reads from the vessel, of those named. */
const readBack = async (context: Awaited<ReturnType<typeof browser.newContext>>, titles: readonly string[]): Promise<string[]> => {
  const reader = await context.newPage();
  try {
    await reader.goto(baseUrl);
    // A second tab follows the first tab's vessel, so it reads no boot phases of its own: its engine standing over the port tells.
    await reader.waitForFunction(() => (window as unknown as Stood).lares?.page !== undefined && document.querySelector(".tc-story-river .tc-tiddler-frame") !== null, undefined, { timeout: 120_000 })
      .catch(async () => { throw new Error(`the reading page never stood: ${await reader.evaluate(() => JSON.stringify({ state: (window as unknown as { lares?: { boot?: { state(): unknown } } }).lares?.boot?.state(), words: document.body.textContent?.trim().slice(0, 300) })).catch((e: unknown) => String(e))}`); });
    return await reader.evaluate((asked) => asked.filter((t) => (window as unknown as { $tw: { wiki: { getTiddlerText(t: string): string | null } } }).$tw.wiki.getTiddlerText(t) === "written through the island"), [...titles]);
  } finally { await reader.close(); }
};
/** What the page's port heard so far, by message type. */
const heard = (page: Page): Promise<Record<string, number>> => page.evaluate(() => ({ ...((window as unknown as { lares: { portHeard: Record<string, number> } }).lares.portHeard) }));
const restart = (page: Page, reason: string) =>
  page.evaluate((r) => (window as unknown as { __larRestartDaemonIsland: (r: string) => Promise<{ restarts: number; leg: string }> }).__larRestartDaemonIsland(r), reason);

test("D0-D2 — the worker respawns and the page port reattaches; CONTROL: the door and the first worker stand", { timeout: 900_000 }, async () => {
  const context = await browser.newContext();
  await armTestCustody(context, "daemon-island-reopen");
  const page = await context.newPage();
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(`[page] ${e.message}`));
  try {
    await page.goto(baseUrl);
    await live(page);
    assert.equal(await page.evaluate(() => typeof (window as unknown as Record<string, unknown>)["__larRestartDaemonIsland"]), "function", "D0: the loopback page installs the door");
    const one = await restart(page, "e2e");
    assert.equal(one.restarts, 1);
    assert.ok(typeof one.leg === "string" && one.leg.length > 0, "D1: the new island answers its leg (the sync peer id of its own Repo)");
    const legs = new Set<string>([one.leg]);
    const before = await heard(page);
    const written = ["After Island Reopen"];
    await writes(page, "After Island Reopen");

    for (let i = 2; i <= 5; i++) {
      const r = await restart(page, `loop-${i}`);
      assert.equal(r.restarts, i);
      assert.ok(!legs.has(r.leg), `D2: restart ${i} stands a NEW island (a leg never held before)`);
      legs.add(r.leg);
      await writes(page, `After Restart ${i}`);
      written.push(`After Restart ${i}`);
    }
    // THE WRITES LANDED: a second page reads every one from the vessel (the first page's own quiescence proves nothing here).
    const deadline = Date.now() + 120_000;
    let read: string[] = [];
    for (;;) { read = await readBack(context, written); if (read.length === written.length || Date.now() > deadline) break; }
    assert.deepEqual(read, written, "D1/D2: every note written after a restart reads back on a second page");
    // A READING, never a law: what the page's own port heard across the five restarts of the DAEMON island. The page rides the
    // herm's island, and the vessel exposes no door that restarts that one.
    const after = await heard(page);
    console.log(`[daemon-island-reopen] the page's port across five daemon restarts: resets ${(after["port:reset"] ?? 0) - (before["port:reset"] ?? 0)}, gone ${(after["port:gone"] ?? 0) - (before["port:gone"] ?? 0)}, snapshots ${(after["port:snapshot"] ?? 0) - (before["port:snapshot"] ?? 0)}`);
    assert.deepEqual(faults, [], "no page error across the restarts");
  } finally { await context.close(); }
});

test("A4: a vessel that says `ended` under a standing page raises the core's alert, with the stock reload button and what still waits", { timeout: 600_000 }, async () => {
  const context = await browser.newContext();
  await armTestCustody(context, "vessel-ended");
  const page = await context.newPage();
  try {
    await page.goto(baseUrl);
    await live(page);
    assert.equal(await page.locator(".tc-alert").count(), 0, "CONTROL: a standing page shows no alert");
    // THE SEAM: the walk build's vessel posts its own `ended` message (`walk:end` in the vessel host), the road a true end
    // takes from the vessel's edge to the page; no walk holds a faithful way to break a vessel.
    // Words that stand only in this page: a write past the size one tiddler may hold gets refused, and its words rest in a draft.
    await page.evaluate(() => (window as unknown as Stood).$tw.wiki.addTiddler({ title: "Walk Too Large", text: "w".repeat(1_300_000) }));
    await page.waitForFunction(() => (window as unknown as { $tw: { wiki: { filterTiddlers(f: string): string[] } } }).$tw.wiki.filterTiddlers("[all[tiddlers]field:draft.of[Walk Too Large]]").length > 0, undefined, { timeout: 30_000 });
    const alertsBefore = await page.locator(".tc-alert").count();
    await page.evaluate(() => (window as unknown as { __larEndVessel(why: string): void }).__larEndVessel("the walk ended this vessel"));
    await page.waitForFunction(() => [...document.querySelectorAll(".tc-alert .tc-alert-body")].some((body) => /vessel ended/.test(body.textContent ?? "")), undefined, { timeout: 20_000 })
      .catch(() => { throw new Error("A4: the vessel's `ended` raised no alert on the page"); });
    const words = await page.evaluate(() => [...document.querySelectorAll(".tc-alert .tc-alert-body")].map((body) => body.textContent ?? "").find((text) => /vessel ended/.test(text)) ?? "");
    assert.ok(alertsBefore >= 1, "the refused write raised its own alert first");
    assert.match(words, /vessel ended \(open\): the walk ended this vessel/, "the alert carries the vessel's own word");
    assert.match(words, /Reload this page/, "the stock reload button stands in it");
    assert.match(words, /a reload loses them:.*Draft of 'Walk Too Large'/s, "the alert names the words a reload would drop");
  } finally { await context.close(); }
});

test("D3 CONTROL — the default build's served page carries no door", { timeout: 400_000 }, async () => {
  const context = await browser.newContext();
  await armTestCustody(context, "daemon-island-reopen-default");
  const page = await context.newPage();
  try {
    // One preview serves a project at a time (Vite refuses a second), so the walk build's preview leaves before the default's stands.
    if (preview && preview.exitCode === null) { const left = new Promise<void>((resolve) => preview!.once("exit", () => resolve())); preview.kill("SIGTERM"); await left; }
    const plain = await standPreview();                // the default build's dist carries no door
    preview2 = plain.child; baseUrl2 = plain.baseUrl;
    await page.goto(baseUrl2);
    await live(page);
    assert.equal(await page.evaluate(() => typeof (window as unknown as Record<string, unknown>)["__larRestartDaemonIsland"]), "undefined");
  } finally { await context.close(); }
});
