/**
 * e2e/page-stands — THE SERVED PAGE COMES FROM A TIDDLER AND STANDS AS STOCK TIDDLYWIKI.
 *
 * The built page boots in a real Chromium on a fresh origin, served by a preview of the build the Pronaos serves.
 *
 *   P1 — the served html came from the house's template tiddler: the node-side engine renders
 *        `lar:///ha.ka.ba/lararium/tw5/ui/page-shell` from the checkout's canon, and the served document equals that render
 *        line for line outside the three things Vite rewrites (the entry script's built path, its preload links, the splash's
 *        minified style). CONTROL: a render from an edited template differs on a line the served page holds.
 *   P2 — the splash shows, then leaves: it stands in the parsed document before the wiki paints, and the core's own `render`
 *        startup removes it (`tc-remove-when-wiki-loaded`).
 *   P3 — the herm stands first, under the wiki's island: `[herm] the herm stands` reaches a console before the page's engine paints.
 *   P4 — the stock story paints a herm page: `.tc-story-river` holds a tiddler frame of the house's landing, and the engine
 *        seats `$tw.lares.here` and `$tw.lares.callDoor`.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
// @ts-expect-error a plain node module, read by the build and by this walk alike
import { PAGE_SHELL, bootShellWiki, renderShell, renderShellFrom } from "../../scripts/render-shell.mjs";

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

/** The lines Vite leaves alone: everything but the entry script, its preload links and the splash's style block. */
const stable = (html: string): string[] => html.replace(/<style>[\s\S]*?<\/style>/g, "").split("\n").map((line) => line.trim())
  .filter((line) => line !== "" && !line.startsWith("<script ") && !line.startsWith('<link rel="modulepreload"'));

test("P1: the served html equals the engine's render of the template tiddler; CONTROL: an edited template renders another page", async () => {
  const served = await (await fetch(`${baseUrl}/`)).text();
  const rendered: string = await renderShell();
  assert.deepEqual(stable(served), stable(rendered), "the served document holds the render's lines");
  assert.match(served, /<div class="tc-remove-when-wiki-loaded lar-page-splash"/, "the splash rides the TopBody seam");
  assert.match(served, /<link id="faviconLink" rel="icon"/, "the favicon link wears stock's id");
  assert.equal((served.match(/<script /g) ?? []).length, 1, "one script");
  assert.match(served, /<script type="module" crossorigin src="\/assets\/index-[\w-]+\.js"><\/script>/, "the one script names the built page entry");
  const engine = await bootShellWiki();
  const template = engine.wiki.getTiddler(PAGE_SHELL).fields as Record<string, string>;
  engine.setTiddler({ title: PAGE_SHELL, type: template["type"]!, text: template["text"]!.replace('content="Lararium" />', 'content="Edited" />') });
  assert.notDeepEqual(stable(renderShellFrom(engine)), stable(served), "an edit of the template changes the render");
});

