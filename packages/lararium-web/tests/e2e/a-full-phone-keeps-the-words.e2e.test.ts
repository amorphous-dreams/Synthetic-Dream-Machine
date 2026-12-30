/**
 * e2e/a-full-phone-keeps-the-words — ONE TAB ON A DEVICE WITH NO ROOM LEFT, in a real Chromium, over the built page.
 *
 *   P1  a face stands, its storage refuses, and a tiddler gets written: the page says it waits, and the sealed files rest in `localStorage`
 *       with neither the face's name, nor the title, nor the words in sight.
 *   P2  the one tab closes and opens again while the storage still refuses: the face unlocks and the words stand there.
 *   P3  the storage has room again and the person comes back to the page: the words rest, the entries leave, and the notice leaves.
 *   P4  one more tab, opened afterwards, reads the words from the database alone.
 *   P5  where `localStorage` stands full as well, the page says the words live only while the house stays open.
 *
 * The page's own journal of unsent writes gets emptied as each page starts, so these words come back by the sealed road alone.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type CDPSession, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { named, pageRested } from "./page-rest.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

type Tw = { $tw: any; lares: any };
const FACE = "wading-heron", TITLE = "Written at high tide", WORDS = "words with nowhere to rest";
let preview: ChildProcess | undefined, browser: Awaited<ReturnType<typeof chromium.launch>>, context: BrowserContext, cdp: CDPSession, page: Page, baseUrl = "";
const said: string[] = [];

/**
 * Leave this origin's databases room for nothing more, or lift the limit. A blank page outside the house holds it, so it outlives the
 * house's tab. Chromium keeps its last reading of the room for half a minute, so the cut ends once a small write of the page's own refuses.
 */
