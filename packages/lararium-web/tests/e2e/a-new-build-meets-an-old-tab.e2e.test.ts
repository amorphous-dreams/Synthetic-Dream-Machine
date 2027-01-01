/**
 * e2e/a-new-build-meets-an-old-tab — A RELEASE LANDS WHILE A TAB STANDS OPEN (the course card "a keeper stands in the browser", trial 3).
 *
 * One tab founds a face on this build. The server then holds a build whose keeper wire speaks another protocol. A second tab opens and
 * still runs the build this browser keeps, since a newer one waits for the person (`kept-build.ts`). The person takes it there while the
 * first tab holds a word on its way. Both tabs end on the new code, the word stands, and the older build leaves the browser.
 *
 * Every wait rests on the page's own word; no clock decides a reading.
 */
import assert from "node:assert/strict";
import { execFileSync, type ChildProcess } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Page } from "playwright";
import { standPreview, vite } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

const web = resolve(import.meta.dirname, "../..");
let baseUrl = "", here = "", next = "";
let preview: ChildProcess | undefined;

const buildTo = (tag: string, config: string[] = []): string => {
  const out = mkdtempSync(join(tmpdir(), `lar-${tag}-`));
  execFileSync(process.execPath, [vite, "build", ...config, "--outDir", out, "--emptyOutDir"], { cwd: web, stdio: "ignore" });
  return out;
};
beforeAll(async () => {
  next = buildTo("next-build", ["--config", resolve(import.meta.dirname, "next-build.config.ts")]);
  here = buildTo("this-build");
  const stood = await standPreview(here);
  preview = stood.child; baseUrl = stood.baseUrl;
});
afterAll(() => { preview?.kill("SIGTERM"); for (const dir of [here, next]) if (dir) rmSync(dir, { recursive: true, force: true }); });

type W = { lares: any; __asks: string[] };
const step = (words: string) => process.stdout.write(`[new-build] ${words}\n`);
const settles = async (page: Page): Promise<string> => {
  await page.waitForFunction(() => { const s = (window as unknown as W).lares?.boot?.state(); return s?.ended || (s?.stood && document.querySelector(".tc-story-river") !== null); }, undefined, { timeout: LIMIT });
  return page.evaluate(() => { const s = (window as unknown as W).lares.boot.state(); return s.ended ? `ended: ${s.ended.why}` : `stands as ${s.stood.tab}`; });
};
const asked = (page: Page) => page.evaluate(() => (window as unknown as W).__asks.slice());
const face = (page: Page) => page.evaluate(() => sessionStorage.getItem("lares:tab-face"));

