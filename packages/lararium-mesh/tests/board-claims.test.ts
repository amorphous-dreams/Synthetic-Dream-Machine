/**
 * The public board read as claims: a word, the id behind it, and how it stands. Anybody may write there, so each test
 * hands the fold what a stranger, a late wire or a Nexus could rest on it.
 */
import { describe, expect, test } from "vitest";
import * as ed from "@noble/ed25519";
import { claimsOnBoard, type OwnerKeys } from "../src/board-claims.js";
import type { LarDoc } from "../src/base-doc.js";
import { hex } from "../src/crypto.js";
import { writeHandleAnnounce } from "../src/handle-announce.js";
import { signHandleCard, type HandleCard } from "../src/handle-card.js";
import { mintHandleBurn, mintHandleInception, type HandleKelEvent } from "../src/handle-kel.js";

const seed = (n: number) => new Uint8Array(32).fill(n);
const signer = (s: Uint8Array) => (bytes: Uint8Array) => ed.signAsync(bytes, s).then(hex);

async function born(n: number): Promise<HandleKelEvent[]> {
  const did = `0x${hex(await ed.getPublicKeyAsync(seed(n)))}`;
  return [mintHandleInception(did, did, "cd".repeat(32), `hkeynext-${"cd".repeat(32)}`)];
}
async function post(n: number, glamour: string, parents: string[] = [], chain?: HandleKelEvent[]): Promise<HandleCard> {
  const own = chain ?? await born(n);
  return signHandleCard({ nym: own[0]!.prefix, chain: own, glamour, parents, standing: null, fleetProof: null }, signer(seed(n)));
}
async function ended(n: number, card: HandleCard): Promise<HandleCard> {
  const burn = await mintHandleBurn({ head: card.chain.at(-1)!, sign: signer(seed(n)) });
  if (!burn.ok) throw new Error(burn.reason);
  return post(n, card.glamour, [card.actCid], [...card.chain, burn.event]);
}
function board(...cards: HandleCard[]): LarDoc {
  const doc = { tiddlers: {} } as unknown as LarDoc;
  for (const card of cards) writeHandleAnnounce(doc, card);
  return doc;
}
const said = async (doc: LarDoc, refused?: ReadonlySet<string>) =>
  (await claimsOnBoard(doc, refused ? { refused } : {})).map(({ why: _why, ...claim }) => claim);

