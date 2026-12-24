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

test("W1-W4: a write and a delete reach the vessel; a second tab keeps writing after the owner tab closes; a port that went under the page reopens and re-sends", { timeout: 900_000 }, async () => {
  const context = await browser.newContext();
  await armTestCustody(context, "page-writes");
  try {
    // W1: a write crosses the port and a fresh page reads it back from the vessel.
    const first = await stoodPage(context, "first");
    await write(first, "Walk Note", "written through the port");
    await landed(first, "W1");
    await first.reload();
    await first.waitForFunction(() => (window as unknown as PageHouse).lares?.page !== undefined, undefined, { timeout: WAIT });
    assert.equal(await textOf(first, "Walk Note"), "written through the port", "W1: the note stands after a reload");
    // W2: a delete crosses too.
    await write(first, "Walk Gone", "leaves soon");
    await landed(first, "W2 write");
    await first.evaluate(() => (window as unknown as PageHouse).$tw.wiki.deleteTiddler("Walk Gone"));
    await landed(first, "W2 delete");
    // W4 (A2): the port goes under the page; the next write reopens it and lands.
    await first.evaluate(() => { const house = (window as unknown as PageHouse).lares; house.boot.state().stood!.vessel.ports.close(house.portBinding!); });
    await write(first, "Walk After Gone", "sent after the port went");
    await landed(first, "W4");
    // W3 (A1): a second tab follows; the owner closes; the follower takes the floor and its write still lands.
    const second = await stoodPage(context, "second");
    assert.equal(await textOf(second, "Walk Gone"), null, "W2: the deleted note stays gone on a fresh page");
    assert.equal(await textOf(second, "Walk After Gone"), "sent after the port went", "W4: the note written after the port went stands on a fresh page");
    assert.equal(await second.evaluate(() => (window as unknown as PageHouse).lares.boot.state().stood!.tab), "follower", "the second tab follows the first");
    await first.close();
    await second.waitForFunction(() => (window as unknown as PageHouse).lares.boot.state().stood?.tab === "owner", undefined, { timeout: WAIT });
    await write(second, "Walk Survivor", "written by the tab that stayed");
    await landed(second, "W3");
    const third = await stoodPage(context, "third");
    assert.equal(await textOf(third, "Walk Survivor"), "written by the tab that stayed", "W3: the surviving tab's note stands on a fresh page");
    // A3: a change still on its way holds the leave; once it landed, the leave goes free.
    const leaveHeld = (): Promise<boolean> => third.evaluate(() => { const event = new Event("beforeunload", { cancelable: true }) as BeforeUnloadEvent; const answer = window.onbeforeunload?.call(window, event); return (typeof answer === "string" && answer.length > 0) || event.defaultPrevented; });
    assert.equal(await leaveHeld(), false, "A3 CONTROL: a page with nothing in flight lets the leave go");
    const heldAtWrite = await third.evaluate(async () => {
      (window as unknown as PageHouse).$tw.wiki.addTiddler({ title: "Draft of 'Walk Note'", "draft.of": "Walk Note", "draft.title": "Walk Note", text: "unkept words" });
      // The wiki tells its listeners of a change on its own tick; the write stands in flight from then until an island answers.
      await Promise.resolve(); await Promise.resolve();
      const event = new Event("beforeunload", { cancelable: true }) as BeforeUnloadEvent; const answer = window.onbeforeunload?.call(window, event);
      return (typeof answer === "string" && answer.length > 0) || event.defaultPrevented;
    });
    assert.equal(heldAtWrite, true, "A3: a draft not yet at the house holds the leave");
    await landed(third, "A3 draft");
    assert.equal(await leaveHeld(), false, "A3: the landed draft frees the leave");
    // A4: a vessel that ends under a standing page says so on the core's alert rail.
    // The walk holds no faithful way to end a vessel, so it proves the door the `ended` event calls: the alert paints on the
    // core's rail with the stock reload button, and settles away.
    await third.evaluate(() => (window as unknown as { lares: { page: { alert(subject: string, text: string): void } } }).lares.page.alert("vessel", `This tab's vessel ended (open): walk\n\n<$button message="tm-browser-refresh">Reload this page</$button>`));
    await third.waitForFunction(() => document.querySelector(".tc-alert .tc-alert-body button") !== null, undefined, { timeout: 10_000 });
    assert.match(await third.evaluate(() => document.querySelector(".tc-alert .tc-alert-body")!.textContent ?? ""), /vessel ended \(open\): walk/, "A4: the alert rail carries the vessel's end");
    await third.evaluate(() => (window as unknown as { lares: { page: { settle(subject: string): void } } }).lares.page.settle("vessel"));
    await third.waitForFunction(() => document.querySelector(".tc-alert") === null, undefined, { timeout: 10_000 });
  } finally { await context.close(); }
});
