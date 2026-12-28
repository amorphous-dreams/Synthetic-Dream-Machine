/**
 * e2e/rest-before-reload — A WRITE OUTLIVES THE PAGE THAT MADE IT, however soon the page ends.
 *
 * The page's wiki tells its port of a change one tick after the change, the port's message crosses two workers, and the
 * island answers once the write rests. A page that ends inside that road took its write with it: the workers end with the
 * page. Each write now rests in the page's own storage in the turn it lands in the store (`unsent-writes.ts`), and the next
 * page of this browser sends it through the port again.
 *
 * The built page boots in a real Chromium on a fresh origin, served by a preview of the build the Pronaos serves.
 *
 *   R1 — a new tiddler, and the reload asked in the same turn: the page that loads reads it, and so does a second tab,
 *        which reads the vessel's copy alone.
 *   R2 — an edit of a tiddler the house already holds, and the reload in the same turn: the page reads the edited words.
 *   R3 — a delete, and the reload in the same turn: the title stays gone.
 *   R4 — the tab ends with no `pagehide` (the renderer dies): another tab of this browser takes the write it left and
 *        sends it.
 *   R5 — CONTROL: a write the house answered leaves nothing in the page's storage, so no later page sends it again.
 *   R6 — the page says it: an entry an earlier page left shows "sending 1 that an earlier page left"; a save the house refuses reads
 *        "not saved" with its title and code, on this page and the next one; "Let this edit go" clears it.
 *   R7 — a tiddler of 3 MB saves, stands after a reload, and reaches a second tab; one of 17 MB does too, and the line says it
 *        stays on this device.
 *   R8 — a refused edit too large for the page's storage still says so after a reload, and that its words left.
 *   R9 — an edit left for a wiki this page has not opened stands on the line, and its press opens that wiki.
 *
 * ONE TAB, ONE NAME (`tab-name.ts`), each walk in Chromium and in Firefox:
 *   T-a — a reload keeps the name the tab's hello sends.
 *   T-b — a tab duplicated while its twin lives takes a fresh name, and the twin keeps its own.
 *   T-c — reload after reload, some back to back: no loading document finds the leaving one still holding the name.
 *
 * Every wait reads the page's own word (the story painted, the port adaptor at rest); a timeout only bounds a wait.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, firefox, type BrowserContext, type Page } from "playwright";
import { HERM_WIKI_SLUG } from "@lararium/mesh/lar-uris";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";

let baseUrl = "";
const WAIT = Number(process.env["LAR_PAGE_WAIT"] ?? 240_000);
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

type PageHouse = { __larLeft?: boolean; lares: { page?: { adaptor: { quiescent(): boolean } } }; $tw: { wiki: { addTiddler(fields: Record<string, string>): void; deleteTiddler(title: string): void; getTiddlerText(title: string): string | null; tiddlerExists(title: string): boolean } } };

/** The document that stands now painted its story and seated its port; a document the walk marked as left never answers. */
const stands = (page: Page, what: string): Promise<unknown> =>
  page.waitForFunction(() => (window as unknown as PageHouse).__larLeft !== true && document.querySelector(".tc-story-river .tc-tiddler-frame") !== null && (window as unknown as PageHouse).lares?.page !== undefined, undefined, { timeout: WAIT })
    .catch((error: unknown) => { throw new Error(`${what}: no page stood: ${String(error)}`); });
async function stoodPage(context: BrowserContext, label: string): Promise<Page> {
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error(`[${label}] ${e.message}`));
  await page.goto(baseUrl);
  await stands(page, label);
  return page;
}
/** The page owes the house nothing: every write it sent has its answer. */
const landed = (page: Page, what: string): Promise<unknown> =>
  page.waitForFunction(() => (window as unknown as PageHouse).lares.page!.adaptor.quiescent(), undefined, { timeout: 60_000 })
    .catch(() => { throw new Error(`${what}: the write never landed at the vessel (the adaptor still holds it)`); });
const textOf = (page: Page, title: string): Promise<string | null> =>
  page.evaluate((t) => { const wiki = (window as unknown as PageHouse).$tw.wiki; return wiki.tiddlerExists(t) ? wiki.getTiddlerText(t) : null; }, title);
