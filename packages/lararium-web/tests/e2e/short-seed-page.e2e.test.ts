/**
 * e2e/short-seed-page — A PERSON OPENS A CANON PAGE THE SEED LEFT OUT, AND IT ARRIVES. The house founds from a seed that carries
 * every title and only the doors' pages (`floorDoorCids`); a real Chromium opens the page that house serves.
 *
 *   P1  the seed lacks the page's bytes, the browser starts, the person opens the title, and its words draw; the house, which cut them
 *       out of the git history its code runs from, hands every page over in one pack and refuses none
 *   P2  CONTROL: the same page where nobody hands its bytes says so, and never reads as an empty page: it travels until the house
 *       answers, and from then on it says the house holds none of its words
 */
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { CAS_PACK_ROUTE, casPackAsk, casPackHeader, readCasPackAsk } from "@lararium/mesh/cas-pack";
import { floorDoorCids, readFloorIndex } from "@lararium/mesh/floor-manifest";
import { openStaged, stageDir, type LarInstance } from "../../../../tests/harness/instance.js";
import { armTestCustody } from "../../../lararium-node/dist/probes/browser-test-custody.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

const REPO = resolve(import.meta.dirname, "../../../..");
/** The seed under test: the tracked one, or a bake `SEED_UNDER_TEST` names. */
const GENESIS = process.env["SEED_UNDER_TEST"] ?? join(REPO, "genesis");
const PAGE = "lar:///ha.ka.ba/lares/ref/RFC-2119", WORDS = "never invented", LACKED = "does not hold this page's words";

let hearth: LarInstance | null = null;
let browser: Browser | null = null;
let scratch = "", baseUrl = "";
/** The page and each of its slots rest under a CID of their own. */
const pageCids = new Set<string>();
const contexts: BrowserContext[] = [];

/** Every page the tracked seed's indexes name, less the doors'. */
function leftOut(): Set<string> {
  const { blobs } = JSON.parse(readFileSync(join(GENESIS, "seed.json"), "utf8")) as { blobs: Record<string, { id: string; sha256: string }> };
  const out = new Set<string>();
  for (const { id, sha256 } of Object.values(blobs)) {
    if (!/^floor-.*\.index$/.test(id)) continue;
    const read = readFloorIndex(new Uint8Array(readFileSync(join(GENESIS, "cas", sha256))), sha256);
    if ("refusal" in read) throw new Error(read.reason);
    const doors = floorDoorCids(read.index);
    for (const { cid } of Object.values(read.index)) if (!doors.has(cid)) out.add(cid);
    for (const [title, { cid }] of Object.entries(read.index)) if (title.split("#", 1)[0] === PAGE) pageCids.add(cid);
  }
  return out;
}

interface Opened { readonly page: Page; readonly asked: string[]; readonly lines: string[] }
const counts = new Map<string, number>();
/**
 * The length of a pack that carries nothing. A seed cut before the checkout's newest canon names bodies the house holds nowhere, so each
 * island asks for those again and gets this answer.
 */
const EMPTY_PACK = casPackHeader([]).byteLength;
/** The bytes the house sent for pages and packs, by the length each body reads. */
let carried = 0;
const weigh = (u: URL, length: string | undefined): void => {
  const file = join(GENESIS, "cas", basename(u.pathname));
  carried += length ? Number(length) : existsSync(file) ? statSync(file).size : 0;
};
async function open(handed: boolean): Promise<Opened> {
  const context = reportsWaits(await browser!.newContext());
  await armTestCustody(context, "short-seed-page");
  contexts.push(context);
  const asked: string[] = [], lines: string[] = [];
  context.on("request", (r) => { if (/\/cas\/[0-9a-f]{64}$/.test(r.url())) asked.push(new URL(r.url()).pathname); });
  context.on("response", (r) => { const u = new URL(r.url()); if (!/\/cas\/|\/pack$/.test(u.pathname)) return; const k = `${pageCids.has(basename(u.pathname)) ? "PAGE " : ""}${u.pathname === CAS_PACK_ROUTE && Number(r.headers()["content-length"]) === EMPTY_PACK ? "empty " : ""}${u.pathname.replace(/[0-9a-f]{64}$/, "*")} ${r.status()}`; counts.set(k, (counts.get(k) ?? 0) + 1); if (r.ok()) weigh(u, r.headers()["content-length"]); });
  if (!handed) {
    await context.route((url) => pageCids.has(basename(url.pathname)), (route) => route.fulfill({ status: 404, body: "" }));
    await context.route((url) => url.pathname === CAS_PACK_ROUTE, (route) => route.continue({ postData: casPackAsk(readCasPackAsk(route.request().postData() ?? "").filter((cid) => !pageCids.has(cid))) }));
  }
  const page = await context.newPage();
  page.on("console", (m) => { lines.push(m.text()); });
  page.on("pageerror", (e) => { lines.push(`[pageerror] ${e.message}`); });
  await page.goto(`${baseUrl}/#lar://herm/${PAGE.slice("lar:///".length)}`);
  return { page, asked, lines };
}
const frame = (page: Page) => page.locator(`.tc-tiddler-frame[data-tiddler-title="${PAGE}"]`);

