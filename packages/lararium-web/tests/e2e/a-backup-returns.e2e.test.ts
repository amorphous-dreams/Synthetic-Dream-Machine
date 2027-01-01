/**
 * e2e/a-backup-returns: ONE PRESS SAVES A FACE AS A FILE, AND ONE PRESS BRINGS IT BACK in a browser that never met it, walked in a real Chromium
 * over two scratch profiles that share the file, its passphrase and the paper card.
 *
 *   K1  the laptop's person presses Save a backup in the Join tab, and the browser saves a file under the face's pet name.
 *   K2  a clean browser takes that file and the card: the page loads again wearing the face, says who came, and signs by the same word.
 *   K3  the face rests there across a reload, and saves a backup of its own.
 *   K4  that browser lists the laptop the file came from, names it, and ends its seat by the card; the end stands across a reload.
 *   CONTROL: a file that holds no backup gets refused before anybody gets asked for a secret.
 */
import assert from "node:assert/strict";
import { execFileSync, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type BrowserContext, type Page } from "playwright";
import { standPreview, vite } from "./preview.js";
import { armTestCustody, blankPaper, TEST_PASSPHRASE, type FacePaper } from "../../../lararium-node/probes/browser-test-custody.js";
import { motionsRest, reportsWaits } from "./walk-waits.js";

const root = resolve(import.meta.dirname, "../../../..");
const SHOTS = process.env["LAR_FACED_SHOTS"];
let baseUrl = "", walkOut = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  walkOut = mkdtempSync(resolve(tmpdir(), "lar-backup-returns-"));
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

const PANE = "lar:///ha.ka.ba/lararium/tw5/ui/page-join";
const opensJoin = async (page: Page): Promise<void> => {
  await page.evaluate((t) => { const { $tw } = window as unknown as Tw; new $tw.Story({ wiki: $tw.wiki }).navigateTiddler(t); }, PANE);
  await page.locator(".lar-face-backup").waitFor();
};
const said = (page: Page): Promise<Record<string, string>> => page.waitForFunction(() => (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/join/said")?.fields).then((h) => h.jsonValue() as Promise<Record<string, string>>);
const saves = async (page: Page): Promise<{ name: string; file: Buffer }> => {
  await opensJoin(page);
  const download = page.waitForEvent("download");
  await page.locator(".lar-face-backup").click();
  const spoken = said(page), got = await Promise.race([download, spoken.then((s) => { if (s["outcome"] === "refused") throw new Error(`the backup refused: ${s["text"]}`); return download; })]);
  return { name: got.suggestedFilename(), file: readFileSync(await got.path()) };
};
/** The person presses Bring it back and picks `file`. */
const picks = async (page: Page, file: Buffer): Promise<void> => {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator(".lar-face-return").click()]);
  await chooser.setFiles({ name: "kept.bundle", mimeType: "application/octet-stream", buffer: file });
};
async function device(label: string, paper: FacePaper): Promise<{ context: BrowserContext; page: Page }> {
  const context = reportsWaits(await browser.newContext({ viewport: { width: 1200, height: 900 } }));
  await armTestCustody(context, label, paper);
  const page = await context.newPage();
  await page.goto(baseUrl);
  await stood(page);
  return { context, page };
}

