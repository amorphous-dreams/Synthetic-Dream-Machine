/**
 * e2e/a-browser-resets-to-its-floor — A HOUSE THAT CANNOT STAND, and the way back to its floor (browser-vessel-lift#/the-reset), in a real
 * Chromium over the built page.
 *
 *   W1  a face's words wait sealed for room, and the vessel's own key leaves its store: the house cannot stand, "Try again" leads, and the
 *       quiet reset button stands beneath it. Its press counts the saves that wait.
 *   W2  "not now", the ceremony's decline and a wrong passphrase each leave every store as it stood.
 *   W3  the right passphrase burns the place in every tab, the sealed words included; the floor stands, and a face founds on it again.
 *   W4  `localStorage` stands full to its last byte, one tab's page cannot stand, and another tab's house stands well: the ask stands
 *       with no byte written, an id no page raised still refuses, and so does a withdrawn one.
 *   W5  the reset lands from there: the tab that stood well hears why, and both come back at the floor.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { writeSync } from "node:fs";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody, TEST_PASSPHRASE } from "../../../lararium-node/probes/browser-test-custody.js";
import { named, pageRested } from "./page-rest.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

type Tw = { $tw: any; lares: any };
let preview: ChildProcess | undefined, browser: Awaited<ReturnType<typeof chromium.launch>>, context: BrowserContext, baseUrl = "";
const said: string[] = [];
/** A reading that shows on a green run too: the runner keeps a passing test's console to itself. */
const tell = (at: string, words: string): void => { writeSync(2, `${at} ${words}\n`); };
const RESET = "[data-lar-boot-reset]", AGAIN = "[data-lar-boot-again]", NOTICE = ".ceremony-ask[data-ask=\"reset\"]";

const outcome = (page: Page): Promise<string> => page.waitForFunction(() => {
  if (document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined) return "stood";
  const reset = document.querySelector<HTMLButtonElement>("[data-lar-boot-reset]");
  return reset && !reset.hidden ? "could not stand" : false;
}, undefined, { timeout: LIMIT }).then((h) => h.jsonValue() as Promise<string>, (e: unknown) => `${String(e)}; ${said.slice(-25).join(" | ")}`);
const open = async (): Promise<Page> => {
  const page = await context.newPage();
  page.on("console", (m) => { said.push(m.text().slice(0, 300)); });
  await page.goto(baseUrl);
  return page;
};
const makeFace = async (page: Page, name: string): Promise<void> => {
  await page.waitForFunction(() => { const { $tw, lares } = window as unknown as Tw; return lares.here === "herm" || $tw.lares.wikis?.get("herm")?.status === "open"; }, undefined, { timeout: LIMIT });
  await page.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: ["$:/ControlPanel"] })); });
  const panel = page.locator('.tc-tiddler-frame[data-tiddler-title="$:/ControlPanel"]');
  await panel.locator(".tc-tab-buttons button", { hasText: /^Info$/ }).first().click();
  await panel.locator(".tc-tab-buttons button", { hasText: /^Face$/ }).first().click();
  await panel.locator('input[placeholder="a pet name"]').click(); await page.keyboard.type(name);
  await Promise.all([named("the made face's page loads", page.waitForEvent("load"), async () => ({ panel: (await panel.innerText()).replace(/\s+/g, " ").slice(-420), said: said.slice(-3) })), panel.locator("button", { hasText: "Make a face with this name" }).click()]);
  assert.equal(await outcome(page), "stood");
};
/** What this browser holds: each database's stores by their record counts, and the vessel's own keys of `localStorage` but a reset ask's. */
const holds = (page: Page): Promise<unknown> => page.evaluate(async () => {
  const held: string[] = [];
  for (const { name } of await indexedDB.databases()) {
    const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open(name!); r.onsuccess = () => { ok(r.result); }; r.onerror = () => { no(r.error); }; });
    for (const store of db.objectStoreNames) held.push(`${name} ${store} ${String(await new Promise((ok, no) => { const r = db.transaction(store).objectStore(store).count(); r.onsuccess = () => { ok(r.result); }; r.onerror = () => { no(r.error); }; }))}`);
    db.close();
  }
  return [...held, ...Object.keys(localStorage).filter((k) => k.startsWith("lares:") && !k.startsWith("lares:reset-ask:"))].sort();
});
const ceremonyOf = async (page: Page): Promise<Page> => {
  await page.locator(RESET).click();
  const [rite] = await Promise.all([context.waitForEvent("page"), page.locator(`${NOTICE} button.ceremony-open`).click()]);
  await rite.locator("#ceremony-form").waitFor({ state: "visible", timeout: LIMIT });
  return rite;
};

