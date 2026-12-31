/**
 * e2e/a-kept-card — A PERSON WHO LOST THEIR DEVICE TYPES THE CARD THEY KEPT, AND THEIR OWN FACE STANDS IN A CLEAN BROWSER, walked in a
 * real Chromium over two scratch profiles that share nothing but the paper.
 *
 *   C1  the laptop founds a face and its person writes the card down, then a page.
 *   C2  the clean browser shows a card of its own; the person types the kept one over it. The ceremony asks first whether another device
 *       still holds the face, says what comes back and what does not, and takes the card at its second typing.
 *   C3  the face signs its pages by the same word, which grows from the card alone; the laptop's page stands nowhere on it.
 *   C5  a second face comes back too: made again under the name its person first gave it, it signs as it signed on the laptop.
 *   C4  that word and a new page rest across a reload.
 *   CONTROL: a third clean browser that takes the card it gets shown signs by another word.
 */
import assert from "node:assert/strict";
import { execFileSync, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Page } from "playwright";
import { standPreview, vite } from "./preview.js";
import { armTestCustody, blankPaper, type FacePaper } from "../../../lararium-node/probes/browser-test-custody.js";
import { motionsRest, reportsWaits } from "./walk-waits.js";

const root = resolve(import.meta.dirname, "../../../..");
const SHOTS = process.env["LAR_FACED_SHOTS"];
let baseUrl = "", walkOut = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  walkOut = mkdtempSync(resolve(tmpdir(), "lar-kept-card-"));
  execFileSync(process.execPath, [vite, "build", "--outDir", walkOut, "--emptyOutDir"], { cwd: resolve(root, "packages/lararium-web"), stdio: "ignore" });
  const stood = await standPreview(walkOut);
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); if (walkOut) rmSync(walkOut, { recursive: true, force: true }); });

type Tw = { $tw: any; lares: any };
const stood = (page: Page): Promise<unknown> => page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined)
  .then(() => page.evaluate(() => (window as unknown as Tw).lares.painted));
const signs = (page: Page): Promise<string> => page.waitForFunction(() => (window as unknown as Tw).$tw.wiki.getTiddlerText("$:/status/UserName", "")).then((h) => h.jsonValue() as Promise<string>);
const writes = async (page: Page, title: string, text: string): Promise<void> => {
  await page.evaluate(([t, x]) => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler($tw.wiki.getCreationFields(), { title: t, text: x }, $tw.wiki.getModificationFields())); }, [title, text]);
  await page.waitForFunction(() => (window as unknown as Tw).lares.page.unkept().length === 0);
};
const reads = (page: Page, title: string) => page.evaluate((t) => (window as unknown as Tw).$tw.wiki.getTiddlerText(t) ?? null, title);

/** The relation each face here pins, as the vessel names its label among this origin's private files. */
const relations = (page: Page): Promise<string[]> => page.evaluate(async () => {
  const found = new Set<string>(), uuid = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g;
  const walk = async (dir: any, path: string): Promise<void> => {
    for await (const [name, at] of dir.entries()) {
      if (at.kind === "directory") await walk(at, `${path}/${name}`);
      else if (path.includes("face-labels")) for (const m of name.match(uuid) ?? []) found.add(m);
    }
  };
  await walk(await navigator.storage.getDirectory(), "");
  return [...found].sort();
});
/** The label lands behind the page's first paint, so the walk waits for the one it asks about. */
const pinned = async (page: Page, faces: number): Promise<string[]> => {
  for (;;) { const got = await relations(page); if (got.length >= faces) return got; await page.evaluate(() => new Promise((next) => requestAnimationFrame(next))); }
};

/** A clean browser whose person founds `name` with `paper` in hand. */
async function device(label: string, name: string, paper: FacePaper): Promise<{ context: BrowserContext; page: Page }> {
  const context = reportsWaits(await browser.newContext({ viewport: { width: 1200, height: 900 } }));
  await armTestCustody(context, label, paper);
  const page = await context.newPage();
  await page.goto(baseUrl);
  await stood(page);
  await makes(page, name);
  return { context, page };
}
/** The person makes a face named `name`; the page loads again wearing it. */
async function makes(page: Page, name: string): Promise<void> {
  await Promise.all([page.waitForEvent("load"), page.evaluate((n) => (window as unknown as Tw).lares.foundFace(n), name)]);
  await stood(page);
}

test("C1 · C2 · C3 · C4 · C5 a card kept from a lost laptop stands the same face in a clean browser, and says which pages stay away", async () => {
  const paper = blankPaper();
  const laptop = await device("kept-card-laptop", "ana", paper);
  const signed = await signs(laptop.page);
  assert.match(signed, /^[0-9a-f]{12}$/, "the face signs its pages by its own word");
  assert.match(paper.card, /^[0-9a-f-]+$/, "CONTROL: the person wrote the card down");
  const relation = await pinned(laptop.page, 1);
  assert.equal(relation.length, 1, "setup: one face here, and one relation");
  await writes(laptop.page, "Grandmother's stew", "Two onions, and patience.");
  await makes(laptop.page, "garden");
  const second = await signs(laptop.page);
  assert.notEqual(second, signed, "CONTROL: a second face signs by a word of its own");
  const both = await pinned(laptop.page, 2);
  assert.equal(both.length, 2, "CONTROL: and pins a relation of its own");
  await laptop.context.close();

  const heardBefore = paper.heard.length;
  const clean = await device("kept-card-clean", "ana", paper);
  const heard = paper.heard.slice(heardBefore).join("\n");
  assert.match(heard, /still hold this face\?/, "the ceremony asks whether another device still holds the face");
  assert.match(heard, /opens no page written before/, "and says the card brings no page back");
  assert.equal(await signs(clean.page), signed, "the same face stands: it signs by the word the laptop signed by");
  assert.deepEqual(await pinned(clean.page, 1), relation, "and by the relation it wore, so a share that names it still finds it");
  assert.equal(await reads(clean.page, "Grandmother's stew"), null, "the laptop's page stands nowhere on this device, as the ceremony said");
  await writes(clean.page, "A new start", "Salt first.");
  if (SHOTS) { await motionsRest(clean.page); await clean.page.screenshot({ path: `${SHOTS}/a-kept-card.png` }); }
  await clean.page.reload();
  await stood(clean.page);
  assert.equal(await signs(clean.page), signed, "the word rests across a reload");
  assert.equal(await reads(clean.page, "A new start"), "Salt first.", "and so does a page written after");
  const askedBefore = paper.heard.length;
  await makes(clean.page, "garden");
  assert.equal(await signs(clean.page), second, "the second face stands again, found by the name its person first gave it");
  assert.deepEqual(await pinned(clean.page, 2), both, "and by the relation it wore");
  assert.match(paper.heard.slice(askedBefore).join("\n"), /brings that same face back/, "and the ceremony said so");
  assert.match(paper.heard.slice(askedBefore).join("\n"), /three words of its own/, "and it asked for the face's own words, from the paper");
  await clean.context.close();

  const stranger = await device("kept-card-stranger", "ana", blankPaper());
  assert.notEqual(await signs(stranger.page), signed, "CONTROL: a card of its own stands another face, under the same pet name");
  assert.notDeepEqual(await pinned(stranger.page, 1), relation, "CONTROL: nor does it pin the same relation");
  await stranger.context.close();
});
