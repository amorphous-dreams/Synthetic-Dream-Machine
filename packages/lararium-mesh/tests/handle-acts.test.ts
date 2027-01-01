/**
 * handle-acts — the four acts on a public name, walked as a person walks them: publish, turn the key, rename, sign, bury, on
 * the device that published it and on another one of the same person.
 */
import { describe, test, expect } from "vitest";
import * as ed from "@noble/ed25519";
import type { LarDoc } from "../src/base-doc.js";
import { hex } from "../src/crypto.js";
import { ed25519SignerFromSeed } from "../src/ed25519-door.js";
import { mintFaceAnchor } from "../src/face-anchor.js";
import { composeFollow, listFollows } from "../src/compose-follow.js";
import { HandleBook } from "../src/handle-book.js";
import { handleActs, ownerHandOf, type HandleGround } from "../src/handle-acts.js";
import { claimsOnBoard, ownerKeysOfChain } from "../src/board-claims.js";
import { readHandleAnnounces, writeHandleAnnounce } from "../src/handle-announce.js";
import { signHandleCard, type HandleCard } from "../src/handle-card.js";
import { headsThisCallerPresents, resolveOwnHandleChain } from "../src/handle-orchestration.js";
import { markClaim } from "../src/claim-edge.js";
import { writeEdgeKapae } from "../src/edge-kapae.js";
import { mintHandleBurn, resolvedHeadHandleKey, verifyAttestation, type HandleClaim } from "../src/handle-kel.js";
import type { OwnPublicHandleStore, PersonaPublicHandleRecord } from "../src/persona-glamour.js";
import { mintPersonaInception } from "../src/persona-kel.js";

const didOf = async (seed: Uint8Array): Promise<string> => `0x${hex(await ed.getPublicKeyAsync(seed))}`;
const NEXUS = "ab".repeat(32);
const CLAIM: HandleClaim = { surface: "dns-control", domain: "example.net" };

function namesStore(): OwnPublicHandleStore {
  const m = new Map<number, PersonaPublicHandleRecord>();
  return { load: async (i) => m.get(i) ?? null, save: async (r) => { m.set(r.handleIndex, r); }, list: async () => [...m.keys()] };
}

/** One person with a root, a sealed anchor and a WHO board; `device` gives each of their devices its own store. */
async function person(root = new Uint8Array(32).fill(5)) {
  const did = await didOf(root);
  const inception = mintPersonaInception(did, "recovery-" + "07".repeat(30));
  const anchor = mintFaceAnchor({ personaGroup: "g", personaKelPrefix: inception.prefix, personaRootDid: did, edge: { e: 1 }, leaseEpoch: 0 });
  const doc = { tiddlers: {} } as LarDoc;
  const board = { doc: () => doc, change: async (f: (d: LarDoc) => void) => { f(doc); } };
  const handed: Uint8Array[] = [];
  const device = (over: Partial<HandleGround> = {}) => {
    const names = namesStore();
    return handleActs({
      handleIndex: 0, nexus: NEXUS, board: async () => board as never, names: async () => names,
      rootSeed: async () => { const s = Uint8Array.from(root); handed.push(s); return s; },
      anchor: async () => anchor, ownerChain: async (p) => (p === inception.prefix ? [inception] : null), ...over,
    });
  };
  const heads = headsThisCallerPresents({ memberPrefix: inception.prefix, keyDid: did });
  /** How a reader at some Nexus sees each claim on this board. */
  const shown = async (nexus = NEXUS) => (await claimsOnBoard(doc, { nexus, owners: async (p) => (p === inception.prefix ? ownerKeysOfChain([inception]) : null) })).map((c) => [c.word ?? c.lastWord, c.stands]);
  return { device, doc, heads, handed, shown, chain: (nym: string) => resolveOwnHandleChain(doc, nym, heads) };
}

