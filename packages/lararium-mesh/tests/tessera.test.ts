/**
 * tessera — the two halves of one rite across a restart (road L45d). A rite begins by returning its lei, and the vessel rests
 * the GUEST half (`rite-begun`) before it goes down; the vessel that stands after rests the HOST half (`rite-landed`), naming
 * the begun half. CONFERRE matches the halves at each wake: a match reads `par`, and a half with no match reads red.
 *
 * Every red pairs with a CONTROL. Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { describe, expect, test } from "vitest";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "../src/ed25519-door.js";
import { abandonRite, beginRite, conferre, landRite, pendingBegins, riteReceipts, setDownLeiRefusal, tesseraOf } from "../src/hand-store-tessera.js";
import {
  checkReturn, claimReturn, putHandStoreAct, readHandStoreRecord, signHandStoreAct, handStoreActCid, handStoreLeiReturnedTitle, handStoreLeiUnstrungTitle, handStoreLeiRecordTitle, handStoreTesseraTitle,
  type HandStoreBodyParts, type HandStoreWikiPort,
} from "../src/hand-store-tiddlers.js";

const GROUP = "face-group", BRANCH = "main", HEAD = "a".repeat(40), HEAD2 = "b".repeat(40), TREE = "1".repeat(40);
const keyed = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });
const ONE_DEVICE = { accepts: () => true };

async function fixture() {
  const hand = await keyed(1), vessel = await keyed(2), outsider = await keyed(4);
  const trust = { hand: (k: string) => k === hand.key, vessel: (k: string) => k === vessel.key };
  const tiddlers = new Map<string, string>();
  const wiki: HandStoreWikiPort = { read: async (t) => tiddlers.get(t) ?? null, write: async (t, x) => { tiddlers.set(t, x); }, writeNew: async (t, x) => (tiddlers.has(t) ? false : (tiddlers.set(t, x), true)),
    list: async (prefix) => [...tiddlers.keys()].filter((t) => t.startsWith(prefix)) };
  /** A hand-signed lei at its own tiddler; hands back its cid. */
  const kui = async (rite: "push" | "kukulu", terms: Record<string, unknown>, after: string | null = null): Promise<string> => {
    const lei = await signHandStoreAct({ act: "lei", group: GROUP, rite, branch: BRANCH, after, ...terms } as unknown as HandStoreBodyParts, hand);
    await putHandStoreAct(wiki, handStoreLeiRecordTitle(rite, BRANCH, handStoreActCid(lei)), lei);
    return handStoreActCid(lei);
  };
  const begin = (head = HEAD, spender = vessel) => beginRite(wiki, { rite: "kukulu", branch: BRANCH, head, tree: TREE }, trust, GROUP, spender, ONE_DEVICE);
  const land = (tessera: string, head = HEAD, lander = vessel) => landRite(wiki, { tessera, head }, trust, GROUP, lander);
  const halves = () => [...tiddlers.keys()].filter((t) => t.includes("/tessera/"));
  return { hand, vessel, outsider, trust, wiki, tiddlers, kui, begin, land, halves };
}

