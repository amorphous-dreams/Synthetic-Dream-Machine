/**
 * a-full-store-keeps-the-words — A BROWSER WHOSE STORAGE STANDS FULL. The browser itself refuses each write here: the origin's quota gets
 * cut below what already rests, over the engine's own debugging road, and lifted again.
 *
 *   F1 a save the storage refused stays unsaved on the page, by title, and rests once the storage has room
 *   F2 a lock on full storage drops the key: the words wait sealed, and no later word seals under that face
 *   F3 the person unlocks and the house opens again on storage still full, in the same worker, and reads those words; with room they rest
 *      (this run seats no place beside the database, so the page says they live in memory alone)
 *   F4 a worker that ends takes with it what its storage refused, and the store it leaves holds nothing torn
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/page-island
 */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { cdp, commands } from "vitest/browser";
import { openBrowserVessel, type BrowserVesselOptions, type BrowserVesselResult } from "../src/open-browser-vessel.js";
import { hiveWaits } from "@lararium/keyhive/hive-waits";
import { UNRESTED_TITLE } from "@lararium/tw5";
import { lockBrowserCustody } from "../src/browser-custody.js";
import { openHiveIdb } from "../src/hive-idb.js";
import { standPageIsland, type PageIsland } from "../src/page-island.js";
import { bindSyntheticBrowserCustodySlot, bindSyntheticFace, fixtureWardDialog, foundedGroupOf, unlockSyntheticCustody } from "./browser-custody-fixture.js";
import { BootHalted } from "./wire-vessel-rig.js";
import { testCardAsk } from "./test-face-card.js";

/** The tree's own genesis, read off disk through the runner: its dev server would serve an extensionless CAS blob as a module. */
const GENESIS_BASE = `${location.origin}/__page-wiki-genesis`;
const fromDisk = async (rel: string): Promise<Uint8Array> =>
  Uint8Array.from(atob(await commands.readFile(`../../genesis/${rel}`, "base64")), (c) => c.charCodeAt(0));
/** Answer the boot's genesis fetches off disk; every other request passes through. */
function serveGenesis(): () => void {
  const real = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith(GENESIS_BASE)) return real(input, init);
    try { return new Response(await fromDisk(url.slice(GENESIS_BASE.length + 1)) as BodyInit); } catch { return new Response(null, { status: 404 }); }
  }) as typeof fetch;
  return () => { globalThis.fetch = real; };
}

const halted = (extra: Partial<BrowserVesselOptions>): BrowserVesselOptions =>
  ({ onPhase: (phase: string) => { if (phase === "bootstrap-kept") throw new BootHalted(); }, ...extra }) as BrowserVesselOptions;

async function tab(v: BrowserVesselResult, face: string, session: string): Promise<PageIsland> {
  const { port1, port2 } = new MessageChannel();
  const [, island] = await Promise.all([v.surfaceOf(face)!.standWiki(session, "daemon", port1), standPageIsland({ port: port2 })]);
  return island;
}
const save = (island: PageIsland, title: string, text: string): void => { const { $tw } = island.context.tw5 as any; $tw.wiki.addTiddler(new $tw.Tiddler({ title, text })); };
const reads = (island: PageIsland, title: string): string | undefined => (island.context.tw5 as any).$tw.wiki.getTiddlerText(title);
const unrested = (island: PageIsland): Record<string, unknown> | undefined => { const { fields } = (island.context.tw5 as any).$tw.wiki.getTiddler(UNRESTED_TITLE) ?? {}; return fields && { list: fields.list, waits: fields.waits, files: fields.files, cause: fields.cause, text: fields.text }; };
/** The unsaved titles; a state the page keeps for itself alone rests a moment later and counts as nobody's word. */
const owed = (island: PageIsland): string[] => island.context.owedTitles!().filter((title) => !title.startsWith("$:/temp/"));

/** Whether the browser refuses one small write now. */
const refuses = (): Promise<boolean> => new Promise((done) => {
  const asked = indexedDB.open("test-room", 1);
  asked.onupgradeneeded = () => { asked.result.createObjectStore("room"); };
  asked.onerror = () => { done(true); };
  asked.onsuccess = () => {
    const act = asked.result.transaction("room", "readwrite", { durability: "strict" }), answer = (no: boolean): void => { asked.result.close(); done(no); };
    act.oncomplete = () => { answer(false); }; act.onabort = () => { answer(true); };
    act.objectStore("room").put(1, 1);
  };
});
/** Cut this origin's room to one byte, so the browser refuses each write; with no size it gives the room back. Chromium keeps its last
 *  reading of the room for half a minute, so a cut ends once it refuses. */
const quota = async (quotaSize?: number): Promise<void> => {
  await (cdp() as unknown as { send(verb: string, params: object): Promise<unknown> }).send("Storage.overrideQuotaForOrigin", { origin: location.origin, ...(quotaSize === undefined ? {} : { quotaSize }) });
  if (quotaSize !== undefined) await vi.waitFor(async () => { expect(await refuses()).toBe(true); }, { timeout: 90_000, interval: 500 });
};