/** The writes this browser's storage holds for a later page, by key. */
const unsent = (page: Page): Promise<string[]> =>
  page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("lares:unsent:")));

/**
 * Change the store and ask the reload IN ONE TURN of the page: no tick runs between them, so the wiki has told no listener
 * of the change when the leave begins. The walk then waits for the document that loads.
 */
async function changeThenReload(page: Page, change: { title: string; text?: string }, what: string): Promise<void> {
  await page.evaluate(({ title, text }) => {
    const house = window as unknown as PageHouse;
    if (text === undefined) house.$tw.wiki.deleteTiddler(title); else house.$tw.wiki.addTiddler({ title, text });
    house.__larLeft = true;
    location.reload();
  }, change).catch(() => { /* the leaving document may drop the answer */ });
  await stands(page, what);
  await landed(page, what);
}

async function inContext(label: string, walk: (context: BrowserContext) => Promise<void>): Promise<void> {
  const context = await browser.newContext();
  await armTestCustody(context, label);
  try { await walk(context); } finally { await context.close(); }
}

/** Leave by a reload, once nothing of the leaving document can answer the next wait. */
async function reload(page: Page, what: string): Promise<void> {
  await page.evaluate(() => { (window as unknown as PageHouse).__larLeft = true; });
  await page.reload();
  await stands(page, what);
}
/** Rest one write in the page's storage as a page that ended would have left it. */
const leaveEntry = (page: Page, wiki: string, record: { title: string; fields: Record<string, string> }): Promise<void> =>
  page.evaluate(({ wiki, record }) => { localStorage.setItem(`lares:unsent:${sessionStorage.getItem("lares:unsent-tab")}:${wiki}:${record.title}`, JSON.stringify(record)); }, { wiki, record });

test("R1: a new tiddler and a reload in the same turn: the page that loads reads it, and a second tab reads it from the vessel", () => inContext("reload-new", async (context) => {
  const page = await stoodPage(context, "first");
  await changeThenReload(page, { title: "Reload New", text: "typed, then the page left at once" }, "R1");
  assert.equal(await textOf(page, "Reload New"), "typed, then the page left at once", "R1: the page that loads reads the tiddler");
  const second = await stoodPage(context, "second");
  assert.equal(await textOf(second, "Reload New"), "typed, then the page left at once", "R1: a second tab reads it from the vessel");
}));

test("R2/R3: an edit and a delete, each with a reload in the same turn: the edited words stand and the deleted title stays gone", () => inContext("reload-edit", async (context) => {
  const page = await stoodPage(context, "first");
  await page.evaluate(() => { const wiki = (window as unknown as PageHouse).$tw.wiki; wiki.addTiddler({ title: "Reload Edit", text: "first words" }); wiki.addTiddler({ title: "Reload Gone", text: "leaves soon" }); });
  await landed(page, "R2 first words");
  await changeThenReload(page, { title: "Reload Edit", text: "second words, an edit of a standing tiddler" }, "R2");
  assert.equal(await textOf(page, "Reload Edit"), "second words, an edit of a standing tiddler", "R2: the page that loads reads the edited words");
  assert.equal(await textOf(page, "Reload Gone"), "leaves soon", "R3 CONTROL: the tiddler stands before its delete");
  await changeThenReload(page, { title: "Reload Gone" }, "R3");
  assert.equal(await textOf(page, "Reload Gone"), null, "R3: the deleted title stays gone");
  const second = await stoodPage(context, "second");
  assert.equal(await textOf(second, "Reload Edit"), "second words, an edit of a standing tiddler", "R2: a second tab reads the edit from the vessel");
  assert.equal(await textOf(second, "Reload Gone"), null, "R3: a second tab finds the title gone");
}));

