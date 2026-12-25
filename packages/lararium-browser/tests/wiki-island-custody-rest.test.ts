/**
 * wiki-island-custody-rest — A WIKI ISLAND RENDERS PAGES AND NEVER HOLDS A CUSTODY DOCUMENT, AT REST OR IN SYNC (the node's
 * controller's ruling by canon and story). No island stands a store of its own: custody follows the keys.
 *
 *   W1  RED: the share verdict refuses a vessel-only document (the secret home, the control document and what it names) to a
 *       wiki island; CONTROL: the daemon island still syncs it, a relay peer never does, and a page document still reaches
 *       the wiki island.
 *   W4  the pool marks every island it attaches (bare leg and session view) a wiki island serving its mount, and the browser and node verdicts
 *       read that mark.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/owed (V2)
 */
import { describe, expect, test, vi } from "vitest";
import { Repo, generateAutomergeUrl, parseAutomergeUrl, type AutomergeUrl, type PeerId } from "@automerge/automerge-repo";
import { MessageChannelNetworkAdapter } from "@automerge/automerge-repo-network-messagechannel";
import { attachMessageChannelSync, islandPeersOf } from "@lararium/mesh/island-repo-door";
import { islandHearsWhatItOpened, seatRestDoor } from "@lararium/mesh/rest-door";
import type { AsksFirstFn } from "@lararium/mesh/federation-gate";
import { vesselDocBags, wikiIslandReach } from "@lararium/mesh/wiki-island-reach";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { browserShareConfig } from "../src/open-browser-vessel.js";

const SOURCES = import.meta.glob(["../../lararium-mesh/src/vessel-island-pool-core.ts", "../src/open-browser-vessel.ts", "../../lararium-node/src/open-node-vessel.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const strip = (src: string): string => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const docId = (): string => parseAutomergeUrl(generateAutomergeUrl()).documentId;

describe("a wiki island holds no custody document", () => {
  test("W1 — RED: the share verdict refuses a vessel-only document to a wiki island; CONTROL: the daemon island takes it, a page reaches the wiki", async () => {
    const secret = docId(), page = docId();
    const config = browserShareConfig(new Set(["relay"]), () => null, null,
      { has: (id) => id === secret }, { has: (p) => p === "daemon" || p === "wiki" }, { has: (p) => p === "wiki" });
    for (const hook of [config.announce, config.access]) {
      expect(await hook("wiki" as never, secret as never), "a wiki island never receives the secret home").toBe(false);
      expect(await hook("daemon" as never, secret as never), "CONTROL: the daemon island syncs it").toBe(true);
      expect(await hook("relay" as never, secret as never), "CONTROL: a relay peer never does").toBe(false);
      expect(await hook("wiki" as never, page as never), "CONTROL: a page document still reaches the wiki island").toBe(true);
    }
  });

  test("W2 — RED: another wiki's layer never reaches a wiki island, and a hat's own device layer reaches that hat's island alone; no carrier borrows the reach", async () => {
    const mine = docId(), other = docId(), personal = wikiSlotUri("daemon", "personal"), notes = docId();
    const slotDocs = new Map([[personal, new Set([mine, other])], [wikiSlotUri("notes", "working"), new Set([notes])]]);
    const reach = wikiIslandReach({ bagOf: vesselDocBags({ slotDocs }), proven: (p) => p === "hat", mountOf: (p) => p === "daemon" ? null : { slug: "daemon", bags: [personal], own: new Set([mine]) } });
    const config = browserShareConfig(new Set(["relay"]), () => null, null, { has: (id) => id === mine || id === other }, { has: (p) => p !== "relay" }, { has: (p) => p !== "daemon", reach });
    for (const hook of [config.announce, config.access]) {
      const reads = (peer: string) => Promise.all([mine, other, notes].map((id) => hook(peer as never, id as never)));
      expect(await reads("hat")).toEqual([true, false, false]);
      expect(await reads("unproven"), "a peer the house never proved").toEqual([false, false, false]);
      expect(await reads("daemon"), "CONTROL").toEqual([true, true, true]);
      expect((await reads("relay")).slice(0, 2), "a relay peer reads its own lane").toEqual([false, false]);
    }
  });

  test("W3 — RED: a worker receives the document it asks for and no other; CONTROL: one made later still answers its ask", async () => {
    let asks: AsksFirstFn = () => false;
    let houses: { has(id: string): boolean } = new Set<string>();
    const vessel = new Repo({ network: [], peerId: "vessel" as PeerId, shareConfig: browserShareConfig(new Set(), () => null, null, undefined, { has: (p) => houses.has(p), asksFirst: (p, d) => asks(p, d) }) });
    houses = islandPeersOf(vessel);
    // No door-less worker stands in the ledger: the vessel tells it of nothing, and answers what it asks for.
    asks = islandHearsWhatItOpened(houses, seatRestDoor(vessel as never, { load: async () => undefined, save: async () => {}, remove: async () => {}, loadRange: async () => [], removeRange: async () => {} } as never).ledger, vessel as never);
    const docs = [1, 2, 3].map((n) => vessel.create({ n })), { port1, port2 } = new MessageChannel();
    attachMessageChannelSync(vessel, port1 as never, () => {});
    const worker = new Repo({ network: [new MessageChannelNetworkAdapter(port2 as never)], peerId: "worker" as PeerId });
    const read = async (url: AutomergeUrl) => (await worker.find<{ n: number }>(url)).doc()?.n;
    expect(await read(docs[0]!.url)).toBe(1);
    const late = vessel.create({ n: 4 });
    expect(await read(late.url)).toBe(4);
    docs[0]!.change((d) => { d.n = 5; });
    await vi.waitFor(async () => expect(await read(docs[0]!.url), "an edit still flows once asked").toBe(5));
    expect(Object.keys(worker.handles).sort()).toEqual([docs[0]!, late].map((h) => String(h.documentId)).sort());
    await Promise.all([vessel.shutdown(), worker.shutdown()]);
  });

  test("W4 — the pool marks every island it attaches a wiki island, and both vessels' verdicts read the mark", () => {
    const pool = strip(SOURCES["../../lararium-mesh/src/vessel-island-pool-core.ts"] ?? "");
    expect(pool).toMatch(/markWikiIslandPeer\(repo, view\.peerId, mount\)/);
    expect(pool).toMatch(/attachMessageChannelSync\(repo, mainPort, \(peerId\) => \{ markWikiIslandPeer\(repo, peerId, mount\);/);
    const browser = strip(SOURCES["../src/open-browser-vessel.ts"] ?? "");
    expect(browser).toMatch(/wikiIslands = wikiIslandPeersOf\(repo\)/);
    expect(browser).toMatch(/restsSealed: \(documentId\) => sealedRest\.restsSealed\(documentId\)/);
    const node = SOURCES["../../lararium-node/src/open-node-vessel.ts"] ?? "";
    // A wiki island receives no custody document; the one vessel-held class it mounts stands as the veil floor's own wiki slot.
    expect(node).toMatch(/houseIslands\.has\(p\) && \(!wikiIslands\.has\(p\) \|\| \(documentId !== undefined && deviceDocs\.floorWiki\(documentId\)\)\)/);
  });
});
