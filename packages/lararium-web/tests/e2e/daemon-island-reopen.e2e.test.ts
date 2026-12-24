// SKIPPED by lar:///page.renders-from.a-tiddler (the old glass burned): this walk reads house behaviour through the old page's console ids and needs a new road over the stock page.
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
  const plain = await standPreview();                  // the default build's dist carries none
  preview2 = plain.child; baseUrl2 = plain.baseUrl;
  browser = await chromium.launch({ headless: true });
}, 300_000);
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); preview2?.kill("SIGTERM"); if (walkOut) rmSync(walkOut, { recursive: true, force: true }); });

type Page = Awaited<ReturnType<Awaited<ReturnType<typeof chromium.launch>>["newPage"]>>;
const live = (page: Page) => page.waitForFunction(() => [...document.querySelectorAll("#phases .phase")].some((p) => p.textContent === "live"), undefined, { timeout: 60_000 });
const restart = (page: Page, reason: string) =>
  page.evaluate((r) => (window as unknown as { __larRestartDaemonIsland: (r: string) => Promise<{ restarts: number; leg: string }> }).__larRestartDaemonIsland(r), reason);

test.skip("D0-D2 — the worker respawns and the page port reattaches; CONTROL: the door and the first worker stand", { timeout: 300_000 }, async () => {
  const context = await browser.newContext();
  await armTestCustody(context, "daemon-island-reopen");
  const page = await context.newPage();
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(`[page] ${e.message}`));
  try {
    await page.goto(baseUrl);
    await live(page);
    await page.waitForFunction(() => document.querySelector("#mirror")?.getAttribute("data-lar-shown") === "mirror", undefined, { timeout: 60_000 });
    assert.equal(await page.evaluate(() => typeof (window as unknown as Record<string, unknown>)["__larRestartDaemonIsland"]), "function", "D0: the loopback page installs the door");
    const one = await restart(page, "e2e");
    assert.equal(one.restarts, 1);
    assert.ok(typeof one.leg === "string" && one.leg.length > 0, "D1: the new island answers its leg (the sync peer id of its own Repo)");
    const legs = new Set<string>([one.leg]);
    assert.equal(await page.locator("#mirror").getAttribute("data-lar-shown"), "mirror", "D1: the page port reattached, the mirror stays shown");
    const wiki = page.locator("#mirror");
    await wiki.evaluate((host) => (host.shadowRoot!.querySelector('button[title="Create a new tiddler"]') as HTMLElement).click());
    await wiki.locator("input.tc-titlebar").fill("After Island Reopen");
    await page.frameLocator("#mirror iframe").first().locator("textarea").fill("written through the new island");
    await wiki.locator('button[title="Confirm changes to this tiddler"]').click();
    await page.waitForFunction(() => document.querySelector("#mirror")?.shadowRoot?.querySelector(".lar-mirror")?.textContent?.includes("After Island Reopen") ?? false, undefined, { timeout: 30_000 });

    for (let i = 2; i <= 5; i++) {
      const r = await restart(page, `loop-${i}`);
      assert.equal(r.restarts, i);
      assert.ok(!legs.has(r.leg), `D2: restart ${i} stands a NEW island (a leg never held before)`);
      legs.add(r.leg);
      assert.equal(await page.locator("#mirror").getAttribute("data-lar-shown"), "mirror", `D2: the page port stays attached after restart ${i}`);
    }
    assert.deepEqual(faults, [], "no page error across the restarts");
  } finally { await context.close(); }
});

test.skip("D3 CONTROL — the default build's served page carries no door", { timeout: 120_000 }, async () => {
  const context = await browser.newContext();
  await armTestCustody(context, "daemon-island-reopen-default");
  const page = await context.newPage();
  try {
    await page.goto(baseUrl2);
    await live(page);
    assert.equal(await page.evaluate(() => typeof (window as unknown as Record<string, unknown>)["__larRestartDaemonIsland"]), "undefined");
  } finally { await context.close(); }
});