describe("rite-refuses-without-lei", () => {
  test("RED: with no kukulu lei standing a rite begins nothing: no return, no half; a push lei at the same branch grants no kukulu; CONTROL: a kukulu lei alone begins the rite, no receipt standing", async () => {
    const f = await fixture();
    await expect(f.begin()).rejects.toMatchObject({ code: "lei-absent" });
    await f.kui("push", { reach: "wide", returns: 3 });
    await expect(f.begin()).rejects.toMatchObject({ code: "lei-absent" });
    expect(f.halves()).toEqual([]);
    const cid = await f.kui("kukulu", { reach: "wide", returns: 2 });
    const begun = await f.begin();
    expect(begun).toMatchObject({ lei: cid, n: 1, rite: "kukulu", tessera: tesseraOf({ lei: cid, n: 1 }) });
    expect(f.tiddlers.has(handStoreLeiReturnedTitle(cid, 1))).toBe(true);
  });

  test("RED: a lei pinned to another head, and a spender that holds no vessel role each begin nothing; CONTROL: no half rests after any of them", async () => {
    const f = await fixture();
    await f.kui("kukulu", { reach: "head", head: HEAD });
    await expect(f.begin(HEAD2)).rejects.toMatchObject({ code: "lei-head-mismatch" });
    await expect(f.begin(HEAD, f.outsider)).rejects.toMatchObject({ code: "hand-store-return-role" });
    expect(f.halves()).toEqual([]);
  });

  test("RED: the guest half rests as the vessel's signed record, naming the lei, its count, the head and the tree; a second rite on one wide lei takes its own tessera", async () => {
    const f = await fixture();
    const cid = await f.kui("kukulu", { reach: "wide", returns: 2 });
    const one = await f.begin(), two = await f.begin(HEAD2);
    expect(one.tessera).not.toBe(two.tessera);
    const guest = await readHandStoreRecord(f.wiki, handStoreTesseraTitle(one.tessera, "guest"), f.trust, GROUP);
    expect(guest).toMatchObject({ ok: true, cid: one.begun, act: { signer: f.vessel.key, body: { act: "rite-begun", rite: "kukulu", branch: BRANCH, head: HEAD, tree: TREE, lei: cid, n: 1, tessera: one.tessera } } });
    await expect(f.begin()).rejects.toMatchObject({ code: "lei-returns-spent" });
  });
});

describe("rite-landed-names-begun", () => {
  test("RED: the host half names the begun half by its cid and rests as the vessel's record; a landing with no begun half and a lander that holds no vessel role refuse; a second matching landing returns the original receipt; CONTROL: conferre reads the pair par", async () => {
    const f = await fixture();
    await f.kui("kukulu", { reach: "wide", returns: 2 });
    await expect(f.land("9".repeat(64))).rejects.toMatchObject({ code: "rite-begun-absent" });
    const begun = await f.begin();
    await expect(f.land(begun.tessera, HEAD, f.outsider)).rejects.toMatchObject({ code: "rite-land-role" });
    expect(f.tiddlers.has(handStoreTesseraTitle(begun.tessera, "host"))).toBe(false);
    const landed = await f.land(begun.tessera);
    expect(landed).toMatchObject({ tessera: begun.tessera, rite: "kukulu", begun: begun.begun, par: true });
    const host = await readHandStoreRecord(f.wiki, handStoreTesseraTitle(begun.tessera, "host"), f.trust, GROUP);
    expect(host).toMatchObject({ ok: true, cid: landed.landed, act: { signer: f.vessel.key, body: { act: "rite-landed", rite: "kukulu", tessera: begun.tessera, begun: begun.begun, head: HEAD } } });
    expect(await f.land(begun.tessera)).toEqual(landed);
    await expect(f.land(begun.tessera, HEAD2)).rejects.toMatchObject({ code: "rite-land-differs" });
    expect(await conferre(f.wiki, f.trust, GROUP)).toEqual({ par: [{ tessera: begun.tessera, rite: "kukulu", begun: begun.begun, landed: landed.landed, branch: BRANCH, head: HEAD, par: true }], red: [], abandoned: [] });
  });
});

