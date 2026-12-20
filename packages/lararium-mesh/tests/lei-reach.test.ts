/**
 * lei-reach — a lei's reach (road L45c): a WIDE lei (the default) binds a rite, a branch and a face's group plus a count of
 * returns, and names no head; a HEAD lei pins one head. Every spend names the head's tree and rests on the hand's signed lei
 * (a `push` lei adds its ward co-sign), with no receipt; a wide lei ends when its returns run out. No reading takes a clock.
 *
 * Every red pairs with a CONTROL. Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { describe, expect, test } from "vitest";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "../src/ed25519-door.js";
import { kuiLei, handStoreCommand, type HandStoreDoorDeps } from "../src/hand-store-door.js";
import {
  putHandStoreAct, readLei, readHandStoreRecord, signHandStoreAct, returnLei, handStoreActCid, handStoreLeiHead, handStoreLeiRecordTitle, handStoreLeiReturnedTitle, handStoreLeiUnstrungTitle,
  type HandStoreBodyParts, type HandStoreWikiPort,
} from "../src/hand-store-tiddlers.js";
import { soloCosign } from "./ward-cosign-table.js";

const GROUP = "face-group", BRANCH = "feature/x";
const HEAD = "a".repeat(40), HEAD2 = "b".repeat(40), TREE = "1".repeat(40), TREE2 = "2".repeat(40);
const keyed = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });
const ONE_DEVICE = { accepts: () => true };

function wikiPort(): HandStoreWikiPort & { tiddlers: Map<string, string> } {
  const tiddlers = new Map<string, string>();
  return { tiddlers, read: async (t) => tiddlers.get(t) ?? null, write: async (t, text) => { tiddlers.set(t, text); }, writeNew: async (t, text) => { if (tiddlers.has(t)) return false; tiddlers.set(t, text); return true; },
    list: async (prefix) => [...tiddlers.keys()].filter((t) => t.startsWith(prefix)) };
}

async function fixture() {
  const hand = await keyed(1), vessel = await keyed(2), outsider = await keyed(4);
  const trust = { hand: (k: string) => k === hand.key, vessel: (k: string) => k === vessel.key };
  const wiki = wikiPort();
  const rest = async (parts: Record<string, unknown>): Promise<string> => {
    const lei = await signHandStoreAct({ act: "lei", group: GROUP, rite: "push", branch: BRANCH, after: null, ...parts } as unknown as HandStoreBodyParts, hand);
    await putHandStoreAct(wiki, handStoreLeiRecordTitle((parts["rite"] as "push" | "kukulu" | undefined) ?? "push", BRANCH, handStoreActCid(lei)), lei);
    return handStoreActCid(lei);
  };
  /** A hand-signed wide lei at its own tiddler; hands back its cid. */
  const wide = (returns: number, over: Record<string, unknown> = {}) => rest({ reach: "wide", returns, ...over });
  /** A hand-signed head lei at its own tiddler; hands back its cid. */
  const pinned = (head: string, over: Record<string, unknown> = {}) => rest({ reach: "head", head, ...over });
  const spend = (head: string, tree: string, rite: "push" | "kukulu" = "push", spender = vessel) => returnLei(wiki, { rite, branch: BRANCH, head, tree }, trust, GROUP, spender, ONE_DEVICE);
  const read = (head: string, rite: "push" | "kukulu" = "push") => readLei(wiki, { rite, branch: BRANCH, head }, trust, GROUP, ONE_DEVICE);
  const spendTiddlers = (cid: string) => [...wiki.tiddlers.keys()].filter((t) => t.startsWith(`${handStoreLeiReturnedTitle(cid, 1).slice(0, -1)}`));
  return { hand, vessel, outsider, trust, wiki, wide, pinned, spend, read, spendTiddlers, rest };
}

