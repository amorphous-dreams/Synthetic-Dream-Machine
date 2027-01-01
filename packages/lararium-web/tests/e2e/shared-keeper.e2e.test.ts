/**
 * e2e/shared-keeper — ONE KEEPER FOR ONE ORIGIN, TWO TABS (the course card "a keeper stands in the browser", trials 1 and 2).
 *
 * A default build served on the loopback, driven by Chromium. Tab A founds a face; tab B follows. Tab A reloads, tab B takes
 * the floor and builds a new vessel worker.
 *
 *   founding   a founding through the shared keeper stands a vessel. Chromium's SharedWorker offers no `Worker`, so the page
 *              starts the keeper's ward worker (`page-ward.ts`).
 *   reload     the keeper found by name holds the sealed place open at every reading across the reload, and it admitted the
 *              bundle and the floor; no tab asks an unlock, since the names of the tabs that opened a face rest beside its key at
 *              the keeper (`noteFaceOpenedBy`). A tab that joins still asks once.
 *
 * Every wait rests on the page's own word; no clock decides a reading.
 */
import assert from "node:assert/strict";
import { execFileSync, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Page } from "playwright";
import { standPreview, vite } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

const root = resolve(import.meta.dirname, "../../../..");
let baseUrl = "", walkOut = "";
let preview: ChildProcess | undefined;
// clockless: H — every wait below rests on the page's own word; Playwright demands a number, and zero names no limit.

beforeAll(async () => {
  walkOut = mkdtempSync(resolve(tmpdir(), "lar-shared-keeper-"));
  execFileSync(process.execPath, [vite, "build", "--outDir", walkOut, "--emptyOutDir"],
    { cwd: resolve(root, "packages/lararium-web"), stdio: "ignore" });
  const stood = await standPreview(walkOut);
  preview = stood.child; baseUrl = stood.baseUrl;
});
afterAll(async () => { preview?.kill("SIGTERM"); if (walkOut) rmSync(walkOut, { recursive: true, force: true }); });

type W = { lares: any; __asks: string[]; __tabs: string[]; __keeper?: MessagePort; __notes: string[] };

const stood = (page: Page) => page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as W).lares?.page !== undefined, undefined, { timeout: LIMIT })
  .then(() => page.evaluate(() => (window as unknown as W).lares.painted));

/** Each ask this document raised, by kind (the test door answers it, so the count alone tells whether the person got asked). */
const watchAsks = (context: BrowserContext) => context.addInitScript(() => {
  const w = window as unknown as W; w.__asks = [];
  const seen = new WeakSet<Element>();
  new MutationObserver(() => {
    for (const n of document.querySelectorAll<HTMLElement>(".ceremony-ask")) if (!seen.has(n)) { seen.add(n); w.__asks.push(n.dataset["ask"] ?? "unnamed"); }
  }).observe(document, { childList: true, subtree: true });
});

/** This tab's face selection (the face its hello names, kept per tab) and its place among the origin's tabs. */
const reading = (page: Page) => page.evaluate(() => { const s = (window as unknown as W).lares.boot.state(); return { face: sessionStorage.getItem("lares:tab-face"), tab: s.stood?.tab ?? null }; });

/** Ask the keeper found by name its hand `status`; null where the build emits no shared keeper. */
async function keeperStatus(page: Page): Promise<any> {
  const closure = JSON.parse(readFileSync(resolve(walkOut, "bundle-closure.json"), "utf8")) as { files: Array<{ path: string }> };
  const url = closure.files.map((f) => f.path).find((p) => /^\/assets\/keeper\.shared-worker-[^/]*\.js$/.test(p));
  if (!url) return null;
  return page.evaluate((at) => new Promise((done) => {
    const shared = new SharedWorker(at, { type: "module", name: "lares-keeper" });
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = (e) => done(e.data);
    shared.port.start();
    shared.port.postMessage({ t: "hand", verb: "status" }, [port2]);
  }), url);
}

/** While the mark stands, a loading document finds no SharedWorker, so it builds the dedicated keeper a page built before. */
const NO_SHARED = "test:no-shared-worker";
const maskShared = (context: BrowserContext) => context.addInitScript((mark) => {
  if (localStorage.getItem(mark) !== null) delete (window as unknown as { SharedWorker?: unknown }).SharedWorker;
}, NO_SHARED);