describe("a public name after its key turned", () => {
  test("RED: it turns twice, signs a claim its new key proves, takes a new display name and keeps that key, then gets buried", async () => {
    const mara = await person(); const laptop = mara.device();
    const first = await laptop.publish("Guru-Josh");
    const once = await laptop.rotate();
    const twice = await laptop.rotate();
    expect(twice.nym).toBe(first.nym);
    expect(twice.chain.map((e) => e.kind)).toEqual(["inception", "rotation", "rotation"]);

    const said = await laptop.attest(CLAIM);
    expect(await verifyAttestation(twice.chain, said, mara.heads)).toEqual({ ok: true });
    expect((await verifyAttestation(once.chain, said, mara.heads)).ok, "CONTROL: the chain before the last turn proves nothing of it").toBe(false);

    const renamed = await laptop.publish("Josh-of-Ka-Lae");
    expect(renamed.nym).toBe(first.nym);
    expect(renamed.glamour).toBe("Josh-of-Ka-Lae");
    const read = await resolvedHeadHandleKey((await mara.chain(first.nym))!, mara.heads);
    expect(read).toEqual({ ok: true, key: twice.chain.at(-1)!.handleKeyDid });

    const buried = await laptop.burn();
    expect(buried.chain.at(-1)!.kind).toBe("burn");
    expect(buried.glamour).toBe("Josh-of-Ka-Lae");
  });

  test("RED: another device of the same person, holding no record of the name, turns its key; the first device then goes on", async () => {
    const mara = await person(); const laptop = mara.device(), phone = mara.device();
    const first = await laptop.publish("Guru-Josh");
    const turned = await phone.rotate();
    expect(turned.nym).toBe(first.nym);
    expect(turned.parents).toEqual([first.actCid]);
    expect((await laptop.rotate()).chain).toHaveLength(3);
    expect(await verifyAttestation((await mara.chain(first.nym))!, await phone.attest(CLAIM), mara.heads)).toEqual({ ok: true });
  });

  test("RED: a name buried after a turn stays buried for every act on it, and from above too", async () => {
    const mara = await person(); const laptop = mara.device();
    await laptop.publish("Guru-Josh"); await laptop.rotate();
    await laptop.burn({ fromPersona: true });
    const cards = readHandleAnnounces(mara.doc).length;
    for (const act of [() => laptop.rotate(), () => laptop.burn(), () => laptop.attest(CLAIM)]) await expect(act()).rejects.toThrow(/buried/);
    expect(readHandleAnnounces(mara.doc)).toHaveLength(cards);
  });
});

describe("where a name stands", () => {
  test("RED: two devices renamed it apart; the next publish links both cards and the name reads whole", async () => {
    const mara = await person(); const laptop = mara.device(), phone = mara.device();
    const first = await laptop.publish("One");
    // Apart: each device writes over the board as it stood before the other's card.
    const before = { ...mara.doc.tiddlers };
    await laptop.publish("From-the-laptop"); const theirs = { ...mara.doc.tiddlers };
    (mara.doc as { tiddlers: LarDoc["tiddlers"] }).tiddlers = before; await phone.publish("From-the-phone");
    Object.assign(mara.doc.tiddlers, theirs);
    expect(await mara.chain(first.nym), "CONTROL: apart, the name reads as nothing").toBeNull();
    const joined = await laptop.publish("Joined");
    expect(joined.parents).toHaveLength(2);
    expect(await mara.chain(first.nym)).toHaveLength(1);
  });

  test("an act on a name nobody published refuses, and a claim in prose signs nothing", async () => {
    const laptop = (await person()).device();
    await expect(laptop.burn()).rejects.toThrow(/no published face/);
    await expect(laptop.attest({ surface: "vibes", domain: "x" } as never)).rejects.toThrow(/structured edge/);
  });

  test("with the persona board out of reach a name that never turned still closes by its own key; a turned one says why it cannot", async () => {
    const mara = await person(); const names = namesStore();
    const near = mara.device({ names: async () => names }), far = mara.device({ names: async () => names, ownerChain: async () => null });
    await near.publish("Guru-Josh");
    await expect(far.burn({ fromPersona: true })).rejects.toThrow(/absent from the local board/);
    expect((await far.burn()).chain.at(-1)!.kind).toBe("burn");

    const kai = await person(new Uint8Array(32).fill(6)); const book = namesStore();
    const kaiNear = kai.device({ names: async () => book }), kaiFar = kai.device({ names: async () => book, ownerChain: async () => null });
    await kaiNear.publish("Kai"); await kaiNear.rotate();
    await expect(kaiFar.burn()).rejects.toThrow(/handle-rotation-unverified.*absent from the local board/);
  });

  test("the root seed leaves every act zeroed, one that fails while it opens among them", async () => {
    const mara = await person(); const laptop = mara.device();
    await laptop.publish("Guru-Josh"); await laptop.rotate(); await laptop.attest(CLAIM);
    await expect(mara.device({ board: async () => { throw new Error("no board"); } }).rotate()).rejects.toThrow(/no board/);
    expect(mara.handed).toHaveLength(4);
    for (const s of mara.handed) expect(s.every((b) => b === 0)).toBe(true);
  });

  test("a root that derives another key signs nothing", async () => {
    const mara = await person(); const names = namesStore();
    await mara.device({ names: async () => names }).publish("Guru-Josh");
    const wrong = mara.device({ names: async () => names, rootSeed: async () => new Uint8Array(32).fill(9) });
    await expect(wrong.burn()).rejects.toThrow(/another key/);
  });
});

