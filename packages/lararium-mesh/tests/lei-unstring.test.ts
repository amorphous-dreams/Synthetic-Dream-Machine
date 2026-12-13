/**
 * lei-unstring — ending a lei short of its returns (road L45): UNSTRING revokes a lei that still holds returns, RESTRING
 * supersedes the standing lei with a newer one. Each writes a signed record and deletes nothing.
 *
 * Every red pairs with a CONTROL. Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { describe, expect, test } from "vitest";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "../src/ed25519-door.js";
import { HAND_STORE_VERB_HAND_CODES, restringLei, handStoreCommand, unstringLei, type HandStoreDoorDeps } from "../src/hand-store-door.js";
import {
  readLei, readHandStoreRecord, returnLei, handStoreActCid, handStoreLeiRecordTitle, handStoreLeiTitle, handStoreLeiUnstrungTitle,
  type SignedHandStoreAct, type HandStoreWikiPort,
} from "../src/hand-store-tiddlers.js";
import { soloCosign } from "./ward-cosign-table.js";

const GROUP = "face-group", BRANCH = "feature/x", HEAD = "a".repeat(40), TREE = "1".repeat(40);
const keyed = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });
const ONE_DEVICE = { accepts: () => true };

async function stand(who: HandStoreDoorDeps["who"]["kind"] = "hand") {
  const root = await keyed(1), vessel = await keyed(2);
  const tiddlers = new Map<string, string>();
  const wiki: HandStoreWikiPort = { read: async (t) => tiddlers.get(t) ?? null, write: async (t, x) => { tiddlers.set(t, x); }, writeNew: async (t, x) => (tiddlers.has(t) ? false : (tiddlers.set(t, x), true)),
    list: async (prefix) => [...tiddlers.keys()].filter((t) => t.startsWith(prefix)) };
  const trust = { hand: (k: string) => k === root.key, vessel: (k: string) => k === vessel.key };
  const deps: HandStoreDoorDeps = {
    group: GROUP, face: { group: GROUP, grant: (k) => k === root.key }, signer: root, trust, epoch: () => 0, wiki,
    who: { kind: who, id: root.key }, cosign: () => soloCosign(GROUP, root),
  };
  /** The cid of each lei resting on the push line, in chain order (first to tip). */
  const line = (): string[] => {
    const acts = [...tiddlers].filter(([t]) => t.startsWith(`${handStoreLeiTitle("push", BRANCH)}/`)).map(([, text]) => JSON.parse(text) as SignedHandStoreAct);
    const out: string[] = [];
    for (let after: string | null = null; ;) {
      const next = acts.find((a) => (a.body as { after: string | null }).after === after);
      if (!next) return out;
      after = handStoreActCid(next); out.push(after);
    }
  };
  const read = () => readLei(wiki, { rite: "push", branch: BRANCH, head: HEAD }, trust, GROUP, ONE_DEVICE);
  const giveBack = () => returnLei(wiki, { rite: "push", branch: BRANCH, head: HEAD, tree: TREE }, trust, GROUP, vessel, ONE_DEVICE);
  return { deps, wiki, tiddlers, trust, root, vessel, line, read, giveBack };
}

