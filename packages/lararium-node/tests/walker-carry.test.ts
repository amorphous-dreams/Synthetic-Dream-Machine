/**
 * walker-carry.test.ts — the walker's carriage end to end over the session verbs: the walker seals, the hearth
 * carries, the walker's own receipt opens, and the walker's PROVEN LEAF reaches its carriage again from a fresh
 * lineage — no key is ever handed out.
 *
 * Proven, the walk client (mesh) against the hearth's carriage service (node) over an in-memory session:
 *   · a carried document comes back and opens under the walker's receipt; the bytes the hearth served are not it,
 *     and no answer names the record;
 *   · RED: after the grant lapsed past two rolls and the walker walked back in on a fresh lineage under the SAME
 *     leaf, its carriage answers by proof; CONTROL: another leaf's grant, holding the receipt, reaches nothing
 *     (its own record serves none, and the answer names no other);
 *   · walking back in on a new invite keeps the receipts;
 *   · a hearth's notice marks the record at risk.
 */
import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { rmSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  carryDocument,
  fetchDocument,
  fetchAnswer,
  openCarried,
  watchCarryNotice,
  walkCarryDocumentKey,
  HOSTING_NOTICE_SESSION_KIND,
} from "@lararium/mesh/walk-carry";
import { takeInvite, type WalkRecord, type WalkStore } from "@lararium/mesh/walk-client";
import { issueGrant, encodeInvite, mintHostToken, walkCarrySecret, type HostingGrant } from "@lararium/mesh/hosting";
import { utf8Bytes, hex, sha256HexBytesSync, base64UrlEncode, base64UrlDecode } from "@lararium/mesh/crypto";
import { verifyCiphertextCid } from "@lararium/mesh/ciphertext-cas";
import { type LarSessionMsg } from "@lararium/mesh/leaf-presentation";
import { serveHostingCarry } from "../src/hosting-carry.js";
import { rollHosting, readHostingState, liveEpochs } from "../src/hosting-store.js";
import { hostingDirPath, hostingRecordDir } from "../src/hosting-face.js";
import { readCustodyRecord } from "../src/custody-seat.js";
import { seatHostingCustody, FIXTURE_PASSPHRASE, type SeatedScratchCustody } from "./custody-seat-fixture.js";

const AID = "nexus-" + "a".repeat(64);
const HEARTH = new Uint8Array(32).fill(71);
const GATE = "ee".repeat(32);
// A REAL verifying key (RFC 8032 §7.1): a grant names only a walker leaf the Ed25519 door accepts.
const LEAF = { verifyingKey: "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a", seed: new Uint8Array(32).fill(72) };
const OTHER_LEAF = { verifyingKey: "3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c", seed: new Uint8Array(32).fill(73) };
// The hearth's hosting records rest in its founded face under this scratch custody.
let custody: SeatedScratchCustody;
beforeEach(async () => { custody = await seatHostingCustody("walker-carry"); });
afterEach(async () => { await custody.drop(); });

function memoryStore(): WalkStore & { map: Map<string, WalkRecord> } {
  const map = new Map<string, WalkRecord>();
  return {
    map,
    async read(g) { return map.get(g) ?? null; },
    // Reads, decides and writes with no await between: this store's own lock.
    async update(g, decide) { const next = decide(map.get(g) ?? null); if (next) map.set(g, structuredClone(next)); return next; },
  };
}

/** One walker socket at the hearth's carriage service, standing on `grant()`. */
function wire(grant: () => HostingGrant) {
  const socket = {} as never;
  const gateListeners: Array<(s: never, m: LarSessionMsg) => void> = [];
  const walkerListeners: Array<(m: LarSessionMsg) => void> = [];
  const served: LarSessionMsg[] = [];
  serveHostingCarry({
    onSession: (l) => { gateListeners.push(l as never); return () => {}; },
    sendSession: (_s, kind, body) => { const m = { type: "lar:session" as const, kind, body }; served.push(m); for (const l of walkerListeners) l(m); return true; },
    getClassForSocket: () => "walker",
    getGrantForSocket: () => grant(),
  }, { leafSeedFor: async () => HEARTH });
  const transport = {
    onSession: (l: (m: LarSessionMsg) => void) => { walkerListeners.push(l); return () => { walkerListeners.splice(walkerListeners.indexOf(l), 1); }; },
    sendSession: (kind: string, body: unknown) => { for (const l of gateListeners) l(socket, { type: "lar:session", kind, body }); return true; },
    // This in-memory channel never closes; each hold ends on the hearth's own answer.
    onClose: (_l: () => void) => () => {},
  };
  return { transport, served, push: (m: LarSessionMsg) => { for (const l of walkerListeners) l(m); } };
}