test("R4: the tab ends with no pagehide; another tab of this browser takes the write it left and sends it", () => inContext("reload-crash", async (context) => {
  const page = await stoodPage(context, "first");
  const cdp = await context.newCDPSession(page);
  const crashed = new Promise<void>((resolve) => page.once("crash", () => resolve()));
  // The write and the renderer's end ride one protocol message each, back to back; the page hears no leave signal.
  await page.evaluate(() => { (window as unknown as PageHouse).$tw.wiki.addTiddler({ title: "Reload Crash", text: "typed, then the tab ended" }); });
  void cdp.send("Page.crash").catch(() => { /* the renderer ended, and the answer with it */ });
  await crashed;
  const second = await stoodPage(context, "second");
  await second.waitForFunction((t) => (window as unknown as PageHouse).$tw.wiki.tiddlerExists(t), "Reload Crash", { timeout: 60_000 })
    .catch(() => { throw new Error("R4: the second tab never took the write the ended tab left"); });
  await landed(second, "R4");
  assert.equal(await textOf(second, "Reload Crash"), "typed, then the tab ended", "R4: the second tab reads the write");
  const third = await stoodPage(context, "third");
  assert.equal(await textOf(third, "Reload Crash"), "typed, then the tab ended", "R4: a third tab reads it from the vessel");
}));

test("R5 CONTROL: a write the house answered leaves nothing in the page's storage", () => inContext("reload-control", async (context) => {
  const page = await stoodPage(context, "first");
  const held = await page.evaluate(() => {
    (window as unknown as PageHouse).$tw.wiki.addTiddler({ title: "Reload Control", text: "answered words" });
    return Object.keys(localStorage).filter((key) => key.startsWith("lares:unsent:")).length;
  });
  assert.equal(held, 1, "the write rests in the page's storage in the turn it lands in the store");
  await landed(page, "R5");
  assert.deepEqual(await unsent(page), [], "the answered write left the page's storage");
}));

test("R6: the saving line speaks: the replay's words after a reload mid-save, a refused save by title and code across a reload, and none once the edit goes", () => inContext("reload-says", async (context) => {
  // Every line the page painted where a person could read it, by document: the replay's own line leaves at the house's answer.
  await context.addInitScript(() => {
    const said: string[] = [];
    (window as unknown as { __larSaid: string[] }).__larSaid = said;
    new MutationObserver(() => { for (const each of document.querySelectorAll<HTMLElement>(".lar-saving > div")) { const text = each.innerText.trim(); if (text !== "" && !said.includes(text)) said.push(text); } })
      .observe(document, { subtree: true, childList: true, characterData: true });
  });
  const page = await stoodPage(context, "first");
  assert.equal(await page.locator(".lar-saving").count(), 0, "R6 CONTROL: a page that owes nothing draws no line");
  // The entry an earlier page leaves, in the store's own form: a real reload races its write to the vessel, and either may win (R1).
  await leaveEntry(page, HERM_WIKI_SLUG, { title: "Reload Says", fields: { text: "typed, then the page left at once" } });
  await reload(page, "R6 replay");
  await landed(page, "R6 replay");
  assert.equal(await textOf(page, "Reload Says"), "typed, then the page left at once", "R6: the edit an earlier page left stands");
  const said = await page.evaluate(() => (window as unknown as { __larSaid: string[] }).__larSaid);
  assert.ok(said.includes("sending 1 that an earlier page left"), `R6: the page that loads says what an earlier one left; it said ${JSON.stringify(said)}`);

  // More fields than the port reads, so the save gets refused by code.
  await page.evaluate(() => { (window as unknown as PageHouse).$tw.wiki.addTiddler({ title: "Reload Refused", text: "typed words", ...Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`f${i}`, "x"])) }); });
  const line = page.locator('.lar-saving-refused[data-lar-saving="Reload Refused"]');
  await line.waitFor({ timeout: 30_000 });
  assert.match(await line.innerText(), /^not saved: Reload Refused \(too-many-fields\)/, "R6: the refused save shows its title and code");
  if (process.env["LAR_SAVING_SHOTS"]) await page.screenshot({ path: `${process.env["LAR_SAVING_SHOTS"]}/refused.png` });
  // The next page shows the same line and the words as typed, and sends nothing of it.
  await page.evaluate(() => { (window as unknown as PageHouse).__larLeft = true; });
  page.on("dialog", (dialog) => { void dialog.accept(); });
  await page.reload();
  await stands(page, "R6 refused, reloaded");
  await line.waitFor({ timeout: 30_000 });
  assert.equal(await page.locator(".tc-alert").count(), 0, "R6: the alert spoke on the page that heard the refusal, and says nothing here");
  assert.equal(await textOf(page, "Reload Refused"), "typed words", "R6: the next page shows the refused words as typed");
  if (process.env["LAR_SAVING_SHOTS"]) await page.screenshot({ path: `${process.env["LAR_SAVING_SHOTS"]}/refused-reloaded.png` });
  await line.getByRole("button", { name: "Let this edit go" }).click();
  await line.waitFor({ state: "detached", timeout: 30_000 });
  assert.equal(await textOf(page, "Reload Refused"), null, "R6: the house held no copy, so the tiddler leaves with its edit");
  assert.deepEqual(await unsent(page), [], "R6: nothing of it waits for a later page");
}));

