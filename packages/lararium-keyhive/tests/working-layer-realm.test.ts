/**
 * working-layer-realm — the private cabal of one human's faces over REAL Keyhive (cabal-realm#/the-working-layer).
 *
 * Each face stands as its own provider, introduced to the owner by contact card (as the share door introduces a grantee).
 *
 * K1 (red 4) the working layer address stays unmoved across adding and removing a member face.
 * K2 (red 3) a removed member's later writes refuse `working-layer-not-a-member`; a reader never writes.
 * K3 (red 1, the roster half) a face outside the realm holds no seat: no read, no write.
 * K4 (red 5) a daemon slug refuses before any Document mints.
 * K5 (red 7) no announce entry for a private cabal: standing and landing write the ledger's working layer entries and nothing else.
 * K6 the first stand founds a private cabal of one, the founder's seat noted; a replay founds nothing new.
 * K7 (red 9) a face whose hive holds a seat in two realms for one slug refuses the landing; realms that seat it nowhere never count.
 * K8 (red 3) an entry that stops naming a face revokes the seat the vessel noted for it; the address stands.
 * K9 (causal islands) two offline devices of one face stand the same wiki, then sync: one realm, one working layer, no tie.
 * K11 (one vessel, one working layer) the ledger binds a slug to one realm: the mount reads the face's seat in the realm's OWN key
 *     Document, so a face seated nowhere mounts no other face's working layer and founds none of its own for a bound slug; a
 *     seat reads its hand (`workingLayerWriterSeat`).
 * K12 (the pen leaves) a writer an entry names as a reader loses its pen and keeps its read, on the owner's replica and its own; a replay
 *     moves nothing, the owner keeps its pen, and a landing that fails between the revoke and the seat falls closed.
 * K13 (a seat carries the keys) a landing no person's hand placed seats no fresh face on a standing working layer: it refuses
 *     `seat-needs-a-hand`, names the line to run, and moves nothing; a replay over the same seats still lands.
 * K10 (one owner) device A revokes a face while device B's ledger still holds that face's seat entry: once B's hive ingests A's
 *     revoke, the roster's projection drops the entry and B's wire guard refuses the face.
 */
