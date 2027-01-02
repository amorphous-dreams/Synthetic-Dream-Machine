/**
 * e2e/a-person-follows-by-an-id — the Following page, pressed by hand in a real Chromium on a scratch profile.
 *
 *   1  an id typed short keeps the button shut, names what it lacks, and lists nobody
 *   2  a whole one follows, and the list shows that person
 *   3  a reload keeps the follow; typing them once more says so, and "take out" empties the list
 */
import { execFileSync, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { chromium } from "playwright";
import { standPreview, vite } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { motionsRest, reportsWaits } from "./walk-waits.js";

const root = resolve(import.meta.dirname, "../../../.."), SHOTS = process.env["LAR_FACED_SHOTS"], DEE = `handle-${"d".repeat(64)}`;
type Tw = { $tw: any; lares: any };
let baseUrl = "", walkOut = "", preview: ChildProcess | undefined, browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  walkOut = mkdtempSync(resolve(tmpdir(), "lar-follow-walk-"));
  execFileSync(process.execPath, [vite, "build", "--outDir", walkOut, "--emptyOutDir"], { cwd: resolve(root, "packages/lararium-web"), stdio: "ignore" });
  ({ child: preview, baseUrl } = await standPreview(walkOut));
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); if (walkOut) rmSync(walkOut, { recursive: true, force: true }); });

test("a follow typed short says why and lists nobody; a whole one follows, outlasts a reload, and gets taken out", async () => {
  const context = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  reportsWaits(context);
  await armTestCustody(context, "a-person-follows-by-an-id");
  const page = await context.newPage(), faults: string[] = [];
  page.on("pageerror", (fault) => faults.push(fault.message));
  const stood = () => page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined)
    .then(() => page.evaluate(() => (window as unknown as Tw).lares.painted));
  const shot = async (name: string) => { if (SHOTS) { await motionsRest(page); await page.screenshot({ path: `${SHOTS}/follow-${name}.png` }); } };
  const opens = async () => { await page.locator("button.lares-pagecontrol").filter({ hasText: "Following" }).click(); await page.locator(".lares-circle-surface").waitFor(); };
  const box = page.locator(".lares-circle-id"), follow = page.locator(".lares-circle-follow"), why = page.locator(".lares-circle-why"), people = page.locator(".lares-circle-entry");

  await page.goto(baseUrl); await stood();
  await Promise.all([page.waitForEvent("load"), page.evaluate(() => (window as unknown as Tw).lares.foundFace("gecko"))]);
  await stood(); await opens(); await shot("1-nobody");
  expect([await people.count(), await why.count(), await follow.isDisabled()], "nobody yet, and nothing to complain of").toEqual([0, 0, true]);

  await box.fill("handle-abc"); await why.waitFor(); await shot("2-short");
  expect(await why.innerText()).toBe("This id runs short: 3 of the 64 letters and digits after handle- stand here.");
  expect([await follow.isDisabled(), await people.count()], "the list stays empty").toEqual([true, 0]);

  await box.fill(DEE); await why.waitFor({ state: "detached" }); await shot("3-whole");
  await follow.click(); await people.first().waitFor(); await shot("4-followed");
  // barrier: the person stands in the list
  expect([await people.count(), await box.inputValue()], "one person, and the box stands empty for the next").toEqual([1, ""]);
  expect(await people.first().innerText()).toContain(DEE);

  await page.waitForFunction(() => (window as unknown as Tw).lares.page.unkept().length === 0);
  await page.reload(); await stood(); await opens(); await people.first().waitFor(); await shot("5-reloaded");
  await box.fill(DEE); await why.waitFor();
  expect([await why.innerText(), await follow.isDisabled()]).toEqual([`You follow ${DEE} already.`, true]);

  await page.locator(".lares-circle-unfollow").first().click(); await people.first().waitFor({ state: "detached" }); await shot("6-taken-out");
  await why.waitFor({ state: "detached" });
  expect([await people.count(), await follow.isDisabled()], "taken out, and the same id may follow afresh").toEqual([0, false]);
  expect(faults).toEqual([]);
  await context.close();
});