test("an accept in one tab turns the other once its words rest, and neither loses its house", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = reportsWaits(await browser.newContext()), faults: string[] = [];
    await context.addInitScript(() => {
      const w = window as unknown as W, seen = new WeakSet<Element>(); w.__asks = [];
      new MutationObserver(() => { for (const n of document.querySelectorAll<HTMLElement>(".ceremony-ask")) if (!seen.has(n)) { seen.add(n); w.__asks.push(n.dataset["ask"] ?? "unnamed"); } })
        .observe(document, { childList: true, subtree: true });
    });
    await armTestCustody(context, "new-build");
    const tab = async (name: string): Promise<Page> => {
      const page = await context.newPage();
      page.on("pageerror", (e) => { faults.push(`[${name}] ${e.message}`); step(`${name} threw ${e.message.slice(0, 300)}`); });
      page.on("console", (m) => { if (m.type() === "error" || /skew|keeper/i.test(m.text())) step(`${name} says ${m.text().slice(0, 300)}`); });
      await page.goto(baseUrl);
      return page;
    };
    const cdp = await browser.newBrowserCDPSession();
    const keepers = async (): Promise<string[]> => ((await cdp.send("Target.getTargets", { filter: [{}] } as never)) as { targetInfos: { type: string; url: string }[] }).targetInfos
      .filter((t) => t.type === "shared_worker").map((t) => t.url.split("/").at(-1)!).sort();

    const old = await tab("old");
    step(`old ${await settles(old)}`);
    await Promise.all([old.waitForEvent("load"), old.evaluate(() => (window as unknown as W).lares.foundFace("gecko"))]);
    step(`old after its founding: ${await settles(old)}; asked ${JSON.stringify(await asked(old))}`);
    const founded = await face(old), before = await keepers();
    step(`keepers with one tab: ${JSON.stringify(before)}`);

    // The page keeps its own build after it stands, and a release that lands before then finds a browser that keeps nothing.
    await old.waitForFunction(() => Boolean((window as unknown as W).lares.boot.state().build?.standing), undefined, { timeout: LIMIT });
    step("this browser keeps the build its tab runs");
    for (const name of readdirSync(here)) rmSync(join(here, name), { recursive: true, force: true });
    cpSync(next, here, { recursive: true });
    step("the server holds the new build");

    const fresh = await tab("fresh");
    const beside = await settles(fresh);
    step(`fresh beside the old tab: ${beside}; asked ${JSON.stringify(await asked(fresh))}; same face ${String(await face(fresh) === founded)}`);
    step(`keepers with two tabs: ${JSON.stringify(await keepers())}`);
    const code = (page: Page) => page.evaluate(() => document.querySelector<HTMLScriptElement>('script[type="module"][src]')!.src.split("/").at(-1)!);
    assert.equal(await code(fresh), await code(old), "a tab opened after the release runs the build this browser keeps");
    // Only the tab that leads asks the peer for its build, as it takes the lead: the old tab reloads, and the fresh one leads.
    await old.reload();
    await fresh.waitForFunction(() => (window as unknown as W).lares.boot.state().stood?.tab === "owner", undefined, { timeout: LIMIT });
    step(`old reloaded on its own build: ${await settles(old)}; asked ${JSON.stringify(await asked(old))}`);
    await fresh.waitForFunction(() => (window as unknown as W).lares.boot.state().build?.waiting?.verified === true, undefined, { timeout: LIMIT });
    step("the new build waits, whole, for the person");
    // The old tab changes a page in the same breath as the accept: the word must outlive the turn.
    const [older, newer] = [await code(old), "the word written as the build changed"];
    await old.evaluate((text) => { const tw = (window as unknown as W).lares.page.tw; tw.wiki.addTiddler(new tw.Tiddler({ title: "a last word", text })); }, newer);
    const taken = await fresh.evaluate(() => (window as unknown as W).lares.boot.takeBuild());
    assert.ok(taken.taken, `the person takes the waiting build (${JSON.stringify(taken)})`);
    const said = await asked(fresh);
    step(`the accept asked ${JSON.stringify(said)}`);
    assert.equal(said.filter((kind) => kind === "hand").length, 1, "code that will hold the keys waits on the person's passphrase, once");
    await fresh.reload();
    const turned = await settles(fresh);
    step(`fresh on the new build: ${turned}; asked ${JSON.stringify(await asked(fresh))}; same face ${String(await face(fresh) === founded)}; code turned ${String(await code(fresh) !== older)}`);
    await old.waitForFunction((was) => { const src = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src; return src !== undefined && !src.endsWith(was); }, older, { timeout: LIMIT });
    const followed = await settles(old);
    step(`old turned by itself: ${followed}; asked ${JSON.stringify(await asked(old))}; same face ${String(await face(old) === founded)}`);
    await old.waitForFunction((text) => (window as unknown as W).lares.page?.tw.wiki.getTiddlerText("a last word") === text, newer, { timeout: LIMIT });
    step("the last word stands after the turn");
    step(`fresh beside it: ${await settles(fresh)}; keepers ${JSON.stringify(await keepers())}`);
    await old.waitForFunction(async () => (await caches.keys()).filter((name) => name.startsWith("lares-build-")).length === 1, undefined, { timeout: LIMIT });
    step("one build rests in this browser");

    await old.close();
    step("the old tab closed");
    await fresh.waitForFunction(() => { const s = (window as unknown as W).lares.boot.state(); return s.ended || s.stood?.tab === "owner"; }, undefined, { timeout: LIMIT });
    const alone = await settles(fresh);
    step(`fresh alone: ${alone}; same face ${String(await face(fresh) === founded)}; keepers ${JSON.stringify(await keepers())}`);

    assert.match(beside, /^stands/, "the new tab stands beside the old one");
    assert.match(turned, /^stands/, "the tab that took the new build stands");
    assert.match(followed, /^stands/, "the other tab turns to the new build and stands");
    assert.match(alone, /^stands/, "the new tab goes on once the old one closes");
    assert.equal(await face(fresh), founded, "the new tab wears the face the person chose");
    assert.deepEqual(faults, [], "no page threw");
  } finally { await browser.close(); }
});