describe("wake-reads-unmatched-half-red", () => {
  test("RED: a begun half with no landed half reads red at conferre, and so does a vessel that stood at another head; CONTROL: the matched pair beside them reads par, and the receipts name every half", async () => {
    const f = await fixture();
    await f.kui("kukulu", { reach: "wide", returns: 3 });
    const matched = await f.begin(), other = await f.begin(), open = await f.begin();
    const landed = await f.land(matched.tessera);
    // A landing at another head refuses (rite-land-differs); a host half resting off par reads red.
    await expect(f.land(other.tessera, HEAD2)).rejects.toMatchObject({ code: "rite-land-differs" });
    const off = await signHandStoreAct({ act: "rite-landed", group: GROUP, rite: "kukulu", tessera: other.tessera, begun: other.begun, head: HEAD2 }, f.vessel);
    await putHandStoreAct(f.wiki, handStoreTesseraTitle(other.tessera, "host"), off);
    const drifted = { landed: handStoreActCid(off) };
    const read = await conferre(f.wiki, f.trust, GROUP);
    expect(read.par).toEqual([{ tessera: matched.tessera, rite: "kukulu", begun: matched.begun, landed: landed.landed, branch: BRANCH, head: HEAD, par: true }]);
    expect([...read.red].sort((a, b) => String(a.red).localeCompare(String(b.red)))).toEqual([
      { tessera: other.tessera, rite: "kukulu", begun: other.begun, landed: drifted.landed, branch: BRANCH, head: HEAD, par: false, red: "head-differs" },
      { tessera: open.tessera, rite: "kukulu", begun: open.begun, landed: null, branch: BRANCH, head: HEAD, par: false, red: "landed-absent" },
    ]);
    const receipts = await riteReceipts(f.wiki, f.trust, GROUP);
    expect(receipts).toHaveLength(5);
    expect(receipts.filter((r) => r.act === "rite-begun").map((r) => r.tessera).sort()).toEqual([matched.tessera, other.tessera, open.tessera].sort());
    expect(receipts.filter((r) => r.act === "rite-landed").every((r) => r.rite === "kukulu")).toBe(true);
  });

  test("RED: an open begun half reads red naming the branch and head it began at, so the seat that owes its landing finds it; CONTROL: a lone host half with no guest names neither", async () => {
    const f = await fixture();
    await f.kui("kukulu", { reach: "wide", returns: 2 });
    const open = await f.begin(HEAD2);
    const lone = "7".repeat(64);
    await putHandStoreAct(f.wiki, handStoreTesseraTitle(lone, "host"), await signHandStoreAct({ act: "rite-landed", group: GROUP, rite: "kukulu", tessera: lone, begun: "8".repeat(64), head: HEAD }, f.vessel));
    const read = await conferre(f.wiki, f.trust, GROUP);
    expect(read.red.find((r) => r.tessera === open.tessera)).toMatchObject({ red: "landed-absent", branch: BRANCH, head: HEAD2 });
    const alone = read.red.find((r) => r.tessera === lone);
    expect(alone?.red).toBe("begun-absent");
    expect("head" in (alone ?? {}) || "branch" in (alone ?? {})).toBe(false);
  });

  test("RED: a host half no vessel signed, one that names another begun half, and one with no guest half each read red by name; none reads par", async () => {
    const f = await fixture();
    await f.kui("kukulu", { reach: "wide", returns: 3 });
    const forged = await f.begin(), crossed = await f.begin(), lone = "7".repeat(64);
    f.tiddlers.set(handStoreTesseraTitle(forged.tessera, "host"), "not a record");
    const wrong = await signHandStoreAct({ act: "rite-landed", group: GROUP, rite: "kukulu", tessera: crossed.tessera, begun: forged.begun, head: HEAD }, f.vessel);
    await putHandStoreAct(f.wiki, handStoreTesseraTitle(crossed.tessera, "host"), wrong);
    await putHandStoreAct(f.wiki, handStoreTesseraTitle(lone, "host"), await signHandStoreAct({ act: "rite-landed", group: GROUP, rite: "kukulu", tessera: lone, begun: "8".repeat(64), head: HEAD }, f.vessel));
    const read = await conferre(f.wiki, f.trust, GROUP);
    expect(read.par).toEqual([]);
    expect(Object.fromEntries(read.red.map((r) => [r.tessera, r.red]))).toEqual({ [forged.tessera]: "landed-refused", [crossed.tessera]: "landed-names-another", [lone]: "begun-absent" });
  });
});

/**
 * KŪKULU SURVIVES A CTRL+C (gate 2, the second read): a begin binds the image it raises, so a landing over another image never
 * reads par; a return claimed and never rested as a guest half is reused by the next begin at the same head and tree, never a
 * second return; and a pending half reads by its raw tiddlers (a shut or rehived face's too).
 */
