#!/usr/bin/env node
/**
 * page-walk — walk one page in a real Chromium on a kept profile, and say what stood.
 *
 *   node tools/page-walk.mjs <profile-dir> <url> [screenshot.png]
 *
 * It opens the profile (`launchPersistentContext`, so a second walk meets the same browser storage a person's return would),
 * goes to the URL, and waits on the page's own word: `window.lares.painted`, which answers `{ painted: true }` once the story
 * river paints, or `{ fault }` where an island faulted, the page's wiki failed to stand, or the vessel ended. A page that says
 * neither word within the shore bound (`LAR_PAGE_WALK_LIMIT_MS`, 180000 by default; 0 lifts it) ends as its own outcome, "the
 * splash stays", with the splash's words.
 *
 * It prints one JSON object (plugins, the tiddler count, the standing canon tiddler, alerts, the phases, the splash's words),
 * then the console lines that speak of the floor, the boot, a refusal, the seed or a fault.
 *
 * Exit: 0 painted · 1 fault (its line printed) · 2 the splash stays · 64 usage.
 *
 * Playwright resolves from this repository's own modules, never from a bench path.
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const USAGE = "usage: page-walk.mjs <profile-dir> <url> [screenshot.png]";
export const LINE = /floor|boot|refused|seed|fault|canon|build|plugin|genesis/i;

/** What one walk read off the page, as the exit and the line a keeper prints. Pure. */
export function verdictOf(outcome) {
  if (outcome && outcome.painted === true) return { exit: 0, line: "painted" };
  if (outcome && outcome.fault) return { exit: 1, line: `fault ${outcome.fault.wiki}: ${outcome.fault.error}` };
  return { exit: 2, line: `the splash stays: ${outcome && outcome.splash ? outcome.splash : "the page said neither painted nor fault"}` };
}

/** Read the page once its word landed. Runs in the page. */
const readPage = () => {
  const w = window.$tw && window.$tw.wiki;
  const titles = (filter) => (w ? w.filterTiddlers(filter) : []);
  const fields = (title) => { const t = w && w.getTiddler(title); return t ? Object.fromEntries(Object.entries(t.fields).map(([k, v]) => [k, String(v).slice(0, 400)])) : null; };
  let phases = null;
  try { phases = w ? JSON.parse(w.getTiddlerText("$:/temp/lares/vessel/phases") || "null") : null; } catch { phases = null; }
  return {
    hasWiki: Boolean(w),
    frames: document.querySelectorAll(".tc-story-river .tc-tiddler-frame").length,
    plugins: titles("[plugin-type[plugin]]"),
    tiddlers: titles("[all[tiddlers]!is[system]]").length,
    standing: fields("$:/temp/lares/canon/standing"),
    alerts: titles("[all[tiddlers]tag[$:/tags/Alert]]"),
    phases,
    splash: (document.body.innerText || "").slice(0, 400),
  };
};

async function walk(dir, url, shot) {
  const require = createRequire(import.meta.url);
  const { chromium } = require("playwright");
  // THE SHORE CLOCK: a browser stands as a foreign island, so this one bound enters here, at the shore, and names its own outcome
  // ("the splash stays"). It decides nothing inside the house; `LAR_PAGE_WALK_LIMIT_MS=0` lifts it for a caller that holds its own.
  const limit = Number(process.env.LAR_PAGE_WALK_LIMIT_MS ?? 180000);
  const context = await chromium.launchPersistentContext(dir, { headless: true });
  const lines = [];
  try {
    const page = context.pages()[0] ?? await context.newPage();
    page.on("console", (m) => { const text = m.text(); if (LINE.test(text)) lines.push(`[${m.type()}] ${text.slice(0, 260)}`); });
    page.on("pageerror", (e) => lines.push(`[pageerror] ${String(e).slice(0, 260)}`));
    const began = Date.now();
    await page.goto(url);
    // The page's own promise: it stands on `window.lares` from the entry module's first run.
    const word = page.waitForFunction(() => Boolean(window.lares && window.lares.painted), undefined, { timeout: limit })
      .then(() => page.evaluate(() => window.lares.painted), () => null).catch(() => null);
    const bound = limit > 0 ? new Promise((resolve) => { setTimeout(() => resolve(null), limit).unref(); }) : new Promise(() => {});
    const outcome = await Promise.race([word, bound]);
    const read = await page.evaluate(readPage).catch((error) => ({ hasWiki: false, splash: `unread: ${String(error).slice(0, 200)}` }));
    if (shot) await page.screenshot({ path: shot, fullPage: false }).catch(() => {});
    const verdict = verdictOf(outcome ?? { splash: read.splash });
    console.log(JSON.stringify({ url, ms: Date.now() - began, outcome: outcome ?? "neither", verdict: verdict.line, ...read }, null, 1));
    console.log(lines.slice(0, 60).join("\n"));
    if (verdict.exit !== 0) console.error(`page-walk: ${verdict.line}`);
    return verdict.exit;
  } finally { await context.close(); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [dir, url, shot] = process.argv.slice(2);
  if (!dir || !url) { console.error(USAGE); process.exit(64); }
  process.exit(await walk(dir, url, shot));
}
