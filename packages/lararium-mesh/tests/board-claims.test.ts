/**
 * The public board read as claims: a word, the id behind it, and how it stands. Anybody may write there, so each test
 * hands the fold what a stranger, a late wire or a Nexus could rest on it.
 */
import { describe, expect, test } from "vitest";
import * as ed from "@noble/ed25519";
import { claimsOnBoard } from "../src/board-claims.js";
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

  test("an owner's ending holds after that owner's key turned: the handle never stands again", async () => {
    const mine = await post(1, "Kiln"), { card, key } = await endedFromAbove(mine, 8), doc = board(mine, card);
    const knowing = async (_member: string, asked: string) => asked === key;
    expect((await claimsOnBoard(doc, { heads: knowing })).map((c) => [c.lastWord, c.stands])).toEqual([["Kiln", "burned"]]);
    expect((await claimsOnBoard(doc, { heads: async () => false })).map((c) => [c.word, c.lastWord, c.stands])).toEqual([[undefined, "Kiln", "waits"]]);
  });

  test("an ending nobody here can vouch for leaves the word readable and the claim waiting", async () => {
    const mine = await post(1, "Kiln"), { card } = await endedFromAbove(mine, 9);
    expect(await said(board(mine, card))).toEqual([{ nym: mine.nym, lastWord: "Kiln", stands: "waits" }]);
  });
});