describe("kukulu-binds-its-image-and-spends-once", () => {
  const D1 = "sha256:" + "d1".repeat(32), D2 = "sha256:" + "d2".repeat(32);

  test("RED: a begin names its image in the guest half; a landing over another image at the same head reads off par and conferre reads it red `image-differs`; CONTROL: the same image reads par", async () => {
    const f = await fixture();
    await f.kui("kukulu", { reach: "wide", returns: 3 });
    const one = await beginRite(f.wiki, { rite: "kukulu", branch: BRANCH, head: HEAD, tree: TREE, image: D1 }, f.trust, GROUP, f.vessel, ONE_DEVICE);
    const guest = await readHandStoreRecord(f.wiki, handStoreTesseraTitle(one.tessera, "guest"), f.trust, GROUP);
    expect(guest).toMatchObject({ ok: true, act: { body: { image: D1 } } });
    await expect(landRite(f.wiki, { tessera: one.tessera, head: HEAD, image: D2 }, f.trust, GROUP, f.vessel)).rejects.toMatchObject({ code: "rite-land-differs" });
    const off = await signHandStoreAct({ act: "rite-landed", group: GROUP, rite: "kukulu", tessera: one.tessera, begun: one.begun, head: HEAD, image: D2 }, f.vessel);
    await putHandStoreAct(f.wiki, handStoreTesseraTitle(one.tessera, "host"), off);
    expect((await conferre(f.wiki, f.trust, GROUP)).red).toEqual([expect.objectContaining({ tessera: one.tessera, red: "image-differs", image: D1 })]);
    const two = await beginRite(f.wiki, { rite: "kukulu", branch: BRANCH, head: HEAD, tree: TREE, image: D1 }, f.trust, GROUP, f.vessel, ONE_DEVICE);
    expect((await landRite(f.wiki, { tessera: two.tessera, head: HEAD, image: D1 }, f.trust, GROUP, f.vessel)).par).toBe(true);
  });

  test("RED: a return claimed and never rested as a guest half (a crash between) is reused by the next begin at the same head and tree, so no second return spends; CONTROL: an orphan return at another head stays spent and the begin claims the next", async () => {
    const f = await fixture();
    const cid = await f.kui("kukulu", { reach: "wide", returns: 3 });
    const at = { rite: "kukulu" as const, branch: BRANCH, head: HEAD, tree: TREE };
    await claimReturn(f.wiki, await checkReturn(f.wiki, at, f.trust, GROUP, f.vessel, ONE_DEVICE));
    const begun = await f.begin();
    expect([begun.n, begun.tessera]).toEqual([1, tesseraOf({ lei: cid, n: 1 })]);
    expect(f.tiddlers.has(handStoreLeiReturnedTitle(cid, 2))).toBe(false);
    await claimReturn(f.wiki, await checkReturn(f.wiki, { ...at, head: HEAD2 }, f.trust, GROUP, f.vessel, ONE_DEVICE));
    expect((await f.begin()).n).toBe(3);
  });

  test("RED: a pending half reads by its raw tiddlers, even where its face's trust no longer verifies it (a shut or rehived face); CONTROL: a landed half is never pending, and another line reads none", async () => {
    const f = await fixture();
    await f.kui("kukulu", { reach: "wide", returns: 3 });
    const open = await beginRite(f.wiki, { rite: "kukulu", branch: BRANCH, head: HEAD, tree: TREE, image: D1 }, f.trust, GROUP, f.vessel, ONE_DEVICE);
    const done = await f.begin(HEAD2);
    await f.land(done.tessera, HEAD2);
    const pending = await pendingBegins(f.wiki, "kukulu", BRANCH);
    expect(pending).toEqual([{ tessera: open.tessera, group: GROUP, branch: BRANCH, head: HEAD, image: D1, lei: open.lei, n: open.n, begun: open.begun }]);
    // A rehived face's trust verifies nothing of the old half, and the raw read still names it.
    const rehived = { hand: () => false, vessel: () => false };
    expect((await conferre(f.wiki, rehived, "face-group-rehived")).red.filter((r) => r.red === "landed-absent")).toEqual([]);
    expect(await pendingBegins(f.wiki, "kukulu", "other")).toEqual([]);
    await f.land(open.tessera);
    expect(await pendingBegins(f.wiki, "kukulu", BRANCH)).toEqual([]);
  });
});

/**
 * THE THIRD READ (gate 2): the orphan return is found before the lei's count refuses, so a crash after the LAST claim still
 * reuses it; and the claim names the image it paid for, so a retry over another image never takes it.
 */