const shot = async (page: Page, name: string): Promise<void> => { if (process.env["LAR_SAVING_SHOTS"]) await page.screenshot({ path: `${process.env["LAR_SAVING_SHOTS"]}/${name}.png` }); };

test("R7: a 3 MB tiddler saves, stands after a reload and reaches a second tab; a 17 MB one does too, and the line says it stays here", () => inContext("reload-large", async (context) => {
  const page = await stoodPage(context, "first");
  page.on("dialog", (dialog) => { void dialog.accept(); });
  const add = (title: string, size: number): Promise<void> => page.evaluate(({ title, size }) => { (window as unknown as PageHouse).$tw.wiki.addTiddler({ title, text: "kalo and rain\n".repeat(Math.ceil(size / 14)).slice(0, size) }); }, { title, size });
  const MB = 1024 * 1024;
  await add("Reload Picture", 3 * MB);
  await landed(page, "R7 3 MB");
  assert.equal(await page.locator(".lar-saving").count(), 0, "R7: a saved 3 MB tiddler owes nothing and draws no line");
  assert.equal(await page.locator(".tc-alert").count(), 0, "R7: and raises no alert");
  assert.deepEqual(await unsent(page), [], "R7: the house answered it");
  await reload(page, "R7 reloaded");
  assert.equal((await textOf(page, "Reload Picture"))?.length, 3 * MB, "R7: the page that loads reads it whole");
  await add("Reload Tome", 17 * MB);
  await landed(page, "R7 17 MB");
  const line = page.locator('.lar-saving-here[data-lar-saving="Reload Tome"]');
  await line.waitFor({ timeout: 30_000 });
  assert.match(await line.innerText(), /^Reload Tome: saved here; too large to reach your other devices yet$/, "R7: the line says where it rests");
  await shot(page, "here");
  await reload(page, "R7 reloaded again");
  await line.waitFor({ timeout: 30_000 });
  assert.equal((await textOf(page, "Reload Tome"))?.length, 17 * MB, "R7: 17 MB stands after a reload");
  const second = await stoodPage(context, "second");
  assert.equal((await textOf(second, "Reload Picture"))?.length, 3 * MB, "R7: a second tab reads the 3 MB from the vessel");
}));

test("R8: a refused edit too large for the page's storage says so after a reload, and that its words left with the page", () => inContext("reload-lost", async (context) => {
  const page = await stoodPage(context, "first");
  page.on("dialog", (dialog) => { void dialog.accept(); });
  await page.evaluate(() => { (window as unknown as PageHouse).$tw.wiki.addTiddler({ title: "Reload Lost", text: "w".repeat(6_000_000), ...Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`f${i}`, "x"])) }); });
  const line = page.locator('.lar-saving-refused[data-lar-saving="Reload Lost"]');
  await line.waitFor({ timeout: 30_000 });
  assert.match(await line.innerText(), /^not saved: Reload Lost \(too-many-fields\) Let this edit go/, "R8: the words still stand on this page, so the line offers both buttons");
  await reload(page, "R8 reloaded");
  await line.waitFor({ timeout: 30_000 });
  assert.match(await line.innerText(), /^not saved: Reload Lost \(too-many-fields\); its words left with the page/, "R8: the next page names the loss");
  assert.equal(await textOf(page, "Reload Lost"), null, "R8: no words stand here");
  await shot(page, "lost");
  await line.getByRole("button", { name: "Clear this line" }).click();
  await line.waitFor({ state: "detached", timeout: 30_000 });
  assert.deepEqual(await unsent(page), [], "R8: nothing of it waits");
}));