describe("lei-wide-spends-on-the-lei", () => {
  test("RED: a wide lei spends at any head with no receipt standing, each spend resting at its own counted tiddler; CONTROL: a spender that is no vessel claims nothing", async () => {
    const f = await fixture();
    const cid = await f.wide(3);
    await expect(f.spend(HEAD, TREE, "push", f.outsider)).rejects.toMatchObject({ code: "hand-store-return-role" });
    expect(f.spendTiddlers(cid)).toEqual([]);
    await expect(f.spend(HEAD, TREE)).resolves.toEqual({ lei: cid, reach: "wide", n: 1 });
    // The lei named no head: a second head spends under it.
    await expect(f.spend(HEAD2, TREE2)).resolves.toEqual({ lei: cid, reach: "wide", n: 2 });
    const spent = await readHandStoreRecord(f.wiki, handStoreLeiReturnedTitle(cid, 1), f.trust, GROUP);
    expect(spent).toMatchObject({ ok: true, act: { body: { act: "lei-returned", lei: cid, n: 1, head: HEAD, tree: TREE, branch: BRANCH } } });
  });

  test("RED: a wide lei's body names no head, and a lei that mixes the two reaches forms no record; CONTROL: each reach signs in its own shape and names its own co-sign head", async () => {
    const f = await fixture();
    const base = { act: "lei", group: GROUP, rite: "push", branch: BRANCH, after: null };
    for (const bad of [
      { ...base, reach: "wide", returns: 2, head: HEAD }, { ...base, reach: "wide" }, { ...base, reach: "wide", returns: 0 }, { ...base, reach: "wide", returns: -1 },
      { ...base, reach: "wide", returns: 1.5 }, { ...base, reach: "wide", returns: "2" }, { ...base, reach: "head" }, { ...base, reach: "head", head: HEAD, returns: 2 },
      { ...base, head: HEAD }, { ...base, reach: "all", returns: 2 },
    ]) await expect(signHandStoreAct(bad as unknown as HandStoreBodyParts, f.hand), JSON.stringify(bad)).rejects.toMatchObject({ code: "hand-store-shape" });
    const w = await signHandStoreAct({ act: "lei", group: GROUP, rite: "push", branch: BRANCH, reach: "wide", returns: 2, after: null }, f.hand);
    expect("head" in w.body).toBe(false);
    const heads = [
      handStoreLeiHead({ rite: "push", branch: BRANCH, reach: "wide", returns: 2, after: null }), handStoreLeiHead({ rite: "push", branch: BRANCH, reach: "wide", returns: 3, after: null }),
      handStoreLeiHead({ rite: "push", branch: BRANCH, reach: "head", head: HEAD, after: null }), handStoreLeiHead({ rite: "kukulu", branch: BRANCH, reach: "wide", returns: 2, after: null }),
    ];
    expect(new Set(heads).size).toBe(4);
  });

  test("RED: a wide kukulu lei never reaches a push: the push read and the push spend find no lei; CONTROL: it spends as a kukulu", async () => {
    const f = await fixture();
    const cid = await f.wide(2, { rite: "kukulu" });
    expect(await f.read(HEAD, "push")).toEqual({ ok: false, refusal: "absent" });
    await expect(f.spend(HEAD, TREE, "push")).rejects.toMatchObject({ code: "lei-absent" });
    await expect(f.spend(HEAD, TREE, "kukulu")).resolves.toEqual({ lei: cid, reach: "wide", n: 1 });
  });
});

