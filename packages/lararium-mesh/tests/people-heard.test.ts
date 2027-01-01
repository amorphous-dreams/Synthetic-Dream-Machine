/**
 * What the people in my book go by today. Ana follows Ben; his cards reach her off a board, off her own book, or off both, and a stranger
 * may write on any board she reads.
 */
import { describe, expect, test } from "vitest";
import * as ed from "@noble/ed25519";
import type { LarDoc } from "../src/base-doc.js";
import { hex } from "../src/crypto.js";
import { writeHandleAnnounce } from "../src/handle-announce.js";
import { signHandleCard, type HandleCard } from "../src/handle-card.js";
import { handleKeyDigestOf, mintHandleBurn, mintHandleInception, mintHandleRotation, verifyHandleKel, type HandleKelEvent } from "../src/handle-kel.js";
import { chainHeard, peopleHeard, proofOf } from "../src/people-heard.js";
import { sealAsSteward, verifyStewardSeal } from "../src/steward-seal.js";
import type { PersonaKelEvent } from "../src/persona-kel.js";
import { writePersonaKelEvent } from "../src/persona-kel-board.js";
import { realKel } from "./kel-fixture.js";

const seed = (n: number) => new Uint8Array(32).fill(n);
const signer = (n: number) => (bytes: Uint8Array) => ed.signAsync(bytes, seed(n)).then(hex);
const pub = async (n: number) => hex(await ed.getPublicKeyAsync(seed(n)));
const did = async (n: number) => `0x${await pub(n)}`;

const card = (key: number, glamour: string, chain: readonly HandleKelEvent[], ...parents: HandleCard[]): Promise<HandleCard> =>
  signHandleCard({ nym: chain[0]!.prefix, chain: [...chain], glamour, parents: parents.map((p) => p.actCid), standing: null, fleetProof: null }, signer(key));
/** A name whose keys run `first`, then `first + 1`, owned by a persona whose history here seats key 40 and then `owner`. */
async function person(first: number, owner = 41) {
  const { chain: history } = await realKel([await pub(40), await pub(owner)]);
  const chain = [mintHandleInception(await did(first), history[0]!.prefix, "cd".repeat(32), handleKeyDigestOf(await did(first + 1)))];
  const turned = await mintHandleRotation({ head: chain[0]!, freshHandleKeyDid: await did(first + 1), ownerAuthMemberPrefix: history[0]!.prefix,
    ownerHeadOpKeyDid: await did(owner), sign: signer(owner), nextHandleKeyDigest: handleKeyDigestOf(await did(first + 2)) });
  if (!turned.ok) throw new Error(turned.reason);
  return { chain, turned: [...chain, turned.event], history };
}
function copy(cards: readonly HandleCard[], ...histories: (readonly PersonaKelEvent[])[]): LarDoc {
  const doc = { tiddlers: {} } as LarDoc;
  for (const one of cards) writeHandleAnnounce(doc, one);
  for (const event of histories.flat()) writePersonaKelEvent(doc, event);
  return doc;
}
const heard = async (nym: string, ...copies: (LarDoc | null)[]) => {
  const [one] = await peopleHeard([nym], copies);
  return "word" in one! ? [one.word, one.stands] : ["lastWord" in one! ? one.lastWord : undefined, one!.stands];
};