test("P2/P3/P4: the splash shows then leaves, the herm stands first, and the stock story paints a herm page", async () => {
  const context = await browser.newContext();
  await armTestCustody(context, "page-stands");
  // The splash as the parser left it, read before any module runs to its end.
  await context.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      (window as Window & { __larSplashAtParse?: boolean }).__larSplashAtParse = document.querySelector(".tc-remove-when-wiki-loaded.lar-page-splash") !== null;
    });
  });
  const page = await context.newPage();
  const faults: string[] = [];
  const said: string[] = [];
  page.on("pageerror", (e) => faults.push(`[page] ${e.message}`));
  page.on("console", (m) => said.push(m.text()));
  page.on("worker", (w) => { (w as unknown as { on(event: "console", listener: (m: { text(): string }) => void): void }).on("console", (m) => said.push(m.text())); });
  try {
    await page.goto(baseUrl);
    assert.equal(await page.evaluate(() => (window as Window & { __larSplashAtParse?: boolean }).__larSplashAtParse), true, "the splash stands in the parsed page");
    try {
      await page.waitForFunction(() => document.querySelector(".tc-story-river .tc-tiddler-frame") !== null, undefined, { timeout: WAIT });
    } catch (error) {
      const state = await page.evaluate(() => {
        const boot = (window as unknown as { lares?: { boot?: { state(): { phases: string[]; ended: unknown; stood: { activeWikiId?: string } | null } } } }).lares?.boot?.state();
        return { phases: boot?.phases, ended: boot?.ended, stood: boot?.stood?.activeWikiId ?? null, line: document.querySelector("[data-lar-boot-line]")?.textContent, heard: (window as unknown as { lares?: { portHeard?: unknown } }).lares?.portHeard, body: document.body.className,
          children: [...document.body.children].map((el) => `${el.tagName.toLowerCase()}.${el.className}`).slice(0, 12),
          tw: (() => { const tw = (window as unknown as { $tw?: { wiki?: { getTiddlerText(t: string): unknown; getTiddlerList(t: string): string[] }; rootWidget?: unknown; boot?: { remainingStartupModules?: Array<{ name?: string }>; executedStartupModules?: Record<string, boolean> } } }).$tw;
            return tw?.wiki ? { alerts: (tw.wiki as unknown as { filterTiddlers(f: string): string[] }).filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/Alert]]").map((t) => `${t}: ${String(tw.wiki!.getTiddlerText(t)).slice(0, 700)}`), browser: (tw as { browser?: unknown }).browser, container: (() => { const c = (tw as { pageContainer?: HTMLElement }).pageContainer; return c ? { connected: c.isConnected, parent: c.parentNode?.nodeName, html: c.innerHTML.length, sameDoc: c.ownerDocument === document } : null; })(), layout: tw.wiki.getTiddlerText("$:/layout"), story: tw.wiki.getTiddlerList("$:/StoryList"), root: tw.rootWidget !== undefined, remaining: tw.boot?.remainingStartupModules?.map((m) => m.name), ran: Object.keys(tw.boot?.executedStartupModules ?? {}) } : null; })() };
      });
      throw new Error(`no story frame painted: ${JSON.stringify(state)}; faults: ${faults.join(" | ")}; errors: ${said.filter((l) => /error|refus|throw|fail|cannot/i.test(l)).slice(0, 12).map((l) => l.slice(0, 300)).join(" | ")}; said: ${said.slice(-25).join(" | ")}; ${String(error)}`);
    }
    const reading = await page.evaluate(() => {
      const tw = (window as unknown as { $tw?: { lares?: { here?: unknown; callDoor?: unknown }; wiki: { getTiddlerList(title: string): string[] } } }).$tw;
      return {
        splash: document.querySelectorAll(".tc-remove-when-wiki-loaded").length,
        frames: [...document.querySelectorAll(".tc-story-river .tc-tiddler-frame")].map((frame) => frame.getAttribute("data-tiddler-title")),
        container: document.querySelector("body > .tc-page-container-wrapper, body .tc-page-container") !== null,
        shadowHosts: [...document.querySelectorAll("*")].filter((el) => el.shadowRoot !== null).length,
        here: tw?.lares?.here, callDoor: typeof tw?.lares?.callDoor, story: tw?.wiki.getTiddlerList("$:/StoryList"),
        phases: (window as unknown as { lares: { boot: { state(): { phases: string[] } } } }).lares.boot.state().phases,
      };
    });
    assert.equal(reading.splash, 0, "the core's render startup removed the splash");
    assert.equal(reading.container, true, "the stock page container stands in the document's own body");
    assert.equal(reading.shadowHosts, 0, "no shadow root holds the wiki");
    assert.ok(reading.frames.includes("lar:///ha.ka.ba/lares/docs/welcome"), `the story paints the house's landing (frames: ${reading.frames.join(", ")})`);
    assert.deepEqual(reading.story, reading.frames, "the painted river reads the stock story list");
    assert.equal(typeof reading.here, "string", "$tw.lares.here stands");
    assert.equal(reading.callDoor, "function", "$tw.lares.callDoor stands");
    // The herm stands FIRST: no other wiki's island binds ahead of its line. The page's own wiki names the herm, so the herm's own
    // binding leads that line, as one start of one wiki reads.
    const hermAt = said.findIndex((line) => line.includes("[herm] the herm stands"));
    const binds = said.flatMap((line, at) => line.includes("[mount] binding") ? [{ line, at }] : []);
    const ahead = binds.filter(({ line, at }) => at < hermAt && !/\[mount\] binding (?:ready )?\S*\bherm\b/.test(line));
    assert.ok(hermAt >= 0, "the vessel says the herm stands");
    assert.ok(binds.length > 0, "the page's wiki binds");
    assert.deepEqual(ahead.map(({ line }) => line), [], `no wiki but the herm binds before the herm stands (herm at ${hermAt})`);
    assert.deepEqual(faults, [], "no page error while the vessel boots and the wiki paints");
  } finally { await context.close(); }
});