let v: BrowserVesselResult, face: string, idbName: string, unserve: () => void, page: PageIsland;
const boot = async (): Promise<BrowserVesselResult> => openBrowserVessel({
  idbName, face, wikiId: "lararium", genesisSeed: JSON.parse(new TextDecoder().decode(await fromDisk("seed.json"))), genesisCasBaseUrl: GENESIS_BASE, askWardRoute: fixtureWardDialog,
  workerScriptUrl: new URL("./fixtures/two-faces-wiki.worker.ts", import.meta.url),
} as unknown as BrowserVesselOptions);
beforeAll(async () => {
  idbName = `full-store-${crypto.randomUUID()}`;
  await bindSyntheticBrowserCustodySlot(idbName);
  await expect(openBrowserVessel(halted({ idbName, foundFace: true, faceCard: testCardAsk, faceName: "gecko", askWardRoute: fixtureWardDialog }))).rejects.toBeInstanceOf(BootHalted);
  face = await foundedGroupOf(idbName);
  await bindSyntheticFace(idbName, face);
  unserve = serveGenesis();
  v = await boot();
});
afterAll(async () => { await quota(); unserve?.(); await v?.close(); });

test("F1 a save the storage refused stays unsaved on the page, by title, and rests once the storage has room", async () => {
  page = await tab(v, face, "tab-full");
  save(page, "Before the tide", "early words");
  expect(await page.context.titlesRested!(["Before the tide"])).toMatchObject({ rested: true });
  expect(owed(page)).toEqual([]);
  expect(unrested(page)).toBeUndefined();
  await quota(1);
  save(page, "At high tide", "late words");
  const answer = await page.context.titlesRested!(["At high tide"]);
  console.log("F1", JSON.stringify({ owed: owed(page), answer, unrested: unrested(page) }));
  expect(answer).toMatchObject({ rested: false, code: "waits" });
  expect(owed(page), "the mark stays lit").toEqual(["At high tide"]);
  await vi.waitFor(() => { expect(unrested(page)).toMatchObject({ list: ["At high tide"], waits: "[[At high tide]]", cause: "memory-only", files: expect.stringMatching(/^[1-9]/) }); }, { timeout: 60_000 });
  await quota();
  expect(await page.context.titlesRested!(["At high tide"])).toMatchObject({ rested: true });
  expect(owed(page)).toEqual([]);
  await vi.waitFor(() => { expect(unrested(page), "the tiddler leaves with the last wait").toBeUndefined(); }, { timeout: 60_000 });
});

test("F2 a lock on full storage drops the key: the words wait sealed, and no later word seals under that face", async () => {
  await quota(1);
  save(page, "Under the lock", "words before the lock");
  expect(await page.context.titlesRested!(["Under the lock"])).toMatchObject({ rested: false });
  lockBrowserCustody(idbName);
  await vi.waitFor(async () => {
    save(page, "After the lock", `a word no key seals ${crypto.randomUUID()}`);
    const answer = await page.context.titlesRested!(["After the lock"]);
    console.log("F2", JSON.stringify(answer));
    expect(answer).toMatchObject({ rested: false, code: "refused" });
  }, { timeout: 60_000, interval: 500 });
  // The words from before the lock wait sealed, and no further word joins them.
  const files = (): number => hiveWaits().reduce((sum, one) => sum + one.files, 0), before = files();
  expect(before).toBeGreaterThan(0);
  for (let i = 0; i < 3; i++) { save(page, `Later still ${i}`, "a word no key seals"); expect(await page.context.titlesRested!([`Later still ${i}`])).toMatchObject({ rested: false, code: "refused" }); }
  expect(files()).toBe(before);
});

test("F3 the person unlocks and the house opens again on storage still full, in the same worker, and reads those words; with room they rest", async () => {
  await v.close();
  console.log("F3 closed");
  await unlockSyntheticCustody(idbName, face);
  v = await boot();
  console.log("F3 stands");
  page = await tab(v, face, "tab-again");
  expect(reads(page, "Under the lock")).toBe("words before the lock");
  await vi.waitFor(() => { expect(unrested(page)).toMatchObject({ list: [], cause: "memory-only", files: expect.stringMatching(/^[1-9]/) }); }, { timeout: 60_000 });
  await quota();
  save(page, "At low tide", "room again");
  expect(await page.context.titlesRested!(["At low tide"])).toMatchObject({ rested: true });
  await vi.waitFor(() => { expect(hiveWaits()).toEqual([]); expect(unrested(page)).toBeUndefined(); }, { timeout: 60_000 });
});

test("F4 a worker that ends takes with it what its storage refused, and the store it leaves holds nothing torn", async () => {
  const name = `full-store-worker-${crypto.randomUUID()}`;
  await (await openHiveIdb(name)).close();
  await quota(1);
  const worker = new Worker(new URL("./fixtures/full-store.worker.ts", import.meta.url), { type: "module", name });
  const said = await new Promise<Record<string, unknown>>((ok, no) => { worker.onmessage = (event) => { ok(event.data as Record<string, unknown>); }; worker.onerror = (event) => { no(new Error(event.message)); }; });
  expect(said).toMatchObject({ reads: [1, 2, 3], files: 1, why: expect.stringContaining("QuotaExceeded") });
  worker.terminate();
  await quota();
  const after = await openHiveIdb(name);
  try { expect(await after.pieces.read("aa", "ab"), "in memory, it left with its worker").toBeNull(); expect(await after.pieces.names("aa")).toEqual([]); } finally { await after.close(); }
});
