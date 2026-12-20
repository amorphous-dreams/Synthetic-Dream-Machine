/**
 * sibling-hive-keeps-its-seats — A MEMBER'S SEAT SURVIVES THE ISLAND THAT SEATED IT, FOR THE ISLAND THAT OPENS WITH THAT FACE LIT.
 *
 * The walk's order, below the door that asks a hand: the island worn by h1 lands the share (the owner h0 lit beside it) and seats h1
 * in notes; that island closes; an island worn by h0 opens with h1 lit as a sibling, its hive restored as the vessel restores a lit
 * face's (the archive of its boot, then the cap events its store kept), and asks whether h1 holds a seat in notes.
 *
 * Real providers, real persisted event stores, real archives.
 */
import { describe, expect, test } from "vitest";
import { KeyhiveProvider, InMemoryEventStore } from "../src/index.js";
import { adoptWorkingLayer, faceWorkingLayerRealm, landWorkingLayer, seatedWorkingLayers, standWorkingLayer, type LedgerDoc } from "../src/working-layer-realm.js";
import { openVisitedWorkingLayer } from "../src/visited-wiki.js";
import { makeIslandRepo } from "@lararium/mesh/island-repo-door";
import { SealedDocumentStore } from "@lararium/mesh/sealed-doc-store";
import { materializeSharedLarDoc, realmWorkingLayerDocUrl } from "@lararium/mesh/deterministic-doc";
import { documentIdOfUrl } from "@lararium/mesh/sealed-rest";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { tiddlerText } from "@lararium/mesh/base-doc";
import { workingLayerKeyDocs } from "@lararium/mesh/working-layer";
import type { LarDoc } from "@lararium/mesh/base-doc";

const SEED_H0 = new Uint8Array(32).fill(0x61);
const SEED_H1 = new Uint8Array(32).fill(0x62);
const WORDS = "H1-NOTES-WORDS-A-SEATED-FACE-READS";
const TITLE = "lar:///ha.ka.ba/probe/visits.reach-shared.wikis";
const memDoc = (): LedgerDoc & { readonly d: LarDoc } => { const d = { tiddlers: {} } as LarDoc; return { d, doc: () => d, change: (fn) => fn(d) }; };

interface Kept { readonly store: InMemoryEventStore; readonly archive: Uint8Array }

/** One face's hive as the vessel first lights it: a fresh identity, its archive taken at that boot, its store empty. */
async function boot(seed: Uint8Array): Promise<{ hive: KeyhiveProvider; kept: Kept }> {
  const store = new InMemoryEventStore();
  const hive = new KeyhiveProvider();
  await hive.init({ seed, eventStore: store });
  await hive.settleEvents();
  return { hive, kept: { store, archive: await hive.exportArchive() } };
}

/** The island that opens later restores a lit face's hive: its boot archive, then every event its store kept. */
async function restore(seed: Uint8Array, kept: Kept): Promise<KeyhiveProvider> {
  const hive = new KeyhiveProvider();
  await hive.init({ seed, eventStore: kept.store, archiveBytes: kept.archive });
  await hive.hydrateFromEventStore();
  return hive;
}