type PageHouse = { lares: { page?: { unkept(): string[]; tw: unknown }; boot: { state(): { stood: { tab: string; vessel: { ports: { close(binding: string): void } } } | null } }; portBinding?: string } ; $tw: { wiki: { addTiddler(fields: Record<string, string>): void; deleteTiddler(title: string): void; getTiddlerText(title: string): string | null; tiddlerExists(title: string): boolean; filterTiddlers(filter: string): string[] } } };

/** A page of the walk, stood: the stock story painted and the port adaptor seated. */
async function stoodPage(context: Awaited<ReturnType<typeof browser.newContext>>, label: string): Promise<Awaited<ReturnType<typeof context.newPage>>> {
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error(`[${label}] ${e.message}`));
  if (process.env["LAR_PAGE_SPANS"]) page.on("console", (m) => { if (m.text().includes("[kernel]")) console.log(`[${label}] ${m.text()}`); });
  await page.goto(baseUrl);
  await page.waitForFunction(() => document.querySelector(".tc-story-river .tc-tiddler-frame") !== null && (window as unknown as PageHouse).lares.page !== undefined, undefined, { timeout: WAIT });
  return page;
}
const write = (page: Awaited<ReturnType<typeof stoodPage>>, title: string, text: string): Promise<void> =>
  page.evaluate(([t, x]) => { (window as unknown as PageHouse).$tw.wiki.addTiddler({ title: t!, text: x! }); }, [title, text]);
/** Every write of the page rests at the vessel: its own unsaved mark reads empty, asked after TiddlyWiki told its listeners. */
const landed = (page: Awaited<ReturnType<typeof stoodPage>>, what: string): Promise<unknown> =>
  page.evaluate(() => new Promise<void>((told) => { setTimeout(told, 0); }))
    .then(() => page.waitForFunction(() => (window as unknown as PageHouse).lares.page!.unkept().length === 0, undefined, { timeout: 60_000 }))
    .catch(async () => { throw new Error(`${what}: still only in this page: ${JSON.stringify(await page.evaluate(() => (window as unknown as PageHouse).lares.page!.unkept()))}`); });
const textOf = (page: Awaited<ReturnType<typeof stoodPage>>, title: string): Promise<string | null> =>
  page.evaluate((t) => { const wiki = (window as unknown as PageHouse).$tw.wiki; return wiki.tiddlerExists(t) ? wiki.getTiddlerText(t) : null; }, title);

/** A fresh context under the test custody route, closed after `walk`. */
async function inContext(label: string, walk: (context: Awaited<ReturnType<typeof browser.newContext>>) => Promise<void>): Promise<void> {
  const context = await browser.newContext();
  await armTestCustody(context, label);
  try { await walk(context); } finally { await context.close(); }
}

test("W1/W2: a write and a delete rest at the vessel, and a second page reads both", () => inContext("page-writes", async (context) => {
  const first = await stoodPage(context, "first");
  await write(first, "Walk Note", "written on the page");
  await write(first, "Walk Gone", "leaves soon");
  await landed(first, "W1");
  await first.evaluate(() => (window as unknown as PageHouse).$tw.wiki.deleteTiddler("Walk Gone"));
  await landed(first, "W2 delete");
  const second = await stoodPage(context, "second");
  assert.equal(await textOf(second, "Walk Note"), "written on the page", "W1: a second page reads the note");
  assert.equal(await textOf(second, "Walk Gone"), null, "W2: the deleted note stays gone on a second page");
}));