const full = async (yes: boolean): Promise<void> => {
  await cdp.send("Storage.overrideQuotaForOrigin", { origin: baseUrl, ...(yes ? { quotaSize: 1 } : {}) });
  const refuses = (): Promise<boolean> => page.evaluate(() => new Promise<boolean>((done) => {
    const asked = indexedDB.open("walk-room", 1);
    asked.onupgradeneeded = () => { asked.result.createObjectStore("room"); };
    asked.onerror = () => { done(true); };
    asked.onsuccess = () => {
      const act = asked.result.transaction("room", "readwrite", { durability: "strict" }), answer = (refused: boolean): void => { asked.result.close(); done(refused); };
      act.oncomplete = () => { answer(false); }; act.onabort = () => { answer(true); };
      act.objectStore("room").put(1, 1);
    };
  }));
  if (yes) await named("the storage refuses", (async () => { while (!await refuses()) await page.waitForTimeout(500); })());
};
const stood = async (): Promise<void> => {
  const line = await page.waitForFunction(() => {
    const house = (window as unknown as Tw).lares;
    if (document.querySelector(".tc-story-river") !== null && house?.page !== undefined) return "stood";
    const text = document.querySelector("[data-lar-boot-line]")?.textContent ?? "";
    return /(did|could) not stand/.test(text) ? text : false;
  }, undefined, { timeout: LIMIT }).then((handle) => handle.jsonValue(), async (error: unknown) => `${String(error)}; ${said.slice(-25).join(" | ")}`);
  assert.equal(line, "stood");
};
const open = async (): Promise<void> => {
  said.length = 0;
  page = await context.newPage();
  page.on("console", (m) => { said.push(m.text().slice(0, 300)); });
  page.on("worker", (w) => { (w as unknown as { on(event: "console", hear: (m: { text(): string }) => void): void }).on("console", (m) => { said.push(`[worker] ${m.text().slice(0, 300)}`); }); });
  page.on("pageerror", (e) => { said.push(`[error] ${e.message.slice(0, 300)}`); });
  await page.goto(baseUrl); await stood();
};
const write = (title: string, text: string): Promise<void> => page.evaluate(([t, x]) => { (window as unknown as Tw).$tw.wiki.addTiddler({ title: t, text: x }); }, [title, text] as const);
const textOf = (title: string): Promise<string | null> => page.evaluate((t) => { const { wiki } = (window as unknown as Tw).$tw; return wiki.tiddlerExists(t) ? wiki.getTiddlerText(t) : null; }, title);
const notice = (): Promise<Record<string, unknown> | null> => page.evaluate(() => {
  const fields = (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/unrested")?.fields;
  return fields ? { list: [...fields.list], waits: fields.waits, files: fields.files, cause: fields.cause, text: fields.text } : null;
});
const says = (want: string): Promise<unknown> => named(`the notice says ${want}`, page.waitForFunction((words) => String((window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/unrested")?.fields.text ?? "").includes(words), want, { timeout: LIMIT }), notice);
const gone = (): Promise<unknown> => named("the notice leaves", page.waitForFunction(() => (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/unrested") === undefined, undefined, { timeout: LIMIT }), notice);
const here = (): Promise<string> => page.evaluate(() => (window as unknown as Tw).lares.here);
const sealed = (): Promise<[string, string][]> => page.evaluate(() => Object.entries(localStorage).filter(([key]) => key.startsWith("lares:sealed:")));

beforeAll(async () => {
  const house = await standPreview();
  preview = house.child; baseUrl = house.baseUrl;
  browser = await chromium.launch({ headless: true });
  context = reportsWaits(await browser.newContext({ viewport: { width: 1300, height: 900 } }));
  await armTestCustody(context, "full-phone");
  cdp = await context.newCDPSession(await context.newPage());
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

test("P1 a full storage: the page says the word waits, and its sealed files rest in localStorage", async () => {
  await open();
  await page.waitForFunction(() => { const { $tw, lares } = window as unknown as Tw; return lares.here === "herm" || $tw.lares.wikis?.get("herm")?.status === "open"; }, undefined, { timeout: LIMIT });
  await page.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: ["$:/ControlPanel"] })); });
  const panel = page.locator('.tc-tiddler-frame[data-tiddler-title="$:/ControlPanel"]');
  await panel.locator(".tc-tab-buttons button", { hasText: /^Info$/ }).first().click();
  await panel.locator(".tc-tab-buttons button", { hasText: /^Face$/ }).first().click();
  await panel.locator('input[placeholder="a pet name"]').click(); await page.keyboard.type(FACE);
  await Promise.all([page.waitForEvent("load"), panel.locator("button", { hasText: "Make a face with this name" }).click()]);
  await stood();
  assert.equal(await here(), "daemon");
  await write("Written at low tide", "rests as ever"); await pageRested(page);
  await page.close();
  await open();
  assert.equal(await here(), "daemon", `CONTROL: with room, a tab opened anew wears the face: ${said.slice(-60).join(" | ")}`);
  assert.deepEqual([await sealed(), await notice()], [[], null], "CONTROL: with room, nothing waits");

  await full(true);
  await write(TITLE, WORDS);
  await named("the notice names the title", page.waitForFunction((title) => (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/unrested")?.fields.list?.includes(title) === true, TITLE, { timeout: LIMIT }), notice);
  await says("find them here again");
  const now = (await notice())!;
  console.log("P1", JSON.stringify(now));
  assert.equal(now["cause"], "no-room");
  assert.ok((await page.evaluate(() => (window as unknown as Tw).lares.page.unkept())).includes(TITLE), "the page's own mark stays lit");
  assert.ok((now["list"] as string[]).includes(TITLE), "the notice names the title");
  const entries = await sealed(), shown = JSON.stringify(entries);
  assert.ok(entries.length > 0);
  for (const [key] of entries) assert.match(key, /^lares:sealed:lares-hive-[0-9a-f]{32}\/(archive|(pieces|folds|locks)\/[0-9a-f]+\/[0-9a-f]+)$/);
  for (const word of [FACE, TITLE, WORDS]) for (const form of [word, Buffer.from(word).toString("base64url").slice(0, -2)]) assert.ok(!shown.includes(form), `no entry shows "${word}"`);
});

test("P2 the one tab closes and opens again, the storage still full: the face unlocks and the words stand", async () => {
  await page.close();
  await open();
  assert.equal(await here(), "daemon", `the tab wears its face again: ${said.slice(-60).join(" | ")}`);
  assert.equal(await textOf(TITLE), WORDS);
  await says("find them here again");
  console.log("P2", JSON.stringify(await notice()));
});

test("P3 room returns and the person comes back to the page: the words rest and the entries leave", async () => {
  await full(false);
  await page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); });
  await gone();
  await named("every entry leaves", page.waitForFunction(() => !Object.keys(localStorage).some((key) => key.startsWith("lares:sealed:")), undefined, { timeout: LIMIT }));
});

test("P4 a tab opened afterwards reads the words from the database alone", async () => {
  await page.close();
  await open();
  assert.deepEqual([await sealed(), await textOf(TITLE), await textOf("Written at low tide")], [[], WORDS, "rests as ever"]);
});

test("P8 what an older page left unsent stands as a draft, and its entry leaves", async () => {
  await page.evaluate(() => {
    const face = encodeURIComponent((window as unknown as { lares: { boot: { state(): { stood: { face: string } } } } }).lares.boot.state().stood.face);
    localStorage.setItem(`lares:unsent:an-ended-tab:@${face}:daemon:Left Behind`, JSON.stringify({ title: "Left Behind", fields: { title: "Left Behind", text: "typed on the old page" } }));
  });
  await page.close();
  await open();
  await page.waitForFunction(() => Object.keys(localStorage).every((key) => !key.startsWith("lares:unsent:an-ended-tab")), undefined, { timeout: LIMIT });
  const draft = (): Promise<string | null> => page.evaluate(() => {
    const wiki = (window as unknown as { $tw: { wiki: { filterTiddlers(filter: string): string[]; getTiddlerText(title: string): string } } }).$tw.wiki;
    return wiki.filterTiddlers("[all[tiddlers]field:draft.of[Left Behind]]").map((title) => wiki.getTiddlerText(title))[0] ?? null;
  });
  assert.equal(await draft(), "typed on the old page");
  assert.match(await page.locator(".tc-alert", { hasText: "An earlier version of this page left" }).innerText(), /a change it never sent/);
  await page.close();
  await open();
  assert.equal(await draft(), "typed on the old page", "the draft rests in the house");
});

test("P5 with localStorage full as well, the page says the words live only while the house stays open", async () => {
  await full(true);
  await page.evaluate(() => { for (let size = 1 << 22; size > 0; size >>= 1) for (let i = 0; ; i++) { try { localStorage.setItem(`walk:filler:${size}:${i}`, "x".repeat(size)); } catch { break; } } });
  await write("Written on a full shore", "nowhere at all");
  await says("only while the house stays open");
  const now = (await notice())!;
  console.log("P5", JSON.stringify(now));
  assert.equal(now["cause"], "memory-only");
  await page.evaluate(() => { for (const key of Object.keys(localStorage)) if (key.startsWith("walk:filler:")) localStorage.removeItem(key); });
  await full(false);
  await page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); });
  await gone();
});

test("P6 the person locks the face while the storage refuses: the words before wait sealed, a word after gets no seal and the page says so", async () => {
  const early = "Written before the lock", late = "Written after the lock";
  await full(true);
  await write(early, "sealed ahead of the lock");
  await named("the notice names the title", page.waitForFunction((title) => (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/unrested")?.fields.waits?.includes(title) === true, early, { timeout: LIMIT }), notice);
  await says("find them here again");
  const files = await page.evaluate(async () => (await (await fetch("/bundle-closure.json")).json()).files as { path: string }[]);
  const keeper = files.map(({ path }) => path).find((path) => /^\/assets\/keeper\.shared-worker-[^/]*\.js$/.test(path));
  assert.ok(keeper, "the build emits a shared keeper");
  /** The keeper's own hand, as the person's lock reaches it: it answers once the vessel closed the face. */
  const answer = await page.evaluate((at) => new Promise((done) => {
    const { port1, port2 } = new MessageChannel(), shared = new SharedWorker(at, { type: "module", name: "lares-keeper" });
    port1.onmessage = (event) => { done(event.data); };
    shared.port.start(); shared.port.postMessage({ t: "hand", verb: "lock", args: { faces: [0] } }, [port2]);
  }), keeper);
  const before = (await sealed()).map(([key]) => key).sort();
  console.log("P6 lock", JSON.stringify(answer), before.length);
  // The person comes back to the page, which asks again about each word it still owes.
  await page.evaluate(() => { window.dispatchEvent(new Event("focus")); });
  await page.waitForTimeout(3000);
  assert.ok(((await notice())?.["waits"] as string[] | undefined)?.includes(early), `the lock put no word on the disk, so the page still says it waits: ${JSON.stringify(await notice())}`);
  console.log("P6 early", JSON.stringify([await page.evaluate(() => (window as unknown as Tw).lares.page.unkept()), await notice()]));
  await write(late, "typed while the face stands locked");
  await named("the page names the later word", page.waitForFunction((title) => (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/unrested")?.fields.list?.includes(title) === true, late, { timeout: LIMIT }), notice);
  console.log("P6", JSON.stringify({ notice: await notice(), files: (await sealed()).length }), said.slice(-40).join(" | "));
  assert.deepEqual((await sealed()).map(([key]) => key).sort(), before, "no later word gets a seal");
  assert.ok(!String((await notice())!["waits"]).includes(late), "and never as sealed");
  await full(false);
  await page.close();
  await open();
  assert.equal(await textOf(early), "sealed ahead of the lock");
});

test("P7 a browser with no room at all founds nothing, and its page says why in plain words; with room the same press stands it", async () => {
  const bare = reportsWaits(await browser.newContext()), first = page, held = cdp;
  try {
    await armTestCustody(bare, "full-from-the-start");
    cdp = await bare.newCDPSession(await bare.newPage());
    await bare.route(`${baseUrl}/bare.html`, (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>bare</title>" }));
    page = await bare.newPage();
    await page.goto(`${baseUrl}/bare.html`);
    await full(true);
    await page.goto(baseUrl);
    await page.waitForFunction(() => document.querySelector("[data-lar-boot-line]")?.textContent === "This device has no room left, so the house could not stand here. Free some space, then press Try again.", undefined, { timeout: LIMIT });
    await full(false);
    await page.locator("[data-lar-boot-again]").click();
    await stood();
  } finally { page = first; cdp = held; await bare.close(); }
});
