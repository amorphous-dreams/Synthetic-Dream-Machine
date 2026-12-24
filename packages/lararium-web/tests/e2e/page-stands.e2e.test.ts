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