test("R9: an edit left for a wiki this page has not opened stands on the line, and its press opens that wiki", () => inContext("reload-left", async (context) => {
  const page = await stoodPage(context, "first");
  page.on("dialog", (dialog) => { void dialog.accept(); });
  // As an earlier page of this tab leaves it when that page ends beside an open wiki.
  await leaveEntry(page, "library", { title: "Reload Left", fields: { text: "typed in another wiki" } });
  await reload(page, "R9 reloaded");
  const line = page.locator('.lar-saving-left[data-lar-saving="lar://library/#Reload%20Left"]');
  await line.waitFor({ timeout: 30_000 });
  assert.match(await line.innerText(), /^waits for its wiki: lar:\/\/library\/#Reload%20Left Open its wiki/, "R9: the line names the full address");
  await shot(page, "left");
  await line.getByRole("button", { name: "Open its wiki" }).click();
  await page.waitForFunction(() => (window as unknown as PageHouse).$tw.wiki.tiddlerExists("$:/temp/lares/wikis/library"), undefined, { timeout: 30_000 })
    .catch(() => { throw new Error("R9: the press opened no wiki"); });
}));

/**
 * Watch one tab's name from outside the page's code: every hello the page posts, every name its tab store takes, and each
 * answer the lock manager gives a document that asks to hold a stored name. The two logs ride the tab's own session store,
 * so they outlast each reload.
 */
const watchName = (): void => {
  const hellos: string[] = [];
  (window as unknown as { __larHellos: string[] }).__larHellos = hellos;
  for (const proto of [Worker.prototype, MessagePort.prototype] as unknown as { postMessage: (...args: unknown[]) => void }[]) {
    const post = proto.postMessage;
    proto.postMessage = function (this: unknown, ...args: unknown[]) {
      const msg = args[0] as { t?: string; tabSession?: string } | null;
      if (msg?.t === "hello" && typeof msg.tabSession === "string") hellos.push(msg.tabSession);
      return post.apply(this, args);
    };
  }
  const set = Storage.prototype.setItem;
  const log = (key: string, value: string): void => set.call(sessionStorage, key, JSON.stringify([...JSON.parse(sessionStorage.getItem(key) ?? "[]") as string[], value]));
  Storage.prototype.setItem = function (this: Storage, key: string, value: string) {
    if (this === sessionStorage && key === "lares:unsent-tab") log("walk:minted", value);
    set.call(this, key, value);
  };
  const request = LockManager.prototype.request as unknown as (...args: unknown[]) => Promise<unknown>;
  (LockManager.prototype as unknown as { request: unknown }).request = function (this: LockManager, name: string, ...rest: unknown[]) {
    const [options, callback] = rest as [{ ifAvailable?: boolean }, ((lock: unknown) => unknown) | undefined];
    if (!name.startsWith("lares:unsent-tab:") || typeof callback !== "function" || !options.ifAvailable) return request.call(this, name, ...rest);
    return request.call(this, name, options, (lock: unknown) => { log("walk:claims", lock ? "free" : "held"); return callback(lock); });
  };
};

/** The name this document's hello sent: the walk waits for the hello itself. */
const helloName = async (page: Page): Promise<string> => {
  await page.waitForFunction(() => ((window as unknown as { __larHellos?: string[] }).__larHellos?.length ?? 0) > 0, undefined, { timeout: WAIT });
  return page.evaluate(() => (window as unknown as { __larHellos: string[] }).__larHellos[0]!);
};
const storedName = (page: Page): Promise<string | null> => page.evaluate(() => sessionStorage.getItem("lares:unsent-tab"));
const logged = (page: Page, key: "walk:minted" | "walk:claims"): Promise<string[]> => page.evaluate((k) => JSON.parse(sessionStorage.getItem(k) ?? "[]") as string[], key);

/**
 * A walk of the tab's name waits on the hello, which the page posts while its vessel boots. A full stand takes more than the
 * name asks, and the built page paints no story in this host's headless Firefox; Chromium alone also waits for the story.
 */
for (const [engine, type] of [["chromium", chromium], ["firefox", firefox]] as const) {
  const named = async (label: string, walk: (context: BrowserContext, page: Page) => Promise<void>): Promise<void> => {
    const launched = await type.launch({ headless: true });
    try {
      const context = await launched.newContext();
      await armTestCustody(context, `${label}-${engine}`);
      await context.addInitScript(watchName);
      const page = await context.newPage();
      page.on("pageerror", (e) => console.error(`[${label}-${engine}] ${e.message}`));
      await page.goto(baseUrl);
      await helloName(page);
      if (engine === "chromium") await stands(page, label);
      await walk(context, page);
    } finally { await launched.close(); }
  };
  /** Reload and wait for the loading document's hello. */
  const reloaded = async (page: Page): Promise<string> => { await page.reload(); return helloName(page); };

  test(`T-a (${engine}): a reload keeps the tab's name in the hello`, () => named("name-reload", async (_context, page) => {
    const before = await helloName(page);
    assert.equal(before, await storedName(page), "the hello sends the name the tab stores");
    assert.equal(await reloaded(page), before, "the page that loads sends the same name");
  }));

  test(`T-b (${engine}): a duplicate of a living tab takes a fresh name, and the living tab keeps its own`, () => named("name-twin", async (context, page) => {
    const original = await helloName(page);
    // `window.open` copies the opener's session store, as a duplicated tab does.
    const [twin] = await Promise.all([context.waitForEvent("page"), page.evaluate(() => { window.open(location.href); })]);
    const fresh = await helloName(twin);
    assert.notEqual(fresh, original, "the duplicate's hello sends a name of its own");
    assert.equal(await storedName(twin), fresh, "the duplicate stores that name");
    assert.equal(await storedName(page), original, "the living tab keeps its name");
    assert.equal(await reloaded(twin), fresh, "the duplicate keeps its own name across a reload");
    assert.equal(await reloaded(page), original, "the living tab keeps its name across a reload");
  }));

  test(`T-c (${engine}): a run of reloads, some back to back: no document finds the leaving one still holding the name`, () => named("name-run", async (_context, page) => {
    const first = await helloName(page);
    // Reloads of a page whose story painted (Chromium), then reloads that wait for the hello alone.
    for (let i = 0; i < 6; i++) { await reloaded(page); if (engine === "chromium") await stands(page, `T-c standing ${i}`); }
    for (let i = 0; i < 6; i++) await reloaded(page);
    // Bursts that ask the next reload before the loading document has said anything. A reload the engine drops mid-load
    // counts for nothing below: the claims count the documents that reached the lock.
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 3; j++) await page.reload({ waitUntil: i % 2 === 0 ? "commit" : "domcontentloaded" }).catch(() => {});
      await reloaded(page);
    }
    // Reloads the page asks of itself, the turn its own hello left.
    for (let i = 0; i < 10; i++) {
      await page.evaluate(() => { (window as unknown as PageHouse).__larLeft = true; location.reload(); }).catch(() => {});
      await page.waitForFunction(() => (window as unknown as PageHouse).__larLeft !== true && ((window as unknown as { __larHellos?: string[] }).__larHellos?.length ?? 0) > 0, undefined, { timeout: WAIT });
    }
    const claims = await logged(page, "walk:claims");
    console.log(`[T-c ${engine}] documents that asked to hold the stored name: ${claims.length}, found it held: ${claims.filter((c) => c === "held").length}, names minted: ${(await logged(page, "walk:minted")).length}`);
    assert.ok(claims.length >= 20, `the run reached the lock at least twenty times (${claims.length})`);
    assert.equal(claims.filter((c) => c === "held").length, 0, "no loading document found the name held");
    assert.deepEqual(await logged(page, "walk:minted"), [first], "one name for the whole run");
    assert.equal(await helloName(page), first);
    // A READING, NOT A CLAIM: what the same tab's next navigation, and the way back, find. The leaving document may rest in
    // the engine's back cache and keep its lock there.
    await page.goto(`${baseUrl}/?next`);
    const next = await helloName(page);
    await page.goBack();
    const back = await helloName(page);
    console.log(`[T-c ${engine}] same-tab navigation keeps the name: ${next === first}; the way back keeps it: ${back === next}; found held in all: ${(await logged(page, "walk:claims")).filter((c) => c === "held").length}`);
  }));
}
