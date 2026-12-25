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
}, 60_000);
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

/** The lines Vite leaves alone: everything but the entry script, its preload links and the splash's style block. */
const stable = (html: string): string[] => html.replace(/<style>[\s\S]*?<\/style>/g, "").split("\n").map((line) => line.trim())
  .filter((line) => line !== "" && !line.startsWith("<script ") && !line.startsWith('<link rel="modulepreload"'));

test("P1: the served html equals the engine's render of the template tiddler; CONTROL: an edited template renders another page", { timeout: 120_000 }, async () => {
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

test("P2/P3/P4: the splash shows then leaves, the herm stands first, and the stock story paints a herm page", { timeout: 420_000 }, async () => {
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
    // The herm stands FIRST: its line reaches the console before any island binds to the page's port.
    const hermAt = said.findIndex((line) => line.includes("[herm] the herm stands"));
    const bindAt = said.findIndex((line) => line.includes("[mount] binding"));
    assert.ok(hermAt >= 0 && bindAt > hermAt, `the herm stands before the wiki's island binds (herm at ${hermAt}, binding at ${bindAt})`);
    assert.ok(said.some((line) => line.includes("[herm] the herm stands")), `the herm stands under the page (heard: ${said.filter((l) => l.includes("herm")).slice(0, 6).join(" | ") || "nothing of the herm"}; phases: ${reading.phases.join(", ")})`);
    assert.deepEqual(faults, [], "no page error while the vessel boots and the wiki paints");
  } finally { await context.close(); }
});

type PageHouse = { lares: { page?: { adaptor: { quiescent(): boolean }; tw: unknown }; boot: { state(): { stood: { tab: string; vessel: { ports: { close(binding: string): void } } } | null } }; portBinding?: string } ; $tw: { wiki: { addTiddler(fields: Record<string, string>): void; deleteTiddler(title: string): void; getTiddlerText(title: string): string | null; tiddlerExists(title: string): boolean; filterTiddlers(filter: string): string[] } } };

/** A page of the walk, stood: the stock story painted and the port adaptor seated. */
async function stoodPage(context: Awaited<ReturnType<typeof browser.newContext>>, label: string): Promise<Awaited<ReturnType<typeof context.newPage>>> {
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error(`[${label}] ${e.message}`));
  await page.goto(baseUrl);
  await page.waitForFunction(() => document.querySelector(".tc-story-river .tc-tiddler-frame") !== null && (window as unknown as PageHouse).lares.page !== undefined, undefined, { timeout: WAIT });
  return page;
}
const write = (page: Awaited<ReturnType<typeof stoodPage>>, title: string, text: string): Promise<void> =>
  page.evaluate(([t, x]) => { (window as unknown as PageHouse).$tw.wiki.addTiddler({ title: t!, text: x! }); }, [title, text]);
/** The page's writes all landed at the vessel: nothing pends and nothing waits its turn. */
const landed = (page: Awaited<ReturnType<typeof stoodPage>>, what: string): Promise<unknown> =>
  page.waitForFunction(() => (window as unknown as PageHouse).lares.page!.adaptor.quiescent(), undefined, { timeout: 60_000 })
    .catch(() => { throw new Error(`${what}: the write never landed at the vessel (the adaptor still holds it)`); });
const textOf = (page: Awaited<ReturnType<typeof stoodPage>>, title: string): Promise<string | null> =>
  page.evaluate((t) => { const wiki = (window as unknown as PageHouse).$tw.wiki; return wiki.tiddlerExists(t) ? wiki.getTiddlerText(t) : null; }, title);

/** A fresh context under the test custody route, closed after `walk`. */
async function inContext(label: string, walk: (context: Awaited<ReturnType<typeof browser.newContext>>) => Promise<void>): Promise<void> {
  const context = await browser.newContext();
  await armTestCustody(context, label);
  try { await walk(context); } finally { await context.close(); }
}

test("W1/W2: a write and a delete cross the port, and a second page reads both from the vessel", { timeout: 600_000 }, () => inContext("page-writes", async (context) => {
  const first = await stoodPage(context, "first");
  await write(first, "Walk Note", "written through the port");
  await write(first, "Walk Gone", "leaves soon");
  await landed(first, "W1");
  await first.evaluate(() => (window as unknown as PageHouse).$tw.wiki.deleteTiddler("Walk Gone"));
  await landed(first, "W2 delete");
  const second = await stoodPage(context, "second");
  assert.equal(await textOf(second, "Walk Note"), "written through the port", "W1: a second page reads the note");
  assert.equal(await textOf(second, "Walk Gone"), null, "W2: the deleted note stays gone on a second page");
}));

test("W4 (A2): a port closed under a standing page reopens at the next write, which lands and reads back on a second page", { timeout: 600_000 }, () => inContext("page-port-gone", async (context) => {
  const first = await stoodPage(context, "first");
  // The walk holds no door that cools the island a page rides (the vessel exposes none), so the port leaves by the vessel's own
  // close door: the island forgets the port, and the next placement comes back refused.
  await first.evaluate(() => { const house = (window as unknown as PageHouse).lares; house.boot.state().stood!.vessel.ports.close(house.portBinding!); });
  await write(first, "Walk After Gone", "sent after the port went");
  await landed(first, "W4");
  const second = await stoodPage(context, "second");
  assert.equal(await textOf(second, "Walk After Gone"), "sent after the port went", "W4: the note written after the port went stands on a second page");
}));

