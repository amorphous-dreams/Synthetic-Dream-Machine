/**
 * hand-store-tiddlers — the hand's store controls as signed records in the daemon wiki: the titles, the `hand-store-act` signing domain, the
 * share sum law, a lei that binds branch and head and is spent once, and a verify-on-read that fails closed.
 *
 * Each record names who may sign it: the face's hand (lei), the vessel as witness (a lei's spend). A record that fails any check reads as ABSENT for the caller's purpose, never as a softer grant.
 * Every red pairs with a CONTROL. Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { describe, expect, test } from "vitest";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "../src/ed25519-door.js";
import { PROMOTE_ACT_DOMAIN, HAND_STORE_ACT_DOMAIN } from "../src/domains.js";
import { canonicalJsonBytes } from "../src/crypto.js";
import { HandStoreRefused } from "../src/hand-store-refused.js";
import { putHandStoreAct, readLei, readHandStoreRecord, signHandStoreAct, returnLei, handStoreActCid, handStoreLeiRecordTitle, handStoreLeiReturnedTitle, handStoreLeiTitle, HAND_STORE_URI_PREFIX, type HandStoreWikiPort } from "../src/hand-store-tiddlers.js";

const GROUP = "face-group", HEAD = "a".repeat(40), TREE = "b".repeat(40);
const keyed = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });

function wikiPort(): HandStoreWikiPort & { tiddlers: Map<string, string> } {
  const tiddlers = new Map<string, string>();
  return { tiddlers, read: async (t) => tiddlers.get(t) ?? null, write: async (t, text) => { tiddlers.set(t, text); }, writeNew: async (t, text) => { if (tiddlers.has(t)) return false; tiddlers.set(t, text); return true; },
    list: async (prefix) => [...tiddlers.keys()].filter((t) => t.startsWith(prefix)) };
}

/** A face of one device: a lei reads on its own (the co-sign witness answers yes, as `wardActWitness` does for one device). */
const ONE_DEVICE = { accepts: () => true };

async function fixture() {
  const hand = await keyed(1), vessel = await keyed(2), outsider = await keyed(4);
  const trust = { hand: (k: string) => k === hand.key, vessel: (k: string) => k === vessel.key };
  const leiBody = (over: Record<string, unknown> = {}) => ({ group: GROUP, rite: "push" as const, reach: "head" as const, branch: "feature/x", head: HEAD, after: null, ...over });
  return { hand, vessel, outsider, trust, wiki: wikiPort(), leiBody };
}

describe("the titles and the signing domain", () => {
  test("RED: every title rests under the hand store prefix, a name escapes as one segment, and the signing domain is its own minted name; CONTROL: a dot name refuses", () => {
    for (const t of [handStoreLeiTitle("push", "feature/x"), handStoreLeiReturnedTitle("c".repeat(64), 1)]) expect(t.startsWith(HAND_STORE_URI_PREFIX), t).toBe(true);
    expect(handStoreLeiTitle("push", "feature/x")).toBe("$:/lares/hand/lei/push/feature%2Fx");
    expect(HAND_STORE_ACT_DOMAIN).not.toBe(PROMOTE_ACT_DOMAIN);
    expect(HAND_STORE_ACT_DOMAIN.endsWith("/hand-store-act")).toBe(true);
    for (const bad of ["", ".", "..", "a\u0000b"]) expect(() => handStoreLeiTitle("push", bad), JSON.stringify(bad)).toThrow(HandStoreRefused);
  });
});