describe("the owner's hand", () => {
  const ROOT = new Uint8Array(32).fill(9), CURRENT = new Uint8Array(32).fill(7), PREFIX = "persona-" + "ab".repeat(32);
  const proves = async (sign: (b: Uint8Array) => Promise<string>, seed: Uint8Array): Promise<boolean> => {
    const msg = Uint8Array.from([1, 2, 3]);
    return ed.verifyAsync(Uint8Array.from(Buffer.from(await sign(msg), "hex")), msg, await ed.getPublicKeyAsync(seed));
  };

  test("a persona whose key never turned: the root signs", async () => {
    const r = await ownerHandOf({ personaKelPrefix: PREFIX, headOpKeyDid: await didOf(ROOT), rootSeed: ROOT });
    if (!r.ok) throw new Error(r.reason);
    expect(r.hand.ownerAuthMemberPrefix).toBe(PREFIX);
    expect(await proves(r.hand.sign, ROOT)).toBe(true);
  });

  test("a persona whose key turned: custody of the current key signs, and without it the hand refuses", async () => {
    const at = { personaKelPrefix: PREFIX, headOpKeyDid: await didOf(CURRENT), rootSeed: ROOT };
    const r = await ownerHandOf({ ...at, opKeyCustody: async () => ed25519SignerFromSeed(CURRENT) });
    if (!r.ok) throw new Error(r.reason);
    expect(await proves(r.hand.sign, CURRENT)).toBe(true);
    for (const none of [{}, { opKeyCustody: async () => null }]) expect(await ownerHandOf({ ...at, ...none })).toMatchObject({ ok: false, reason: expect.stringMatching(/rotated.*custody/) });
  });

  test("a head nobody can reach refuses", async () => {
    expect(await ownerHandOf({ personaKelPrefix: PREFIX, headOpKeyDid: null, rootSeed: ROOT })).toMatchObject({ ok: false, reason: expect.stringMatching(/unreachable/) });
  });

  test("a stranger's forged cards on the open board stop none of the owner's acts", async () => {
    const mara = await person(); const laptop = mara.device();
    const first = await laptop.publish("Guru-Josh");
    const thief = new Uint8Array(32).fill(9), key = await didOf(thief);
    const sign = async (bytes: Uint8Array) => hex(await ed.signAsync(bytes, thief));
    const plant = async (card: HandleCard) => {
      const burn = await mintHandleBurn({ head: card.chain.at(-1)!, ownerBurn: { ownerAuthMemberPrefix: card.chain[0]!.ownerSetMembers[0]!, ownerAuthKeyDid: key, sign } });
      if (!burn.ok) throw new Error(burn.reason);
      writeHandleAnnounce(mara.doc, { ...card, actCid: "f".repeat(card.actCid.length), glamour: "Somebody Else" });
      writeHandleAnnounce(mara.doc, await signHandleCard({ nym: card.nym, chain: [...card.chain, burn.event], glamour: card.glamour, parents: [card.actCid], standing: null, fleetProof: null }, sign));
    };
    await plant(first);
    expect((await laptop.publish("Josh-of-Ka-Lae")).glamour).toBe("Josh-of-Ka-Lae");
    const turned = await laptop.rotate();
    expect(turned.chain.map((e) => e.kind)).toEqual(["inception", "rotation"]);
    await plant(turned);
    expect((await laptop.burn({ fromPersona: true })).chain.at(-1)!.kind).toBe("burn");
  });
});

