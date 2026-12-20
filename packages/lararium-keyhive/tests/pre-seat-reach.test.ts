/**
 * pre-seat-reach — a binding minted while the vessel stood ALONE reaches the member seated AFTER it.
 *
 * The hazard: a bag delegated and SEALED before a face took its seat could look healthy from every angle and still answer
 * the newcomer `Key not found`. Keyhive 0.11 closes it: every add hands the document's earlier keys to the newcomer, so
 * the seat's own events open the original ciphertext, and the house re-seals nothing.
 *
 * THE SAME REACH RUNS PAST A REMOVAL. A device seated again after a lift opens what was sealed in the span it missed, as
 * long as that content rides the bag's own Document. Content that must stay shut to it rides a content key wrapped per
 * reader (`keyhive-lockbox.ts`), where `kapae#/re-admission` holds.
 *
 * The provider is the REAL KeyhiveProvider — the crypto answers, never a stub. The direct pattern (a leaf holds
 * its own PersonaGroup, seals, then seats) mirrors leaf-fleet-admit, where the seat holds the group itself.
 */
import { describe, test, expect } from "vitest";
import { buildDeviceDelegation } from "@lararium/mesh/device-delegation";
import { KeyhiveProvider } from "../src/keyhive-provider.js";
import { runFaceJoin, type FaceJoinContext, type FaceJoinGrant } from "../src/face-join.js";

const noopStore = { put: async () => {}, list: async () => [] };
const seedOf = (n: number): Uint8Array => new Uint8Array(32).fill(n);
const atomSeeds = new WeakMap<KeyhiveProvider, Uint8Array>();
const b64 = (s: string) => new Uint8Array(Buffer.from(s, "base64"));

async function leaf(fill: number): Promise<KeyhiveProvider> {
  const p = new KeyhiveProvider();
  await p.init({ seed: seedOf(fill), eventStore: noopStore });
  atomSeeds.set(p, seedOf(fill));
  return p;
}

async function leafEdge(rootSeed: Uint8Array, joinee: KeyhiveProvider) {
  const atomSeed = atomSeeds.get(joinee);
  if (!atomSeed) throw new Error("atom seed absent");
  return buildDeviceDelegation({
    personaRootSeed: rootSeed,
    atomSeed,
    hearthTrueName: "",
    boundEpoch: 0,
  });
}

const ctxFor = (rootDid: string, pg: { groupId: string }): FaceJoinContext => ({
  personaRootDid: rootDid,
  hearthTrueName: "",
  personaGroupId: pg.groupId,
  dyad: () => "clear", leaseEpoch: 0,
});

const summonsFor = async (joinee: KeyhiveProvider, edge: Awaited<ReturnType<typeof leafEdge>>) => ({
  kind: "face-join" as const,
  contactCard: Buffer.from(await joinee.contactCard()).toString("base64"),
  deviceEdge: edge,
});

/** What a seated member's boot does with the grant it reads back: become known, ingest the reach, adopt the bag. */
async function absorb(joinee: KeyhiveProvider, grant: FaceJoinGrant, bag: { bagUrl: string; docIdHex: string }) {
  await joinee.receiveContactCard(new Uint8Array(Buffer.from(grant.founderCard, "base64")));
  await joinee.ingestPeerEvents(grant.capEvents.map(b64));
  joinee.adoptBag(bag.bagUrl, bag.docIdHex);
}

const BAG = "lar:///ha.ka.ba/bags/catalog/pre-seat-note";
const text = (s: string) => new TextEncoder().encode(s);
const reads = async (p: KeyhiveProvider, sealed: Uint8Array) => new TextDecoder().decode(await p.decryptContent(BAG, sealed));

/** A vessel that stands alone, holds one bag under its group, and sealed into it before anybody sat. */
async function vesselWithABag(fill: number) {
  const phone = await leaf(fill);
  const pg = await phone.createGroup();   // the founding identity stands seated in the group it founds
  const { docId } = await phone.registerBag(BAG);
  await phone.delegate({ bagUrl: BAG, audience: pg.groupId, access: "read" });
  return { phone, pg, docId, before: await phone.encryptContent(BAG, text("held before the seat")) };
}

describe("a binding minted vessel-only, before the seat", () => {
  test("the pre-seat sealed bytes open for the member the seat brings in, and for nobody whose seat never came", async () => {
    const { phone, pg, docId, before } = await vesselWithABag(81);
    const laptop = await leaf(82), stranger = await leaf(89);
    const edge = await leafEdge(seedOf(230), laptop);
    const out = await runFaceJoin(phone, await summonsFor(laptop, edge), ctxFor(edge.personaRootDid, pg));
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    await absorb(laptop, out.grant, { bagUrl: BAG, docIdHex: docId });
    expect(await reads(laptop, before)).toBe("held before the seat");
    // CONTROL: the same events in a hand the group never seated open nothing.
    await absorb(stranger, out.grant, { bagUrl: BAG, docIdHex: docId });
    await expect(stranger.decryptContent(BAG, before)).rejects.toThrow(/key not found/i);
  }, 60_000);

  test("content sealed after the seat opens as well", async () => {
    const { phone, pg, docId } = await vesselWithABag(83);
    const laptop = await leaf(84), edge = await leafEdge(seedOf(231), laptop);
    const out = await runFaceJoin(phone, await summonsFor(laptop, edge), ctxFor(edge.personaRootDid, pg));
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const after = await phone.encryptContent(BAG, text("sealed after the seat"));
    await absorb(laptop, out.grant, { bagUrl: BAG, docIdHex: docId });
    await laptop.ingestPeerEvents(await phone.eventsForPeer(out.grant.joineeAgentIdHex));
    expect(await reads(laptop, after)).toBe("sealed after the seat");
  }, 60_000);

  test("a device set aside reads nothing sealed while it stood out, and its fresh seat hands that span over", async () => {
    const { phone, pg, docId, before } = await vesselWithABag(87);
    const laptop = await leaf(88), edge = await leafEdge(seedOf(234), laptop);
    const first = await runFaceJoin(phone, await summonsFor(laptop, edge), ctxFor(edge.personaRootDid, pg));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    await absorb(laptop, first.grant, { bagUrl: BAG, docIdHex: docId });
    expect(await reads(laptop, before)).toBe("held before the seat");
    expect(await phone.revokeGroupSeat(first.grant.joineeAgentIdHex, pg.groupId)).toEqual({ how: "revoked" });
    const missed = await phone.encryptContent(BAG, text("sealed while it stood out"));
    await laptop.ingestPeerEvents(await phone.eventsForPeer(first.grant.joineeAgentIdHex));
    await expect(laptop.decryptContent(BAG, missed)).rejects.toThrow(/key not found/i);
    const again = await runFaceJoin(phone, await summonsFor(laptop, edge), { ...ctxFor(edge.personaRootDid, pg), dyad: () => "returned" });
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    await absorb(laptop, again.grant, { bagUrl: BAG, docIdHex: docId });
    // CANARY (measured on 0.11.0): an upstream that shuts this span again lets a bag's own Document hold the house law.
    expect(await reads(laptop, missed)).toBe("sealed while it stood out");
  }, 60_000);
});