describe("claims on the public board", () => {
  test("two people claim one word, and both claims show", async () => {
    const a = await post(1, "Kiln"), b = await post(2, "Kiln");
    const both = await said(board(a, b));
    expect(both.map((c) => c.nym).sort()).toEqual([a.nym, b.nym].sort());
    expect(both.every((c) => c.word === "Kiln" && c.stands === "stands")).toBe(true);
    expect(await said(board(b, a))).toEqual(both);
  });

  test("one person's end leaves another's claim on the same word standing", async () => {
    const a = await post(1, "Kiln"), b = await post(2, "Kiln");
    const claims = await said(board(a, await ended(1, a), b));
    expect(claims.find((c) => c.nym === a.nym)).toEqual({ nym: a.nym, lastWord: "Kiln", stands: "burned" });
    expect(claims.find((c) => c.nym === b.nym)).toEqual({ nym: b.nym, word: "Kiln", stands: "stands" });
  });

  test("a refusal outlasts a later card, whichever lands first", async () => {
    const first = await post(1, "Kiln"), later = await post(1, "Kiln Again", [first.actCid]);
    const refused = new Set([first.nym]);
    expect(await said(board(later, first))).toEqual([{ nym: first.nym, word: "Kiln Again", stands: "stands" }]);
    for (const doc of [board(first), board(first, later), board(later, first)]) expect((await said(doc, refused)).map((c) => c.stands)).toEqual(["refused"]);
  });

  test("a card whose earlier one has not arrived waits, and a forged one proves nothing", async () => {
    const first = await post(1, "Kiln"), later = await post(1, "Kiln Again", [first.actCid]);
    expect((await said(board(later))).map((c) => c.stands)).toEqual(["waits"]);
    expect((await said(board({ ...first, glamour: "Somebody Else" }))).map((c) => c.stands)).toEqual(["unproven"]);
  });

  test("a stranger's forged card under my id takes nothing from my claim", async () => {
    const mine = await post(1, "Kiln");
    const forged = { ...mine, actCid: "f".repeat(mine.actCid.length), glamour: "Somebody Else" };
    expect(await said(board(mine, forged))).toEqual([{ nym: mine.nym, word: "Kiln", stands: "stands" }]);
  });

  /** A handle an owner's key ends from above, signed by the key of `n`. */
  async function endedFromAbove(mine: HandleCard, n: number): Promise<{ readonly card: HandleCard; readonly key: string }> {
    const key = `0x${hex(await ed.getPublicKeyAsync(seed(n)))}`;
    const burn = await mintHandleBurn({ head: mine.chain.at(-1)!, ownerBurn: { ownerAuthMemberPrefix: mine.chain[0]!.ownerSetMembers[0]!, ownerAuthKeyDid: key, sign: signer(seed(n)) } });
    if (!burn.ok) throw new Error(burn.reason);
    return { card: await post(n, mine.glamour, [mine.actCid], [...mine.chain, burn.event]), key };
  }

  /** An owner whose history here seats the keys of these seeds, the last one standing now. */
  async function ownerHolding(...seeds: number[]): Promise<{ readonly owners: () => Promise<OwnerKeys> }> {
    const keys = await Promise.all(seeds.map(async (n) => `0x${hex(await ed.getPublicKeyAsync(seed(n)))}`));
    return { owners: async () => ({ now: keys.at(-1)!, held: new Set(keys) }) };
  }
  const told = async (doc: LarDoc, at: Parameters<typeof claimsOnBoard>[1]) => (await claimsOnBoard(doc, at)).map((c) => [c.word ?? c.lastWord, c.stands]);

  test("the owner's key of today ends the handle", async () => {
    const mine = await post(1, "Kiln"), { card } = await endedFromAbove(mine, 8);
    expect(await told(board(mine, card), await ownerHolding(7, 8))).toEqual([["Kiln", "burned"]]);
  });

  test("an ending by a key its owner has since turned waits, and the handle never stands again", async () => {
    const mine = await post(1, "Kiln"), { card } = await endedFromAbove(mine, 7);
    expect(await told(board(mine, card), await ownerHolding(7, 8))).toEqual([["Kiln", "waits"]]);
  });

  test("an ending by a key its owner never held leaves the claim standing, until news of that key arrives", async () => {
    const mine = await post(1, "Kiln"), { card } = await endedFromAbove(mine, 9), doc = board(mine, card);
    expect(await told(doc, await ownerHolding(7, 8))).toEqual([["Kiln", "stands"]]);
    expect(await told(doc, await ownerHolding(7, 8, 9))).toEqual([["Kiln", "burned"]]);
  });

  test("with no history of the owner here, the claim waits and keeps its word", async () => {
    const mine = await post(1, "Kiln"), { card } = await endedFromAbove(mine, 9);
    expect(await told(board(mine, card), { owners: async () => null })).toEqual([["Kiln", "waits"]]);
    expect(await told(board(mine, card), {})).toEqual([["Kiln", "waits"]]);
  });

  test("a stranger who names the owner's own key without holding it ends nothing", async () => {
    const mine = await post(1, "Kiln"), { card } = await endedFromAbove(mine, 8);
    const burn = card.chain.at(-1)!, torn = { ...card, chain: [...card.chain.slice(0, -1), { ...burn, authSig: "ab".repeat(64) }] };
    for (const at of [{}, await ownerHolding(7, 8)]) expect(await told(board(mine, torn), at)).toEqual([["Kiln", "stands"]]);
  });
});
