/**
 * e2e/pictures — A PERSON OPENS A PAGE THAT HOLDS A PICTURE, walked in a real Chromium over the built page.
 *
 * The record names its picture by hash alone. The page first reads one plain line that names the picture; once this browser's store
 * holds the bytes, opening the page paints it. The record that the island keeps never holds the address this tab drew it from, and a
 * second visit paints from the bytes again.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";

const WAIT = Number(process.env["LAR_PAGE_WAIT"] ?? 240_000);
type Tw = { $tw: any; lares: any };
let baseUrl = "", preview: ChildProcess | undefined, browser: Awaited<ReturnType<typeof chromium.launch>>;
beforeAll(async () => { const stood = await standPreview(process.env["LAR_PAGE_DIST"]); preview = stood.child; baseUrl = stood.baseUrl; browser = await chromium.launch({ headless: true }); });
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const SVG = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24" fill="red"/></svg>`);
const cidOf = (bytes: Buffer): string => createHash("sha256").update(bytes).digest("hex");
const PICTURES = [["lar:///ha.ka.ba/walk/lantern", "image/png", PNG], ["lar:///ha.ka.ba/walk/flame", "image/svg+xml", SVG]] as const;

const stood = async (page: Page): Promise<void> => {
  await page.waitForFunction(() => document.querySelector(".tc-story-river .tc-tiddler-frame") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: WAIT });
};
const settled = (page: Page): Promise<unknown> => page.waitForFunction(() => (window as unknown as Tw).lares.page.adaptor.quiescent(), undefined, { timeout: 60_000 });
const show = (page: Page, titles: readonly string[]): Promise<void> => page.evaluate((list) => {
  const { wiki, Tiddler } = (window as unknown as Tw).$tw; wiki.addTiddler(new Tiddler({ title: "$:/StoryList", list }));
}, [...titles]);
const lineOf = (title: string): string => `[data-tiddler-title="${title}"] .lar-picture-waits`;
/** Each picture's painted width: a browser gives a picture it could not read none. */
const painted = (page: Page, title: string): Promise<unknown> => page.waitForFunction((name) => {
  const img = document.querySelector<HTMLImageElement>(`[data-tiddler-title="${name}"] .tc-tiddler-body img`);
  return img !== null && img.complete && img.naturalWidth > 0;
}, title, { timeout: 60_000 }).catch(async () => { throw new Error(`${title} never painted: ${await page.evaluate((name) => document.querySelector(`[data-tiddler-title="${name}"] .tc-tiddler-body`)?.innerHTML.slice(0, 300), title)}`); });

test("a picture named by its hash waits by name, then paints; the tab's address stays in the tab, and a second visit paints again", async () => {
  const context = await browser.newContext();
  await armTestCustody(context, "pictures");
  try {
    const page = await context.newPage();
    await page.goto(baseUrl);
    await stood(page);
    await page.evaluate((list) => { const { wiki, Tiddler } = (window as unknown as Tw).$tw; for (const fields of list) wiki.addTiddler(new Tiddler(fields)); },
      PICTURES.map(([title, type, bytes]) => ({ title, type, textCid: cidOf(bytes), size: String(bytes.length), _is_skinny: "yes" })));
    await settled(page);
    await show(page, PICTURES.map(([title]) => title));
    for (const [title] of PICTURES) {
      await page.waitForSelector(lineOf(title), { timeout: 30_000 });
      assert.match(await page.innerText(lineOf(title)), /: this picture waits for its bytes\.$/);
      assert.equal(await page.locator(`[data-tiddler-title="${title}"] .tc-tiddler-body img`).count(), 0, "no frame stands around nothing");
    }
    // The bytes reach this browser's store, and the person opens the pages again.
    await page.evaluate(async (list) => {
      const cas = await (await navigator.storage.getDirectory()).getDirectoryHandle("cas", { create: true });
      for (const { cid, bytes } of list) { const out = await (await cas.getFileHandle(cid, { create: true })).createWritable(); await out.write(new Uint8Array(bytes)); await out.close(); }
    }, PICTURES.map(([, , bytes]) => ({ cid: cidOf(bytes), bytes: [...bytes] })));
    await show(page, []);
    await page.waitForFunction((name) => document.querySelector(`[data-tiddler-title="${name}"]`) === null, PICTURES[0][0], { timeout: 30_000 });
    await show(page, PICTURES.map(([title]) => title));
    for (const [title] of PICTURES) await painted(page, title);
    const srcOf = (title: string): Promise<string> => page.getAttribute(`[data-tiddler-title="${title}"] .tc-tiddler-body img`, "src").then(String);
    assert.match(await srcOf(PICTURES[0][0]), /^blob:/); assert.match(await srcOf(PICTURES[1][0]), /^data:image\/svg\+xml,/);
    // A tag goes out; the address stays.
    await page.evaluate((title) => { const { wiki, Tiddler } = (window as unknown as Tw).$tw; wiki.addTiddler(new Tiddler(wiki.getTiddler(title).fields, { tags: ["walked"] })); }, PICTURES[0][0]);
    await settled(page);
    await page.reload();
    await stood(page);
    const kept = await page.waitForFunction((title) => (window as unknown as Tw).$tw.wiki.getTiddler(title)?.fields, PICTURES[0][0], { timeout: 60_000 }).then((h) => h.jsonValue()) as Record<string, unknown>;
    assert.deepEqual([kept["tags"], kept["_canonical_uri"], kept["textCid"]], [["walked"], undefined, cidOf(PNG)], "the island kept the tag and the hash, and no tab's address");
    await show(page, PICTURES.map(([title]) => title));
    for (const [title] of PICTURES) await painted(page, title);
  } finally { await context.close(); }
}, 600_000);
