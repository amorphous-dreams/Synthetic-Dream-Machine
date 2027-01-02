/**
 * THE HERM'S LAYERS OUTLIVE A RELOAD. A browser's herm keeps its private page and its working page over a close and a new start, and no other
 * place on the same browser holds either. A place whose face stands locked opens nothing until its person unlocks it.
 */
import { afterEach, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { lockFaceCustody } from "../src/browser-face-custody.js";
import { openBrowserVessel, type BrowserVesselOptions, type BrowserVesselResult } from "../src/open-browser-vessel.js";
import { standPageIsland, type PageIsland } from "../src/page-island.js";
import { bindSyntheticBrowserCustodySlot, fixtureWardDialog, foundedGroupOf } from "./browser-custody-fixture.js";
import { BootHalted } from "./wire-vessel-rig.js";
import { testCardAsk } from "./test-face-card.js";

const GENESIS_BASE = `${location.origin}/__herm-layers-genesis`;
const stores = new Set<string>();

const fromDisk = async (path: string): Promise<Uint8Array> =>
  Uint8Array.from(atob(await commands.readFile(`../../genesis/${path}`, "base64")), (character) => character.charCodeAt(0));

function serveGenesis(): () => void {
  const real = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith(GENESIS_BASE)) return real(input, init);
    try { return new Response(await fromDisk(url.slice(GENESIS_BASE.length + 1)) as BodyInit); }
    catch { return new Response(null, { status: 404 }); }
  }) as typeof fetch;
  return () => { globalThis.fetch = real; };
}

async function boot(idbName: string, extra: Partial<BrowserVesselOptions> = {}): Promise<BrowserVesselResult> {
  const genesisSeed = JSON.parse(new TextDecoder().decode(await fromDisk("seed.json")));
  return openBrowserVessel({
    idbName,
    wikiId: "lararium",
    genesisSeed,
    genesisCasBaseUrl: GENESIS_BASE,
    workerScriptUrl: new URL("./fixtures/two-faces-wiki.worker.ts", import.meta.url),
    ...extra,
  } as unknown as BrowserVesselOptions);
}

async function hermPage(vessel: BrowserVesselResult, session: string): Promise<PageIsland> {
  const surface = vessel.surfaceOf(null);
  if (surface === null) throw new Error("the place's herm surface did not stand");
  const { port1, port2 } = new MessageChannel();
  const [, page] = await Promise.all([
    surface.standWiki(session, "herm", port1),
    standPageIsland({ port: port2 }),
  ]);
  return page;
}

const save = (page: PageIsland, title: string, text: string): void => {
  const { $tw } = page.context.tw5 as any;
  $tw.wiki.addTiddler(new $tw.Tiddler({ title, text }));
};
const reads = (page: PageIsland, title: string): string | undefined => (page.context.tw5 as any).$tw.wiki.getTiddlerText(title);

async function deleteStore(name: string): Promise<void> {
  await new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = request.onerror = request.onblocked = () => resolve();
  });
}

afterEach(async () => {
  for (const name of stores) await deleteStore(name);
  stores.clear();
});

test("the herm's personal and working pages read after the same IndexedDB place reloads", async () => {
  const idbName = `herm-layers-${crypto.randomUUID()}`;
  stores.add(idbName);
  const stopServing = serveGenesis();
  const personalTitle = "Herm reload private page";
  const workingTitle = "Herm reload working page";
  try {
    const first = await boot(idbName);
    try {
      const personal = await first.surfaceOf(null)!.call("herm", "put", {
        title: personalTitle, text: "private words survive", bag: "personal", create: "true",
      });
      expect(personal.status, "the place's personal layer accepts its page").toBe("answered");
      const page = await hermPage(first, "first");
      save(page, workingTitle, "working words survive");
      await first.flush();
    } finally {
      await first.close();
    }

    const reloaded = await boot(idbName);
    try {
      const page = await hermPage(reloaded, "reload");
      expect(reads(page, personalTitle), "the personal address reads its page after reload").toBe("private words survive");
      expect(reads(page, workingTitle), "the working address reads its page after reload").toBe("working words survive");
    } finally {
      await reloaded.close();
    }

    const beside = `herm-beside-${crypto.randomUUID()}`;
    stores.add(beside);
    const other = await boot(beside);
    try {
      const page = await hermPage(other, "another-place");
      for (const title of [personalTitle, workingTitle]) expect(reads(page, title), `another place holds no "${title}"`).toBeUndefined();
    } finally {
      await other.close();
    }
  } finally {
    stopServing();
  }
});

test("a place whose face stands locked starts nothing, and says so by name", async () => {
  const idbName = `herm-locked-face-${crypto.randomUUID()}`;
  stores.add(idbName);
  const stopServing = serveGenesis();
  try {
    await bindSyntheticBrowserCustodySlot(idbName);
    await expect(boot(idbName, {
      foundFace: true, faceCard: testCardAsk, faceName: "gecko", askWardRoute: fixtureWardDialog,
      onPhase: (phase: string) => { if (phase === "bootstrap-kept") throw new BootHalted(); },
    })).rejects.toBeInstanceOf(BootHalted);
    lockFaceCustody(idbName, await foundedGroupOf(idbName));
    await expect(boot(idbName)).rejects.toMatchObject({ reading: "face-locked" });
  } finally {
    stopServing();
  }
});