describe("the people in my book", () => {
  test("Ben renames himself, and Ana's book says the new word with no act of hers", async () => {
    const ben = await person(1), first = await card(1, "Kiln", ben.chain), next = await card(1, "Ember", ben.chain, first);
    const mine = copy([first], ben.history);
    expect(await heard(first.nym, mine, copy([first], ben.history))).toEqual(["Kiln", "stands"]);
    expect(await heard(first.nym, mine, copy([first, next], ben.history))).toEqual(["Ember", "stands"]);
  });

  test("his key turns as well, and the new word still proves itself", async () => {
    const ben = await person(1), first = await card(1, "Kiln", ben.chain), next = await card(2, "Ember", ben.turned, first);
    expect(await heard(first.nym, copy([first], ben.history), copy([first, next], ben.history))).toEqual(["Ember", "stands"]);
  });

  test("with no board in reach, her own copy goes on saying the word she followed", async () => {
    const ben = await person(1), first = await card(1, "Kiln", ben.chain), next = await card(2, "Ember", ben.turned, first);
    const book = { tiddlers: await proofOf(first.nym, [copy([first, next], ben.history)]) } as LarDoc;
    expect(await heard(first.nym, book, null)).toEqual(["Ember", "stands"]);
  });

  test("a board that lags brings back no older word, nor an older key of his", async () => {
    const ben = await person(1), first = await card(1, "Kiln", ben.chain), next = await card(2, "Ember", ben.turned, first);
    const lagging = copy([first], ben.history.slice(0, 1));
    for (const copies of [[lagging, copy([first, next], ben.history)], [copy([first, next], ben.history), lagging]]) expect(await heard(first.nym, ...copies)).toEqual(["Ember", "stands"]);
  });

  test("two boards that each hold half of it read whole together", async () => {
    const ben = await person(1), first = await card(1, "Kiln", ben.chain), next = await card(2, "Ember", ben.turned, first);
    const cards = copy([next]), keys = copy([first], ben.history);
    expect(await heard(first.nym, cards)).not.toEqual(["Ember", "stands"]);
    expect(await heard(first.nym, cards, keys)).toEqual(["Ember", "stands"]);
  });

  test("a stranger who writes over Ben's card on one board changes nothing, whichever board she reads first", async () => {
    const ben = await person(1), first = await card(1, "Kiln", ben.chain);
    const forged = copy([{ ...first, glamour: "Not Ben" }]), true_ = copy([first], ben.history);
    for (const copies of [[forged, true_], [true_, forged]]) {
      expect(await heard(first.nym, ...copies)).toEqual(["Kiln", "stands"]);
      const book = { tiddlers: await proofOf(first.nym, copies) } as LarDoc;
      expect(await heard(first.nym, book)).toEqual(["Kiln", "stands"]);
    }
  });

  test("a thief who holds the very key Ben committed to next turns his name to themself, and no reader follows", async () => {
    const THIEF = 77, ben = await person(1), first = await card(1, "Kiln", ben.chain);
    const step = await mintHandleRotation({ head: ben.chain[0]!, freshHandleKeyDid: await did(2), ownerAuthMemberPrefix: ben.history[0]!.prefix,
      ownerHeadOpKeyDid: await did(THIEF), sign: signer(THIEF), nextHandleKeyDigest: handleKeyDigestOf(await did(THIEF)) });
    if (!step.ok) throw new Error(step.reason);
    const forged = [...ben.chain, step.event];
    expect(verifyHandleKel(forged), "KNOWN POSITIVE: the stolen step reads whole by its shape alone").toBe(true);
    const stolen = await card(2, "Stolen", forged, first), hers = copy([first], ben.history), theirs = copy([stolen], ben.history);
    for (const copies of [[hers, theirs], [theirs, hers]]) {
      expect(await heard(first.nym, ...copies)).toEqual(["Kiln", "stands"]);
      expect(await chainHeard(first.nym, copies)).toEqual(first.chain);
      expect(Object.keys(await proofOf(first.nym, copies)).filter((title) => title.endsWith(stolen.actCid)), "a follow rests no stolen card").toEqual([]);
    }
    expect(await chainHeard(first.nym, [theirs]), "alone it proves nothing").toBeNull();
  });

  test("Ben ends the name, and her book says so beside the last word he wore", async () => {
    const ben = await person(1), first = await card(1, "Kiln", ben.chain);
    const burn = await mintHandleBurn({ head: ben.chain[0]!, sign: signer(1) });
    if (!burn.ok) throw new Error(burn.reason);
    const end = await card(1, "Kiln", [...ben.chain, burn.event], first);
    expect(await heard(first.nym, copy([first], ben.history), copy([end]))).toEqual(["Kiln", "burned"]);
  });

  test("she hears the people she asked about, in her order, and a person nobody has word of says so", async () => {
    const ben = await person(1), cara = await person(11), b = await card(1, "Kiln", ben.chain), c = await card(11, "Lamp", cara.chain);
    const board = copy([b, c], ben.history), dov = `handle-${"0".repeat(64)}`;
    expect(await peopleHeard([dov, b.nym], [board])).toEqual([{ nym: dov, stands: "unheard" }, { nym: b.nym, word: "Kiln", stands: "stands" }]);
  });

  test("what a follow rests names that one person and the keys behind them, alike on two devices", async () => {
    const ben = await person(1), cara = await person(11), b = await card(1, "Kiln", ben.chain), c = await card(11, "Lamp", cara.chain);
    const { chain: other } = await realKel([await pub(50)]);
    const phone = await proofOf(b.nym, [copy([b, c], ben.history, other)]), laptop = await proofOf(b.nym, [copy([c]), copy([b], other, ben.history)]);
    expect(Object.keys(phone)).toHaveLength(1 + ben.history.length);
    expect(Object.keys(laptop).sort()).toEqual(Object.keys(phone).sort());
    expect(JSON.stringify(phone)).not.toContain("Lamp");
  });

  test("a seal under a key Ben retired gets refused on the strength of her own copy, and one she never followed reads by itself", async () => {
    const ben = await person(1), first = await card(1, "Kiln", ben.chain), next = await card(2, "Kiln", ben.turned, first), record = new TextEncoder().encode("a shared book");
    const stolen = await sealAsSteward({ signer: first.nym, sign: signer(1), chain: ben.chain }, record);
    const read = (...copies: (LarDoc | null)[]) => verifyStewardSeal(stolen, first.nym, record, { heldChain: (nym) => chainHeard(nym, copies) });
    const before = { tiddlers: await proofOf(first.nym, [copy([first], ben.history)]) } as LarDoc, after = { tiddlers: await proofOf(first.nym, [copy([first, next], ben.history)]) } as LarDoc;
    expect(await read(before, null)).toEqual({ ok: true });
    expect(await read(after, null)).toEqual({ ok: false, reason: "stale-seal" });
    expect(await read(before, copy([first, next], ben.history))).toEqual({ ok: false, reason: "stale-seal" });
    expect(await chainHeard(first.nym, [null, copy([])])).toBeNull();
  });

  test("an ended name refuses every seal, and a stranger's card under his name moves nothing", async () => {
    const ben = await person(1), first = await card(1, "Kiln", ben.chain), burn = await mintHandleBurn({ head: ben.chain[0]!, sign: signer(1) });
    if (!burn.ok) throw new Error(burn.reason);
    const end = await card(1, "Kiln", [...ben.chain, burn.event], first);
    expect((await chainHeard(first.nym, [copy([first], ben.history), copy([end])]))?.at(-1)?.eventCid).toBe(burn.event.eventCid);
    const { chain: mallory } = await realKel([await pub(60)]), forged = await mintHandleRotation({ head: ben.chain[0]!, freshHandleKeyDid: await did(2), ownerAuthMemberPrefix: ben.history[0]!.prefix,
      ownerHeadOpKeyDid: await did(60), sign: signer(60), nextHandleKeyDigest: handleKeyDigestOf(await did(3)) });
    if (!forged.ok) throw new Error(forged.reason);
    const lie = await card(2, "Kiln", [...ben.chain, forged.event], first);
    expect(await chainHeard(first.nym, [copy([first, lie], ben.history, mallory)])).toEqual(ben.chain);
  });
});