describe("verify-on-read fails closed", () => {
  test("CONTROL: a hand-signed lei and a vessel-signed spend each read", async () => {
    const f = await fixture();
    const lei = await signHandStoreAct({ act: "lei", ...f.leiBody() }, f.hand);
    const spend = await signHandStoreAct({ act: "lei-returned", group: GROUP, branch: "feature/x", head: HEAD, tree: TREE, lei: handStoreActCid(lei), n: 1 }, f.vessel);
    for (const [title, act] of [[handStoreLeiRecordTitle("push", "feature/x", handStoreActCid(lei)), lei], [handStoreLeiReturnedTitle(handStoreActCid(lei), 1), spend]] as const) {
      await putHandStoreAct(f.wiki, title, act);
      expect(await readHandStoreRecord(f.wiki, title, f.trust, GROUP), title).toMatchObject({ ok: true, act: { body: { kind: HAND_STORE_ACT_DOMAIN } } });
    }
  });

  test("RED: a lei the vessel signed and a spend the hand signed each read as refused `role`; CONTROL: the right signer reads", async () => {
    const f = await fixture();
    const vesselGo = await signHandStoreAct({ act: "lei", ...f.leiBody() }, f.vessel);
    const spend = { act: "lei-returned", group: GROUP, branch: "feature/x", head: HEAD, tree: TREE, lei: "c".repeat(64), n: 1 } as const;
    const cases = [
      [handStoreLeiRecordTitle("push", "feature/x", handStoreActCid(vesselGo)), vesselGo],
      [handStoreLeiReturnedTitle("c".repeat(64), 1), await signHandStoreAct(spend, f.hand)],
    ] as const;
    for (const [title, act] of cases) { await putHandStoreAct(f.wiki, title, act); expect(await readHandStoreRecord(f.wiki, title, f.trust, GROUP), title).toEqual({ ok: false, refusal: "role" }); }
    await putHandStoreAct(f.wiki, handStoreLeiReturnedTitle("c".repeat(64), 1), await signHandStoreAct(spend, f.vessel));
    expect(await readHandStoreRecord(f.wiki, handStoreLeiReturnedTitle("c".repeat(64), 1), f.trust, GROUP)).toMatchObject({ ok: true, act: { body: { kind: HAND_STORE_ACT_DOMAIN } } });
  });

  test("RED: a tampered body, a torn text, an absent title, another face's record and a record at another act's title each refuse by name; CONTROL: the untouched record reads", async () => {
    const f = await fixture();
    const good = await signHandStoreAct({ act: "lei", ...f.leiBody() }, f.hand);
    const title = handStoreLeiRecordTitle("push", "feature/x", handStoreActCid(good));
    await putHandStoreAct(f.wiki, title, good);
    expect(await readHandStoreRecord(f.wiki, title, f.trust, GROUP)).toMatchObject({ ok: true, act: { body: { kind: HAND_STORE_ACT_DOMAIN } } });
    f.wiki.tiddlers.set(title, JSON.stringify({ ...good, body: { ...good.body, head: "c".repeat(40) } }));
    expect(await readHandStoreRecord(f.wiki, title, f.trust, GROUP)).toEqual({ ok: false, refusal: "signature" });
    f.wiki.tiddlers.set(title, "{not json");
    expect(await readHandStoreRecord(f.wiki, title, f.trust, GROUP)).toEqual({ ok: false, refusal: "shape" });
    expect(await readHandStoreRecord(f.wiki, handStoreLeiTitle("push", "absent"), f.trust, GROUP)).toEqual({ ok: false, refusal: "absent" });
    await putHandStoreAct(f.wiki, title, good);
    expect(await readHandStoreRecord(f.wiki, title, f.trust, "other-group")).toEqual({ ok: false, refusal: "group" });
    f.wiki.tiddlers.set(handStoreLeiRecordTitle("push", "other", handStoreActCid(good)), JSON.stringify(good));
    expect(await readHandStoreRecord(f.wiki, handStoreLeiRecordTitle("push", "other", handStoreActCid(good)), f.trust, GROUP)).toEqual({ ok: false, refusal: "title" });
    // a lei at its branch's family title, never its own tiddler, reads as misplaced
    f.wiki.tiddlers.set(handStoreLeiTitle("push", "feature/x"), JSON.stringify(good));
    expect(await readHandStoreRecord(f.wiki, handStoreLeiTitle("push", "feature/x"), f.trust, GROUP)).toEqual({ ok: false, refusal: "title" });
    const foreign = { ...good, body: { ...good.body, kind: PROMOTE_ACT_DOMAIN } };
    f.wiki.tiddlers.set(title, JSON.stringify(foreign));
    expect(await readHandStoreRecord(f.wiki, title, f.trust, GROUP)).toEqual({ ok: false, refusal: "domain" });
  });

  test("RED: a signature over the body without the hand store domain refuses; CONTROL: signing through signHandStoreAct reads", async () => {
    const f = await fixture();
    const body = { kind: HAND_STORE_ACT_DOMAIN, act: "lei", ...f.leiBody() };
    const act = { body, signer: f.hand.key, sig: await f.hand.sign(canonicalJsonBytes({ ...body, kind: "other" })) };
    f.wiki.tiddlers.set(handStoreLeiTitle("push", "feature/x"), JSON.stringify(act));
    expect(await readHandStoreRecord(f.wiki, handStoreLeiTitle("push", "feature/x"), f.trust, GROUP)).toEqual({ ok: false, refusal: "signature" });
    const good = await signHandStoreAct({ act: "lei", ...f.leiBody() }, f.hand);
    const title = handStoreLeiRecordTitle("push", "feature/x", handStoreActCid(good));
    await putHandStoreAct(f.wiki, title, good);
    expect(await readHandStoreRecord(f.wiki, title, f.trust, GROUP)).toMatchObject({ ok: true, act: { body: { kind: HAND_STORE_ACT_DOMAIN } } });
  });
});

