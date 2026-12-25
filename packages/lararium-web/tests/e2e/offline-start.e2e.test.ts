// SKIPPED by lar:///page.renders-from.a-tiddler (the old glass burned): O1 founds a face through the old console's `#found-face` door before it goes offline; that door stands set aside, so this walk waits on the join road's redesign.
/**
 * e2e/offline-start — A BROWSER THAT VISITED ONCE STANDS WITH ITS HOUSE GONE.
 *
 * The house here is the preview that serves the page. It leaves by a kill, so every later request to that origin finds no
 * listener. The law (lar:///ha.ka.ba/lares/api/pono/local-first): a browser peer boots, reads and writes with no server present.
 *
 *   CONTROL — the house standing, a reload shows the words (what O1 asks reads true with no dark at all)
 *   The person here wears a face of their own, sealed by a passphrase, so each load asks for it in the ceremony window.
 *   O1 — the house gone, that window opens and unlocks from the kept visit, a reload shows the words written before, and the passphrase document answers under its own policy
 *   O2 — the house gone, a new tiddler lands, and one more reload shows it
 *   O3 — the house back on the same address, a reload shows both
 */
import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import { afterAll, beforeAll, test } from "vitest";
import { chromium } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/dist/probes/browser-test-custody.js";

type Page = Awaited<ReturnType<Awaited<ReturnType<typeof chromium.launch>>["newPage"]>>;
let baseUrl = "";
let house: ChildProcess;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  ({ child: house, baseUrl } = await standPreview());
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); house?.kill("SIGTERM"); });

const mirrorStands = (page: Page) => page.waitForFunction(() => document.querySelector("#mirror")?.getAttribute("data-lar-shown") === "mirror", undefined, { timeout: 90_000 });
const shown = (page: Page, words: string) => page.waitForFunction((w) => document.querySelector("#mirror")?.shadowRoot?.querySelector(".lar-mirror")?.textContent?.includes(w) ?? false, words, { timeout: 15_000 });

/** A page opens on its welcome tiddler, so a hand finds an older one as a person does: the Recent tab, then its link. */
async function reopened(page: Page, title: string): Promise<void> {
  await mirrorStands(page);
  const wiki = page.locator("#mirror");
  await wiki.locator(".tc-tab-buttons button", { hasText: /^\s*Recent\s*$/ }).first().click({ timeout: 15_000 });
  await wiki.locator("a.tc-tiddlylink", { hasText: title }).first().click({ timeout: 15_000 });
  await shown(page, `${title} words`);
}

async function heard(said: readonly string[], words: string): Promise<void> {
  for (let look = 0; look < 100; look++) { if (said.some((line) => line.includes(words))) return; await new Promise((r) => { setTimeout(r, 200); }); }
  throw new Error(`the page never said: ${words}`);
}

async function write(page: Page, title: string): Promise<void> {
  await mirrorStands(page);
  const wiki = page.locator("#mirror");
  await wiki.evaluate((host) => (host.shadowRoot!.querySelector('button[title="Create a new tiddler"]') as HTMLElement).click());
  await wiki.locator("input.tc-titlebar").fill(title);
  await page.frameLocator("#mirror iframe").first().locator("textarea").fill(`${title} words`);
  await wiki.locator('button[title="Confirm changes to this tiddler"]').click();
  await shown(page, `${title} words`);
}

test.skip("O1/O2/O3 — a browser that visited once opens, reads and writes with its house gone", { timeout: 400_000 }, async () => {
  const context = await browser.newContext();
  await armTestCustody(context, "offline-start");
  const page = await context.newPage();
  const said: string[] = [];
  page.on("console", (m) => { said.push(`${m.type()} ${m.text()}`.slice(0, 260)); });
  page.on("pageerror", (e) => { said.push(`pageerror ${e.message}`); });
  let leg = "arrival";
  // Each ceremony window that opened, by the leg it opened in and who answered for its document.
  const rites: Array<{ leg: string; kept: boolean }> = [];
  context.on("response", (response) => { if (new URL(response.url()).pathname === "/ceremony.html" && response.request().isNavigationRequest()) rites.push({ leg, kept: response.fromServiceWorker() }); });
  try {
    await page.goto(baseUrl);
    await mirrorStands(page);
    await page.waitForFunction(() => [...document.querySelectorAll("#phases .phase")].some((p) => p.textContent === "live"), undefined, { timeout: 90_000 });
    leg = "founding";
    await page.locator("label.console-toggle").click();   // the founding button stands on the vessel console
    await Promise.all([page.waitForEvent("load"), page.locator("#found-face").click()]);
    leg = "first visit";
    await write(page, "Before Dark");
    await heard(said, "keeps the whole visit");
    await page.waitForTimeout(2_000);   // the save rests

    leg = "CONTROL"; said.length = 0;
    await page.reload();
    await reopened(page, "Before Dark");

    leg = "O1"; said.length = 0;
    house.kill("SIGTERM");
    await once(house, "exit");
    await page.reload();
    await reopened(page, "Before Dark");
    const rite = await page.evaluate(async () => { const r = await fetch("/ceremony.html"); return { ok: r.ok, policy: r.headers.get("content-security-policy") }; });
    if (!rite.ok || !rite.policy?.includes("frame-ancestors 'none'")) throw new Error(`the passphrase document answers without its policy: ${JSON.stringify(rite)}`);

    if (!rites.some((rite) => rite.leg === "O1" && rite.kept)) throw new Error(`no passphrase window opened from the kept visit: ${JSON.stringify(rites)}`);

    leg = "O2"; said.length = 0;
    await write(page, "While Dark");
    await page.waitForTimeout(2_000);
    await page.reload();
    await reopened(page, "While Dark");

    leg = "O3"; said.length = 0;
    ({ child: house } = await standPreview(undefined, Number(new URL(baseUrl).port)));
    await page.reload();
    await reopened(page, "Before Dark");
    await reopened(page, "While Dark");
  } catch (error) {
    const state = await page.evaluate(() => ({ status: document.getElementById("status")?.textContent, phases: [...document.querySelectorAll("#phases .phase")].map((p) => p.textContent).join(","),
      shown: document.querySelector("#mirror")?.getAttribute("data-lar-shown"), mirror: document.querySelector("#mirror")?.shadowRoot?.querySelector(".lar-mirror")?.textContent?.slice(0, 300) })).catch(() => null);
    throw new Error(`${leg}: ${(error as Error).message}\npage: ${JSON.stringify(state)}\nstatus: ${await page.locator("#status").textContent({ timeout: 2_000 }).catch(() => "unread")}\nrites: ${JSON.stringify(rites)}\nsaid:\n${said.slice(-40).join("\n")}`);
  } finally { await context.close(); }
});