test("K1 · K2 · K3 · K4 a face leaves a laptop as one file and comes back in a clean browser, by the file, its passphrase and the card, and there ends the laptop it lost", async () => {
  const paper = blankPaper(), laptop = await device("backup-laptop", paper);
  await Promise.all([laptop.page.waitForEvent("load"), laptop.page.evaluate(() => (window as unknown as Tw).lares.foundFace("ana"))]);
  await stood(laptop.page);
  const signed = await signs(laptop.page), relation = await pinned(laptop.page, 1), { name, file } = await saves(laptop.page);
  assert.equal(name, "ana.bundle", "the file wears the face's pet name");
  assert.ok(!file.includes(TEST_PASSPHRASE) && file.length > 0, "the file holds bytes, and no passphrase among them");
  await laptop.context.close();

  const clean = await device("backup-clean", paper), before = paper.heard.length;
  await opensJoin(clean.page);
  await picks(clean.page, Buffer.from("a shopping list"));
  assert.match((await said(clean.page))["text"]!, /no backup of a face/, "CONTROL: another file gets refused");
  assert.equal(paper.heard.length, before, "CONTROL: and nobody got asked for a secret");
  await Promise.all([clean.page.waitForEvent("load"), picks(clean.page, file)]);
  await stood(clean.page);
  assert.equal(await signs(clean.page), signed, "the same face stands: it signs by the word the laptop signed by");
  assert.deepEqual(await pinned(clean.page, 1), relation, "and by the relation it wore");
  const state = await clean.page.waitForFunction(() => { const f = (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/join/state")?.fields; return f?.step === "in" ? f : null; }).then((h) => h.jsonValue() as Promise<Record<string, string>>);
  assert.match(state["who"]!, /ana/, "the page says who came back, by the name the file carried");
  if (SHOTS) { await opensJoin(clean.page); await motionsRest(clean.page); await clean.page.screenshot({ path: `${SHOTS}/a-backup-returns.png`, fullPage: true }); }
  await clean.page.reload();
  await stood(clean.page);
  assert.equal(await signs(clean.page), signed, "the face rests here across a reload");
  assert.ok((await saves(clean.page)).file.length > 0, "and this browser backs it up again");

  const DEVICES = "lar:///ha.ka.ba/lararium/tw5/ui/page-devices";
  const showsDevices = async (): Promise<void> => {
    await clean.page.evaluate((t) => { const { $tw } = window as unknown as Tw; new $tw.Story({ wiki: $tw.wiki }).navigateTiddler(t); }, DEVICES);
    await clean.page.locator(".lar-device").first().waitFor();
  };
  const ended = (): Promise<Record<string, string>> => clean.page.waitForFunction(() => { const f = (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/hand/edge-seat-end")?.fields; return f && f.state !== "asking" ? { state: f.state, text: f.text } : null; }).then((h) => h.jsonValue() as Promise<Record<string, string>>);
  await showsDevices();
  assert.equal(await clean.page.locator(".lar-device").count(), 2, "the laptop and this browser");
  const laptopCard = clean.page.locator(".lar-device", { has: clean.page.locator(".lar-device-lost") });
  await laptopCard.locator("input").fill("old laptop");
  await laptopCard.locator(".lar-device-name").click();
  const answered = await clean.page.waitForFunction(() => { const { wiki } = (window as unknown as Tw).$tw; return wiki.filterTiddlers("[prefix[$:/temp/lares/device-name/]suffix[/answer]has[band]]").filter((t: string) => wiki.getTiddler(t).fields.band !== "owed").map((t: string) => { const f = wiki.getTiddler(t).fields; return { band: f.band, refused: f.refused, text: f.text, elsewhere: JSON.parse(String(f.answer ?? "{}")).handler }; })[0] ?? null; }).then((h) => h.jsonValue() as Promise<Record<string, string>>);
  assert.equal(answered["band"], "answered", `the name got turned back: ${JSON.stringify(answered)}`);
  assert.equal(answered["elsewhere"], undefined, `the press ran nothing here, and a terminal was named instead: ${JSON.stringify(answered)}`);
  await laptopCard.getByText("old laptop").waitFor();
  if (SHOTS) { await motionsRest(clean.page); await clean.page.screenshot({ path: `${SHOTS}/my-devices.png` }); }
  await laptopCard.locator(".lar-device-lost").click();
  const end = await ended();
  assert.equal(end["state"], "landed", `the end refused: ${end["text"]}`);
  assert.ok(paper.heard.some((asked) => asked.includes("They end the seat old laptop holds")), "the card got asked for that device by its name");
  await clean.page.waitForFunction(() => document.querySelectorAll(".lar-device").length === 1);
  await clean.page.reload();
  await stood(clean.page);
  await showsDevices();
  assert.equal(await clean.page.locator(".lar-device").count(), 1, "the laptop holds no seat, across a reload");
  assert.equal(await clean.page.locator(".lar-device-lost").count(), 0);
  await clean.context.close();
});