beforeAll(async () => {
  scratch = mkdtempSync(join(stageDir(), "short-seed-page-"));
  const out = leftOut();
  expect(pageCids.size, "the seed names the page under test").toBeGreaterThan(1);
  for (const cid of pageCids) expect(out.has(cid), "the page under test must travel").toBe(true);
  const seed = join(scratch, "seed");
  cpSync(GENESIS, seed, { recursive: true, filter: (from) => !out.has(basename(from)) });
  const prior = process.env["LAR_STAGED_SEED"];
  process.env["LAR_STAGED_SEED"] = seed;
  try {
    hearth = await openStaged({
      tag: "short-seed-page",
      daemonEnv: { LAR_PRONAOS_WEB_ROOT: join(REPO, "packages/lararium-web/dist"), LAR_PRONAOS_ARTIFACT_RECORD: join(REPO, ".pronaos-build/pronaos-artifact.json") },
    });
  } finally { if (prior === undefined) delete process.env["LAR_STAGED_SEED"]; else process.env["LAR_STAGED_SEED"] = prior; }
  baseUrl = `http://127.0.0.1:${hearth.port}`;
  browser = await chromium.launch({ headless: true, ...(process.env["LAR_CHROMIUM"] ? { executablePath: process.env["LAR_CHROMIUM"] } : {}) });
});
afterAll(async () => {
  for (const c of contexts) await c.close().catch(() => undefined);
  await browser?.close();
  await hearth?.stop();
  if (scratch) rmSync(scratch, { recursive: true, force: true });
});

test("P1 a canon page the seed left out arrives when a person opens it", async () => {
  const began = Date.now();
  const { page, asked, lines } = await open(true);
  await frame(page).getByText(WORDS).first().waitFor({ state: "visible", timeout: LIMIT }).catch(() => undefined);
  const drawn = await frame(page).innerText().catch(() => "no frame");
  process.stderr.write(`[short-seed-page] ${JSON.stringify([...counts])}; ${carried} bytes; the words drew after ${Date.now() - began} ms\n`);
  process.stderr.write(`[short-seed-page] P1 asked ${asked.length} page(s) by CID; ${lines.filter((l) => l.includes("browser-genesis")).join(" | ")}\n`);
  expect(drawn, lines.slice(-40).join("\n")).toContain(WORDS);
  expect([...counts].filter(([what]) => what.endsWith(" 404")), JSON.stringify([...counts])).toEqual([]);
  expect(counts.get(`${CAS_PACK_ROUTE} 200`), "one pack brings every page the house holds, and no island fetches them twice").toBe(1);
  expect(asked.filter((path) => path.startsWith("/cas/")), "no page travels alone").toEqual([]);
});

test("P2 CONTROL: a page nobody hands over says the house holds none of its words", async () => {
  const { page, lines } = await open(false);
  // The page says it has not arrived only until the house answers, which takes a moment here, so the walk waits for the word that stays.
  await frame(page).getByText(LACKED).first().waitFor({ state: "visible", timeout: LIMIT }).catch(() => undefined);
  const drawn = await frame(page).innerText().catch(() => "no frame");
  expect(drawn, lines.slice(-40).join("\n")).toContain(LACKED);
  expect(drawn).not.toContain(WORDS);
});