async function standing(engine: typeof chromium, label: string) {
  const browser = await engine.launch({ headless: true });
  const context = reportsWaits(await browser.newContext());
  await maskShared(context);
  await watchAsks(context);
  await armTestCustody(context, `${label}-${engine.name()}`);
  const faults: string[] = [];
  const step = (words: string) => process.stdout.write(`[${label} ${engine.name()}] ${words}\n`);
  const tab = async (name: string): Promise<Page> => {
    const page = await context.newPage();
    page.on("pageerror", (e) => faults.push(`[${name}] ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") step(`${name} says ${m.text().slice(0, 300)}`); });
    await page.goto(baseUrl);
    return page;
  };
  return { context, faults, step, tab, close: async () => { await context.close(); await browser.close(); } };
}

/** Ask the person's found-face door and read whether the boot after it stands a vessel or ends. */
async function found(page: Page): Promise<string> {
  await Promise.all([page.waitForEvent("load"), page.evaluate(() => (window as unknown as W).lares.foundFace("gecko"))]);
  await page.waitForFunction(() => { const s = (window as unknown as W).lares?.boot?.state(); return s?.ended || (s?.stood && document.querySelector(".tc-story-river") !== null); }, undefined, { timeout: LIMIT });
  return page.evaluate(() => { const s = (window as unknown as W).lares.boot.state(); return s.ended ? `ended ${s.ended.why}` : "stands"; });
}

// The full page stands on Chromium alone: Playwright's Firefox stalls the vessel at `bootstrap-kept` with or without this keeper
// (`shared-keeper-doors` reads the keeper half on both engines).
test("T2 chromium — a founding stands through the shared keeper", async () => {
  const run = await standing(chromium, "shared-founding");
  try {
    const first = await run.tab("first");
    await stood(first);
    assert.equal(await found(first), "stands", "the founding's boot stands a vessel");
  } finally { await run.close(); }
});

test("T1 T2 chromium — a reload of the first tab leaves the second its face, unasked, under one keeper that admitted the bundle", async () => {
  const run = await standing(chromium, "shared-keeper");
  const { step } = run;
  try {
    // The founding runs on the dedicated keeper (the test above reads why); from the mark's lift every load shares one keeper.
    const first = await run.tab("first");
    await stood(first);
    await first.evaluate((mark) => localStorage.setItem(mark, "1"), NO_SHARED);
    await first.reload();
    await stood(first);
    assert.equal(await found(first), "stands", "the dedicated keeper founds a face");
    await first.evaluate((mark) => localStorage.removeItem(mark), NO_SHARED);
    await first.reload();
    await stood(first);
    const founded = await reading(first);
    assert.equal(founded.face !== null, true, "tab one wears the face it founded");
    step("tab one stands on the shared keeper, unlocked once");

    const second = await run.tab("second");
    await stood(second);
    step(`tab two asked while joining ${JSON.stringify(await second.evaluate(() => (window as unknown as W).__asks.slice()))}`);
    const before = await reading(second);
    assert.deepEqual([before.tab, before.face === founded.face], ["follower", true], "tab two follows and wears the same face");

    await second.evaluate(() => {
      const w = window as unknown as W; w.__asks.length = 0; w.__tabs = [];
      w.lares.boot.on((e: any) => { if (e.kind === "stood") w.__tabs.push(e.stood.tab); });
    });
    // Tab two reads the keeper by name from before the reload until it stands as owner: every reading tells whether the
    // thread that holds the keys stood and held the place open.
    let watching = true;
    const held = new Set<string>();
    const look = async () => { const st = await keeperStatus(second); held.add(`ok=${String(st?.ok)} place=${String(st?.v?.place)} lit=${String(st?.v?.faces?.filter((f: any) => f.lit).length)} sessions=${String(st?.v?.sessions)}`); };
    await look();
    const watch = (async () => { while (watching) await look(); })();
    await first.reload();
    step("tab one reloaded");
    await second.waitForFunction(() => (window as unknown as W).__tabs.includes("owner"), undefined, { timeout: LIMIT });
    await stood(first);
    watching = false; await watch;
    const after = await reading(second);
    const asks = { second: await second.evaluate(() => (window as unknown as W).__asks.slice()), first: await first.evaluate(() => (window as unknown as W).__asks.slice()) };
    step(`asks after the reload ${JSON.stringify(asks)}; tab two ${after.tab}, same face ${String(after.face === founded.face)}`);
    step(`keeper readings across the reload ${JSON.stringify([...held])}`);
    assert.deepEqual([...held].filter((line) => !line.startsWith("ok=true place=true lit=1 ")), [], "the keeper holds the place and the face open at every reading");
    const status = await keeperStatus(second);
    step(`admitted roots: images=${JSON.stringify(status.v?.roots?.images?.map((i: any) => i.act))} floors=${JSON.stringify(status.v?.roots?.floors?.map((f: any) => f.act))}`);
    assert.deepEqual([status.v.roots.images.length, status.v.roots.floors.length], [1, 1], "the keeper admitted one image and one floor");
    assert.equal(after.face === founded.face, true, "tab two keeps its face");
    assert.deepEqual(asks, { second: [], first: [] }, "no tab asks the person anything across the reload");
    assert.deepEqual(run.faults, [], "no page threw");
  } finally { await run.close(); }
});

test("T5 chromium — a keeper worker that never starts ends the start by name in every tab, and another try in place stands the vessel", async () => {
  const run = await standing(chromium, "keeper-unstarted");
  try {
    // While the mark stands, a loading document's keeper address leads nowhere, as a file the peer lost would.
    await run.context.addInitScript(() => {
      const w = window as unknown as { SharedWorker?: unknown; Worker: typeof Worker };
      const Whole = window.SharedWorker;
      w.SharedWorker = class extends Whole { constructor(at: string | URL, opts?: string | WorkerOptions) { super(/keeper/.test(String(at)) && localStorage.getItem("test:keeper-works") === null ? "/assets/no-such-keeper.js" : at, opts); } };
    });
    const ends = async (page: Page, name: string): Promise<void> => {
      await page.waitForFunction(() => { const s = (window as unknown as W).lares?.boot?.state(); return s?.ended || s?.stood; }, undefined, { timeout: LIMIT });
      const ended = await page.evaluate(() => (window as unknown as W).lares.boot.state().ended);
      run.step(`${name} says ${JSON.stringify(ended)}`);
      assert.equal(ended?.refusal, "keeper-failed", `${name} hears why`);
    };
    const first = await run.tab("first"), second = await run.tab("second");
    await ends(first, "first"); await ends(second, "second");
    await first.evaluate(() => { localStorage.setItem("test:keeper-works", "1"); (window as unknown as W).lares.boot.again(); });
    await stood(first);
  } finally { await run.close(); }
});
