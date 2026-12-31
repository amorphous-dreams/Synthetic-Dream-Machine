/**
 * page-holds-its-wiki — A PAGE RUNS ITS WIKI'S WHOLE ENGINE ON ITS MAIN THREAD, in a real browser, as one more peer over a port.
 *
 * The vessel's half here: one Repo over memory, the real pool, and the one surface resolver, off the tree's own genesis. The page's half
 * runs the kernel in this very document. A second surface of the same face runs in a worker beside it, as a second tab's peer would.
 *
 *   P1 the engine stands on the page with TiddlyWiki's own browser startups: the core paints its page template into the body
 *   P2 a save rests in the working layer's document, and the vessel says it holds it
 *   P3 what another hand writes in that document shows on the page; two edits to two lines keep both
 *   P4 a write to the wiki's canon bag or the floor lands nowhere: the vessel's view refuses it
 *   P5 the session closes in good order: the page's last save, made in the same breath, stands in the vessel
 *   P6 a save made once the vessel closed this wiki waits, named as waiting: nothing reads it as kept
 *   P7 a vessel that stands again takes that same page back: what waited rests, and so does what comes after
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/page-island
 */
import { beforeAll, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { ENGINE_CORE_ID } from "@lararium/mesh/base-doc";
import { resolveSurfaceRecipe } from "@lararium/mesh/surface-recipe-door";
import { wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { plainRecord } from "@lararium/mesh/stored-value";
import { BrowserVesselIslandPool } from "../src/browser-vessel-island-pool.js";
import { readCasBlobFromOpfs, landCasBlobInOpfs } from "../src/browser-genesis.js";
import { pageIslandBody, standPageIsland, type PageIsland } from "../src/page-island.js";

const SLUG = "notes", PAGE = "Heron count";
const fromDisk = async (rel: string): Promise<Uint8Array> =>
  Uint8Array.from(atob(await commands.readFile(`../../genesis/${rel}`, "base64")), (c) => c.charCodeAt(0));

/** The house's own `/cas` road, off the tree's genesis: a body the seed leaves out answers 404, as a house without it does. */
function serveCas(): void {
  const real = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input), cid = /\/cas\/([0-9a-f]{64})$/.exec(url)?.[1];
    if (!url.includes("/cas")) return real(input, init);
    if (!cid) return new Response(null, { status: 404 });
    try { return new Response(await fromDisk(`cas/${cid}`) as BodyInit); } catch { return new Response(null, { status: 404 }); }
  }) as typeof fetch;
}

const until = async (what: string, holds: () => boolean): Promise<void> => {
  for (let tries = 0; tries < 400; tries++) { if (holds()) return; await new Promise((r) => setTimeout(r, 25)); }
  throw new Error(`never: ${what}`);
};

let island: PageIsland, working: Awaited<ReturnType<typeof stand>>["working"], canon: typeof working, pool: BrowserVesselIslandPool, key: string, again: () => Promise<string>;
async function stand() {
  serveCas();
  const seed = JSON.parse(new TextDecoder().decode(await fromDisk("seed.json"))) as LarDoc;
  const repo = openRepo({ backend: new MemoryBackend() });
  const floor = await repo.create<LarDoc>({ tiddlers: seed.tiddlers, blobs: seed.blobs } as LarDoc);
  const layer = () => repo.create<LarDoc>(emptyLarDoc());
  const catalog = await layer(), canon = await layer(), working = await layer(), personal = await layer(), draft = await layer(), plane = await layer();
  await canon.change((d) => { d.tiddlers["Canon page"] = storedLarRecord("Canon page", { text: "as shipped" }, "test"); });
  await catalog.change((d) => { d.tiddlers[wikiBagUri(SLUG)] = storedLarRecord(wikiBagUri(SLUG), { text: canon.url }, "test"); });
  const coreHash = seed.blobs?.[ENGINE_CORE_ID]?.sha256 as string;
  const readBytes = async (cid: string): Promise<Uint8Array | null> => {
    const held = await readCasBlobFromOpfs(cid);
    if (held) return held;
    const bytes = await fromDisk(`cas/${cid}`).catch(() => null);
    if (bytes) await landCasBlobInOpfs(cid, bytes);
    return bytes;
  };
  await readBytes(coreHash);
  const verdict = await resolveSurfaceRecipe({
    wikiSlug: SLUG, profile: "face", mayRead: () => true,
    planes: { read: (which, title) => (which === "catalog" ? catalog : floor).doc()?.tiddlers?.[title], floorDocument: floor.url },
    face: { facePlaneId: plane.url, planes: [], slotDocument: (_wiki, kind) => ({ working, personal, draft } as Record<string, typeof working>)[kind]?.url ?? null },
    plugins: { coreHash, islandBlobs: seed.blobs as never, lookup: () => undefined, readBytes },
  });
  if (!verdict.ok) throw new Error(`${verdict.refusal}: ${verdict.detail}`);
  const pool = new BrowserVesselIslandPool({ mainRepo: repo, docBooks: { bagOf: () => null, vesselOnly: () => false }, resolvePluginCids: async () => ({ ok: true, pluginCids: [] }) });
  const { port1, port2 } = new MessageChannel();
  const mounting = pool.mountSurface({ sessionId: "tab-1", generation: 0, surfaceId: "page", recipe: verdict.recipe, body: pageIslandBody(port1, repo) });
  const island = await standPageIsland({ port: port2 });
  /** The house stands again: this page joins the next session's far half. */
  const again = async (): Promise<string> => {
    const { port1, port2 } = new MessageChannel();
    const next = pool.mountSurface({ sessionId: "tab-2", generation: 0, surfaceId: "page", recipe: verdict.recipe, body: pageIslandBody(port1, repo) });
    await island.rejoin(port2);
    return await next;
  };
  return { island, key: await mounting, working, canon, pool, again };
}
beforeAll(async () => { ({ island, key, working, canon, pool, again } = await stand()); });

