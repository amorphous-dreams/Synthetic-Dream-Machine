/**
 * e2e/pictures — A PERSON OPENS A PAGE THAT HOLDS A PICTURE, walked in a real Chromium over the built page.
 *
 * The record names its picture by hash alone. The page first reads one plain line that names the picture; once this browser's store
 * holds the bytes, opening the page paints it. The record that the island keeps never holds the address this tab drew it from, and a
 * second visit paints from the bytes again. A body the house brings to one tab reaches the other that waits, untouched.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { ChildProcess } from "node:child_process";
import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Page } from "playwright";
import { standPreview } from "./preview.js";
import { armTestCustody } from "../../../lararium-node/probes/browser-test-custody.js";
import { named, pageRested } from "./page-rest.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

type Tw = { $tw: any; lares: any };
let baseUrl = "", preview: ChildProcess | undefined, browser: Awaited<ReturnType<typeof chromium.launch>>;
beforeAll(async () => { const stood = await standPreview(process.env["LAR_PAGE_DIST"]); preview = stood.child; baseUrl = stood.baseUrl; browser = await chromium.launch({ headless: true }); });
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const SVG = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24" fill="red"/></svg>`);
const cidOf = (bytes: Buffer): string => createHash("sha256").update(bytes).digest("hex");
const PICTURES = [["lar:///ha.ka.ba/walk/lantern", "image/png", PNG], ["lar:///ha.ka.ba/walk/flame", "image/svg+xml", SVG]] as const;

const stood = async (page: Page): Promise<void> => {
  await page.waitForFunction(() => document.querySelector(".tc-story-river .tc-tiddler-frame") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: LIMIT });
};
const settled = (page: Page): Promise<unknown> => pageRested(page);
const show = (page: Page, titles: readonly string[]): Promise<void> => page.evaluate((list) => {
  const { wiki, Tiddler } = (window as unknown as Tw).$tw; wiki.addTiddler(new Tiddler({ title: "$:/StoryList", list }));
}, [...titles]);
const lineOf = (title: string): string => `[data-tiddler-title="${title}"] .lar-body-waits`;
/** Each picture's painted width: a browser gives a picture it could not read none. */
const painted = (page: Page, title: string): Promise<unknown> => named(`${title} paints`, page.waitForFunction((name) => {
  const img = document.querySelector<HTMLImageElement>(`[data-tiddler-title="${name}"] .tc-tiddler-body img`);
  return img !== null && img.complete && img.naturalWidth > 0;
}, title, { timeout: LIMIT }).catch(async (late: unknown) => { throw new Error(`${title} never painted: ${await page.evaluate((name) => document.querySelector(`[data-tiddler-title="${name}"] .tc-tiddler-body`)?.innerHTML.slice(0, 300), title)}`, { cause: late }); });

test("a picture named by its hash waits by name, then paints; the tab's address stays in the tab, and a second visit paints again", async () => {
  const context = reportsWaits(await browser.newContext());
  await armTestCustody(context, "pictures");
  try {
    const page = await context.newPage();
    await page.goto(baseUrl);
    await stood(page);
    await page.evaluate((list) => { const { wiki, Tiddler } = (window as unknown as Tw).$tw; for (const fields of list) wiki.addTiddler(new Tiddler(fields)); },
      PICTURES.map(([title, type, bytes]) => ({ title, type, textCid: cidOf(bytes), size: String(bytes.length) })));
    await settled(page);
    await show(page, PICTURES.map(([title]) => title));
    for (const [title] of PICTURES) {
      await page.waitForSelector(lineOf(title), { timeout: LIMIT });
      assert.match(await page.innerText(lineOf(title)), /: this picture waits for its bytes\.$/);
      assert.equal(await page.locator(`[data-tiddler-title="${title}"] .tc-tiddler-body img`).count(), 0, "no frame stands around nothing");
    }
    // The bytes reach this browser's store, and the person opens the pages again.
    await page.evaluate(async (list) => {
      const cas = await (await navigator.storage.getDirectory()).getDirectoryHandle("cas", { create: true });
      for (const { cid, bytes } of list) { const out = await (await cas.getFileHandle(cid, { create: true })).createWritable(); await out.write(new Uint8Array(bytes)); await out.close(); }
    }, PICTURES.map(([, , bytes]) => ({ cid: cidOf(bytes), bytes: [...bytes] })));
    await show(page, []);
    await page.waitForFunction((name) => document.querySelector(`[data-tiddler-title="${name}"]`) === null, PICTURES[0][0], { timeout: LIMIT });
    await show(page, PICTURES.map(([title]) => title));
    for (const [title] of PICTURES) await painted(page, title);
    const srcOf = (title: string): Promise<string> => page.getAttribute(`[data-tiddler-title="${title}"] .tc-tiddler-body img`, "src").then(String);
    assert.match(await srcOf(PICTURES[0][0]), /^blob:/); assert.match(await srcOf(PICTURES[1][0]), /^data:image\/svg\+xml,/);
    // A tag goes out; the address stays.
    await page.evaluate((title) => { const { wiki, Tiddler } = (window as unknown as Tw).$tw; wiki.addTiddler(new Tiddler(wiki.getTiddler(title).fields, { tags: ["walked"] })); }, PICTURES[0][0]);
    await settled(page);
    await page.reload();
    await stood(page);
    const kept = await page.waitForFunction((title) => (window as unknown as Tw).$tw.wiki.getTiddler(title)?.fields, PICTURES[0][0], { timeout: LIMIT }).then((h) => h.jsonValue()) as Record<string, unknown>;
    assert.deepEqual([kept["tags"], kept["_canonical_uri"], kept["textCid"]], [["walked"], undefined, cidOf(PNG)], "the island kept the tag and the hash, and no tab's address");
    await show(page, PICTURES.map(([title]) => title));
    for (const [title] of PICTURES) await painted(page, title);
  } finally { await context.close(); }
});

/** The built page and a house's `/cas` on one origin: the shelf answers by hash, everything else comes from the preview. */
async function frontOf(shelf: ReadonlyMap<string, Buffer>): Promise<{ readonly server: Server; readonly url: string; readonly asked: string[] }> {
  const asked: string[] = [], server = createServer((req, res) => {
    const cid = /^\/cas\/([0-9a-f]{64})$/.exec(req.url ?? "")?.[1];
    if (cid === undefined) {
      const onward = request(baseUrl + (req.url ?? "/"), { method: req.method, headers: { ...req.headers, host: new URL(baseUrl).host } }, (from) => { res.writeHead(from.statusCode ?? 502, from.headers); from.pipe(res); });
      onward.on("error", () => { res.destroy(); });
      req.pipe(onward);
      return;
    }
    asked.push(cid);
    const bytes = shelf.get(cid);
    res.writeHead(bytes ? 200 : 404, { "content-type": "application/octet-stream" }).end(bytes ?? "");
  });
  await new Promise<void>((up) => { server.listen(0, "127.0.0.1", () => { up(); }); });
  return { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, asked };
}

test("a sound, a text and a picture wait in one tab; a second tab brings them from the house, and the first draws them with nobody's hand on it", async () => {
  const TEXT = Buffer.from("the ''whole'' book"), SOUND = Buffer.from([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 0]);
  const held = [["lar:///ha.ka.ba/walk/lamp", "image/png", PNG, "img[src^='blob:']"], ["lar:///ha.ka.ba/walk/book", "text/vnd.tiddlywiki", TEXT, "strong"], ["lar:///ha.ka.ba/walk/bell", "audio/mpeg", SOUND, "audio[src^='blob:']"]] as const;
  const shelf = new Map<string, Buffer>(), front = await frontOf(shelf), context = reportsWaits(await browser.newContext());
  await armTestCustody(context, "pictures-two-tabs");
  const titles = held.map(([title]) => title);
  const drawn = (page: Page, title: string, mark: string): Promise<unknown> => page.waitForSelector(`[data-tiddler-title="${title}"] .tc-tiddler-body ${mark}`, { state: "attached", timeout: LIMIT });
  try {
    const first = await context.newPage();
    await first.goto(front.url);
    await stood(first);
    await first.evaluate((list) => { const { wiki, Tiddler } = (window as unknown as Tw).$tw; for (const fields of list) wiki.addTiddler(new Tiddler(fields)); },
      held.map(([title, type, bytes]) => ({ title, type, textCid: cidOf(bytes), size: String(bytes.length) })));
    await settled(first);
    await show(first, titles);
    const second = await context.newPage();
    await second.goto(front.url);
    await stood(second);
    await second.waitForFunction((list) => list.every((title) => (window as unknown as Tw).$tw.wiki.getTiddler(title)), titles, { timeout: LIMIT });
    // Both tabs stand and nothing moves; the house gets the bodies, and the second tab alone opens the pages.
    await settled(second);
    for (const title of titles) await first.waitForSelector(lineOf(title), { timeout: LIMIT });
    for (const [, , bytes] of held) shelf.set(cidOf(bytes), bytes);
    await show(second, titles);
    for (const [title, , , mark] of held) await drawn(second, title, mark);
    for (const [title, , , mark] of held) await drawn(first, title, mark);
    for (const [, , bytes] of held) assert.ok(front.asked.includes(cidOf(bytes)), "the house's own door brought it");
  } finally { await context.close(); front.server.close(); }
});

test("a long text opened for editing shows no box until its words come; one line typed then keeps every word, across a reload", async () => {
  const TITLE = "lar:///ha.ka.ba/walk/almanac", WORDS = "First light.\nHigh water.\nLast light.", BYTES = Buffer.from(WORDS);
  const shelf = new Map<string, Buffer>(), front = await frontOf(shelf), context = reportsWaits(await browser.newContext());
  await armTestCustody(context, "pictures-edit");
  const frame = `.tc-tiddler-edit-frame[data-tiddler-title*="${TITLE}"]`;
  try {
    const page = await context.newPage();
    await page.goto(front.url);
    await stood(page);
    await page.evaluate((fields) => { const { wiki, Tiddler } = (window as unknown as Tw).$tw; wiki.addTiddler(new Tiddler(fields)); }, { title: TITLE, type: "text/plain", textCid: cidOf(BYTES), size: String(BYTES.length) });
    await settled(page);
    await show(page, [TITLE]);
    await page.waitForSelector(lineOf(TITLE), { timeout: LIMIT });
    // TiddlyWiki's own messages, as the pencil and the check mark send them.
    const send = (type: string, title: string): Promise<void> => page.evaluate(([kind, name]) => {
      const find = (w: any): any => w.getStoryList && w.storyTitle ? w : (w.children ?? []).map(find).find(Boolean);
      find((window as unknown as Tw).$tw.rootWidget).dispatchEvent({ type: kind, param: name, tiddlerTitle: name });
    }, [type, title] as const);
    await send("tm-edit-tiddler", TITLE);
    await page.waitForSelector(`${frame} .lar-draft-body-waits .lar-body-waits`, { timeout: LIMIT });
    assert.equal(await page.locator(`${frame} .tc-tiddler-editor`).count(), 0, "no box stands over words nobody can see");
    shelf.set(cidOf(BYTES), BYTES);
    const second = await context.newPage();
    await second.goto(front.url);
    await stood(second);
    await second.waitForFunction((title) => (window as unknown as Tw).$tw.wiki.getTiddler(title), TITLE, { timeout: LIMIT });
    await show(second, [TITLE]);
    await page.bringToFront();
    await page.waitForSelector(`${frame} .tc-tiddler-editor`, { timeout: LIMIT });
    const framed = await page.$(`${frame} .tc-tiddler-editor iframe`);
    const box = framed ? (await (await framed.contentFrame())!.waitForSelector("textarea")) : await page.waitForSelector(`${frame} .tc-tiddler-editor textarea`);
    assert.equal(await box.inputValue(), WORDS, "the box holds the whole text before a letter lands");
    await box.focus(); await page.keyboard.press("Control+End"); await page.keyboard.type("\nMara was here.");
    await page.waitForFunction((title) => (window as unknown as Tw).$tw.wiki.getTiddler((window as unknown as Tw).$tw.wiki.findDraft(title))?.fields.text.endsWith("Mara was here."), TITLE, { timeout: LIMIT });
    await send("tm-save-tiddler", await page.evaluate((title) => (window as unknown as Tw).$tw.wiki.findDraft(title) as string, TITLE));
    await settled(page);
    await page.reload();
    await stood(page);
    const kept = await page.waitForFunction((title) => (window as unknown as Tw).$tw.wiki.getTiddler(title)?.fields, TITLE, { timeout: LIMIT }).then((h) => h.jsonValue()) as Record<string, unknown>;
    assert.deepEqual([kept["text"], kept["textCid"]], [`${WORDS}\nMara was here.`, undefined]);
  } finally { await context.close(); front.server.close(); }
});
