/**
 * visited-wiki-seated — THE SEATED PATH OF A NAMED-WIKI VISIT (`lar://B@notes/x`), over real parts.
 *
 * Real Keyhive hives, the real household landing (`landWorkingLayer`: the owner stands the wiki and seats B), the real seat read
 * (`faceWorkingLayerRealm` over B's own hive), a real Repo holding the realm's working layer, and the real vessel map
 * (`sealedBagMap` + `composeSealedRest`, whose `restsSealed` the island asks through `vesselRestAsker`). Where a full two-face
 * vessel cannot run in a test (no harness lights a second face without the pūlama keeper, and each founded island rests on its
 * own vessel Repo), this stands the nearest rig whose map and seat are the true ones.
 *
 *   V1  B, seated by the household landing, opens its notes working layer through the map and its words come back; a seatless
 *       face holds no seat (the realm answers null), so the visit never reaches the open.
 *   V2  a document the map leaves out refuses `cross-face-wiki-unreached` at once: the find is never reached, and no clock decides.
 *   V3  a door that cannot ask the map refuses the same way.
 */
import { describe, expect, it, vi } from "vitest";
import { makeIslandRepo } from "@lararium/mesh/island-repo-door";
import type { StorageAdapterInterface } from "@lararium/mesh/automerge";
import { KeyhiveProvider, InMemoryEventStore } from "../src/index.js";
import { adoptWorkingLayer, faceWorkingLayerRealm, landWorkingLayer, standWorkingLayer, type LedgerDoc } from "../src/working-layer-realm.js";
import { openVisitedWorkingLayer } from "../src/visited-wiki.js";
import { workingLayerKeyDocs } from "@lararium/mesh/working-layer";
import { materializeSharedLarDoc, realmWorkingLayerDocUrl } from "@lararium/mesh/deterministic-doc";
import { composeSealedRest, sealedBagMap } from "@lararium/mesh/sealed-rest";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";

const WORDS = "B-NOTES-WORDS-ONLY-A-SEATED-FACE-READS";
const TITLE = "lar:///ha.ka.ba/probe/visits.read-named.wikis";
async function hive(fill: number): Promise<KeyhiveProvider> {
  const p = new KeyhiveProvider();
  await p.init({ seed: new Uint8Array(32).fill(fill), eventStore: new InMemoryEventStore() });
  return p;
}
function memDoc(): LedgerDoc & { readonly d: LarDoc } {
  const d = { tiddlers: {} } as LarDoc;
  return { d, doc: () => d, change: (fn) => fn(d) };
}
const nothing: StorageAdapterInterface = { async load() { return undefined; }, async save() {}, async remove() {}, async loadRange() { return []; }, async removeRange() {} };

/** The vessel's own map and rest over the working bag: a document is mapped once the island's announcement names it. */
function vesselMap() {
  const bag = wikiSlotUri("notes", "working");
  const named = new Set<string>();
  const map = sealedBagMap({ face: () => "face:worn-a", bags: () => [bag], docsOf: (b) => (b === bag ? [...named] : []) });
  const rest = composeSealedRest({ inner: nothing, bagOf: map.bagOf, sessionFace: () => "face:worn-a", door: { seal: async () => ({ refusal: "x" }) as never, open: async () => ({ refusal: "x" }) as never }, flushRepo: async () => {} });
  return { named, restsAtVessel: (id: string) => rest.restsSealed(id) };
}

describe("a seated B's notes working layer opens through the vessel's map", () => {
  it("V1 — the household landing seats B on A's realm; B's own hive reads that seat, the map names the layer, B's words come back; a seatless face holds none", async () => {
    const a = await hive(0xa1), b = await hive(0xb2), stranger = await hive(0xc3);
    const bId = (await a.receiveContactCard(await b.contactCard())).id;
    const ledger = memDoc();
    const stood = await standWorkingLayer(a, ledger, "notes", "mara");
    const landed = await landWorkingLayer({ slug: "notes" }, [{ face: "ahi-nalu", agentHex: bId, access: "write" }], { provider: a, ledger, ownerFace: "mara" });
    await b.ingestPeerEvents(await a.eventsForPeer(bId));
    adoptWorkingLayer(b, "notes", workingLayerKeyDocs(ledger.d, landed.realmId, "notes")[0]!);
    // THE SEAT, from B's own standing: the realm the household landing seated it in; a face the landing never seated holds none.
    expect(await faceWorkingLayerRealm(b, ledger, "notes", "ahi-nalu", false)).toBe(stood.realmId);
    expect(await faceWorkingLayerRealm(stranger, ledger, "notes", "outsider", false)).toBeNull();

    // The realm's working layer, with B's words in it, rests in a real Repo.
    const channel = new MessageChannel();
    const repo = makeIslandRepo({ syncPort: channel.port1 as never });
    const url = realmWorkingLayerDocUrl(stood.realmId, "notes");
    const layer = await materializeSharedLarDoc(repo, url, "board:working-layer");
    layer.change((d) => { (d.tiddlers as Record<string, unknown>)[TITLE] = storedLarRecord(TITLE, { text: WORDS }, "test"); });

    const vessel = vesselMap();
    const open = vi.fn(async (u: string) => repo.find<LarDoc>(u as never));
    const handle = await openVisitedWorkingLayer({
      handleIndex: 1, slug: "notes", realmId: stood.realmId, announce: (_slug, u) => { vessel.named.add(documentIdOfUrl(u)!); }, restsAtVessel: vessel.restsAtVessel, open,
    });
    expect(open).toHaveBeenCalledTimes(1);
    expect(tiddlerText((handle.doc() as LarDoc).tiddlers[TITLE] as never)).toBe(WORDS);
    channel.port1.close(); channel.port2.close();
  });

  it("V2 — a document the map leaves out refuses cross-face-wiki-unreached at once; the find is never reached", async () => {
    const vessel = vesselMap();
    const open = vi.fn(async () => { await new Promise(() => {}); return {} as never; });   // a find nothing answers
    const refused = await openVisitedWorkingLayer({
      handleIndex: 1, slug: "notes", realmId: "ab".repeat(32), announce: () => {} /* the vessel names nothing */, restsAtVessel: vessel.restsAtVessel, open,
    }).then(() => null, (e: unknown) => e as { reason?: string; message?: string });
    expect(refused?.reason).toBe("cross-face-wiki-unreached");
    expect(refused?.message).toContain("saying nothing of what the face holds a seat in");
    expect(open).not.toHaveBeenCalled();
  });

  it("V3 — a door that cannot ask the map refuses the same way, and a map that cannot answer names that", async () => {
    const none = await openVisitedWorkingLayer({ handleIndex: 1, slug: "notes", realmId: "cd".repeat(32), announce: () => {}, restsAtVessel: undefined, open: async () => ({}) }).then(() => null, (e: unknown) => e as { reason?: string });
    expect(none?.reason).toBe("cross-face-wiki-unreached");
    const broken = await openVisitedWorkingLayer({ handleIndex: 1, slug: "notes", realmId: "cd".repeat(32), announce: () => {}, restsAtVessel: async () => { throw new Error("vessel-unreached"); }, open: async () => ({}) }).then(() => null, (e: unknown) => e as { reason?: string; message?: string });
    expect(broken?.reason).toBe("cross-face-wiki-unreached");
    expect(broken?.message).toContain("vessel-unreached");
  });
});