describe("kukulu-reuses-its-own-return", () => {
  const D1 = "sha256:" + "d1".repeat(32), D2 = "sha256:" + "d2".repeat(32);

  test("RED: a crash after the LAST claim (zero spare returns) still reuses that return for a begin over the same image; the claim names its image; CONTROL: a begin over another image takes no other image's orphan and the spent lei refuses", async () => {
    const f = await fixture();
    const cid = await f.kui("kukulu", { reach: "wide", returns: 1 });
    const at = { rite: "kukulu" as const, branch: BRANCH, head: HEAD, tree: TREE, image: D1 };
    await claimReturn(f.wiki, await checkReturn(f.wiki, at, f.trust, GROUP, f.vessel, ONE_DEVICE));
    expect(JSON.parse(f.tiddlers.get(handStoreLeiReturnedTitle(cid, 1))!)).toMatchObject({ body: { act: "lei-returned", image: D1 } });
    await expect(beginRite(f.wiki, { ...at, image: D2 }, f.trust, GROUP, f.vessel, ONE_DEVICE)).rejects.toMatchObject({ code: "lei-returns-spent" });
    const begun = await beginRite(f.wiki, at, f.trust, GROUP, f.vessel, ONE_DEVICE);
    expect([begun.n, begun.tessera]).toEqual([1, tesseraOf({ lei: cid, n: 1 })]);
    await expect(beginRite(f.wiki, at, f.trust, GROUP, f.vessel, ONE_DEVICE)).rejects.toMatchObject({ code: "lei-returns-spent" });
  });

});

/**
 * THE LANDING READS THE BEGUN HALF (operator ruling 2026-11-25): the host half names the head and image the verified guest half
 * names, never the caller's; a caller that names another refuses, so no seat lands a wrong head first and blocks the true landing.
 */
describe("RED rite-land-reads-the-begun-half", () => {
  const D1 = "sha256:" + "d1".repeat(32), D2 = "sha256:" + "d2".repeat(32);
  test("RED a landing whose args name another head or image refuses rite-land-differs and rests no host half; CONTROL: a landing naming no head lands at the begun head and image, par", async () => {
    const f = await fixture();
    await f.kui("kukulu", { reach: "wide", returns: 2 });
    const one = await beginRite(f.wiki, { rite: "kukulu", branch: BRANCH, head: HEAD, tree: TREE, image: D1 }, f.trust, GROUP, f.vessel, ONE_DEVICE);
    await expect(landRite(f.wiki, { tessera: one.tessera, head: HEAD2, image: D1 }, f.trust, GROUP, f.vessel)).rejects.toMatchObject({ code: "rite-land-differs", message: expect.stringMatching(/lares rite land tessera=/) });
    await expect(landRite(f.wiki, { tessera: one.tessera, head: HEAD, image: D2 }, f.trust, GROUP, f.vessel)).rejects.toMatchObject({ code: "rite-land-differs" });
    expect(f.tiddlers.has(handStoreTesseraTitle(one.tessera, "host"))).toBe(false);
    const landed = await landRite(f.wiki, { tessera: one.tessera }, f.trust, GROUP, f.vessel);
    expect(landed.par).toBe(true);
    const host = await readHandStoreRecord(f.wiki, handStoreTesseraTitle(one.tessera, "host"), f.trust, GROUP);
    expect(host).toMatchObject({ ok: true, act: { body: { head: HEAD, image: D1 } } });
    expect((await conferre(f.wiki, f.trust, GROUP)).red).toEqual([]);
  });
});

/**
 * A BEGUN RITE SETS DOWN (the abandon verb, the kāpae shape; the lei carries it, rulings/the-lei-sets-down-a-begun-half): a stale
 * begun half (a tag-moved one) clears honestly by the abandon, never by a landing that records par over an image the vessel never
 * ran. The mark rests beside the half (a tombstone, never a delete), spends no return, writes no host half, and frees
 * the line for a fresh begin. Conferre and the receipts read it `abandoned`, never red `landed-absent`, never par.
 */