import { describe, test, expect } from "vitest";
import { KeyhiveProvider, InMemoryEventStore } from "../src/index.js";
import {
  admitWorkingLayerFace, foundWorkingLayer, landWorkingLayer, removeWorkingLayerFace, requireWorkingLayerWriter, standWorkingLayer, workingLayerFaceHolds,
  adoptWorkingLayer, projectWorkingLayerRoster, faceWorkingLayerRealm, workingLayerWriterSeat, workingLayerFoundsOnWrite, landsUnderAHand,
  type LedgerDoc,
} from "../src/working-layer-realm.js";
import {
  noteWorkingLayer,
  WorkingLayerRefusal,
  ledgerWorkingLayers,
  workingLayerSeats,
  privateCabalRealmId,
  ledgerWorkingLayerRealms,
  noteWorkingLayerKey,
  noteWorkingLayerSeat,
  workingLayerSeatHolds,
  workingLayerDecider,
  workingLayerDocIds,
  workingLayerKeyDocs,
} from "@lararium/mesh/working-layer";
import { realmWorkingLayerDocUrl } from "@lararium/mesh/deterministic-doc";
import { tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { EDGE_LEDGER_PREFIX } from "@lararium/mesh/edge-ledger";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { REALM_BAG_ANNOUNCE_PREFIX } from "@lararium/mesh/realm-bag";

async function face(fill: number): Promise<KeyhiveProvider> {
  const p = new KeyhiveProvider();
  await p.init({ seed: new Uint8Array(32).fill(fill), eventStore: new InMemoryEventStore() });
  return p;
}
async function introduce(owner: KeyhiveProvider, other: KeyhiveProvider): Promise<string> {
  return (await owner.receiveContactCard(await other.contactCard())).id;
}
/** A plain in-memory ledger the stand and the landing write through. */
function memDoc(): LedgerDoc & { readonly d: LarDoc } {
  const d = { tiddlers: {} } as LarDoc;
  return { d, doc: () => d, change: (fn) => fn(d) };
}

describe("K1/K2/K3 — membership rides the realm's Document, and the address never moves", () => {
  test("add, remove: the address stands; the removed face's write refuses; a stranger holds nothing", async () => {
    const owner = await face(0x21), engineer = await face(0x22), referee = await face(0x23), stranger = await face(0x24);
    const eng = await introduce(owner, engineer), ref = await introduce(owner, referee), str = await introduce(owner, stranger);
    const wb = await foundWorkingLayer(owner, { slug: "notes", face: "joshua-fontany" });
    expect(wb.realmId).toMatch(/^[0-9a-f]{64}$/);
    expect(wb.docUrl).toBe(realmWorkingLayerDocUrl(wb.realmId, "notes"));
    const before = wb.docUrl;

    await admitWorkingLayerFace(owner, "notes", eng, "write");
    await admitWorkingLayerFace(owner, "notes", ref, "read");
    expect(await workingLayerFaceHolds(owner, "notes", eng, "write")).toBe(true);
    expect(await workingLayerFaceHolds(owner, "notes", ref, "read")).toBe(true);
    await expect(requireWorkingLayerWriter(owner, "notes", ref)).rejects.toThrow(/working-layer-not-a-member/);   // a reader writes nothing
    await expect(requireWorkingLayerWriter(owner, "notes", eng)).resolves.toBeUndefined();

    // K3: a face outside the realm holds no seat at all.
    expect(await workingLayerFaceHolds(owner, "notes", str, "read")).toBe(false);

    // K2: removal by Keyhive's convergent revoke; the face's later write refuses by name.
    await removeWorkingLayerFace(owner, wb.keyDoc, eng);
    expect(await workingLayerFaceHolds(owner, "notes", eng, "read")).toBe(false);
    await expect(requireWorkingLayerWriter(owner, "notes", eng)).rejects.toBeInstanceOf(WorkingLayerRefusal);
    // K1: no membership change moved the address.
    expect(realmWorkingLayerDocUrl(wb.realmId, "notes")).toBe(before);
  });
});

describe("K4 — the daemon wiki never shares", () => {
  test("the founding refuses `working-layer-face-private` before any Document mints", async () => {
    const owner = await face(0x31);
    await expect(foundWorkingLayer(owner, { slug: "daemon", face: "joshua-fontany" })).rejects.toThrow(/working-layer-face-private/);
    expect(owner.docIdOfBag(wikiSlotUri("daemon", "working"))).toBeNull();
  });
});

describe("K5/K6/K8 — stand, land, revoke: no announce, one founding", () => {
  test("the first stand founds a cabal of one; the landing seats and revokes; the ledger takes working layer entries alone", async () => {
    const owner = await face(0x41), engineer = await face(0x42);
    const eng = await introduce(owner, engineer);
    const ledger = memDoc();
    // K6: the wiki's first stand founds its private cabal of one, the founder's seat noted; a replay founds nothing new.
    const first = await standWorkingLayer(owner, ledger, "notes", "joshua-fontany");
    expect(first.founded).toBe(true);
    expect((await standWorkingLayer(owner, ledger, "notes", "joshua-fontany")).founded).toBe(false);
    expect(ledgerWorkingLayers(ledger.d)).toHaveLength(1);
    expect([...workingLayerSeats(ledger.d, first.realmId, "notes").keys()]).toEqual(["joshua-fontany"]);
    expect(owner.docIdOfBag(wikiSlotUri("notes", "working")), "the working bag rides this vessel's key Document").toBe(`0x${first.keyDoc}`);
    expect(first.realmId, "the realm's name derives from the face and the slug").toBe(privateCabalRealmId("joshua-fontany", "notes"));

    const ports = { provider: owner, ledger, ownerFace: "joshua-fontany" };
    const landed = await landWorkingLayer({ slug: "notes" }, [{ face: "joshua-fontany-engineer", agentHex: eng, access: "write" }], ports);
    expect(landed.founded, "the share seats faces in the realm the first stand founded").toBe(false);
    expect(landed.realmId).toBe(first.realmId);
    expect(await workingLayerFaceHolds(owner, "notes", eng, "write")).toBe(true);
    // A replay lands nothing new.
    const before = JSON.stringify(ledger.d);
    await landWorkingLayer({ slug: "notes" }, [{ face: "joshua-fontany-engineer", agentHex: eng, access: "write" }], ports);
    expect(JSON.stringify(ledger.d)).toBe(before);

    // K5: every ledger entry sits under the realm's working layer entries; no announce entry, no realm-bag registration stands.
    const keys = Object.keys(ledger.d.tiddlers);
    expect(keys.every((k) => k.startsWith(`${EDGE_LEDGER_PREFIX}${first.realmId}/working`))).toBe(true);
    expect(keys.some((k) => k.startsWith(REALM_BAG_ANNOUNCE_PREFIX))).toBe(false);
    expect(tiddlerText(ledger.d.tiddlers[`${EDGE_LEDGER_PREFIX}${first.realmId}/working/notes`] as never)).toBe("notes");

    // K8: a landing whose entry stops naming the engineer revokes the seat it noted; the address stands.
    const third = await landWorkingLayer({ slug: "notes" }, [], ports);
    expect(third.removed).toEqual(["joshua-fontany-engineer"]);
    expect(await workingLayerFaceHolds(owner, "notes", eng, "read")).toBe(false);
    expect(third.docUrl).toBe(landed.docUrl);
  });
});

describe("K12 — a writer turned reader loses its pen", () => {
  const SHARED = "garden", WRITES = "write" as const, READS = "read" as const;
  /** An owner that stands a shared wiki and two faces it seats as writers, each member's hive holding its seat. */
  async function house(fills: readonly [number, number, number]) {
    const owner = await face(fills[0]), engineer = await face(fills[1]), referee = await face(fills[2]);
    const ledger = memDoc();
    const eng = await introduce(owner, engineer), ref = await introduce(owner, referee);
    const member = (name: string, agentHex: string, access: "read" | "write") => ({ face: name, agentHex, access });
    const both = (e: "read" | "write", r: "read" | "write") => [member("engineer", eng, e), member("referee", ref, r)];
    const land = (members: ReturnType<typeof both>, ports: Partial<Parameters<typeof landWorkingLayer>[2]> = {}) =>
      landWorkingLayer({ slug: SHARED }, members, { provider: owner, ledger, ownerFace: "steward", ...ports });
    const realm = await land(both(WRITES, WRITES));
    const keyDoc = workingLayerKeyDocs(ledger.d, realm.realmId, SHARED)[0]!;
    const tell = async () => { for (const [hive, id] of [[engineer, eng], [referee, ref]] as const) { await hive.ingestPeerEvents(await owner.eventsForPeer(id)); adoptWorkingLayer(hive, SHARED, keyDoc); } };
    await tell();
    return { owner, engineer, referee, ledger, eng, ref, both, land, keyDoc, tell };
  }

  test("RED: the demoted writer reads and writes no more, on the owner's replica and on its own; the owner and an unnarrowed writer keep the pen; a replay moves nothing", async () => {
    const h = await house([0xa1, 0xa2, 0xa3]);
    expect(await workingLayerWriterSeat(h.engineer, h.ledger.d, SHARED), "CONTROL: the engineer stands as a writer").toBe(true);
    const landed = await h.land(h.both(READS, WRITES));
    await h.tell();
    expect([await h.owner.accessInDoc(h.eng, h.keyDoc), await workingLayerWriterSeat(h.engineer, h.ledger.d, SHARED)], "the narrowed writer holds a reader's access, and its own hive reads no pen").toEqual(["read", false]);
    expect(landed).toMatchObject({ demoted: ["engineer"], removed: [], seated: 0 });
    await expect(requireWorkingLayerWriter(h.owner, SHARED, h.eng)).rejects.toThrow(/working-layer-not-a-member/);
    expect(await workingLayerWriterSeat(h.owner, h.ledger.d, SHARED), "the owner keeps its pen").toBe(true);
    expect(await workingLayerWriterSeat(h.referee, h.ledger.d, SHARED), "the writer the entry still names keeps its own").toBe(true);
    const events = (await h.owner.eventsForPeer(h.eng)).length, ledger = JSON.stringify(h.ledger.d);
    expect(await h.land(h.both(READS, WRITES))).toMatchObject({ demoted: [], removed: [], seated: 0 });
    expect([(await h.owner.eventsForPeer(h.eng)).length, JSON.stringify(h.ledger.d)], "a replay signs no event and writes no entry").toEqual([events, ledger]);
    expect(await faceWorkingLayerRealm(h.engineer, h.ledger, SHARED, "engineer", true), "and still mounts the realm it reads").toBe(landed.realmId);
    // A reader named a writer again takes its pen back.
    await h.land(h.both(WRITES, WRITES));
    expect(await workingLayerFaceHolds(h.owner, SHARED, h.eng, "write")).toBe(true);
    await h.tell();
    expect(await workingLayerWriterSeat(h.engineer, h.ledger.d, SHARED), "on its own hive too").toBe(true);
  });

  test("RED: a landing no hand placed still demotes, and an owner the members name keeps its pen", async () => {
    const h = await house([0xa4, 0xa5, 0xa6]);
    const self = await h.owner.whoami();
    const landed = await h.land([...h.both(READS, READS), { face: "steward", agentHex: self, access: READS }], { handless: "`lares wiki share notes`" });
    expect(landed.demoted).toEqual(["engineer", "referee"]);
    expect(await workingLayerWriterSeat(h.owner, h.ledger.d, SHARED)).toBe(true);
  });

  test("RED: a landing that fails between the revoke and the reader's seat falls closed: that face holds neither pen nor read, every other seat stands, and the next landing seats it as a reader", async () => {
    const h = await house([0xa7, 0xa8, 0xa9]);
    const torn = new Proxy(h.owner, { get: (t, k) => { if (k === "delegate") return async () => { throw new Error("the hive went away"); }; const v = Reflect.get(t, k, t) as unknown; return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(t) : v; } });
    await expect(h.land(h.both(READS, WRITES), { provider: torn })).rejects.toThrow(/the hive went away/);
    expect(await h.owner.accessInDoc(h.eng, h.keyDoc), "no pen, and no read until the next landing").toBeNull();
    expect(await workingLayerWriterSeat(h.owner, h.ledger.d, SHARED), "the owner never stands out").toBe(true);
    expect(await workingLayerFaceHolds(h.owner, SHARED, h.ref, "write")).toBe(true);
    expect(await h.land(h.both(READS, WRITES))).toMatchObject({ seated: 1, demoted: [] });
    expect(await h.owner.accessInDoc(h.eng, h.keyDoc)).toBe("read");
  });
});

describe("K7 — a face seated in two realms for one wiki refuses", () => {
  test("a hive that holds a seat in two realms' key Documents refuses the landing by name", async () => {
    const owner = await face(0x51);
    const ledger = memDoc();
    const own = await standWorkingLayer(owner, ledger, "notes", "x");
    expect(own.realmId).toBe(privateCabalRealmId("x", "notes"));
    // A second realm whose key Document this same hive founded: the hive now holds a seat in two realms for one slug.
    const rival = await foundWorkingLayer(owner, { slug: "notes", face: "y" });
    // Two devices' ledgers merged two entries for the slug (a CRDT union): the hive now reads a seat in each.
    ledger.change((d) => { noteWorkingLayer(d, rival.realmId, "notes"); noteWorkingLayerKey(d, rival.realmId, "notes", rival.keyDoc); });
    await expect(landWorkingLayer({ slug: "notes" }, [], { provider: owner, ledger, ownerFace: "x" })).rejects.toThrow(/working-layer-two-realms/);
  });
});

describe("K9 — two offline devices of one face converge on one realm", () => {
  test("each device stands the wiki alone, under its own key Document; their ledgers merge on one realm and one address", async () => {
    const deviceA = await face(0x71), deviceB = await face(0x72);
    const ledgerA = memDoc(), ledgerB = memDoc();
    // OFFLINE: neither device hears the other.
    const a = await standWorkingLayer(deviceA, ledgerA, "notes", "joshua-fontany");
    const b = await standWorkingLayer(deviceB, ledgerB, "notes", "joshua-fontany");
    expect(a.realmId).toBe(b.realmId);
    expect(a.keyDoc, "Keyhive mints each vessel's key Document fresh: no input derives its identity").not.toBe(b.keyDoc);
    // SYNC: the entries merge (a CRDT map's union), and the slug reads one realm, never two.
    const merged = { tiddlers: { ...ledgerA.d.tiddlers, ...ledgerB.d.tiddlers } } as LarDoc;
    expect(ledgerWorkingLayerRealms(merged, "notes")).toEqual([a.realmId]);
    expect(ledgerWorkingLayers(merged)).toEqual([{ slug: "notes", realmId: a.realmId, docUrl: realmWorkingLayerDocUrl(a.realmId, "notes") }]);
    // A stand over the merged ledger founds nothing new: the realm and this vessel's key both stand.
    const again = await standWorkingLayer(deviceA, { doc: () => merged, change: (fn) => fn(merged) }, "notes", "joshua-fontany");
    expect(again.founded).toBe(false);
    expect(again.realmId).toBe(a.realmId);
  });
});

describe("K10 — the seat entries project the roster: one owner", () => {
  test("A revokes; B's stale entry drops once B's hive ingests the revoke, and B's guard refuses the face", async () => {
    const deviceA = await face(0x81), deviceB = await face(0x82), engineer = await face(0x83);
    const ledgerA = memDoc();
    const stood = await standWorkingLayer(deviceA, ledgerA, "notes", "joshua-fontany");
    const engOnA = await introduce(deviceA, engineer);
    const bOnA = await introduce(deviceA, deviceB);
    await admitWorkingLayerFace(deviceA, "notes", engOnA, "read");
    await admitWorkingLayerFace(deviceA, "notes", bOnA, "write");
    // Device B replicates A's key Document: it knows the engineer's agent (a card it holds; an agent B cannot name reads no seat,
    // so the projection withholds it), ingests A's events, and adopts the slot onto that Document.
    await deviceB.receiveContactCard(await engineer.contactCard());
    await deviceB.ingestPeerEvents(await deviceA.eventsForPeer(bOnA));
    adoptWorkingLayer(deviceB, "notes", stood.keyDoc);
    const ledgerB = memDoc();
    noteWorkingLayer(ledgerB.d, stood.realmId, "notes");
    expect(await projectWorkingLayerRoster(deviceB, ledgerB, stood.realmId, "notes", new Map([["joshua-fontany-engineer", engOnA]]))).toContain("joshua-fontany-engineer");
    const guardB = workingLayerDecider({
      realmOfDoc: (id) => workingLayerDocIds(ledgerB.d).get(id), faceOfPeer: () => "joshua-fontany-engineer",
      holds: (realm, f) => workingLayerSeatHolds(ledgerB.d, realm, f),
    });
    const docId = [...workingLayerDocIds(ledgerB.d).keys()][0]!;
    expect(await guardB("peer-of-engineer", docId), "CONTROL: the seated face crosses").toBe(true);

    // A REVOKES while B's ledger still holds the engineer's entry.
    await removeWorkingLayerFace(deviceA, stood.keyDoc, engOnA);
    expect(workingLayerSeatHolds(ledgerB.d, stood.realmId, "joshua-fontany-engineer"), "B's entry stands stale").toBe(true);
    // B's hive hears the revoke; B's next roster read re-projects, and the entry leaves with it.
    await deviceB.ingestPeerEvents(await deviceA.eventsForPeer(bOnA));
    expect(await workingLayerFaceHolds(deviceB, "notes", engOnA, "read"), "B's replica of the roster drops the face").toBe(false);
    await projectWorkingLayerRoster(deviceB, ledgerB, stood.realmId, "notes");
    expect(await guardB("peer-of-engineer", docId), "B's guard refuses the revoked face").toBe(false);
    // An entry written outside the projection reads only until the next projection: the roster wins.
    ledgerB.change((d) => noteWorkingLayerSeat(d, stood.realmId, "notes", "joshua-fontany-engineer", engOnA));
    await projectWorkingLayerRoster(deviceB, ledgerB, stood.realmId, "notes");
    expect(await guardB("peer-of-engineer", docId)).toBe(false);
  });
});

describe("K11 — one vessel binds a slug to one realm, and a seat in the realm's own Document decides the mount", () => {
  const SLOT = wikiSlotUri("lararium", "working");
  /** A face's hive as a composition stands it: the working slot registered on the hive under the face's own bag Document. */
  async function composedFace(fill: number): Promise<{ readonly hive: KeyhiveProvider; readonly recompose: () => void }> {
    const hive = await face(fill);
    const { docId } = await hive.registerBag(SLOT);
    // A LATER COMPOSITION re-seats the slot on the bag Document the face plane recorded (`registerBagsDurably`).
    return { hive, recompose: () => hive.adoptBag(SLOT, docId) };
  }

  test("a second face that holds no seat in the first face's realm founds no realm for a slug the ledger already binds, and mounts none", async () => {
    const steward = await composedFace(0x91), engineer = await composedFace(0x92);
    const ledger = memDoc();   // one vessel: every face reads the one ledger
    const s = await faceWorkingLayerRealm(steward.hive, ledger, "lararium", "group-steward", true);
    expect(s).toBe(privateCabalRealmId("group-steward", "lararium"));
    expect(await faceWorkingLayerRealm(engineer.hive, ledger, "lararium", "group-engineer", false), "no seat and no mint: no realm answers").toBeNull();
    expect(await faceWorkingLayerRealm(engineer.hive, ledger, "lararium", "group-engineer", true), "no seat, and the ledger binds the slug: the engineer founds no realm").toBeNull();
    expect(ledgerWorkingLayers(ledger.d).map((b) => b.realmId), "ONE realm for the slug on this vessel").toEqual([s]);
    await expect(standWorkingLayer(engineer.hive, ledger, "lararium", "group-engineer")).rejects.toThrow(/working-layer-slug-bound/);
    // A wear recomposes each face's hive; the steward finds its own again and the engineer still mounts none.
    steward.recompose(); engineer.recompose();
    expect(await faceWorkingLayerRealm(steward.hive, ledger, "lararium", "group-steward", false)).toBe(s);
    expect(await faceWorkingLayerRealm(engineer.hive, ledger, "lararium", "group-engineer", true)).toBeNull();
    expect([...workingLayerSeats(ledger.d, s!, "lararium").keys()], "the engineer's ask drops no seat entry of the steward's realm").toEqual(["group-steward"]);
    // A slug no face of the vessel stood still founds under the face that stands it first.
    expect(await faceWorkingLayerRealm(engineer.hive, ledger, "garden", "group-engineer", true), "CONTROL: the first face to stand a wiki founds its cabal of one").toBe(privateCabalRealmId("group-engineer", "garden"));
  });

  test("RED a write founds the working layer of a slug no face of the vessel stood, and founds none where the ledger binds it; the reading founds nothing", async () => {
    const steward = await composedFace(0x93), engineer = await composedFace(0x94);
    const ledger = memDoc();
    expect(await workingLayerFoundsOnWrite(steward.hive, ledger.d, "book", "group-steward"), "no face stood the wiki: the first write founds its working layer").toBe(true);
    expect(ledgerWorkingLayers(ledger.d), "the reading founds nothing").toEqual([]);
    const s = await faceWorkingLayerRealm(steward.hive, ledger, "book", "group-steward", true);
    expect(await workingLayerFoundsOnWrite(steward.hive, ledger.d, "book", "group-steward"), "CONTROL: a seated face founds nothing more").toBe(false);
    expect(await workingLayerFoundsOnWrite(engineer.hive, ledger.d, "book", "group-engineer"), "CONTROL: the ledger binds the slug under another face's realm").toBe(false);
    expect(ledgerWorkingLayers(ledger.d).map((b) => b.realmId)).toEqual([s]);
  });

  test("a seat reads its hand: the owner and a writer write, a reader reads and never writes", async () => {
    const steward = await composedFace(0x95), engineer = await face(0x96), referee = await face(0x97);
    const ledger = memDoc();
    const s = await faceWorkingLayerRealm(steward.hive, ledger, "lararium", "group-steward", true);
    const eng = await introduce(steward.hive, engineer), ref = await introduce(steward.hive, referee);
    await landWorkingLayer({ slug: "lararium" }, [{ face: "group-engineer", agentHex: eng, access: "write" }, { face: "group-referee", agentHex: ref, access: "read" }], { provider: steward.hive, ledger, ownerFace: "group-steward" });
    const keyDoc = workingLayerKeyDocs(ledger.d, s!, "lararium")[0]!;
    for (const [hive, id] of [[engineer, eng], [referee, ref]] as const) { await hive.ingestPeerEvents(await steward.hive.eventsForPeer(id)); adoptWorkingLayer(hive, "lararium", keyDoc); }
    expect(await workingLayerWriterSeat(steward.hive, ledger.d, "lararium"), "the owner writes").toBe(true);
    expect(await workingLayerWriterSeat(engineer, ledger.d, "lararium"), "a face seated as a writer writes").toBe(true);
    expect(await faceWorkingLayerRealm(referee, ledger, "lararium", "group-referee", true), "a reader mounts the realm that seats it").toBe(s);
    expect(await workingLayerWriterSeat(referee, ledger.d, "lararium"), "a reader holds no writer's seat").toBe(false);
    expect(await workingLayerWriterSeat(await face(0x98), ledger.d, "lararium"), "a face no realm seats holds none").toBe(false);
  });

  test("a share over a wiki both faces MOUNT seats the member in the realm's key Document, though each composition mapped the slot on a Document of its own", async () => {
    const steward = await composedFace(0x9a), engineer = await composedFace(0x9b);
    const ledger = memDoc();
    const s = await faceWorkingLayerRealm(steward.hive, ledger, "lararium", "group-steward", true);
    const keyDoc = workingLayerKeyDocs(ledger.d, s!, "lararium")[0]!;
    // A LATER COMPOSITION: each hive maps the working slot on its own bag Document again, as the mounted wiki's slots register.
    steward.recompose(); engineer.recompose();
    const engOnSteward = await introduce(steward.hive, engineer.hive);
    await landWorkingLayer({ slug: "lararium" }, [{ face: "group-engineer", agentHex: engOnSteward, access: "write" }], { provider: steward.hive, ledger, ownerFace: "group-steward" });
    expect(steward.hive.docIdOfBag(SLOT)?.replace(/^0x/, ""), "the owner's working bag rides the realm's key Document").toBe(keyDoc);
    await engineer.hive.ingestPeerEvents(await steward.hive.eventsForPeer(engOnSteward));
    expect(await faceWorkingLayerRealm(engineer.hive, ledger, "lararium", "group-engineer", true), "the engineer's seat stands in the realm's own Document").toBe(s);
    expect(engineer.hive.docIdOfBag(SLOT)?.replace(/^0x/, ""), "and its working bag rides that Document too").toBe(keyDoc);
    expect(await workingLayerWriterSeat(engineer.hive, ledger.d, "lararium")).toBe(true);
  });

  test("CONTROL: a face the owner seats by a share mounts the owner's realm and founds none", async () => {
    const steward = await composedFace(0x93), engineer = await face(0x94);
    const ledger = memDoc();
    const s = await faceWorkingLayerRealm(steward.hive, ledger, "lararium", "group-steward", true);
    // THE SHARE DOOR: the owner seats the engineer in its realm's Document; the engineer's hive ingests the seat and adopts the key.
    const engOnSteward = await introduce(steward.hive, engineer);
    const landed = await landWorkingLayer({ slug: "lararium" }, [{ face: "group-engineer", agentHex: engOnSteward, access: "write" }], { provider: steward.hive, ledger, ownerFace: "group-steward" });
    expect(landed.realmId).toBe(s);
    await engineer.ingestPeerEvents(await steward.hive.eventsForPeer(engOnSteward));
    adoptWorkingLayer(engineer, "lararium", workingLayerKeyDocs(ledger.d, s!, "lararium")[0]!);
    expect(await faceWorkingLayerRealm(engineer, ledger, "lararium", "group-engineer", true), "a seated face mounts the realm that seats it and founds none").toBe(s);
    expect(ledgerWorkingLayers(ledger.d).map((b) => b.realmId)).toEqual([s]);
  });
});

describe("K13 — a person's hand gives a seat that reads a standing past", () => {
  test("a handless landing refuses a fresh face and seats nobody; under a hand the same landing seats it; a handless replay lands", async () => {
    const owner = await face(0x91), engineer = await face(0x92);
    const eng = await introduce(owner, engineer);
    const ledger = memDoc();
    const stood = await standWorkingLayer(owner, ledger, "notes", "mara");
    const members = [{ face: "ahi-nalu", agentHex: eng, access: "write" as const }];
    const ports = { provider: owner, ledger, ownerFace: "mara" };
    await expect(landWorkingLayer({ slug: "notes" }, members, { ...ports, handless: "`lares wiki share notes`" })).rejects.toThrow(/seat-needs-a-hand: .*`lares wiki share notes`/);
    expect(await workingLayerFaceHolds(owner, "notes", eng, "read"), "the refused landing seats nobody").toBe(false);
    expect([...workingLayerSeats(ledger.d, stood.realmId, "notes").keys()]).toEqual(["mara"]);
    await landWorkingLayer({ slug: "notes" }, members, ports);
    expect(await workingLayerFaceHolds(owner, "notes", eng, "write")).toBe(true);
    const again = await landWorkingLayer({ slug: "notes" }, members, { ...ports, handless: "`lares wiki share notes`" });
    expect(again.realmId).toBe(stood.realmId);
  });

  test("a seat, a watcher and an unnamed asker hold no hand; a terminal and a pass-booked glass do", () => {
    for (const asker of ["seat", "watcher", undefined]) expect(landsUnderAHand({ ...(asker !== undefined ? { asker } : {}) }), String(asker)).toBe(false);
    for (const asker of ["cli", "tab"]) expect(landsUnderAHand({ asker }), asker).toBe(true);
  });
});
