#!/usr/bin/env node
/**
 * frame-look — stand the built page once in a throwaway browser, run a look over it, keep only the pictures.
 *
 *   node tools/frame-look.mjs <steps.mjs> <shots-dir>
 *
 * A LOOK LEAVES PICTURES AND NOTHING ELSE. The browser context lives in memory (no profile folder), the page boots from the
 * build's own shipped seed under the test custody (no scratch house), and the preview server ends with the look. A look
 * that fails ends the same way.
 *
 * The steps module's default export receives `{ page, shot, open, frame, add, settle }`:
 *   shot(name)        a picture of the viewport into the shots folder, as `<name>.png`
 *   open(title)       navigate the story to a page
 *   frame(title)      the story frame's locator for a page
 *   add(fields)       put one tiddler into the page's own wiki
 *   settle()          wait for the page's adaptor to say its writes rest
 * and may return any JSON value, which the look prints.
 *
 * Exit: 0 the look ran · 1 the page never stood or a step threw · 64 usage.
 *
 * Playwright, vite and the test custody resolve from this repository, never from a bench path.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const USAGE = "usage: frame-look.mjs <steps.mjs> <shots-dir>";
/** A picture's file name from a look's own word for it: letters, digits, dot and dash stay, the rest read as a dash. Pure. */
export const shotName = (name) => `${String(name).replace(/[^A-Za-z0-9.-]+/g, "-").replace(/^-+|-+$/g, "") || "shot"}.png`;
/** The preview's address, read out of what it printed, or null while it has said none. Pure. */
export const previewAddress = (said) => { const at = /http:\/\/127\.0\.0\.1:(\d+)/.exec(said); return at ? `http://127.0.0.1:${at[1]}` : null; };

async function look(stepsPath, shots) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), ".."), web = join(root, "packages/lararium-web");
  const require = createRequire(join(web, "package.json"));
  const { chromium } = require("playwright");
  const { armTestCustody } = await import(pathToFileURL(join(root, "packages/lararium-node/dist/probes/browser-test-custody.js")).href);
  const steps = (await import(pathToFileURL(resolve(stepsPath)).href)).default;
  mkdirSync(shots, { recursive: true });
  const preview = spawn(process.execPath, [join(web, "node_modules/vite/bin/vite.js"), "preview", "--host", "127.0.0.1", "--port", "0", "--strictPort"],
    { cwd: web, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" } });
  let browser = null;
  try {
    const base = await new Promise((done, fail) => {
      let said = "";
      preview.stdout.on("data", (chunk) => { said += String(chunk); const at = previewAddress(said); if (at) done(at); });
      preview.once("exit", (code) => fail(new Error(`the preview left (${code}): ${said.slice(-400)}`)));
    });
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await armTestCustody(context, "frame-look");
    const page = await context.newPage();
    const faults = [];
    page.on("pageerror", (error) => faults.push(String(error).slice(0, 260)));
    await page.goto(base);
    // clockless: H — the harness decides: Playwright asks a timeout of every wait, and 0 seats none. Whoever called ends a look that never stands.
    await page.waitForFunction(() => document.querySelector(".tc-story-river .tc-tiddler-frame") !== null && window.lares?.page !== undefined, undefined, { timeout: 0 });
    const said = await steps({
      page,
      shot: (name) => page.screenshot({ path: join(shots, shotName(name)) }),
      open: (title) => page.evaluate((t) => new window.$tw.Story({ wiki: window.$tw.wiki }).navigateTiddler(t), title),
      frame: (title) => page.locator(`.tc-story-river .tc-tiddler-frame[data-tiddler-title="${String(title).replace(/"/g, '\\"')}"]`),
      add: (fields) => page.evaluate((f) => window.$tw.wiki.addTiddler(new window.$tw.Tiddler(f)), fields),
      settle: () => page.waitForFunction(() => window.lares.page.adaptor.quiescent(), undefined, { timeout: 0 }),
    });
    console.log(JSON.stringify({ said: said ?? null, faults }, null, 1));
    return 0;
  } catch (error) {
    console.error(`frame-look: ${String(error?.stack ?? error).slice(0, 1200)}`);
    return 1;
  } finally {
    await browser?.close().catch(() => {});
    preview.kill("SIGTERM");
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [steps, shots] = process.argv.slice(2);
  if (!steps || !shots) { console.error(USAGE); process.exit(64); }
  process.exit(await look(steps, shots));
}
