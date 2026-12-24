/**
 * reached-wikis — the census one ask takes (lar:///ha.ka.ba/memory/forge/design/one-ask-visits-every-wiki): every wiki the lit faces
 * reach, once each, with the faces seated there and the road each opens by. The seats here come from real keyhives and a real ledger.
 */
import { describe, expect, it } from "vitest";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { ledgerWorkingLayers, workingLayerKeyDocs } from "@lararium/mesh/working-layer";
import { KeyhiveProvider } from "../src/keyhive-provider.js";
import { InMemoryEventStore } from "../src/index.js";
import { adoptWorkingLayer, landWorkingLayer, seatedWorkingLayers, standWorkingLayer, type LedgerDoc } from "../src/working-layer-realm.js";
import { reachedWikis, type ReachedWikisPorts } from "../src/reached-wikis.js";

const hive = async (fill: number): Promise<KeyhiveProvider> => { const p = new KeyhiveProvider(); await p.init({ seed: new Uint8Array(32).fill(fill), eventStore: new InMemoryEventStore() }); return p; };
const memDoc = (): LedgerDoc => { const d = { tiddlers: {} } as LarDoc; return { doc: () => d, change: (fn) => fn(d) }; };

async function house() {
  const a = await hive(0xa1), b = await hive(0xb2);
  const ledger = memDoc();
  const bId = (await a.receiveContactCard(await b.contactCard())).id;
  // mara founds notes and seats the engineer there; the engineer founds a yard of his own.
  await standWorkingLayer(a, ledger, "notes", "mara");
  const landed = await landWorkingLayer({ slug: "notes" }, [{ face: "engineer", agentHex: bId, access: "write" }], { provider: a, ledger, ownerFace: "mara" });
  await b.ingestPeerEvents(await a.eventsForPeer(bId));
  adoptWorkingLayer(b, "notes", workingLayerKeyDocs(ledger.doc(), landed.realmId, "notes")[0]!);
  await standWorkingLayer(b, ledger, "yard", "engineer");
  const opened: unknown[] = [];
  const lit = new Set<number | null>([0, 1]);
  const ports = (caller: number | null, more: Partial<ReachedWikisPorts<string>> = {}): ReachedWikisPorts<string> => ({
    caller, worn: 0, siblings: [1],
    names: caller === 0 ? { faces: { mara: "default" }, visits: { self: 0, lit: { engineer: 1 }, dark: ["quiet"] } } : { faces: { engineer: "default" }, visits: { self: 1, lit: { mara: 0 }, dark: ["quiet"] } },
    recipes: async () => new Map([["daemon", {}], ["notes", { label: "notes" }], ["lararium", { label: "lararium" }]]),
    bound: async () => ledgerWorkingLayers(ledger.doc()).map((l) => l.slug),
    seated: async (face, slug) => (await seatedWorkingLayers(face === 0 ? a : b, ledger.doc(), slug)).length > 0,
    realmOf: (slug) => (slug === "notes" ? "garden" : null),
    open: async (...at) => { opened.push(at); return "engine"; },
    stands: (face) => lit.has(face),
    ...more,
  });
  return { ports, opened, lit };
}

describe("the wikis the lit faces reach", () => {
  it("lists each once: a daemon wiki per lit face, a bound wiki by its seats, an unbound one by the worn face's recipe", async () => {
    const { ports, opened, lit } = await house();
    const seen = await reachedWikis(ports(0));
    expect(seen.wikis.map(({ realm, slug, place, faces }) => [realm, slug, place, faces[0]])).toEqual([
      ["mara", "daemon", "mara:lar:///", "mara"], ["engineer", "daemon", "engineer:lar:///", "engineer"],
      ["lararium", "lararium", "lar://lararium/", "mara"], ["garden", "notes", "lar://notes/", "mara"], ["yard", "yard", "engineer:lar://yard/", "engineer"],
    ]);
    expect(seen.locked).toEqual(["quiet"]);
    for (const wiki of seen.wikis) await wiki.open(wiki.faces[0]!);
    expect(opened).toEqual([[0, null, undefined], [1, null, "engineer"], [0, "lararium", undefined], [0, "notes", undefined], [1, "yard", "engineer"]]);
    lit.delete(1);
    expect([seen.stands("mara"), seen.stands("engineer")]).toEqual([true, false]);
  });

  it("the sibling asks from its own seat, and the worn face's wikis read as another face's", async () => {
    const { ports } = await house();
    const seen = await reachedWikis(ports(1));
    expect(Object.fromEntries(seen.wikis.map((w) => [w.realm, w.place]))).toMatchObject({ engineer: "engineer:lar:///", mara: "mara:lar:///", yard: "lar://yard/", lararium: "mara:lar://lararium/" });
    expect(seen.reach).toEqual({ faces: { engineer: "default" }, visits: { self: 1, lit: { mara: 0 }, dark: ["quiet"] } });
  });

  it("a seat the house could not read names the wiki and the face, and the rest of the census stands", async () => {
    const { ports } = await house();
    const base = ports(0);
    const seen = await reachedWikis({ ...base, seated: async (face, slug) => { if (slug === "yard") throw new Error("two realms"); return base.seated(face, slug); } });
    expect(seen.unread).toEqual([{ wiki: "lar://yard/", reason: "no read of the seat of mara landed: two realms" }, { wiki: "lar://yard/", reason: "no read of the seat of engineer landed: two realms" }]);
    expect(seen.wikis.map((w) => w.slug)).toEqual(["daemon", "daemon", "lararium", "notes"]);
  });

  it("a face no label names answers to its ordinal, and a vessel that wears none still lists its recipes", async () => {
    const { ports } = await house();
    const plain = await reachedWikis(ports(0, { names: {} }));
    expect(plain.wikis.map((w) => w.realm)).toEqual(["h0", "h1", "lararium", "garden", "yard"]);
    expect([plain.asker, plain.wikis[0]!.place, plain.reach.faces], "no realm word folds back to an unlabelled asker, so its own wiki reads blank").toEqual(["h0", "lar:///", {}]);
    const bare = await reachedWikis(ports(null, { worn: null, siblings: [], names: {}, bound: async () => [] }));
    expect(bare.wikis.map((w) => [w.slug, w.faces])).toEqual([["daemon", ["unworn"]], ["lararium", ["unworn"]], ["notes", ["unworn"]]]);
  });
});
