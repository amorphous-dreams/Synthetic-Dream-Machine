/**
 * e2e/second-boot — A BROWSER VESSEL THAT STANDS AGAIN WRITES NOTHING NEW INTO ITS STORE.
 *
 * Three boots of one browser vessel on one origin (a reload each). A home rests in one IndexedDB database (`hive-idb.ts`): its sealed
 * pieces, each under the document it belongs to, and the locks that open them. No key reaches this reader, so it reads by presence:
 * which documents hold which pieces.
 *
 *   B1 — CONTROL: a saved edit adds a piece to a document the first boot already held, and its words read back after a reload
 *   B2 — the second and third boot hold the same documents, the same pieces and the same locks: a boot mints nothing and drops nothing
 *   B3 — the edit's words rest clear in no store of this origin
 *
 * The stand reads quiescence by its own event: readings of the store that agree, taken after the page reports live.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { standPreview } from "./preview.js";
import { afterAll, beforeAll, test } from "vitest";
import { chromium } from "playwright";
// The published test route answers the custody form a fresh vessel raises (a harness door; never a person's passphrase).
import { armTestCustody } from "../../../lararium-node/dist/probes/browser-test-custody.js";

let baseUrl = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  const stood = await standPreview();
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); });

type Page = Awaited<ReturnType<Awaited<ReturnType<typeof chromium.launch>>["newPage"]>>;
const TITLE = "Second Boot Control", WORDS = "the control writes between boots";

/** What the origin's homes hold: each piece as `<home> <document> <piece>`, each lock alike, and every store some words rest clear in. */
interface Reading { readonly pieces: readonly string[]; readonly locks: readonly string[]; readonly clear: readonly string[] }

const read = (page: Page): Promise<Reading> => page.evaluate(async (words) => {
  const pieces: string[] = [], locks: string[] = [], clear: string[] = [];
  const done = <T>(q: IDBRequest<T>) => new Promise<T>((res, rej) => { q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const holds = (value: unknown): boolean => typeof value === "string" ? value.includes(words)
    : value instanceof Uint8Array || value instanceof ArrayBuffer ? new TextDecoder("latin1").decode(value as Uint8Array).includes(words)
    : typeof value === "object" && value !== null && Object.values(value).some(holds);
  for (const { name } of await indexedDB.databases()) {
    if (!name) continue;
    const db = await done(indexedDB.open(name));
    try {
      for (const shelf of db.objectStoreNames) {
        const at = db.transaction(shelf, "readonly").objectStore(shelf);
        const [keys, values] = await Promise.all([done(at.getAllKeys()), done(at.getAll())]);
        if (values.some(holds)) clear.push(`${name}/${shelf}`);
        const into = !name.startsWith("lares-hive-") ? null : shelf === "pieces" ? pieces : shelf === "locks" ? locks : null;
        for (const key of keys) into?.push([name, ...(key as string[])].join(" "));
      }
    } finally { db.close(); }
  }
  return { pieces: pieces.sort(), locks: locks.sort(), clear };
}, WORDS);

type Stood = { lares?: { page?: { adaptor: { quiescent(): boolean } }; boot?: { state(): { phases: readonly string[] } } }; $tw: { wiki: { addTiddler(fields: Record<string, string>): void; getTiddlerText(title: string): string | undefined } } };
/** The page reports live and its stock engine stands over the record port. */
const live = (page: Page) => page.waitForFunction(() => {
  const house = (window as unknown as Stood).lares;
  return house?.boot?.state().phases.includes("live") === true && house.page !== undefined && document.querySelector(".tc-story-river .tc-tiddler-frame") !== null;
}, undefined, { timeout: 240_000 });

/** The store once three further readings a second apart agree: the boot has finished writing. */
async function settled(page: Page): Promise<Reading> {
  await live(page);
  let now = await read(page);
  let agreed = 0;
  for (let look = 0; look < 60; look++) {
    await page.waitForTimeout(1000);
    const next = await read(page);
    agreed = JSON.stringify([next.pieces, next.locks]) === JSON.stringify([now.pieces, now.locks]) ? agreed + 1 : 0;
    now = next;
    if (agreed >= 3) return now;
  }
  assert.fail("the store never settled inside 60 s");
}

const documentOf = (piece: string): string => piece.split(" ").slice(0, 2).join(" ");

test("B1/B2/B3 — a browser vessel's second and third boot mint no document, piece or lock and drop none; CONTROL: a saved edit adds a piece, and its words read back", async () => {
  const context = await browser.newContext();
  await armTestCustody(context, "second-boot");
  const page = await context.newPage();
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(`[page] ${e.message}`));
  const says = () => page.evaluate((title) => (window as unknown as Stood).$tw.wiki.getTiddlerText(title), TITLE);
  try {
    await page.goto(baseUrl);
    const one = await settled(page);
    const held = new Set(one.pieces.map(documentOf));
    assert.ok(held.size > 0, "the reader finds the documents a home rests");

    // CONTROL: a real edit through the page's engine and its record port reaches a document that already stood.
    await page.evaluate(([title, text]) => (window as unknown as Stood).$tw.wiki.addTiddler({ title: title!, text: text! }), [TITLE, WORDS]);
    await page.waitForFunction(() => (window as unknown as Stood).lares!.page!.adaptor.quiescent(), undefined, { timeout: 60_000 });
    const edited = await settled(page);
    const came = edited.pieces.filter((piece) => !one.pieces.includes(piece));
    assert.ok(came.some((piece) => held.has(documentOf(piece))), "CONTROL: the saved edit adds a piece to a document the first boot already held");

    await page.reload();
    const two = await settled(page);
    assert.equal(await says(), WORDS, "boot 2 reads the edit back");
    await page.reload();
    const three = await settled(page);
    assert.equal(await says(), WORDS, "boot 3 reads the edit back");

    for (const [label, before, after] of [["boot 2", edited, two], ["boot 3", two, three]] as const) {
      assert.deepEqual(after.pieces, before.pieces, `${label} writes no piece and drops none`);
      assert.deepEqual(after.locks, before.locks, `${label} mints no lock and drops none`);
    }
    for (const [label, r] of [["boot 1", edited], ["boot 2", two], ["boot 3", three]] as const) assert.deepEqual(r.clear, [], `${label}: the edit's words rest clear in no store`);
    assert.deepEqual(faults, [], "no page error in three boots");
  } finally { await context.close(); }
});