describe("lei-unstring-ends-the-lei", () => {
  test("RED: an unstrung lei returns nothing more, its tiddler still rests, and a hand-signed record names the act; CONTROL: the lei returned while it stood", async () => {
    const s = await stand();
    await handStoreCommand({ action: "lei-kui", rite: "push", branch: BRANCH, returns: 3, after: null }, s.deps);
    const [cid] = s.line();
    await expect(s.giveBack()).resolves.toMatchObject({ lei: cid, n: 1 });
    const before = s.tiddlers.size;
    expect(await handStoreCommand({ action: "lei-unstring", rite: "push", branch: BRANCH, lei: cid! }, s.deps)).toEqual({ rite: "push", branch: BRANCH, lei: cid, unstrung: true });
    // One record more, and none fewer: unstring writes and never deletes.
    expect(s.tiddlers.size).toBe(before + 1);
    expect(s.tiddlers.has(handStoreLeiRecordTitle("push", BRANCH, cid!))).toBe(true);
    expect(await readHandStoreRecord(s.wiki, handStoreLeiUnstrungTitle(cid!), s.trust, GROUP)).toMatchObject({ ok: true, act: { signer: s.root.key, body: { act: "lei-unstrung", lei: cid, rite: "push", branch: BRANCH } } });
    expect(await s.read()).toEqual({ ok: false, refusal: "unstrung" });
    await expect(s.giveBack()).rejects.toMatchObject({ code: "swarm-lei-unstrung" });
  });

  test("RED: a second unstring, an unstring of a lei that rests nowhere on the line, and one of a lei with no return left each refuse by name and write nothing; CONTROL: a fresh kui after the unstrung lei strings the line again", async () => {
    const s = await stand();
    await handStoreCommand({ action: "lei-kui", rite: "push", branch: BRANCH, returns: 2, after: null }, s.deps);
    const [cid] = s.line();
    await expect(handStoreCommand({ action: "lei-unstring", rite: "push", branch: BRANCH, lei: "9".repeat(64) }, s.deps)).rejects.toMatchObject({ code: "swarm-lei-absent" });
    await expect(handStoreCommand({ action: "lei-unstring", rite: "kukulu", branch: BRANCH, lei: cid! }, s.deps)).rejects.toMatchObject({ code: "swarm-lei-absent" });
    for (const bad of [{}, { lei: "not-a-cid" }, { lei: cid, rite: "merge" }]) {
      await expect(handStoreCommand({ action: "lei-unstring", rite: "push", branch: BRANCH, ...bad } as never, s.deps), JSON.stringify(bad)).rejects.toMatchObject({ code: "swarm-lei-malformed" });
    }
    await unstringLei({ rite: "push", branch: BRANCH, lei: cid! }, s.deps);
    const tiddlers = s.tiddlers.size;
    await expect(unstringLei({ rite: "push", branch: BRANCH, lei: cid! }, s.deps)).rejects.toMatchObject({ code: "swarm-lei-unstrung" });
    expect(s.tiddlers.size).toBe(tiddlers);
    await handStoreCommand({ action: "lei-kui", rite: "push", branch: BRANCH, reach: "head", head: HEAD, after: cid! }, s.deps);
    const pin = s.line()[1]!;
    await expect(s.giveBack()).resolves.toMatchObject({ lei: pin, reach: "head", n: 1 });
    await expect(unstringLei({ rite: "push", branch: BRANCH, lei: pin }, s.deps)).rejects.toMatchObject({ code: "swarm-lei-returned" });
  });

  test("RED: a seat unstrings nothing (`swarm-needs-hand`), and any tiddler at the unstrung title ends the lei, signed or not; CONTROL: the hand-only table names both acts", async () => {
    const seat = await stand("seat");
    await expect(handStoreCommand({ action: "lei-unstring", rite: "push", branch: BRANCH, lei: "9".repeat(64) }, seat.deps)).rejects.toMatchObject({ code: "swarm-needs-hand" });
    await expect(handStoreCommand({ action: "lei-restring", rite: "push", branch: BRANCH, returns: 2 }, seat.deps)).rejects.toMatchObject({ code: "swarm-needs-hand" });
    expect(HAND_STORE_VERB_HAND_CODES).toMatchObject({ "swarm-lei-unstring": "swarm-needs-hand", "swarm-lei-restring": "swarm-needs-hand" });
    const s = await stand();
    await handStoreCommand({ action: "lei-kui", rite: "push", branch: BRANCH, returns: 2, after: null }, s.deps);
    s.tiddlers.set(handStoreLeiUnstrungTitle(s.line()[0]!), "forged");
    expect(await s.read()).toEqual({ ok: false, refusal: "unstrung" });
  });
});

describe("lei-restring-supersedes", () => {
  test("RED: a restring strings a newer lei after the standing one, which then reads no more, and its tiddler still rests; CONTROL: with no lei on the line a restring refuses and writes nothing", async () => {
    const s = await stand();
    await expect(handStoreCommand({ action: "lei-restring", rite: "push", branch: BRANCH, returns: 2 }, s.deps)).rejects.toMatchObject({ code: "swarm-lei-nothing-to-restring" });
    expect(s.line()).toEqual([]);
    await handStoreCommand({ action: "lei-kui", rite: "push", branch: BRANCH, returns: 5, after: null }, s.deps);
    const [old] = s.line();
    expect(await restringLei({ rite: "push", branch: BRANCH, reach: "head", head: HEAD }, s.deps)).toEqual({ rite: "push", branch: BRANCH, reach: "head", head: HEAD, lei: expect.stringMatching(/^[0-9a-f]{64}$/), restrung: old });
    const [, fresh] = s.line();
    // The newer lei names the one it supersedes, under the hand's signature; the old tiddler rests where it stood.
    expect(JSON.parse(s.tiddlers.get(handStoreLeiRecordTitle("push", BRANCH, fresh!))!)).toMatchObject({ signer: s.root.key, body: { act: "lei", after: old, reach: "head" } });
    expect(s.tiddlers.has(handStoreLeiRecordTitle("push", BRANCH, old!))).toBe(true);
    expect(await s.read()).toMatchObject({ ok: true, cid: fresh, reach: "head" });
    await expect(s.giveBack()).resolves.toMatchObject({ lei: fresh, n: 1 });
  });

  test("RED: a restring reaches past an unstrung lei and strings the line again; a restring that mixes the reaches refuses as a kui does", async () => {
    const s = await stand();
    await handStoreCommand({ action: "lei-kui", rite: "push", branch: BRANCH, returns: 5, after: null }, s.deps);
    const [old] = s.line();
    await unstringLei({ rite: "push", branch: BRANCH, lei: old! }, s.deps);
    await expect(restringLei({ rite: "push", branch: BRANCH, returns: 2, head: HEAD } as never, s.deps)).rejects.toMatchObject({ code: "swarm-lei-malformed" });
    await expect(restringLei({ rite: "push", branch: BRANCH, returns: 2 }, s.deps)).resolves.toMatchObject({ reach: "wide", returns: 2, restrung: old });
    expect(await s.read()).toMatchObject({ ok: true, reach: "wide", returnsLeft: 2 });
  });
});