const save = (title: string, text: string): void => { const { $tw } = island.context.tw5 as any; $tw.wiki.addTiddler(new $tw.Tiddler($tw.wiki.getTiddler(title), { title, text })); };
const rests = (doc: typeof working, title: string): string | undefined => { const record = doc.doc()?.tiddlers?.[title]; return record ? String(plainRecord(record as never).tiddler["text"] ?? "") : undefined; };

test("P1 the core paints its page template into the body", () => {
  expect(document.querySelector(".tc-page-container")).not.toBeNull();
  expect(pool.surfaceOf(key)).toMatchObject({ sessionId: "tab-1", capabilityProfile: "face" });
});

test("P2 a save rests in the working layer's document", async () => {
  save(PAGE, "one\ntwo\nthree\nfour");
  await until("the working document holds the save", () => rests(working, PAGE) === "one\ntwo\nthree\nfour");
});

test("P4 a write aimed at canon lands in the working layer, and the vessel's canon keeps its words", async () => {
  save("Canon page", "as a hand has it");
  await until("the working layer holds the edit", () => rests(working, "Canon page") === "as a hand has it");
  expect(rests(canon, "Canon page")).toBe("as shipped");
});

test("P5 the session closes, and the save made in the same breath stands in the vessel", async () => {
  save("Last words", "said as the tab closed");
  const closed = await pool.closeSession("tab-1");
  expect(closed).toEqual([{ wikiId: key, acked: true, settled: true }]);
  expect(rests(working, "Last words")).toBe("said as the tab closed");
});

test("P6 the vessel closed this wiki: a later save counts as one no storage took, and the page says so", async () => {
  save("Said to a closed house", "who hears this?");
  expect(await island.context.titlesRested?.(["Said to a closed house"])).toMatchObject({ rested: false });
  expect(island.context.owedTitles?.()).toContain("Said to a closed house");
  const { $tw } = island.context.tw5 as any;
  await until("the page's own word of what waits names it", () => ($tw.wiki.getTiddlerList("$:/temp/lares/unrested") as string[]).includes("Said to a closed house"));
  // Moving about the page owes nothing, and a second hand on the same page or a delete still counts.
  $tw.wiki.addTiddler({ title: "$:/StoryList", list: ["Said to a closed house"] });
  $tw.wiki.deleteTiddler("Said to a closed house");
  await island.context.titlesRested?.(["Said to a closed house"]);
  expect(island.context.owedTitles?.()).toEqual(["Said to a closed house"]);
});

test("P7 the house stands again: what waited in the page rests, and so does what comes after, close upon close", async () => {
  // Another tab of this face takes the wiki's one hand while this page waits, and hands it on once it leaves.
  const { $tw } = island.context.tw5 as any, elsewhere = (): boolean => $tw.lares.handElsewhere === true;
  expect(elsewhere(), "a page that waits holds no hand").toBe(true);
  save("Typed while the house was away", "still here");
  key = await again();
  await until("the hand comes back", () => !elsewhere());
  await until("the word that waited rests", () => rests(working, "Typed while the house was away") === "still here");
  save("Typed once it stood", "and here");
  expect(await island.context.titlesRested?.(["Typed once it stood"])).toMatchObject({ rested: true });
  expect(rests(working, "Typed once it stood")).toBe("and here");
  expect(island.context.owedTitles?.()).toEqual([]);
  expect((await navigator.locks.query()).held?.filter(({ name }) => name?.startsWith("lares:page-hand/")).length).toBe(1);
  save("Last words", "said as the house closed again");
  expect(await pool.closeSession("tab-2")).toEqual([{ wikiId: key, acked: true, settled: true }]);
  expect(rests(working, "Last words")).toBe("said as the house closed again");
});