test("W3 (A1): the owner tab closes, the tab that followed takes the floor, and its next write lands and reads back on a third page", { timeout: 600_000 }, () => inContext("page-owner-closes", async (context) => {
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

test("W5 (A1 gap): the owner tab closes while the follower's handoff still runs; the follower stands on its own vessel and its write lands", { timeout: 600_000 }, () => inContext("page-owner-closes-mid-handoff", async (context) => {
  const first = await stoodPage(context, "first");
  const second = await context.newPage();
  second.on("pageerror", (e) => console.error(`[second] ${e.message}`));
  second.on("console", (m) => { if (/\[page\]|\[vessel\]/.test(m.text())) console.error(`[second] ${m.text().slice(0, 300)}`); });
  await second.goto(baseUrl);
  // The follower's handoff began (its island sent a first boot blob) and no engine stands yet.
  await second.waitForFunction(() => {
    const house = (window as unknown as { lares?: { portHeard?: Record<string, number>; page?: unknown } }).lares;
    return (house?.portHeard?.["port:boot"] ?? 0) >= 1;
  }, undefined, { timeout: WAIT, polling: 20 });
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

test("A3: a change still on its way holds the leave, and a landed one frees it", { timeout: 600_000 }, () => inContext("page-leave-hold", async (context) => {
  const page = await stoodPage(context, "first");
  const leaveHeld = (): Promise<boolean> => page.evaluate(() => { const event = new Event("beforeunload", { cancelable: true }) as BeforeUnloadEvent; const answer = window.onbeforeunload?.call(window, event); return (typeof answer === "string" && answer.length > 0) || event.defaultPrevented; });
  assert.equal(await leaveHeld(), false, "CONTROL: a page with nothing in flight lets the leave go");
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

  // A3 GAP: a write the house refuses (here past the size one tiddler may hold) leaves its words in a draft that stands only in
  // this page. That draft holds the leave until the person lets it go.
  await page.evaluate(() => (window as unknown as PageHouse).$tw.wiki.addTiddler({ title: "Walk Too Large", text: "w".repeat(1_300_000) }));
  await page.waitForFunction(() => (window as unknown as { $tw: { wiki: { filterTiddlers(f: string): string[] } } }).$tw.wiki.filterTiddlers("[all[tiddlers]field:draft.of[Walk Too Large]]").length > 0, undefined, { timeout: 30_000 })
    .catch(() => { throw new Error("A3 gap: the refused write left no draft with its words"); });
  await landed(page, "A3 refused write settles");
  assert.equal(await leaveHeld(), true, "A3 gap: a draft that holds refused words holds the leave, with nothing in flight");
  await page.evaluate(() => { const wiki = (window as unknown as { $tw: { wiki: { filterTiddlers(f: string): string[]; deleteTiddler(t: string): void } } }).$tw.wiki; for (const draft of wiki.filterTiddlers("[all[tiddlers]field:draft.of[Walk Too Large]]")) wiki.deleteTiddler(draft); wiki.deleteTiddler("Walk Too Large"); });
  await landed(page, "A3 refused draft let go");
  assert.equal(await leaveHeld(), false, "the leave goes free once the person lets the refused draft go");

  // A WRITE WAITING TO GO AGAIN: the port closes under the page, a write goes, the vessel refuses it, and the adaptor holds it to
  // send again once the port reopens. The walk samples the page between that reset and the reopened port's snapshot: there the
  // title stands in no write in flight, and the leave must still hold.
  const sampled = await page.evaluate(async () => {
    const house = (window as unknown as PageHouse).lares;
    const adaptor = house.page!.adaptor as unknown as { pendingWrites(): { title: string }[]; waitingTitles(): string[] };
    const held = (): boolean => { const event = new Event("beforeunload", { cancelable: true }) as BeforeUnloadEvent; const answer = window.onbeforeunload?.call(window, event); return (typeof answer === "string" && answer.length > 0) || event.defaultPrevented; };
    house.boot.state().stood!.vessel.ports.close(house.portBinding!);
    (window as unknown as PageHouse).$tw.wiki.addTiddler({ title: "Walk Waits To Go Again", text: "sent again after the port reopened" });
    const until = Date.now() + 20_000;
    while (Date.now() < until) {
      const again = adaptor.waitingTitles().includes("Walk Waits To Go Again") && !adaptor.pendingWrites().some((write) => write.title === "Walk Waits To Go Again");
      if (again) return { seen: true, held: held() };
      await new Promise<void>((resolve) => { const channel = new MessageChannel(); channel.port1.onmessage = () => resolve(); channel.port2.postMessage(0); });
    }
    return { seen: false, held: false };
  });
  assert.equal(sampled.seen, true, "the walk caught the write between its reset and its re-send");
  assert.equal(sampled.held, true, "A3 gap: a write waiting to go again holds the leave");
  await landed(page, "A3 re-sent write");
  assert.equal(await leaveHeld(), false, "the re-sent write landed and the leave goes free");
  const reader = await stoodPage(context, "reader");
  assert.equal(await textOf(reader, "Walk Waits To Go Again"), "sent again after the port reopened", "the re-sent write reads back on a second page");
}));