test("C1: a call from the page runs through the house's own door and reads the words typed just before it", () => inContext("page-calls", async (context) => {
  const page = await stoodPage(context, "first");
  const said = await page.evaluate(async () => {
    const tw = (window as unknown as { $tw: { wiki: { addTiddler(f: Record<string, string>): void }; lares: { call(word: string, params: Record<string, unknown>): Promise<Record<string, unknown>> } } }).$tw;
    const ask = (word: string, params: Record<string, unknown>) => tw.lares.call(word, params).then((answer) => JSON.stringify(answer), (e: Error) => `refused: ${e.message}`);
    tw.wiki.addTiddler({ title: "Walk Asked", text: "typed in the turn of the call" });
    const get = await ask("get", { title: "Walk Asked" });
    const put = await ask("put", { title: "Walk Put", text: "put by a call", create: "true" });
    return { get, put, unknown: await ask("lar:///no.such.act", {}) };
  });
  assert.match(said.get, /typed in the turn of the call/, "a get reads the page's newest words");
  assert.match(said.unknown, /^refused: /, "CONTROL: an act nobody holds refuses");
  assert.doesNotMatch(said.put, /^refused/, `a put lands: ${said.put}`);
  await page.waitForFunction(() => (window as unknown as PageHouse).$tw.wiki.getTiddlerText("Walk Put") === "put by a call", undefined, { timeout: 30_000 })
    .catch(() => { throw new Error(`the page never showed what its own call put: ${said.put}`); });
}));

test("D1: the house's panels stand on the page, and a press runs at the vessel and paints back", () => inContext("page-panels", async (context) => {
  const said: string[] = [];
  const hear = (m: { text(): string }): void => { said.push(m.text()); };
  const page = await stoodPage(context, "first");
  page.on("console", hear);
  for (const worker of page.workers()) (worker as unknown as { on(event: "console", listener: typeof hear): void }).on("console", hear);
  const switcher = () => page.evaluate(() => {
    const fields = ((window as unknown as { $tw: { wiki: { getTiddler(t: string): { fields: Record<string, unknown> } | undefined } } }).$tw.wiki.getTiddler("$:/temp/lares/switcher")?.fields ?? {});
    return { surface: String(fields["surface"] ?? ""), refused: String(fields["refused"] ?? ""), list: String(fields["list"] ?? "") };
  });
  await page.evaluate(() => { (window as unknown as { $tw: { wiki: { addTiddler(f: Record<string, unknown>): void } } }).$tw.wiki.addTiddler({ title: "$:/StoryList", list: ["$:/lares/ui/working-surface"] }); });
  await page.waitForSelector(".lares-switch-btn", { timeout: 60_000 }).catch(async () => { throw new Error(`no wiki listed on the switcher: ${JSON.stringify(await switcher())}`); });
  const before = await switcher();
  const other = before.surface === "herm" ? "daemon" : "herm";
  await page.evaluate(() => {
    const w = window as unknown as { __verse: unknown[]; $tw: { wiki: { addEventListener(t: string, h: (e: unknown) => void): void } } };
    w.__verse = [];
    w.$tw.wiki.addEventListener("tm-verse-event", (e) => { w.__verse.push(JSON.parse(JSON.stringify(e))); });
  });
  await page.click(`.lares-switch-btn[data-lares-wiki="${other}"]`);
  await page.waitForFunction((was) => {
    const fields = (window as unknown as { $tw: { wiki: { getTiddler(t: string): { fields: Record<string, unknown> } | undefined } } }).$tw.wiki.getTiddler("$:/temp/lares/switcher")?.fields ?? {};
    return String(fields["surface"] ?? "") !== was || String(fields["refused"] ?? "") !== "";
  }, before.surface, { timeout: 60_000 }).catch(async () => { throw new Error(`the press on ${other} painted nothing back: ${JSON.stringify({ before, after: await switcher(), verse: await page.evaluate(() => (window as unknown as { __verse: unknown[] }).__verse), summon: await page.evaluate(() => { const wiki = (window as unknown as PageHouse).$tw.wiki; return wiki.filterTiddlers("[prefix[lar:///lararium.local.vm/]]"); }), said: said.slice(-12), alerts: await page.evaluate(() => { const wiki = (window as unknown as PageHouse).$tw.wiki; return wiki.filterTiddlers("[tag[$:/tags/Alert]]").map((t) => wiki.getTiddlerText(t)); }) })}`); });
  assert.deepEqual({ ...(await switcher()), list: "" }, { surface: other, refused: "", list: "" }, "the press showed the wiki it named");
}));

test("W3 (A1): the owner tab closes, the tab that followed takes the floor, and its next write lands and reads back on a third page", () => inContext("page-owner-closes", async (context) => {
  const first = await stoodPage(context, "first");
  const second = await stoodPage(context, "second");
  assert.equal(await second.evaluate(() => (window as unknown as PageHouse).lares.boot.state().stood!.tab), "follower", "the second tab follows the first");
  await first.close();
  await second.waitForFunction(() => (window as unknown as PageHouse).lares.boot.state().stood?.tab === "owner", undefined, { timeout: WAIT });
  await write(second, "Walk Survivor", "written by the tab that stayed");
  await landed(second, "W3");
  const third = await stoodPage(context, "third");
  assert.equal(await textOf(third, "Walk Survivor"), "written by the tab that stayed", "W3: the surviving tab's note stands on a third page");
}));