describe("a-begun-rite-sets-down", () => {
  const D1 = "sha256:" + "d1".repeat(32);

  test("RED: the hand sets down a stale half: the mark rests beside it naming the guest cid and the hand, no return spends, no host half rests, a landing after refuses `rite-abandoned`; CONTROL: conferre and the receipts read it abandoned, the debt passes it, and a fresh begin proceeds", async () => {
    const f = await fixture();
    const cid = await f.kui("kukulu", { reach: "wide", returns: 3 });
    const stale = await beginRite(f.wiki, { rite: "kukulu", branch: BRANCH, head: HEAD, tree: TREE, image: D1 }, f.trust, GROUP, f.vessel, ONE_DEVICE);
    const returned = () => [...f.tiddlers.keys()].filter((t) => t.includes("lei-returned")).length;
    const spent = returned();
    const down = await abandonRite(f.wiki, { tessera: stale.tessera }, f.trust, GROUP, f.vessel);
    expect(down).toMatchObject({ tessera: stale.tessera, rite: "kukulu", begun: stale.begun, by: "hand" });
    const mark = await readHandStoreRecord(f.wiki, handStoreTesseraTitle(stale.tessera, "abandoned"), f.trust, GROUP);
    expect(mark).toMatchObject({ ok: true, cid: down.abandoned, act: { signer: f.vessel.key, body: { act: "rite-abandoned", rite: "kukulu", branch: BRANCH, tessera: stale.tessera, begun: stale.begun, by: "hand" } } });
    // THE TOMBSTONE KEEPS THE HALF: the guest half still rests, and nothing spent.
    expect(f.tiddlers.has(handStoreTesseraTitle(stale.tessera, "guest"))).toBe(true);
    expect(f.tiddlers.has(handStoreTesseraTitle(stale.tessera, "host"))).toBe(false);
    expect(returned()).toBe(spent);
    // NO PAR RECORDS OVER IT: the hand cure finds the half set down.
    await expect(landRite(f.wiki, { tessera: stale.tessera, head: HEAD, image: D1 }, f.trust, GROUP, f.vessel)).rejects.toMatchObject({ code: "rite-abandoned" });
    expect(f.tiddlers.has(handStoreTesseraTitle(stale.tessera, "host"))).toBe(false);
    const read = await conferre(f.wiki, f.trust, GROUP);
    expect(read).toEqual({ par: [], red: [], abandoned: [{ tessera: stale.tessera, rite: "kukulu", begun: stale.begun, landed: null, abandoned: down.abandoned, branch: BRANCH, head: HEAD, image: D1, par: false }] });
    expect((await riteReceipts(f.wiki, f.trust, GROUP)).map((r) => r.act).sort()).toEqual(["rite-abandoned", "rite-begun"]);
    expect(await pendingBegins(f.wiki, "kukulu", BRANCH)).toEqual([]);
    // THE FACE BEGINS FRESH: a new begin takes the next return and lands par.
    const fresh = await f.begin();
    expect([fresh.lei, fresh.n]).toEqual([cid, 2]);
    expect((await f.land(fresh.tessera)).par).toBe(true);
  });

  test("RED: an abandon over no begun half, over a landed half, a second abandon, and one a non-vessel key signs each refuse by name and rest no mark; CONTROL: a mark another key signed, or one over another guest, ends no debt", async () => {
    const f = await fixture();
    await f.kui("kukulu", { reach: "wide", returns: 3 });
    await expect(abandonRite(f.wiki, { tessera: "9".repeat(64) }, f.trust, GROUP, f.vessel)).rejects.toMatchObject({ code: "rite-begun-absent" });
    const landed = await f.begin(), open = await f.begin(HEAD2), other = await f.begin(HEAD2);
    await f.land(landed.tessera);
    await expect(abandonRite(f.wiki, { tessera: landed.tessera }, f.trust, GROUP, f.vessel)).rejects.toMatchObject({ code: "rite-already-landed" });
    await expect(abandonRite(f.wiki, { tessera: open.tessera }, f.trust, GROUP, f.outsider)).rejects.toMatchObject({ code: "rite-abandon-role" });
    expect(f.tiddlers.has(handStoreTesseraTitle(landed.tessera, "abandoned")) || f.tiddlers.has(handStoreTesseraTitle(open.tessera, "abandoned"))).toBe(false);
    // A FORGED MARK ends nothing: the outsider's, and the vessel's mark over another guest.
    f.tiddlers.set(handStoreTesseraTitle(open.tessera, "abandoned"), JSON.stringify(await signHandStoreAct({ act: "rite-abandoned", group: GROUP, rite: "kukulu", branch: BRANCH, tessera: open.tessera, begun: open.begun, by: "hand" }, f.outsider)));
    f.tiddlers.set(handStoreTesseraTitle(other.tessera, "abandoned"), JSON.stringify(await signHandStoreAct({ act: "rite-abandoned", group: GROUP, rite: "kukulu", branch: BRANCH, tessera: other.tessera, begun: open.begun, by: "hand" }, f.vessel)));
    expect((await pendingBegins(f.wiki, "kukulu", BRANCH)).map((p) => p.tessera).sort()).toEqual([open.tessera, other.tessera].sort());
    const read = await conferre(f.wiki, f.trust, GROUP);
    expect(read.abandoned).toEqual([]);
    expect(read.red.filter((r) => r.red === "landed-absent").map((r) => r.tessera).sort()).toEqual([open.tessera, other.tessera].sort());
    // THE HAND'S TRUE MARK takes the slot a forged one holds; a second abandon refuses.
    await abandonRite(f.wiki, { tessera: open.tessera }, f.trust, GROUP, f.vessel);
    await expect(abandonRite(f.wiki, { tessera: open.tessera }, f.trust, GROUP, f.vessel)).rejects.toMatchObject({ code: "rite-already-abandoned" });
    expect((await pendingBegins(f.wiki, "kukulu", BRANCH)).map((p) => p.tessera)).toEqual([other.tessera]);
  });

  // From the #571 cold read (abandon-follow-ups d, c).
  test("RED (d): a forged abandoned mark stops no landing: an outsider's mark, or the vessel's over another guest, and landRite still rests the host half at par", async () => {
    const f = await fixture();
    await f.kui("kukulu", { reach: "wide", returns: 3 });
    const a = await f.begin(), b = await f.begin(HEAD2);
    f.tiddlers.set(handStoreTesseraTitle(a.tessera, "abandoned"), JSON.stringify(await signHandStoreAct({ act: "rite-abandoned", group: GROUP, rite: "kukulu", branch: BRANCH, tessera: a.tessera, begun: a.begun, by: "hand" }, f.outsider)));
    f.tiddlers.set(handStoreTesseraTitle(b.tessera, "abandoned"), JSON.stringify(await signHandStoreAct({ act: "rite-abandoned", group: GROUP, rite: "kukulu", branch: BRANCH, tessera: b.tessera, begun: a.begun, by: "hand" }, f.vessel)));
    expect(await f.land(a.tessera)).toMatchObject({ tessera: a.tessera, par: true });
    expect(await f.land(b.tessera, HEAD2)).toMatchObject({ tessera: b.tessera, par: true });
    expect((await conferre(f.wiki, f.trust, GROUP)).par.map((r) => r.tessera).sort()).toEqual([a.tessera, b.tessera].sort());
  });

  test("RED (c): a host tiddler that verifies as no landing refuses the abandon by its own reading, never as already landed; CONTROL: a true landing still refuses rite-already-landed", async () => {
    const f = await fixture();
    await f.kui("kukulu", { reach: "wide", returns: 3 });
    const forged = await f.begin(), landed = await f.begin(HEAD2);
    f.tiddlers.set(handStoreTesseraTitle(forged.tessera, "host"), "not a record");
    await expect(abandonRite(f.wiki, { tessera: forged.tessera }, f.trust, GROUP, f.vessel)).rejects.toMatchObject({ code: "rite-host-refused", message: expect.stringMatching(/verifies as no landing \(shape\)[\s\S]*landed-refused/) });
    expect(f.tiddlers.has(handStoreTesseraTitle(forged.tessera, "abandoned"))).toBe(false);
    await f.land(landed.tessera, HEAD2);
    await expect(abandonRite(f.wiki, { tessera: landed.tessera }, f.trust, GROUP, f.vessel)).rejects.toMatchObject({ code: "rite-already-landed" });
  });

  // rite.abandons.by-the-lei (rulings/the-lei-sets-down-a-begun-half): the set-down rides the lei, as the begin and the landing do.
  test("RED: the set-down rides the lei of the half's own rite on its line: a spent head lei still admits it (the begin spent the return, the set-down spends none); an unstrung or absent lei refuses `lei-<reading>` naming `lares lei kui rite=kukulu` on the half's branch; CONTROL: a tessera with no begun half passes to abandonRite's own refusal", async () => {
    const f = await fixture();
    const cid = await f.kui("kukulu", { reach: "head", head: HEAD });
    const half = await f.begin();
    await expect(f.begin()).rejects.toMatchObject({ code: "lei-returned" });
    expect(await setDownLeiRefusal(f.wiki, { tessera: half.tessera }, f.trust, GROUP, ONE_DEVICE)).toBeNull();
    expect(await setDownLeiRefusal(f.wiki, { tessera: "9".repeat(64) }, f.trust, GROUP, ONE_DEVICE)).toBeNull();
    f.tiddlers.set(handStoreLeiUnstrungTitle(cid), "unstrung");
    const unstrung = await setDownLeiRefusal(f.wiki, { tessera: half.tessera }, f.trust, GROUP, ONE_DEVICE);
    expect(unstrung).toMatchObject({ code: "lei-unstrung", message: expect.stringContaining(`lares lei kui rite=kukulu branch=${BRANCH} returns=<n> all=true`) });
    f.tiddlers.delete(handStoreLeiRecordTitle("kukulu", BRANCH, cid));
    expect(await setDownLeiRefusal(f.wiki, { tessera: half.tessera }, f.trust, GROUP, ONE_DEVICE)).toMatchObject({ code: "lei-absent", message: expect.stringMatching(/no kukulu lei stands on "main" \(absent\)[\s\S]*lares lei kui rite=kukulu/) });
    // A FRESH LEI on the line admits the set-down again, and the mark rests.
    await f.kui("kukulu", { reach: "wide", returns: 2 });
    expect(await setDownLeiRefusal(f.wiki, { tessera: half.tessera }, f.trust, GROUP, ONE_DEVICE)).toBeNull();
    expect(await abandonRite(f.wiki, { tessera: half.tessera }, f.trust, GROUP, f.vessel)).toMatchObject({ tessera: half.tessera });
  });

  // kukulu-supersedes-a-stale-begin: a kūkulu over a newer head sets down a begun half whose landing never started, with no hand.
  test("RED: a kūkulu supersedes a stale half: the mark names `by: kukulu` and the head that supersedes it, verifies as the vessel's, the debt passes it, conferre reads it abandoned, and a landing after refuses `rite-abandoned`; CONTROL: a landed half still refuses `rite-already-landed`, and a kukulu mark naming no head reads as no record", async () => {
    const f = await fixture();
    await f.kui("kukulu", { reach: "wide", returns: 3 });
    const stale = await f.begin(), landed = await f.begin(HEAD2);
    await f.land(landed.tessera, HEAD2);
    const down = await abandonRite(f.wiki, { tessera: stale.tessera }, f.trust, GROUP, f.vessel, { kukulu: HEAD2 });
    expect(down).toMatchObject({ tessera: stale.tessera, begun: stale.begun, by: "kukulu", supersededBy: HEAD2 });
    const mark = await readHandStoreRecord(f.wiki, handStoreTesseraTitle(stale.tessera, "abandoned"), f.trust, GROUP);
    expect(mark).toMatchObject({ ok: true, cid: down.abandoned, act: { body: { act: "rite-abandoned", tessera: stale.tessera, begun: stale.begun, by: "kukulu", supersededBy: HEAD2 } } });
    expect(await pendingBegins(f.wiki, "kukulu", BRANCH)).toEqual([]);
    expect((await conferre(f.wiki, f.trust, GROUP)).abandoned.map((r) => r.tessera)).toEqual([stale.tessera]);
    await expect(f.land(stale.tessera)).rejects.toMatchObject({ code: "rite-abandoned" });
    await expect(abandonRite(f.wiki, { tessera: landed.tessera }, f.trust, GROUP, f.vessel, { kukulu: HEAD })).rejects.toMatchObject({ code: "rite-already-landed" });
    const bare = { act: "rite-abandoned", group: GROUP, rite: "kukulu", branch: BRANCH, tessera: stale.tessera, begun: stale.begun };
    await expect(signHandStoreAct({ ...bare, by: "kukulu" } as unknown as HandStoreBodyParts, f.vessel)).rejects.toMatchObject({ code: "hand-store-shape" });
    await expect(signHandStoreAct({ ...bare, by: "hand", supersededBy: HEAD2 } as unknown as HandStoreBodyParts, f.vessel)).rejects.toMatchObject({ code: "hand-store-shape" });
  });
});