describe("a claim taken down for now", () => {
  test("it leaves this board alone, comes back by the same hand, and a second press writes nothing", async () => {
    const mara = await person(), laptop = mara.device();
    await laptop.publish("Kiln");
    expect(await mara.shown()).toEqual([["Kiln", "stands"]]);
    expect(await laptop.takeDown()).toBe(true);
    expect([await mara.shown(), await mara.shown("cd".repeat(32))]).toEqual([[["Kiln", "down"]], [["Kiln", "stands"]]]);
    const rested = Object.keys(mara.doc.tiddlers).length;
    expect([await laptop.takeDown(), Object.keys(mara.doc.tiddlers).length]).toEqual([false, rested]);
    expect([await laptop.putBack(), await mara.shown()]).toEqual([true, [["Kiln", "stands"]]]);
    expect([await laptop.takeDown(), await mara.shown()]).toEqual([true, [["Kiln", "down"]]]);
  });

  test("the key turns and the claim stays down; the key it turned to puts it back", async () => {
    const mara = await person(), laptop = mara.device();
    await laptop.publish("Kiln");
    await laptop.takeDown();
    await laptop.rotate(); await laptop.rotate();
    expect(await mara.shown()).toEqual([["Kiln", "down"]]);
    expect([await laptop.putBack(), await mara.shown()]).toEqual([true, [["Kiln", "stands"]]]);
    await laptop.rotate();
    expect(await mara.shown(), "a claim that stood shown takes no marker from a turn").toEqual([["Kiln", "stands"]]);
  });

  test("a press names the claim its person read, and moves nothing where the name reads otherwise now", async () => {
    const mara = await person(), laptop = mara.device(), { nym } = await laptop.publish("Kiln");
    await laptop.publish("Lantern");
    for (const seen of [{ nym, word: "Kiln" }, { nym: "ab".repeat(32) }]) {
      for (const press of [() => laptop.takeDown(seen), () => laptop.putBack(seen), () => laptop.burn({ seen })]) await expect(press()).rejects.toThrow(/reads "Lantern" now.*nothing moved/);
    }
    expect(await mara.shown()).toEqual([["Lantern", "stands"]]);
    expect(await laptop.takeDown({ nym, word: "Lantern" })).toBe(true);
    await laptop.burn({ seen: { nym, word: "Lantern" } });
    expect(await mara.shown()).toEqual([["Lantern", "burned"]]);
  });

  test("a face that ended its name claims a fresh one, the same on every device, and the old one stays ended", async () => {
    const mara = await person(), laptop = mara.device(), first = await laptop.publish("Kiln");
    await laptop.rotate(); await laptop.rotate(); await laptop.burn();
    await expect(laptop.takeDown()).rejects.toThrow(/buried.*claims a new one/);
    const phone = mara.device(), next = await phone.publish("Ember");
    expect(next.nym).not.toBe(first.nym);
    expect((await laptop.publish("Ember-Glow")).nym, "the laptop climbs to the phone's rung").toBe(next.nym);
    const keys = new Set(readHandleAnnounces(mara.doc).flatMap((card) => card.chain.map((e) => e.handleKeyDid.toLowerCase())));
    expect(keys.size, "no key of the buried name signs for the new one").toBe(4);
    await phone.burn();
    expect((await laptop.publish("Third")).nym).not.toBe(next.nym);
    expect((await mara.shown()).map(([, stands]) => stands).sort()).toEqual(["burned", "burned", "stands"]);
  });

  test("two devices end one name apart, one of them after a turn the other never heard, and their fresh names meet as one", async () => {
    const [home, away] = [await person(), await person()], laptop = home.device(), phone = away.device();
    const first = await laptop.publish("Kiln");
    Object.assign(away.doc.tiddlers, home.doc.tiddlers);
    await laptop.burn();
    await phone.rotate(); await phone.burn();
    const [ember, lamp] = [await laptop.publish("Ember"), await phone.publish("Lamp")];
    expect(lamp.nym).toBe(ember.nym);
    const both = { ...home.doc.tiddlers, ...away.doc.tiddlers };
    Object.assign(home.doc.tiddlers, both); Object.assign(away.doc.tiddlers, both);
    expect((await laptop.publish("Hearth")).nym).toBe(ember.nym);
    expect((await home.shown()).sort()).toEqual([["Hearth", "stands"], ["Kiln", "burned"]]);
    expect(first.nym).not.toBe(ember.nym);
  });

  test("a follow holds the name's id: the key turns and the word changes, and the follower's book reads the newer word under the same relation", async () => {
    const ben = await person(), device = ben.device(), first = await device.publish("Kiln"), book = new HandleBook(), followed = new Set<string>();
    const circles = { add: (_circle: string, nym: string) => { followed.add(nym); }, remove: () => {}, members: () => [...followed], circles: () => ["following"] };
    await composeFollow({ book, circles, nym: first.nym, circleId: "following", card: first });
    for (const card of [await device.rotate(), await device.publish("Ember")]) expect(await book.ingest(card, ben.heads)).toEqual({ ok: true, nym: first.nym });
    expect(await listFollows(book, circles, "following")).toEqual([{ nym: first.nym, petname: null, glamour: "Ember" }]);
  });

  test("a stranger's marker, and one by a key that turned away, take nothing down", async () => {
    const mara = await person(), laptop = mara.device(), card = await laptop.publish("Kiln");
    const mark = async (sign: (b: Uint8Array) => Promise<string>, seatedKey: string) =>
      writeEdgeKapae(mara.doc, await markClaim({ nexus: NEXUS, nym: card.nym, down: true, after: [], seatedKey, sign }));
    const thief = new Uint8Array(32).fill(9);
    await mark((b) => ed.signAsync(b, thief).then(hex), await didOf(thief));
    await mark((b) => ed.signAsync(b, thief).then(hex), card.chain.at(-1)!.handleKeyDid);
    expect(await mara.shown()).toEqual([["Kiln", "stands"]]);
    await laptop.takeDown();
    const old = Object.entries(mara.doc.tiddlers).filter(([title]) => title.includes("/edge-kapae/"));
    await laptop.putBack(); await laptop.rotate();
    for (const [title, record] of old) mara.doc.tiddlers[title] = record;
    expect(await mara.shown()).toEqual([["Kiln", "stands"]]);
  });
});