test("W5 (A1 gap): the owner tab closes while the follower's handoff still runs; the follower stands on its own vessel and its write lands", () => inContext("page-owner-closes-mid-handoff", async (context) => {
  const first = await stoodPage(context, "first");
  const second = await context.newPage();
  second.on("pageerror", (e) => console.error(`[second] ${e.message}`));
  second.on("console", (m) => { if (/\[page\]|\[vessel\]/.test(m.text())) console.error(`[second] ${m.text().slice(0, 300)}`); });
  await second.goto(baseUrl);
  // The follower stands on the owner's vessel, and its own wiki does not stand yet.
  await second.waitForFunction(() => (window as unknown as { lares?: { boot?: { state(): { stood: unknown } } } }).lares?.boot?.state().stood != null, undefined, { timeout: WAIT, polling: 20 });
  const midHandoff = await second.evaluate(() => {
    const house = (window as unknown as { lares: { page?: unknown; boot: { state(): { stood: { tab: string } | null } } } }).lares;
    return { engine: house.page !== undefined, tab: house.boot.state().stood?.tab ?? null };
  });
  await first.close();
  assert.deepEqual(midHandoff, { engine: false, tab: "follower" }, "the walk closed the owner inside the follower's handoff");
  await second.waitForFunction(() => document.querySelector(".tc-story-river .tc-tiddler-frame") !== null && (window as unknown as PageHouse).lares.page !== undefined, undefined, { timeout: WAIT })
    .catch(async () => {
      const seen = await second.evaluate(() => {
        const house = (window as unknown as { lares: { portHeard?: unknown; boot: { state(): { phases: readonly string[]; stood: { tab: string } | null; ended: unknown } } } }).lares;
        const state = house.boot.state();
        return JSON.stringify({ phases: state.phases, tab: state.stood?.tab ?? null, ended: state.ended, heard: house.portHeard, splash: (document.querySelector("[data-lar-boot-line]") ?? document.body).textContent?.trim().slice(0, 300) });
      }).catch((e: unknown) => String(e));
      throw new Error(`W5: the follower never stood after its owner closed mid-handoff; the page reads ${seen}`);
    });
  await write(second, "Walk Mid Handoff", "written after the owner left mid-handoff");
  await landed(second, "W5");
  const third = await stoodPage(context, "third");
  assert.equal(await textOf(third, "Walk Mid Handoff"), "written after the owner left mid-handoff", "W5: the note stands on a third page");
}));

test("A3: a change still on its way holds the leave, and a landed one frees it", () => inContext("page-leave-hold", async (context) => {
  const page = await stoodPage(context, "first");
  const leaveHeld = (): Promise<boolean> => page.evaluate(() => { const event = new Event("beforeunload", { cancelable: true }) as BeforeUnloadEvent; const answer = window.onbeforeunload?.call(window, event); return (typeof answer === "string" && answer.length > 0) || event.defaultPrevented; });
  await landed(page, "A3 start");
  assert.equal(await leaveHeld(), false, `CONTROL: a page with nothing in flight lets the leave go: ${JSON.stringify(await page.evaluate(() => (window as unknown as PageHouse).lares.page!.unkept()))}`);
  const heldAtWrite = await page.evaluate(async () => {
    (window as unknown as PageHouse).$tw.wiki.addTiddler({ title: "Draft of 'Walk Note'", "draft.of": "Walk Note", "draft.title": "Walk Note", text: "unkept words" });
    // The wiki tells its listeners of a change on its own tick; the write stands in flight from then until an island answers.
    await Promise.resolve(); await Promise.resolve();
    const event = new Event("beforeunload", { cancelable: true }) as BeforeUnloadEvent; const answer = window.onbeforeunload?.call(window, event);
    return (typeof answer === "string" && answer.length > 0) || event.defaultPrevented;
  });
  assert.equal(heldAtWrite, true, "a draft not yet at the house holds the leave");
  await landed(page, "A3 draft");
  assert.equal(await leaveHeld(), false, "the landed draft frees the leave");
}));
