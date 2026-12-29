/**
 * page-wiki-in-a-vessel — A PAGE RUNS ITS FACE'S DAEMON WIKI OVER A REAL VESSEL (lar:///ha.ka.ba/memory/rulings/the-page-stands-as-the-daemon-wiki).
 *
 * Two faces stand founded in one browser store, A worn and B lit beside it. The vessel hands each face's page one port, and the page
 * stands that face's daemon wiki on its own thread.
 *
 *   V1 A's page stands its wiki, and a save there rests in the vessel past a whole restart
 *   V2 B's page stands B's own wiki: it reads nothing A wrote, and A's page reads nothing of B's
 *   V3 the page holds no document of the vessel's own bag, and names no face's plane
 *   V5 a page that stands the herm holds the place's canon and saves into the herm's own working layer
 *   V6 each face's daemon wiki answers from one engine: its page's, or a worker's that an errand wakes and an arriving page sends off
 *   V4 a page that left stands no wiki again under its old session, and the vessel still closes
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/page-island
 */
import { beforeAll, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { openBrowserVessel, type BrowserVesselOptions, type BrowserVesselResult } from "../src/open-browser-vessel.js";
import { standPageIsland, type PageIsland } from "../src/page-island.js";
import { bindSyntheticBrowserCustodySlot, bindSyntheticFace, fixtureWardDialog, foundedGroupOf } from "./browser-custody-fixture.js";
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


/** One tab of one face: its session, and the wiki its page stands. */
async function tab(v: BrowserVesselResult, face: string, session: string, surface = "daemon"): Promise<PageIsland> {
  const { port1, port2 } = new MessageChannel();
  const [, island] = await Promise.all([v.surfaceOf(face)!.standWiki(session, surface, port1), standPageIsland({ port: port2, ownPreloads: [] })]);
  return island;
}
const save = (island: PageIsland, title: string, text: string): void => { const { $tw } = island.context.tw5 as any; $tw.wiki.addTiddler(new $tw.Tiddler({ title, text })); };
const reads = (island: PageIsland, title: string): string | undefined => (island.context.tw5 as any).$tw.wiki.getTiddlerText(title);

const TITLE = "What the tide left";
const seen: Record<string, unknown> = {};

beforeAll(async () => {
  const idbName = `page-wiki-${crypto.randomUUID()}`, groups: string[] = [];
  for (const name of ["gecko", "moth"]) {
    await bindSyntheticBrowserCustodySlot(idbName);
    await expect(openBrowserVessel(halted({ idbName, foundFace: groups.length ? { beside: [...groups] } : true, faceCard: testCardAsk, faceName: name, askWardRoute: fixtureWardDialog }))).rejects.toBeInstanceOf(BootHalted);
    groups.push(await foundedGroupOf(idbName));
  }
  for (const group of groups) await bindSyntheticFace(idbName, group);
  const [a, b] = groups as [string, string];
  const genesisSeed = JSON.parse(new TextDecoder().decode(await fromDisk("seed.json")));
  const boot = (face: string) => openBrowserVessel({
    idbName, face, wikiId: "lararium", genesisSeed, genesisCasBaseUrl: GENESIS_BASE, askWardRoute: fixtureWardDialog,
    daemonWorkerUrl: new URL("./fixtures/two-faces-daemon.worker.ts", import.meta.url),
    workerScriptUrl: new URL("./fixtures/two-faces-wiki.worker.ts", import.meta.url),
  } as unknown as BrowserVesselOptions);
  const unserve = serveGenesis();
  try {
    await (await boot(b)).close();
    const v = await boot(a);
    try {
      let mark = performance.now();
      const atA = await tab(v, a, "tab-a");
      seen["a stands in ms"] = Math.round(performance.now() - mark);
      save(atA, TITLE, "words of A");
      seen["bags"] = [...atA.context.composite.layerIds];
      expect(await v.faceProviders.lit(b)).toBe("lit");
      mark = performance.now();
      const atB = await tab(v, b, "tab-b");
      seen["b stands in ms"] = Math.round(performance.now() - mark);
      seen["b before its own"] = reads(atB, TITLE);
      save(atB, TITLE, "words of B");
      seen["a after b"] = reads(atA, TITLE);
      await v.pool.closeSession("tab-a");
      await v.endPageWiki("tab-b", "the tab closed");
      for (const [name, face] of [["worn", a], ["beside", b]] as const) {
        const surface = v.surfaceOf(face)!, steps: unknown[] = [[...surface.engines("daemon")]];
        steps.push(await surface.call("daemon", "get", { title: TITLE }), [...surface.engines("daemon")]);
        // A put runs in the worker as the page arrives; the page then holds the only engine, and reads that put.
        const put = surface.call("daemon", "put", { title: `${TITLE} at dawn`, text: name, create: "true" }), island = await tab(v, face, `late-${name}`);
        steps.push(await put, [...surface.engines("daemon")], reads(island, `${TITLE} at dawn`), await surface.call("daemon", "get", { title: `${TITLE} at dawn` }));
        await v.endPageWiki(`late-${name}`, "the tab closed");
        steps.push([...surface.engines("daemon")]);
        seen[name] = steps;
      }
      mark = performance.now();
      const atHerm = await tab(v, a, "tab-herm", "herm");
      seen["herm stands in ms"] = Math.round(performance.now() - mark);
      seen["herm pages"] = (atHerm.context.tw5 as any).$tw.wiki.filterTiddlers("[all[tiddlers+shadows]prefix[lar:///ha.ka.ba/]count[]]")[0];
      save(atHerm, TITLE, "words of the place");
      seen["herm reads"] = reads(atHerm, TITLE);
      await v.pool.closeSession("tab-herm");
      seen["again"] = await tab(v, b, "tab-b").then(() => "stands", (err: unknown) => String(err));
    } finally { await v.close(); }
    const again = await boot(a);
    try { seen["a rested"] = reads(await tab(again, a, "tab-a2"), TITLE); } finally { await again.close(); }
  } finally { unserve(); }
  console.log("PAGE WIKI", JSON.stringify(seen));
});

test("V1 a save on the page rests past a whole restart", () => { expect(seen["a rested"]).toBe("words of A"); });
test("V2 each face's page stands its own wiki", () => { expect([seen["b before its own"], seen["a after b"]]).toEqual([undefined, "words of A"]); });
test("V3 the page holds its layers, its canon and the floor, and no bag of the vessel's own", () => {
  const bags = seen["bags"] as string[];
  expect(bags).toContain("lar:///ha.ka.ba/wikis/daemon/working");
  expect(bags.filter((bag) => bag === "lar:///ha.ka.ba/bags/daemon" || /persona-|secret/.test(bag))).toEqual([]);
});
test("V5 the herm stands on a page too", () => {
  expect(seen["herm reads"]).toBe("words of the place");
  expect(Number(seen["herm pages"])).toBeGreaterThan(100);
});
test.for([["worn", "words of A"], ["beside", "words of B"]])("V6 the %s face's daemon wiki runs in one engine at every step", ([name, words]) => {
  const [before, got, awake, put, arrived, late, again, after] = seen[name!] as unknown[];
  expect(before, "no page stands").toEqual([]);
  expect(JSON.stringify(got), "a worker woke and read the face's own words").toContain(words);
  expect([awake, put, arrived]).toEqual([["worker"], expect.objectContaining({ status: "answered" }), [`late-${name}`]]);
  expect([late, again, after]).toEqual([name, expect.objectContaining({ status: "answered" }), []]);
});
test("V4 a page that left stands nothing under its old session", () => { expect(seen["again"]).toContain("session-ended"); });