beforeAll(async () => {
  const house = await standPreview();
  preview = house.child; baseUrl = house.baseUrl;
  browser = await chromium.launch({ headless: true });
  context = reportsWaits(await browser.newContext({ viewport: { width: 1300, height: 900 } }));
  await armTestCustody(context, "browser-reset");
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

let page: Page, sealed = 0, before: unknown;

test("W1 the house cannot stand: Try again leads, the reset stands beneath it, and its press counts the saves that wait", async () => {
  page = await open();
  assert.equal(await outcome(page), "stood");
  assert.equal(await page.locator(RESET).count(), 0, "CONTROL: a house that stands offers no reset");
  await makeFace(page, "wading-heron");
  await pageRested(page);
  const blank = await context.newPage(), cdp = await context.newCDPSession(blank);
  await cdp.send("Storage.overrideQuotaForOrigin", { origin: baseUrl, quotaSize: 1 });
  await named("a sealed save waits in localStorage", (async () => {
    // Chromium keeps its last reading of the room for half a minute, so the walk writes until one save waits.
    for (let n = 0; sealed === 0; n++) {
      await page.evaluate((i) => { (window as unknown as Tw).$tw.wiki.addTiddler({ title: `Written at high tide ${String(i)}`, text: "words with nowhere to rest" }); }, n);
      await page.waitForTimeout(1000);
      sealed = await page.evaluate(() => Object.keys(localStorage).filter((k) => /^lares:sealed:[^/]+\/pieces\//.test(k)).length);
    }
  })());
  await page.close();
  await cdp.send("Storage.overrideQuotaForOrigin", { origin: baseUrl });
  await blank.goto(`${baseUrl}/manifest.webmanifest`);
  // A database that takes writes again lands its saves as its hive opens, even where the house then fails. One more save waits under a
  // database this browser never opens, so the count holds still.
  await blank.evaluate(() => { localStorage.setItem(`lares:sealed:lares-hive-${"0".repeat(32)}/pieces/aa/bb`, "sealed"); });
  sealed = await blank.evaluate(() => Object.keys(localStorage).filter((k) => /^lares:sealed:[^/]+\/pieces\//.test(k)).length);
  await blank.evaluate(() => new Promise<void>((ok, no) => {
    const asked = indexedDB.open("lares:vessel");
    asked.onerror = () => { no(asked.error); };
    asked.onsuccess = () => { const act = asked.result.transaction("bootstrap", "readwrite"); act.objectStore("bootstrap").delete("vessel-key"); act.oncomplete = () => { asked.result.close(); ok(); }; act.onabort = () => { no(act.error); }; };
  }));

  page = await open();
  assert.equal(await outcome(page), "could not stand");
  assert.equal(await page.locator(AGAIN).isVisible(), true);
  const [again, reset] = [(await page.locator(AGAIN).boundingBox())!, (await page.locator(RESET).boundingBox())!];
  assert.ok(reset.y >= again.y + again.height, "the reset stands beneath Try again");
  before = await holds(page);
  sealed = await page.evaluate(() => Object.keys(localStorage).filter((k) => /^lares:sealed:[^/]+\/pieces\//.test(k)).length);
  await page.locator(RESET).click();
  const words = await page.locator(`${NOTICE} > div`).first().innerText();
  tell("W1", JSON.stringify({ line: await page.locator("[data-lar-boot-line]").innerText(), words }));
  assert.ok(sealed > 0 && words.includes(`${String(sealed)} save${sealed === 1 ? "" : "s"} still waiting for room`), words);
  assert.match(words, /Any face that lives only here, with no recovery sheet/);
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Not now", "the decline stands first in focus");
});

test("W2 not now, the ceremony's decline and a wrong passphrase each leave every store as it stood", async () => {
  await page.locator(`${NOTICE} button.ceremony-withdraw`).click();
  assert.equal(await page.locator(NOTICE).count(), 0);
  assert.deepEqual(await holds(page), before, "not now keeps everything");
  const declined = await ceremonyOf(page);
  const asked = await declined.locator("#ceremony-form").innerText();
  assert.match(asked, new RegExp(`${String(sealed)} saves? still waiting for room`));
  assert.match(asked, /Anything half-typed in another open tab of this site/);
  assert.doesNotMatch(asked, /Nothing happens yet/, "the confirm window carries no reassurance");
  await declined.locator("#ceremony-decline").click();
  await page.locator(NOTICE).waitFor({ state: "detached", timeout: LIMIT });
  assert.deepEqual(await holds(page), before, "the ceremony's decline keeps everything");
  if (!declined.isClosed()) await declined.close();
  const rite = await ceremonyOf(page);
  assert.equal(await rite.locator("#ceremony-form").getAttribute("data-demand"), "passphrase", "this browser holds custody, so its passphrase confirms");
  await rite.locator("#ceremony-pass").fill("another person's guess");
  await rite.locator("#ceremony-go").click();
  await rite.waitForFunction(() => document.body.dataset["gate"] === "no-slot-opens", undefined, { timeout: LIMIT });
  assert.deepEqual(await holds(page), before, "a wrong passphrase keeps everything");
  await rite.close();
  await page.locator(`${NOTICE} button.ceremony-withdraw`).click();
});

test("W3 the right passphrase burns the place in every tab, and the floor founds again", async () => {
  const beside = await open();
  assert.equal(await outcome(beside), "could not stand");
  const rite = await ceremonyOf(page);
  await rite.locator("#ceremony-pass").fill(TEST_PASSPHRASE);
  await Promise.all([page.waitForEvent("load", { timeout: LIMIT }), beside.waitForEvent("load", { timeout: LIMIT }), rite.locator("#ceremony-go").click()]);
  assert.deepEqual([await outcome(page), await outcome(beside)], ["stood", "stood"]);
  const now = await page.evaluate(() => ({ here: (window as unknown as Tw).lares.here, sealed: Object.keys(localStorage).filter((k) => k.startsWith("lares:sealed:")) }));
  assert.deepEqual(now, { here: "herm", sealed: [] });
  await beside.close();
  await makeFace(page, "new-heron");
  assert.equal(await page.evaluate(() => (window as unknown as Tw).lares.here), "daemon");
  assert.equal(await page.evaluate(() => (window as unknown as Tw).$tw.wiki.tiddlerExists("Written at high tide 0")), false, "nothing of the burned face returns");
});

/** The ceremony at this ask, opened as a bare link: the name it refuses under. */
const refusedAt = async (askId: string): Promise<string | undefined> => {
  const link = await context.newPage();
  await link.goto(`${baseUrl}/ceremony.html#reset=${askId}`);
  await link.waitForFunction(() => document.body.dataset["refusal"] !== undefined || document.getElementById("ceremony-form")?.hidden === false, undefined, { timeout: LIMIT });
  const refusal = await link.evaluate(() => document.body.dataset["refusal"]);
  await link.close();
  return refusal;
};
const refusesAByte = (at: Page): Promise<boolean> => at.evaluate(() => { try { localStorage.setItem("w", ""); localStorage.removeItem("w"); return false; } catch { return true; } });
let well: Page, broken: Page;
const saw: string[] = [];

test("W4 a full localStorage: the ask stands with no byte written, and an unraised or withdrawn id still refuses", async () => {
  well = page;
  broken = await context.newPage();
  // ONE TAB'S ENGINE CANNOT SEAT, as another script holding its name would leave it: the vessel both tabs share stands well.
  await broken.addInitScript(() => { Object.defineProperty(window, "$tw", { value: null, writable: false, configurable: false }); });
  await broken.goto(baseUrl);
  assert.equal(await outcome(broken), "could not stand");
  tell("W4", await broken.locator("[data-lar-boot-line]").innerText());
  await broken.evaluate(() => {
    let n = 0;
    for (let size = 1 << 22; size >= 1; size >>= 1) for (;;) { try { localStorage.setItem(`lares:walk-fill:${String(n)}`, "x".repeat(size)); n++; } catch { break; } }
    // The last characters fill with one-letter keys, so not even the shortest key finds room.
    for (let letter = 0x4e00; letter < 0x5e00; letter++) { try { localStorage.setItem(String.fromCharCode(letter), ""); } catch { break; } }
  });
  assert.equal(await refusesAByte(broken), true, "not one more key fits");
  before = await holds(broken);
  await broken.locator(RESET).click();
  await broken.locator(`${NOTICE} button.ceremony-open`).waitFor({ state: "visible" });
  const askId = (await broken.locator(NOTICE).getAttribute("data-ask-id"))!;
  assert.equal(await broken.evaluate((id) => localStorage.getItem(`lares:reset-ask:${id}`), askId), null, "no byte of the ask rests in localStorage");
  assert.equal(await refusedAt("0f8fad5b-d9cb-469f-a165-70867728950e"), "reset-unasked", "an id no page raised stands no ceremony");
  assert.equal(await refusedAt(askId), undefined, "CONTROL: the raised ask stands one");
  await broken.locator(`${NOTICE} button.ceremony-withdraw`).click();
  assert.equal(await refusedAt(askId), "reset-unasked", "a withdrawn ask stands no ceremony");
  assert.deepEqual([await holds(broken), await refusesAByte(broken)], [before, true], "nothing moved, and nothing got freed");
});

test("W5 the reset lands from a full localStorage, and the tab whose house stood well hears why before it comes back at the floor", async () => {
  await well.exposeBinding("walkSaw", (_, words: string) => { saw.push(words); });
  well.on("dialog", (d) => { saw.push(`[dialog ${d.type()}] ${d.message()}`); void d.accept(); });
  await well.bringToFront();
  await well.evaluate(() => {
    const seen = new Set<string>();
    const look = (): void => { for (const alert of document.querySelectorAll<HTMLElement>(".tc-alert")) if (!seen.has(alert.innerText)) { seen.add(alert.innerText); void (window as unknown as { walkSaw(w: string): Promise<void> }).walkSaw(alert.innerText); } };
    new MutationObserver(look).observe(document.body, { childList: true, subtree: true, characterData: true }); look();
  });
  // A person stands in the middle of a word there.
  await well.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "Draft of 'Half a thought'", "draft.of": "Half a thought", "draft.title": "Half a thought", text: "half a" })); $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: ["Draft of 'Half a thought'"] })); });
  await well.locator('.tc-tiddler-frame[data-tiddler-title="Draft of \'Half a thought\'"]').click({ position: { x: 5, y: 5 } });
  await well.keyboard.type("x");
  const rite = await ceremonyOf(broken);
  assert.equal(await rite.locator("#ceremony-form").getAttribute("data-demand"), "passphrase", "the same gate stands");
  await rite.locator("#ceremony-pass").fill("another person's guess");
  await rite.locator("#ceremony-go").click();
  await rite.waitForFunction(() => document.body.dataset["gate"] === "no-slot-opens", undefined, { timeout: LIMIT });
  await rite.locator("#ceremony-pass").fill(TEST_PASSPHRASE);
  const tells = rite.locator("#ceremony-state").innerText.bind(rite.locator("#ceremony-state"));
  await Promise.all([
    named("the well tab loads again", well.waitForEvent("load", { timeout: LIMIT }), async () => ({ saw, ceremony: rite.isClosed() ? "closed" : await tells() })),
    named("the broken tab loads again", broken.waitForEvent("load", { timeout: LIMIT })), rite.locator("#ceremony-go").click()]);
  tell("W5", JSON.stringify(saw));
  assert.ok(saw.some((words) => /resets from its ceremony/.test(words)), JSON.stringify(saw));
  assert.equal(await outcome(well), "stood");
  assert.deepEqual(await well.evaluate(() => ({ here: (window as unknown as Tw).lares.here, kept: Object.keys(localStorage).filter((k) => /^lares:(sealed|walk-fill|unsent)/.test(k)) })), { here: "herm", kept: [] });
  assert.equal(await outcome(broken), "could not stand", "the broken tab's own fault stays its own: its page still cannot seat");
});