describe("a lei binds branch and head and is spent once", () => {
  /** A hand-signed lei at its own tiddler under the branch; hands back its cid. */
  const issue = async (f: Awaited<ReturnType<typeof fixture>>, over: Record<string, unknown> = {}, signer = f.hand): Promise<string> => {
    const lei = await signHandStoreAct({ act: "lei", ...f.leiBody(over) }, signer);
    await putHandStoreAct(f.wiki, handStoreLeiRecordTitle("push", "feature/x", handStoreActCid(lei)), lei);
    return handStoreActCid(lei);
  };

  test("RED: a lei reads for its branch and head only; CONTROL: the named head reads", async () => {
    const f = await fixture();
    await issue(f);
    expect(await readLei(f.wiki, { rite: "push", branch: "feature/x", head: "c".repeat(40) }, f.trust, GROUP, ONE_DEVICE)).toEqual({ ok: false, refusal: "head-mismatch" });
    expect(await readLei(f.wiki, { rite: "push", branch: "feature/y", head: HEAD }, f.trust, GROUP, ONE_DEVICE)).toEqual({ ok: false, refusal: "absent" });
    expect(await readLei(f.wiki, { rite: "push", branch: "feature/x", head: HEAD }, f.trust, GROUP, ONE_DEVICE)).toMatchObject({ ok: true, act: { body: { kind: HAND_STORE_ACT_DOMAIN } } });
  });

  test("RED: the second spend of one lei refuses `lei-returned`, and the spent lei no longer reads; CONTROL: the first spend lands a vessel-signed record", async () => {
    const f = await fixture();
    await issue(f);
    const spent = await returnLei(f.wiki, { rite: "push", branch: "feature/x", head: HEAD, tree: TREE }, f.trust, GROUP, f.vessel, ONE_DEVICE);
    expect(await readHandStoreRecord(f.wiki, handStoreLeiReturnedTitle(spent.lei, 1), f.trust, GROUP)).toMatchObject({ ok: true, act: { body: { kind: HAND_STORE_ACT_DOMAIN } } });
    await expect(returnLei(f.wiki, { rite: "push", branch: "feature/x", head: HEAD, tree: TREE }, f.trust, GROUP, f.vessel, ONE_DEVICE)).rejects.toMatchObject({ code: "lei-returned" });
    expect(await readLei(f.wiki, { rite: "push", branch: "feature/x", head: HEAD }, f.trust, GROUP, ONE_DEVICE)).toEqual({ ok: false, refusal: "returned" });
  });

  test("RED: two spends racing past the read land exactly one; CONTROL: a freshly issued lei (one that follows another) spends again", async () => {
    const f = await fixture();
    const first = await issue(f);
    const results = await Promise.allSettled([1, 2, 3].map(() => returnLei(f.wiki, { rite: "push", branch: "feature/x", head: HEAD, tree: TREE }, f.trust, GROUP, f.vessel, ONE_DEVICE)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await issue(f, { after: first });
    await expect(returnLei(f.wiki, { rite: "push", branch: "feature/x", head: HEAD, tree: TREE }, f.trust, GROUP, f.vessel, ONE_DEVICE)).resolves.toMatchObject({ lei: expect.any(String) });
  });

  test("RED: a spend refuses an unsigned, mis-signed or absent lei and the spender must be the vessel; CONTROL: the failed spends wrote nothing", async () => {
    const f = await fixture();
    await expect(returnLei(f.wiki, { rite: "push", branch: "feature/x", head: HEAD, tree: TREE }, f.trust, GROUP, f.vessel, ONE_DEVICE)).rejects.toMatchObject({ code: "lei-absent" });
    await issue(f, {}, f.outsider);
    await expect(returnLei(f.wiki, { rite: "push", branch: "feature/x", head: HEAD, tree: TREE }, f.trust, GROUP, f.vessel, ONE_DEVICE)).rejects.toMatchObject({ code: "lei-role" });
    await issue(f);
    await expect(returnLei(f.wiki, { rite: "push", branch: "feature/x", head: HEAD, tree: TREE }, f.trust, GROUP, f.outsider, ONE_DEVICE)).rejects.toMatchObject({ code: "hand-store-return-role" });
    expect([...f.wiki.tiddlers.keys()].filter((k) => k.includes("lei-returned"))).toEqual([]);
  });
});

describe("a name escapes no segment (S1 cold read, P2-1)", () => {
  test("RED: a branch that decodes to a dot, empty or dot-dot segment refuses, and so does one git refuses as a ref; CONTROL: an honest branch with slashes stands under the prefix", () => {
    for (const bad of ["a/../../../x", "../x", "a/./b", "a//b", "/a", "a/", "%2e%2e", "a/%2e%2e/b", "feature..x", ".hidden", "a/.b", "x.lock", "a.lock/b", "x.", "a@{b", "@", "a b", "a~b", "a^b", "a:b", "a?b", "a*b", "a[b", "a\\b"]) {
      expect(() => handStoreLeiTitle("push", bad), JSON.stringify(bad)).toThrow(HandStoreRefused);
    }
    for (const good of ["feature/x", "feature/green-jello-dinosaur-5--tiddler7-s2", "main", "v1.2"]) expect(handStoreLeiTitle("push", good).startsWith(HAND_STORE_URI_PREFIX), good).toBe(true);
  });

  test("RED: a one-segment name (a spend cid) refuses a slash and every dot spelling; CONTROL: a plain name stands", () => {
    for (const make of [(cid: string) => handStoreLeiReturnedTitle(cid, 1)]) {
      for (const bad of ["a/b", "..", "%2e%2e", "a%2Fb", "%2F"]) expect(() => make(bad), `${make.name} ${bad}`).toThrow(HandStoreRefused);
      expect(make("lane-a").startsWith(HAND_STORE_URI_PREFIX)).toBe(true);
    }
  });
});