describe("a lit sibling's own hive knows its own seats", () => {
  test("RED: h1 is seated in notes by an island that closes; the island that opens with h1 as a sibling reads that seat from h1's own hive", async () => {
    const h0 = await boot(SEED_H0);
    const h1 = await boot(SEED_H1);
    const ledger = memDoc();
    // THE FIRST ISLAND: h1 worn, h0 lit beside it. h0 owns notes; the household default seats h1, as `share-apply` seats a lit member.
    const owner = h0.hive, member = h1.hive;
    await standWorkingLayer(owner, ledger, "notes", "h0");
    const { id: agentHex } = await owner.receiveContactCard(await member.contactCard());
    const landed = await landWorkingLayer({ slug: "notes" }, [{ face: "h1", agentHex, access: "write" }], { provider: owner, ledger, ownerFace: "h0" });
    await member.ingestPeerEvents(await owner.eventsForPeer(agentHex));
    const keyDoc = workingLayerKeyDocs(ledger.d, landed.realmId, "notes")[0]!;
    adoptWorkingLayer(member, "notes", keyDoc);
    // WHILE WORN, THE SEAT STANDS.
    expect(await member.seatedInDoc(agentHex, keyDoc), "h1's hive reads its seat in the island that seated it").toBe(true);
    await owner.settleEvents(); await member.settleEvents();
    await owner.dispose(); await member.dispose();

    // THE SECOND ISLAND: h0 worn, h1 lit as a sibling, restored from what the vessel kept.
    const sibling = await restore(SEED_H1, h1.kept);
    expect(await sibling.whoami(), "the restored hive stands as the same face").toBe(agentHex);
    const seated = await seatedWorkingLayers(sibling, ledger.d, "notes");
    expect(seated.map((s) => s.realmId), "the sibling's own hive holds the seat the first island gave it").toEqual([landed.realmId]);
    await sibling.dispose();
  }, 120_000);

  test("CONTROL: a revoke the member's hive took closes the seat for the island that opens after it", async () => {
    const h0 = await boot(SEED_H0), h1 = await boot(SEED_H1);
    const ledger = memDoc();
    const owner = h0.hive, member = h1.hive;
    await standWorkingLayer(owner, ledger, "notes", "h0");
    const { id: agentHex } = await owner.receiveContactCard(await member.contactCard());
    const ports = { provider: owner, ledger, ownerFace: "h0" };
    const landed = await landWorkingLayer({ slug: "notes" }, [{ face: "h1", agentHex, access: "write" }], ports);
    await member.ingestPeerEvents(await owner.eventsForPeer(agentHex));
    adoptWorkingLayer(member, "notes", workingLayerKeyDocs(ledger.d, landed.realmId, "notes")[0]!);
    await landWorkingLayer({ slug: "notes" }, [], ports);
    await member.ingestPeerEvents(await owner.eventsForPeer(agentHex));
    await owner.settleEvents(); await member.settleEvents();
    await owner.dispose(); await member.dispose();
    const sibling = await restore(SEED_H1, h1.kept);
    expect(await seatedWorkingLayers(sibling, ledger.d, "notes"), "a revoked seat reads closed from the sibling's own hive").toEqual([]);
    await sibling.dispose();
  }, 120_000);

  test("WALK: the visit's door reads the page: the sibling's own hive seats h1, the vessel's clear map names the realm's working layer, and h1's words come back", async () => {
    const h0 = await boot(SEED_H0), h1 = await boot(SEED_H1);
    const ledger = memDoc();
    await standWorkingLayer(h0.hive, ledger, "notes", "h0");
    const { id: agentHex } = await h0.hive.receiveContactCard(await h1.hive.contactCard());
    const landed = await landWorkingLayer({ slug: "notes" }, [{ face: "h1", agentHex, access: "write" }], { provider: h0.hive, ledger, ownerFace: "h0" });
    await h1.hive.ingestPeerEvents(await h0.hive.eventsForPeer(agentHex));
    adoptWorkingLayer(h1.hive, "notes", workingLayerKeyDocs(ledger.d, landed.realmId, "notes")[0]!);
    await h0.hive.settleEvents(); await h1.hive.settleEvents();
    await h0.hive.dispose(); await h1.hive.dispose();

    // The realm's working layer, with h1's page in it, rests in a real Repo.
    const channel = new MessageChannel();
    const repo = makeIslandRepo({ syncPort: channel.port1 as never });
    const url = realmWorkingLayerDocUrl(landed.realmId, "notes");
    const layer = await materializeSharedLarDoc(repo, url, "board:working-layer");
    layer.change((d) => { (d.tiddlers as Record<string, unknown>)[TITLE] = storedLarRecord(TITLE, { text: WORDS }, "test"); });
    // THE VESSEL'S MAP: every working layer rests clear; the island's announcement joins the clear-name roster.
    const roster = new Set<string>();
    const refuse = async () => ({ refusal: "signer-unavailable" }) as never;
    const map = new SealedDocumentStore({
      inner: { load: async () => undefined, save: async () => {}, remove: async () => {}, loadRange: async () => [], removeRange: async () => {} },
      bagOf: () => null, sessionFace: () => null, sessionOf: () => null, seal: refuse, open: refuse, namesClear: (id: string) => roster.has(id),
    } as never);

    // THE ISLAND THAT OPENS: h0 worn, h1 lit as a sibling restored from what its store kept.
    const sibling = await restore(SEED_H1, h1.kept);
    const realmId = await faceWorkingLayerRealm(sibling, ledger, "notes", "h1", false);
    expect(realmId, "the seat reads from the sibling's own hive").toBe(landed.realmId);
    const handle = await openVisitedWorkingLayer({
      handleIndex: 1, slug: "notes", realmId: realmId!,
      announce: (_slug, u) => { const id = documentIdOfUrl(u)!; roster.add(id); map.nameDocument(id, wikiSlotUri("notes", "working")); },
      restsAtVessel: (id) => map.namesDocument(id),
      open: async (u) => repo.find<LarDoc>(u as never),
    });
    expect(tiddlerText((handle.doc() as LarDoc).tiddlers[TITLE] as never), "h1's words come back through the visit's own open").toBe(WORDS);
    await sibling.dispose();
    channel.port1.close(); channel.port2.close();
  }, 120_000);
});