async function grantAtCurrent(lineage: string, leaf: string = LEAF.verifyingKey): Promise<HostingGrant> {
  const live = liveEpochs((await readHostingState(AID))!, HEARTH)!;
  return issueGrant(live.current, { leaf, lineage, survived: 0, from: "host" });
}

describe("the walker's carriage over the session verbs", () => {
  test("a carried document comes back under the walker's receipt; the hearth served only ciphertext and named no record", async () => {
    await rollHosting({ nexusAid: AID, leafSeed: HEARTH });
    const grant = await grantAtCurrent("1".repeat(64));
    const store = memoryStore();
    await store.update(GATE, () => ({ nexusAid: AID, grant }));
    const { transport, served } = wire(() => grant);
    const plaintext = utf8Bytes("field notes the hearth carries and cannot read");
    const carried = await carryDocument({ transport, store, gatePubKey: GATE, leaf: LEAF, plaintext });
    expect(carried).toMatchObject({ held: true });
    const back = await fetchDocument({ transport, store, gatePubKey: GATE, cid: carried!.cid });
    expect(back && hex(back)).toBe(hex(plaintext));
    expect(JSON.stringify(served)).not.toContain("field notes");
    // No answer hands out a record key: the carried answer names the document and its outcome alone.
    const answer = served.find((m) => m.kind === "hosting/carried")!;
    expect(Object.keys(answer.body as object).sort()).toEqual(["cid", "held"]);
  });

  test("RED: the same leaf on a fresh lineage reaches its carriage by proof; CONTROL: another leaf holding the receipt reaches nothing", async () => {
    await rollHosting({ nexusAid: AID, leafSeed: HEARTH });
    let grant = await grantAtCurrent("1".repeat(64));
    const store = memoryStore();
    await store.update(GATE, () => ({ nexusAid: AID, grant }));
    const { transport } = wire(() => grant);
    const plaintext = utf8Bytes("kept across a lapse");
    const carried = await carryDocument({ transport, store, gatePubKey: GATE, leaf: LEAF, plaintext });
    // The grant lapses past two rolls; the walker walks back in on a fresh invite — a new lineage, the same leaf.
    await rollHosting({ nexusAid: AID, leafSeed: HEARTH });
    await rollHosting({ nexusAid: AID, leafSeed: HEARTH });
    const invite = encodeInvite({ nexusAid: AID, gatePubKey: GATE, token: mintHostToken(liveEpochs((await readHostingState(AID))!, HEARTH)!.current) });
    await takeInvite(store, invite);
    grant = await grantAtCurrent("2".repeat(64));
    await store.update(GATE, (held) => ({ ...held!, grant }));
    const back = await fetchDocument({ transport, store, gatePubKey: GATE, cid: carried!.cid });
    expect(back && hex(back)).toBe(hex(plaintext));
    // CONTROL (the stolen-key probe): another leaf's grant, holding the victim's receipt, asks for the same
    // document — the hearth answers from the thief's own record, which serves none.
    const thiefStore = memoryStore();
    grant = await grantAtCurrent("3".repeat(64), OTHER_LEAF.verifyingKey);
    const lifted = (await store.read(GATE))!.carried!;
    await thiefStore.update(GATE, () => ({ nexusAid: AID, grant, carried: lifted }));
    expect(await fetchDocument({ transport, store: thiefStore, gatePubKey: GATE, cid: carried!.cid })).toBeNull();
  });

  test("RED: a hearth whose key stands locked answers `locked` to the walker's fetch, which ends the hold and seals nothing afresh; a late answer lands nowhere (lar:///waits.end-by-a-hand/walker-carry)", async () => {
    await rollHosting({ nexusAid: AID, leafSeed: HEARTH });
    const grant = await grantAtCurrent("1".repeat(64));
    const store = memoryStore();
    await store.update(GATE, () => ({ nexusAid: AID, grant }));
    const { transport, served, push } = wire(() => grant);
    const plaintext = utf8Bytes("carried, then the hearth locks");
    const carried = await carryDocument({ transport, store, gatePubKey: GATE, leaf: LEAF, plaintext });
    await custody.holder.lock();
    expect(await fetchAnswer({ transport, store, gatePubKey: GATE, cid: carried!.cid })).toBe("locked");
    expect(served.at(-1)?.body).toEqual({ cid: carried!.cid, unavailable: "locked" });
    // Locked never means missing: a carry of the same value seals no second value while the hearth stands locked.
    const receiptsBefore = JSON.stringify((await store.read(GATE))!.carried);
    expect(await carryDocument({ transport, store, gatePubKey: GATE, leaf: LEAF, plaintext })).toBeNull();
    expect(JSON.stringify((await store.read(GATE))!.carried)).toBe(receiptsBefore);
    // A late answer for the ended fetch lands nowhere: nothing waits on it.
    push({ type: "lar:session", kind: "hosting/fetched", body: { cid: carried!.cid, missing: true } });
    // CONTROL: the hearth unlocked serves the bytes again.
    await custody.holder.adopt(custody.treeKey);
    await custody.holder.unlockFaces([{ kind: "passphrase", passphrase: FIXTURE_PASSPHRASE }]);
    const back = await fetchDocument({ transport, store, gatePubKey: GATE, cid: carried!.cid });
    expect(back && hex(back)).toBe(hex(plaintext));
  });

  /**
   * Every carried value the hearth holds: its record's path, its file name, and the bytes the hearth's own fetch door
   * opens there (the walker's ciphertext; the record rests sealed again under the hearth's face key).
   */
  async function carriedFiles(): Promise<{ path: string; name: string; bytes: Uint8Array }[]> {
    const out: { path: string; name: string; bytes: Uint8Array }[] = [];
    const base = hostingDirPath(0, AID)!;
    const walk = async (d: string, rel: string, inBlobs: boolean): Promise<void> => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) await walk(p, `${rel}/${f}`, f === "blobs");
        else if (inBlobs) out.push({ path: p, name: f, bytes: (await readCustodyRecord("identity", `${rel}/${f}`))! });
      }
    };
    await walk(base, hostingRecordDir(0, AID), false);
    return out;
  }
  /** The hearth names a carried value's record by its address's hex, then its length. */
  const fileOf = (cid: string): string => cid.replace(/^blake3:/, "");
  async function walkerAtHearth() {
    await rollHosting({ nexusAid: AID, leafSeed: HEARTH });
    const grant = await grantAtCurrent("1".repeat(64));
    const store = memoryStore();
    await store.update(GATE, () => ({ nexusAid: AID, grant }));
    return { store, ...wire(() => grant) };
  }

  test("the receipt names the address, the document's digest and the walker's own key; the hearth sees none of the last two", async () => {
    const { store, transport: bare, served } = await walkerAtHearth();
    const sent: unknown[] = [];
    const transport = { onSession: bare.onSession, onClose: bare.onClose, sendSession: (kind: string, body: unknown) => { sent.push({ kind, body }); return bare.sendSession(kind, body); } };
    const plaintext = utf8Bytes("a page the walker wrote");
    const carried = await carryDocument({ transport, store, gatePubKey: GATE, leaf: LEAF, plaintext });
    const receipts = (await store.read(GATE))!.carried!;
    const ref = sha256HexBytesSync(plaintext);
    // The key belongs to this document alone: the walker's carry secret and the document's digest derive it.
    const documentKey = hex(walkCarryDocumentKey(LEAF.seed, AID, ref));
    expect(receipts).toEqual([{ cid: carried!.cid, ref, key: documentKey }]);
    expect(documentKey).not.toBe(hex(walkCarrySecret(LEAF.seed, AID)));
    expect(sent.length).toBeGreaterThan(0);                                   // the setup took: the carry crossed this transport
    const wire = JSON.stringify(sent) + JSON.stringify(served) + (await carriedFiles()).map((f) => hex(f.bytes)).join("");
    expect(wire).not.toContain(receipts[0]!.ref);
    expect(wire).not.toContain(receipts[0]!.key);
    expect((await carriedFiles()).length).toBe(1);                                    // the setup took: the hearth holds the value
  });

  test("ORDER: the receipt rests before the sealed value leaves", async () => {
    const { store, transport } = await walkerAtHearth();
    const seenAtSend: number[] = [];
    const watching = { onSession: transport.onSession, onClose: transport.onClose, sendSession: (kind: string, body: unknown) => { if (kind === "hosting/carry") seenAtSend.push(store.map.get(GATE)?.carried?.filter((r) => r.cid === (body as { cid: string }).cid).length ?? 0); return transport.sendSession(kind, body); } };
    await carryDocument({ transport: watching, store, gatePubKey: GATE, leaf: LEAF, plaintext: utf8Bytes("written down first") });
    expect(seenAtSend).toEqual([1]);
  });

  test("one exposed receipt opens one document: each carried document takes a key of its own", async () => {
    const { store, transport } = await walkerAtHearth();
    const first = await carryDocument({ transport, store, gatePubKey: GATE, leaf: LEAF, plaintext: utf8Bytes("the first page") });
    const second = await carryDocument({ transport, store, gatePubKey: GATE, leaf: LEAF, plaintext: utf8Bytes("the second page") });
    const [r1, r2] = (await store.read(GATE))!.carried!;
    expect(r1!.key).not.toBe(r2!.key);
    // A holder of the first receipt alone, handed the second document's address and bytes, opens nothing.
    const held = (await carriedFiles());
    const secondBytes = held.find((f) => f.name.startsWith(fileOf(second!.cid)))!.bytes;
    const thief = memoryStore();
    await thief.update(GATE, () => ({ nexusAid: AID, carried: [{ cid: second!.cid, ref: r2!.ref, key: r1!.key }] }));
    expect(await openCarried(thief, GATE, { cid: second!.cid, ciphertext: base64UrlEncode(secondBytes) })).toBeNull();
    // CONTROL: the second receipt opens it.
    expect(hex((await openCarried(store, GATE, { cid: second!.cid, ciphertext: base64UrlEncode(secondBytes) }))!)).toBe(hex(utf8Bytes("the second page")));
    expect(first!.cid).not.toBe(second!.cid);
  });

  test("carries that start together lose no receipt, and one document started twice deposits once", async () => {
    const { store, transport } = await walkerAtHearth();
    const pages = ["page one", "page two", "page three"].map((t) => utf8Bytes(t));
    const outcomes = await Promise.all(pages.map((plaintext) => carryDocument({ transport, store, gatePubKey: GATE, leaf: LEAF, plaintext })));
    expect(outcomes.every((o) => o !== null && "held" in o)).toBe(true);
    const receipts = (await store.read(GATE))!.carried!;
    expect(receipts.map((r) => r.cid).sort()).toEqual(outcomes.map((o) => o!.cid).sort());
    expect((await carriedFiles()).length).toBe(3);
    for (const [i, o] of outcomes.entries()) {
      const back = await fetchDocument({ transport, store, gatePubKey: GATE, cid: o!.cid });
      expect(back && hex(back)).toBe(hex(pages[i]!));
    }
    // The same document, started twice in one tick: one value at the hearth, one receipt, one address.
    const twin = utf8Bytes("handed over twice at once");
    const [a, b] = await Promise.all([0, 1].map(() => carryDocument({ transport, store, gatePubKey: GATE, leaf: LEAF, plaintext: twin })));
    expect(a!.cid).toBe(b!.cid);
    expect((await carriedFiles()).length).toBe(4);
    expect((await store.read(GATE))!.carried!.length).toBe(4);
  });

  test("a hearth that alters, swaps or cuts what it carries hands back nothing that opens", async () => {
    const { store, transport } = await walkerAtHearth();
    const first = await carryDocument({ transport, store, gatePubKey: GATE, leaf: LEAF, plaintext: utf8Bytes("pay the gardener forty") });
    const second = await carryDocument({ transport, store, gatePubKey: GATE, leaf: LEAF, plaintext: utf8Bytes("pay the gardener ninety") });
    const held = (await carriedFiles());
    expect(held.length).toBe(2);
    const bytesOf = (cid: string): Uint8Array => held.find((f) => f.name.startsWith(fileOf(cid)))!.bytes;
    const answer = (cid: string, bytes: Uint8Array) => ({ cid, ciphertext: base64UrlEncode(bytes) });
    // CONTROL: the true bytes under the true address open.
    expect(hex((await openCarried(store, GATE, answer(first!.cid, bytesOf(first!.cid))))!)).toBe(hex(utf8Bytes("pay the gardener forty")));
    expect(hex((await openCarried(store, GATE, answer(second!.cid, bytesOf(second!.cid))))!)).toBe(hex(utf8Bytes("pay the gardener ninety")));
    // Swapped: the hearth answers the first address with the second document's bytes.
    expect(hex(bytesOf(second!.cid))).not.toBe(hex(bytesOf(first!.cid)));
    expect(await openCarried(store, GATE, answer(first!.cid, bytesOf(second!.cid)))).toBeNull();
    // Altered: one stored byte moves.
    const altered = Uint8Array.from(bytesOf(first!.cid)); altered[altered.length - 1] = altered[altered.length - 1]! ^ 1;
    expect(hex(altered)).not.toBe(hex(bytesOf(first!.cid)));
    expect(await openCarried(store, GATE, answer(first!.cid, altered))).toBeNull();
    // Cut short.
    expect(await openCarried(store, GATE, answer(first!.cid, bytesOf(first!.cid).slice(0, 90)))).toBeNull();
    // An address the walker wrote no receipt for opens nothing, whatever bytes ride it.
    const foreign = bytesOf(second!.cid);
    const stranger = memoryStore();
    await stranger.update(GATE, () => ({ nexusAid: AID, carried: [] }));
    expect(verifyCiphertextCid(foreign, second!.cid)).toBe(true);
    expect(await openCarried(stranger, GATE, answer(second!.cid, foreign))).toBeNull();
    // A receipt whose digest names another document opens nothing: the sealed value binds its own document.
    const crossed = memoryStore();
    const receipts = (await store.read(GATE))!.carried!;
    await crossed.update(GATE, () => ({ nexusAid: AID, carried: [{ ...receipts[0]!, ref: receipts[1]!.ref }] }));
    expect(await openCarried(crossed, GATE, answer(first!.cid, bytesOf(first!.cid)))).toBeNull();
    // The stored file altered on the hearth's own disk: the fetch door answers nothing that opens.
    const victim = held.find((f) => f.name.startsWith(fileOf(first!.cid)))!;
    writeFileSync(victim.path, altered);
    expect(await fetchDocument({ transport, store, gatePubKey: GATE, cid: first!.cid })).toBeNull();
    expect(base64UrlDecode(base64UrlEncode(altered)).length).toBe(altered.length);
  });

  test("a document carried twice deposits once; a document the hearth lost seals afresh and its receipt moves", async () => {
    const { store, transport } = await walkerAtHearth();
    const plaintext = utf8Bytes("the same page, handed over twice");
    const first = await carryDocument({ transport, store, gatePubKey: GATE, leaf: LEAF, plaintext });
    const again = await carryDocument({ transport, store, gatePubKey: GATE, leaf: LEAF, plaintext });
    expect(again).toEqual({ cid: first!.cid, held: true });
    expect((await carriedFiles()).length).toBe(1);
    expect((await store.read(GATE))!.carried!.length).toBe(1);
    // The hearth loses the value: the next carry seals afresh under a new address, and one receipt stands.
    rmSync((await carriedFiles())[0]!.path);
    const third = await carryDocument({ transport, store, gatePubKey: GATE, leaf: LEAF, plaintext });
    expect(third).toMatchObject({ held: true });
    expect(third!.cid).not.toBe(first!.cid);
    expect((await store.read(GATE))!.carried!.map((r) => r.cid)).toEqual([third!.cid]);
    const back = await fetchDocument({ transport, store, gatePubKey: GATE, cid: third!.cid });
    expect(back && hex(back)).toBe(hex(plaintext));
  });

  test("walking back in keeps the receipts", async () => {
    const store = memoryStore();
    await store.update(GATE, () => ({ nexusAid: AID, carried: [{ cid: "blake3:" + "d".repeat(64), ref: "c".repeat(64), key: "e".repeat(64) }] }));
    await rollHosting({ nexusAid: AID, leafSeed: HEARTH });
    await takeInvite(store, encodeInvite({ nexusAid: AID, gatePubKey: GATE, token: mintHostToken(liveEpochs((await readHostingState(AID))!, HEARTH)!.current) }));
    expect(await store.read(GATE)).toMatchObject({ carried: [{ cid: "blake3:" + "d".repeat(64), ref: "c".repeat(64), key: "e".repeat(64) }] });
  });

  test("a hearth's notice marks the record at risk", async () => {
    const store = memoryStore();
    await store.update(GATE, () => ({ nexusAid: AID }));
    const listeners: Array<(m: LarSessionMsg) => void> = [];
    watchCarryNotice({ onSession: (l) => { listeners.push(l); return () => {}; } }, store, GATE, (fault) => { throw fault.error; });
    // The store says when the notice's update returned: a handshake, no clock.
    const marked = new Promise<void>((done) => {
      const update = store.update.bind(store);
      store.update = async (g, decide) => { try { return await update(g, decide); } finally { done(); } };
    });
    for (const l of listeners) l({ type: "lar:session", kind: HOSTING_NOTICE_SESSION_KIND, body: { pending: true } });
    await marked;
    expect((await store.read(GATE))?.atRisk).toBe(true);
  });
});