describe("lei-count-runs-out", () => {
  test("RED: a wide lei of two returns spends twice and refuses the third `lei-returns-spent`; CONTROL: each spend rests at its own counted tiddler, and a refused spend claims none", async () => {
    const f = await fixture();
    const cid = await f.wide(2);
    expect(await f.read(HEAD)).toMatchObject({ ok: true, cid, reach: "wide", returnsLeft: 2 });
    await expect(f.spend(HEAD, TREE)).resolves.toMatchObject({ n: 1 });
    expect(await f.read(HEAD)).toMatchObject({ ok: true, returnsLeft: 1 });
    await expect(f.spend(HEAD, TREE)).resolves.toMatchObject({ n: 2 });
    await expect(f.spend(HEAD, TREE)).rejects.toMatchObject({ code: "lei-returns-spent" });
    expect(await f.read(HEAD)).toEqual({ ok: false, refusal: "returns-spent" });
    expect(f.spendTiddlers(cid).sort()).toEqual([handStoreLeiReturnedTitle(cid, 1), handStoreLeiReturnedTitle(cid, 2)]);
  });

  test("RED: five spends racing a lei of three returns land exactly three; a forged tiddler under the lei's spend title counts against it; CONTROL: a fresh lei restrings the count", async () => {
    const f = await fixture();
    const cid = await f.wide(3);
    const results = await Promise.allSettled([1, 2, 3, 4, 5].map(() => f.spend(HEAD, TREE)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(3);
    expect(results.filter((r) => r.status === "rejected").every((r) => (r as PromiseRejectedResult).reason.code === "lei-returns-spent")).toBe(true);
    expect(f.spendTiddlers(cid)).toHaveLength(3);
    const next = await f.wide(2, { after: cid });
    f.wiki.tiddlers.set(`${handStoreLeiReturnedTitle(next, 1).slice(0, -1)}forged`, "not a record");
    await expect(f.spend(HEAD, TREE)).resolves.toMatchObject({ lei: next, n: 1 });
    await expect(f.spend(HEAD, TREE)).rejects.toMatchObject({ code: "lei-returns-spent" });
  });
});

describe("a head lei stays the narrow form", () => {
  test("CONTROL: a head lei spends once at its head with its ward co-sign and no receipt; RED: at another head it refuses `lei-head-mismatch`, and a second time `lei-returned`", async () => {
    const f = await fixture();
    const cid = await f.pinned(HEAD);
    await expect(f.spend(HEAD2, TREE2)).rejects.toMatchObject({ code: "lei-head-mismatch" });
    expect(await f.read(HEAD)).toMatchObject({ ok: true, cid, reach: "head", returnsLeft: 1 });
    await expect(f.spend(HEAD, TREE)).resolves.toEqual({ lei: cid, reach: "head", n: 1 });
    await expect(f.spend(HEAD, TREE)).rejects.toMatchObject({ code: "lei-returned" });
    expect(await f.read(HEAD)).toEqual({ ok: false, refusal: "returned" });
  });

  test("RED: a spend that names no tree forms no return record and claims no tiddler; CONTROL: the same lei spends once the spend names its tree", async () => {
    const f = await fixture();
    const cid = await f.wide(2);
    await expect(returnLei(f.wiki, { rite: "push", branch: BRANCH, head: HEAD } as never, f.trust, GROUP, f.vessel, ONE_DEVICE)).rejects.toMatchObject({ code: "hand-store-shape" });
    expect(f.spendTiddlers(cid)).toEqual([]);
    await expect(f.spend(HEAD, TREE)).resolves.toMatchObject({ lei: cid, n: 1 });
  });
});

describe("lei-claims-the-first-free-return", () => {
  test("RED: a lei with forty returns spent claims the next in one try; CONTROL: a title taken after the list still reads taken, and the claim moves to the next", async () => {
    const f = await fixture();
    const cid = await f.wide(50);
    for (let i = 0; i < 40; i++) await f.spend(HEAD, TREE);
    let tries = 0;
    const claim = f.wiki.writeNew;
    f.wiki.writeNew = async (t, text) => { tries++; return claim(t, text); };
    await expect(f.spend(HEAD, TREE)).resolves.toMatchObject({ lei: cid, n: 41 });
    expect(tries).toBe(1);
    let raced = false;
    f.wiki.writeNew = async (t, text) => { if (!raced) { raced = true; f.wiki.tiddlers.set(t, "another spender's claim"); } return claim(t, text); };
    await expect(f.spend(HEAD, TREE)).resolves.toMatchObject({ n: 43 });
  });
});

describe("the door issues a lei under its reach", () => {
  async function stand() {
    const root = await keyed(1);
    const wiki = wikiPort();
    const trust = { hand: (k: string) => k === root.key, vessel: () => false, place: () => false };
    const deps: HandStoreDoorDeps = {
      group: GROUP, face: { group: GROUP, grant: (k) => k === root.key }, signer: root, trust, epoch: () => 0, wiki,
      who: { kind: "hand", id: root.key }, cosign: () => soloCosign(GROUP, root),
    };
    return { deps, wiki };
  }

  test("RED: a lei-kui that names no reach issues a WIDE lei and needs its returns; one that names a head beside the wide reach, or no returns, refuses and writes nothing; CONTROL: the wide lei lands and shows its returns, and its answer names its cid, the line's tip a next lei follows", async () => {
    const s = await stand();
    for (const bad of [{}, { returns: 0 }, { returns: 2, head: HEAD }, { head: HEAD }, { reach: "all", returns: 2 }, { reach: "head" }, { reach: "head", head: HEAD, returns: 2 }]) {
      await expect(handStoreCommand({ action: "lei-kui", rite: "push", branch: BRANCH, after: null, ...bad } as never, s.deps), JSON.stringify(bad)).rejects.toMatchObject({ code: "lei-malformed" });
    }
    expect([...s.wiki.tiddlers.keys()]).toEqual([]);
    const strung = await handStoreCommand({ action: "lei-kui", rite: "push", branch: BRANCH, returns: 4, after: null }, s.deps);
    expect(strung).toEqual({ rite: "push", branch: BRANCH, reach: "wide", returns: 4, lei: expect.stringMatching(/^[0-9a-f]{64}$/) });
    expect(await handStoreCommand({ action: "show", rite: "push", branch: BRANCH, head: HEAD }, s.deps)).toMatchObject({ lei: { standing: true, reach: "wide", returnsLeft: 4, after: strung["lei"] } });
    // THE LINE NAMES ITS LEI'S RETURNS (a spent line's refill strings the same count).
    expect(await handStoreCommand({ action: "show", rite: "push", branch: BRANCH, head: HEAD }, s.deps)).toMatchObject({ lei: { returns: 4 } });
    // The same words again name the lei that already rests: nothing more lands.
    const tiddlers = s.wiki.tiddlers.size;
    await expect(handStoreCommand({ action: "lei-kui", rite: "push", branch: BRANCH, returns: 4, after: null }, s.deps)).rejects.toBeDefined();
    expect(s.wiki.tiddlers.size).toBe(tiddlers);
  });

  test("RED: the door strings a standing lei for the keep alone, with no count and only once confirmed, and show reads it with no count left", async () => {
    const s = await stand();
    const kui = (over: object) => handStoreCommand({ action: "lei-kui", rite: "keep", branch: BRANCH, after: null, reach: "standing", ...over } as never, s.deps);
    await expect(kui({})).rejects.toMatchObject({ code: "lei-standing-unconfirmed" });
    for (const bad of [{ rite: "push" }, { rite: "kukulu" }, { returns: 2 }, { head: HEAD }]) await expect(kui({ confirm: true, ...bad }), JSON.stringify(bad)).rejects.toMatchObject({ code: "lei-malformed" });
    expect([...s.wiki.tiddlers.keys()]).toEqual([]);
    const strung = await kui({ confirm: true });
    expect(strung).toEqual({ rite: "keep", branch: BRANCH, reach: "standing", lei: expect.stringMatching(/^[0-9a-f]{64}$/) });
    expect(await handStoreCommand({ action: "show", rite: "keep", branch: BRANCH }, s.deps)).toMatchObject({ lei: { standing: true, reach: "standing", returnsLeft: null, after: strung["lei"] } });
    expect(await handStoreCommand({ action: "lei-unstring", rite: "keep", branch: BRANCH, lei: String(strung["lei"]) }, s.deps)).toMatchObject({ unstrung: true });
    expect(await handStoreCommand({ action: "show", rite: "keep", branch: BRANCH }, s.deps)).toMatchObject({ lei: { standing: false, refusal: "unstrung" } });
  });

  test("CONTROL: `kuiLei` strings the same lei the door's `lei-kui` act strings, and a replay through either lands nothing more", async () => {
    const s = await stand();
    expect(await kuiLei({ rite: "push", branch: BRANCH, returns: 2, after: null }, s.deps)).toEqual({ rite: "push", branch: BRANCH, reach: "wide", returns: 2, lei: expect.stringMatching(/^[0-9a-f]{64}$/) });
    const tiddlers = s.wiki.tiddlers.size;
    await expect(handStoreCommand({ action: "lei-kui", rite: "push", branch: BRANCH, returns: 2, after: null }, s.deps)).rejects.toBeDefined();
    expect(s.wiki.tiddlers.size).toBe(tiddlers);
  });

  test("CONTROL: a lei-kui naming the head reach pins one head, and show reads it standing at that head alone", async () => {
    const s = await stand();
    expect(await handStoreCommand({ action: "lei-kui", rite: "push", branch: BRANCH, reach: "head", head: HEAD, after: null }, s.deps)).toEqual({ rite: "push", branch: BRANCH, reach: "head", head: HEAD, lei: expect.stringMatching(/^[0-9a-f]{64}$/) });
    expect(await handStoreCommand({ action: "show", rite: "push", branch: BRANCH, head: HEAD }, s.deps)).toMatchObject({ lei: { standing: true, reach: "head", returnsLeft: 1 } });
    expect(await handStoreCommand({ action: "show", rite: "push", branch: BRANCH, head: HEAD2 }, s.deps)).toMatchObject({ lei: { standing: false, refusal: "head-mismatch" } });
  });
});

describe("lei-standing-counts-nothing", () => {
  test("RED: a standing keep lei reads standing at any head with no count, and a spend named at it refuses and writes nothing; CONTROL: an unstring ends it", async () => {
    const f = await fixture();
    const cid = await f.rest({ rite: "keep", reach: "standing" });
    const read = () => readLei(f.wiki, { rite: "keep", branch: BRANCH, head: HEAD }, f.trust, GROUP, ONE_DEVICE);
    expect(await read()).toMatchObject({ ok: true, cid, reach: "standing", returnsLeft: null });
    const before = f.wiki.tiddlers.size;
    await expect(returnLei(f.wiki, { rite: "keep", branch: BRANCH, head: HEAD, tree: TREE }, f.trust, GROUP, f.vessel, ONE_DEVICE)).rejects.toMatchObject({ code: "lei-standing-spends-nothing" });
    expect(f.wiki.tiddlers.size).toBe(before);
    const act = await signHandStoreAct({ act: "lei-unstrung", group: GROUP, rite: "keep", branch: BRANCH, lei: cid }, f.hand);
    await putHandStoreAct(f.wiki, handStoreLeiUnstrungTitle(cid), act);
    expect(await read()).toMatchObject({ ok: false, refusal: "unstrung" });
  });

  test("RED: no push or kukulu lei, no count and no head forms a standing record; CONTROL: the bare keep signs, and its co-sign head differs from a wide lei's", async () => {
    const f = await fixture();
    const base = { act: "lei", group: GROUP, branch: BRANCH, after: null, reach: "standing" };
    for (const bad of [{ ...base, rite: "push" }, { ...base, rite: "kukulu" }, { ...base, rite: "keep", returns: 2 }, { ...base, rite: "keep", head: HEAD }]) {
      await expect(signHandStoreAct(bad as unknown as HandStoreBodyParts, f.hand), JSON.stringify(bad)).rejects.toMatchObject({ code: "hand-store-shape" });
    }
    await signHandStoreAct({ ...base, rite: "keep" } as unknown as HandStoreBodyParts, f.hand);
    const line = { rite: "keep" as const, branch: BRANCH, after: null };
    expect(handStoreLeiHead({ ...line, reach: "standing" })).not.toBe(handStoreLeiHead({ ...line, reach: "wide", returns: 1 }));
  });
});
