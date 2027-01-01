/**
 * The crossroads wiki draws who claims which word. Two linked stores stand for a vessel and its wiki's engine: the cap reads the boards
 * the vessel's catalog names, hears each card as it lands, and what it lays crosses to a page while no edit of it crosses back.
 */
import { afterEach, describe, expect, test } from "vitest";
import type { DocHandle } from "@lararium/mesh/automerge";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { materializeSharedLarDoc, personaKelBoardDocUrl, whoBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { nexusHandlesUri } from "@lararium/mesh/lar-uris";
import { wikiIslandReach } from "@lararium/mesh/wiki-island-reach";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { signHandleCard, type HandleCard } from "@lararium/mesh/handle-card";
import { mintHandleBurn, mintHandleInception, type HandleKelEvent } from "@lararium/mesh/handle-kel";
import { makeIslandRepo, serveIsland } from "@lararium/mesh/island-repo-door";
import { announceToWhoFace, registerCrossroadsPointer } from "@lararium/mesh/who-face";
import { hasClaimsBoard, paintNameSaid } from "../src/claims-board-cap.js";
import { glassFedTitle } from "../src/glass-port-adaptor.js";
import { CLAIMS_TITLE, FACE_NAMES_TITLE } from "../src/record-port-projection.js";
import { TW5Engine } from "../src/tw5-vm.js";
import { houseSkins, skipNote, vendoredCore, wikiSkip } from "./test-wiki.js";

const NEXUS = `nexus-${"ab".repeat(32)}`;
const seed = (n: number) => new Uint8Array(32).fill(n);
const signer = (n: number) => ed25519SignerFromSeed(seed(n));
async function claim(n: number, glamour: string): Promise<HandleCard> {
  const did = `0x${await ed25519VerifyingKeyFromSeed(seed(n))}`;
  const chain: HandleKelEvent[] = [mintHandleInception(did, did, "cd".repeat(32), `hkeynext-${"cd".repeat(32)}`)];
  return signHandleCard({ nym: chain[0]!.prefix, chain, glamour, parents: [], standing: null, fleetProof: null }, signer(n));
}
async function ended(n: number, card: HandleCard): Promise<HandleCard> {
  const burn = await mintHandleBurn({ head: card.chain.at(-1)!, sign: signer(n) });
  if (!burn.ok) throw new Error(burn.reason);
  return signHandleCard({ nym: card.nym, chain: [...card.chain, burn.event], glamour: card.glamour, parents: [card.actCid], standing: null, fleetProof: null }, signer(n));
}

const stops: Array<() => unknown> = [];
afterEach(async () => { for (const stop of stops.splice(0).reverse()) await stop(); });

/** A vessel's store and an engine's, linked as a worker's port links them, with the cap standing in a wiki named `slug`. */
async function crossroads(slug = "crossroads", nexus: string | null = NEXUS, face: { prefix: string } | null = null, session = false) {
  const own = slug === "daemon", list = own ? FACE_NAMES_TITLE : CLAIMS_TITLE, woken = new Set<() => void>(), worn = { face };
  const { port1, port2 } = new MessageChannel();
  const backend = new MemoryBackend(), vessel = openRepo({ backend });
  // A session's wiki reaches what its own view names, and its mount carries no catalog.
  const boards = [whoBoardDocUrl(NEXUS), personaKelBoardDocUrl(NEXUS)].map(documentIdOfUrl), reads = (act: string, id: string | null) => id !== null && act === "open" && boards.includes(id);
  const served = serveIsland(vessel, port1 as never, session ? reads : wikiIslandReach({ slug, bags: [] }, {
    bagOf: (id) => id === documentIdOfUrl(whoBoardDocUrl(NEXUS)) ? nexusHandlesUri(NEXUS) : null, vesselOnly: () => false,
  }));
  const island = makeIslandRepo({ docsPort: port2 as never });
  const catalog = await vessel.create<LarDoc>(emptyLarDoc()) as DocHandle<LarDoc>;
  if (nexus !== null) await registerCrossroadsPointer(vessel, catalog, nexus);
  const engine = new TW5Engine();
  await engine.boot(vendoredCore(), houseSkins(), {});
  const wiki = engine.$tw.wiki;
  const stop = await hasClaimsBoard(own).onEa!({ wornFace: () => worn.face, wornFaceWatch: (fn: () => void) => { woken.add(fn); return () => woken.delete(fn); }, recipe: { wikiSlug: slug }, catalogUrl: session ? null : catalog.url, ...(session ? { nexus: NEXUS } : {}), repo: island, tw5: engine } as never);
  stops.push(() => { served(); port1.close(); port2.close(); }, () => { if (typeof stop === "function") return stop(); });
  const field = (title: string, name: string) => wiki.getTiddler(title)?.fields[name];
  return { vessel, catalog, wiki, stop, tw5: engine,
    wear: (next: { prefix: string } | null) => { worn.face = next; for (const fn of woken) fn(); },
    board: () => field(list, "board"), waits: () => field(list, "waits-for"),
    claims: () => wiki.filterTiddlers(`[list[${list}]]`).map((t: string) => [field(t, "nym"), field(t, "word") ?? field(t, "last-word"), field(t, "stands")]) };
}

describe.skipIf(wikiSkip)(`the crossroads reads its board${skipNote}`, () => {
  test("a claim shows as it lands, two claims on one word stand side by side, and an ended one says so", async () => {
    const at = await crossroads();
    expect([at.board(), at.claims()]).toEqual(["unheard", []]);
    const names = await materializeSharedLarDoc(at.vessel, whoBoardDocUrl(NEXUS), "board:who-face");
    await materializeSharedLarDoc(at.vessel, personaKelBoardDocUrl(NEXUS), "board:persona-kel");
    await expect.poll(at.board).toBe("heard");
    expect(at.claims()).toEqual([]);
    const a = await claim(1, "Kiln"), b = await claim(2, "Kiln");
    await announceToWhoFace(names, a);
    await expect.poll(at.claims).toEqual([[a.nym, "Kiln", "stands"]]);
    await announceToWhoFace(names, b);
    await expect.poll(() => at.claims().length).toBe(2);
    await announceToWhoFace(names, await ended(1, a));
    await expect.poll(at.claims).toEqual([a, b].sort((x, y) => (x.nym < y.nym ? -1 : 1)).map((c) => [c.nym, "Kiln", c === a ? "burned" : "stands"]));
  });

  test("a vessel that names no Nexus yet reads as unheard, and the board shows once it names one", async () => {
    const at = await crossroads("crossroads", null);
    const names = await materializeSharedLarDoc(at.vessel, whoBoardDocUrl(NEXUS), "board:who-face"), a = await claim(1, "Kiln");
    await announceToWhoFace(names, a);
    await expect.poll(at.waits).toBe("nexus");
    await registerCrossroadsPointer(at.vessel, at.catalog, NEXUS);
    await expect.poll(at.claims).toEqual([[a.nym, "Kiln", "stands"]]);
  });

  test("a wiki opened for one person's session hears the board too, with no catalog in reach", async () => {
    const at = await crossroads("crossroads", NEXUS, null, true), a = await claim(1, "Kiln");
    await materializeSharedLarDoc(at.vessel, personaKelBoardDocUrl(NEXUS), "board:persona-kel");
    await announceToWhoFace(await materializeSharedLarDoc(at.vessel, whoBoardDocUrl(NEXUS), "board:who-face"), a);
    await expect.poll(at.claims).toEqual([[a.nym, "Kiln", "stands"]]);
  });

  test("no other wiki draws the board", async () => {
    expect((await crossroads("garden")).board()).toBeUndefined();
  });

  test("the claims cross to a page, and a page's own edit of one never leaves it", () => {
    for (const title of [CLAIMS_TITLE, `${CLAIMS_TITLE}/abc`]) expect([title, glassFedTitle(title)]).toEqual([title, true]);
    expect(glassFedTitle("$:/temp/lares/crossroads/else")).toBe(false);
  });

  test("a face's daemon wiki holds that face's names alone, and follows the face it wears", async () => {
    const didOf = async (n: number) => `0x${await ed25519VerifyingKeyFromSeed(seed(n))}`;
    const ana = { prefix: await didOf(1) }, ben = { prefix: await didOf(2) }, at = await crossroads("daemon", NEXUS, ana);
    const names = await materializeSharedLarDoc(at.vessel, whoBoardDocUrl(NEXUS), "board:who-face");
    const kiln = await claim(1, "Kiln"), river = await claim(2, "River");
    await announceToWhoFace(names, kiln); await announceToWhoFace(names, river);
    await expect.poll(at.claims).toEqual([[kiln.nym, "Kiln", "stands"]]);
    expect([at.wiki.getTiddler(CLAIMS_TITLE), JSON.stringify(at.wiki.filterTiddlers("[prefix[$:/temp/lares/]]")).includes(river.nym)]).toEqual([undefined, false]);
    paintNameSaid(at.tw5, { verb: "face-take-down", band: "refused", text: "why" });
    at.wear(ben);
    await expect.poll(at.claims).toEqual([[river.nym, "River", "stands"]]);
    expect(at.wiki.getTiddler(`${FACE_NAMES_TITLE}/said`)?.fields).toMatchObject({ verb: "face-take-down", band: "refused", text: "why" });
    at.wear(null);
    await expect.poll(() => [at.board(), at.claims()]).toEqual(["unheard", []]);
    expect([glassFedTitle(FACE_NAMES_TITLE), glassFedTitle(`${FACE_NAMES_TITLE}/${kiln.nym}`), glassFedTitle(`${FACE_NAMES_TITLE}x`)]).toEqual([true, true, false]);
  });
});
