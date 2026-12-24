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
/** The page's port still carries a write to its island and back: the reattach, read by what it does. */
const writes = async (page: Page, title: string): Promise<boolean> => {
  await page.evaluate((t) => (window as unknown as Stood).$tw.wiki.addTiddler({ title: t, text: "written through the island" }), title);
  return page.waitForFunction(() => (window as unknown as Stood).lares!.page!.adaptor.quiescent(), undefined, { timeout: 60_000 }).then(() => true, () => false);
};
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
    assert.equal(await writes(page, "After Island Reopen"), true, "D1: the page port reattached, a write crosses it and lands");

    for (let i = 2; i <= 5; i++) {
      const r = await restart(page, `loop-${i}`);
      assert.equal(r.restarts, i);
      assert.ok(!legs.has(r.leg), `D2: restart ${i} stands a NEW island (a leg never held before)`);
      legs.add(r.leg);
      assert.equal(await writes(page, `After Restart ${i}`), true, `D2: the page port stays attached after restart ${i}`);
    }
    assert.deepEqual(faults, [], "no page error across the restarts");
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
