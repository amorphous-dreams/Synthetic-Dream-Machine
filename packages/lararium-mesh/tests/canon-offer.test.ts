/**
 * canon-offer.test.ts — THE OFFERING DOOR into house canon (lar:///ha.ka.ba/lares/docs/pono/offering#/the-canon-offer).
 *
 * REDS, each with its control:
 *   · an unadmitted face offers, and canon stays unmoved (no canon write, no canon byte);
 *   · once the steward's checkout carries the offered bytes, the offer reads `carried` and leaves the open list (the entry stays;
 *     no retire record, no seat); a partly carried offer stays open and names the records still waiting;
 *   · a moved base warns "canon is fresher" in every listing;
 *   · a replayed offer lands nothing;
 *   · withheld and `cap/**` titles refuse to be offered, and a forged entry carrying one is set aside;
 *   · node and browser bindings (an Automerge board and canon document, plain memory) reach one decision.
 */
import { beforeAll, describe, expect, test } from "vitest";
import * as ed from "@noble/ed25519";
import { hex, carrierHash } from "../src/crypto.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { carrierHashOf } from "../src/carrier-form.js";
import { OVERRIDE_BASE_META } from "../src/override-base.js";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { storedLarRecord } from "../src/stored-record.js";
import {
  CANON_OFFER_PREFIX, CANON_OFFER_RECORD_MAX, foldCanonOffers, offerCanonRecords, offerWithheldTitle,
  canonRecordOf, readCanonOffers, showCanonOffer, canonOfferCid, openCanonOffer, signCanonOffer,
  type CanonOfferBoard, type CanonOfferPorts, type OfferRecordReader, type OfferSigner,
} from "../src/canon-offer.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";
import { seatedCharter, type SeatedCharter } from "./charter-fixture.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

/** The Nexus is a charter's AID (its genesis epoch's address). */
let CH: SeatedCharter;
let NEXUS: string;
beforeAll(async () => { CH = await seatedCharter({ seats: 3, threshold: 1 }); NEXUS = CH.aid; });

const BAG = "lar:///ha.ka.ba/bags/lararium";
const T1 = "lar:///ha.ka.ba/lares/docs/pono/offered-one";
const T2 = "lar:///ha.ka.ba/lares/docs/pono/offered-two";

async function signer(fill: number): Promise<OfferSigner> {
  const seed = new Uint8Array(32).fill(fill);
  return { key: hex(await ed.getPublicKeyAsync(seed)), sign: async (b) => hex(await ed.signAsync(b, seed)) };
}

const rec = (title: string, text: string, base?: string): LarTiddlerRecord =>
  ({ tiddler: { title, text, type: "text/vnd.tiddlywiki", tags: ["docs/pono"] }, ...(base ? { meta: { [OVERRIDE_BASE_META]: base } } : {}) }) as LarTiddlerRecord;

/** A store the test writes canon into, as the steward's checkout carries an offer's bytes. */
interface CanonWriter { put(record: LarTiddlerRecord): Promise<void> }

/** The steward carries every offered record into canon (the checkout edit the floor then cuts). */
async function landInCanon(canon: CanonWriter, offer: { readonly body: { readonly records: Parameters<typeof canonRecordOf>[0][] | readonly Parameters<typeof canonRecordOf>[0][] } }): Promise<void> {
  for (const r of offer.body.records) await canon.put(canonRecordOf(r));
}

/** A memory store: what a browser binding reads and writes, counting each canon write. */
function memoryStore(entries: Record<string, LarTiddlerRecord> = {}): OfferRecordReader & CanonWriter & { listVisible(): Promise<string[]>; puts: number; entries: Record<string, LarTiddlerRecord> } {
  return {
    entries, puts: 0,
    async get(title) { return entries[title] ?? null; },
    async listVisible() { return Object.keys(entries).filter((t) => entries[t]?.meta?.deleted !== true); },
    async put(record) { this.puts += 1; entries[String(record.tiddler.title)] = record; },
  };
}

function memoryBoard(doc: LarDoc = emptyLarDoc()): CanonOfferBoard & { changes: number } {
  return { changes: 0, doc: () => doc, change(fn) { this.changes += 1; fn(doc); } };
}

function ports(board: CanonOfferBoard, canon: OfferRecordReader & CanonWriter): CanonOfferPorts {
  return { nexus: NEXUS, board, canon: async () => canon };
}

describe("the offer", () => {
  test("an incoming offer cannot carry writer fields into canon", () => {
    const record = canonRecordOf({ title: T1, fields: { title: T1, text: 'creator = "kept in text"', creator: "mara", modifier: "steward" }, digest: "digest", base: null });
    expect(record.tiddler).toEqual({ title: T1, text: 'creator = "kept in text"' });
  });
  test("RED: an unadmitted face offers, and canon stays unmoved", async () => {
    const canonBefore = rec(T1, "canon says one");
    const canon = memoryStore({ [T1]: canonBefore });
    const base = carrierHashOf(canonBefore.tiddler as Record<string, unknown>);
    const working = memoryStore({ [T1]: rec(T1, "the engineer says one", base), [T2]: rec(T2, "a new page") });
    const board = memoryBoard();
    const h1 = await signer(11);
    const out = await offerCanonRecords({ ...ports(board, canon), source: working, signer: h1 }, { bag: "lararium", titles: [T2, T1] });
    expect(out.landed).toBe(true);
    expect(canon.puts).toBe(0);
    expect(canon.entries[T1]).toBe(canonBefore);
    expect(canon.entries[T2]).toBeUndefined();
    // The offer names each record's digest and fork base: the canon carrier for T1, none for the new T2.
    const [one, two] = out.offer.body.records;
    expect(one).toMatchObject({ title: T1, base });
    expect(two).toMatchObject({ title: T2, base: null });
    expect(one!.digest).toBe(carrierHashOf(one!.fields));
    expect(Object.keys(board.doc()!.tiddlers)).toEqual([`${CANON_OFFER_PREFIX}${out.offer.cid}`]);
    // CONTROL: the listing reads it open, the base holding for T1, T2 new.
    const listed = await readCanonOffers(ports(board, canon));
    expect(listed.offers).toHaveLength(1);
    expect(listed.offers[0]!.records.map((r) => r.freshness)).toEqual(["base-holds", "new"]);
    expect(listed.offers[0]!.fresher).toBe(false);
  });

  test("RED: withheld and cap/** titles refuse to be offered; a forged entry carrying one is set aside", async () => {
    for (const title of ["$:/lares/hand/lei/kukulu/main/cid", "$:/lares/else/../hand/lei/x", "$:/temp/lares/hand/lei-kui", "lar:///ha.ka.ba/bags/daemon/cap/abc", "lar:///ha.ka.ba/bags/secret/cap/face/x", "$:/temp/scratch", "lar:///ha.ka.ba/vessel/answers/outcomes/x", "lar:///ha.ka.ba/bags/lararium/../daemon/cap/y"]) {
      expect(offerWithheldTitle(title)).toBe(true);
      const working = memoryStore({ [title]: rec(title, "secret") });
      const board = memoryBoard();
      await expect(offerCanonRecords({ ...ports(board, memoryStore()), source: working, signer: await signer(11) }, { bag: "lararium", titles: [title] }))
        .rejects.toMatchObject({ refusal: "offer-withheld-title" });
      expect(Object.keys(board.doc()!.tiddlers)).toEqual([]);
    }
    // An entry forged past the door (signed, CID-true, but carrying a cap title) never counts on the board.
    const h1 = await signer(11);
    const body = { ...openCanonOffer({ nexus: NEXUS, bag: "lararium", offerer: h1.key, records: [{ record: rec(T1, "x"), base: null }] }) };
    const forgedRecord = { title: "lar:///ha.ka.ba/bags/daemon/cap/zz", fields: { title: "lar:///ha.ka.ba/bags/daemon/cap/zz", text: "k" }, digest: carrierHashOf({ title: "lar:///ha.ka.ba/bags/daemon/cap/zz", text: "k" }), base: null };
    const forged = await signCanonOffer({ ...body, records: [forgedRecord] }, h1);
    const doc = emptyLarDoc();
    doc.tiddlers[`${CANON_OFFER_PREFIX}${forged.cid}`] = storedLarRecord(`${CANON_OFFER_PREFIX}${forged.cid}`, { text: JSON.stringify(forged) }, "t");
    const folded = foldCanonOffers(doc, NEXUS);
    expect(folded.offers).toHaveLength(0);
    expect(folded.setAside).toEqual([{ key: forged.cid, reason: "withheld-title" }]);
    // CONTROL: a non-canon bag refuses by its own name.
    await expect(offerCanonRecords({ ...ports(memoryBoard(), memoryStore()), source: memoryStore({ [T1]: rec(T1, "x") }), signer: h1 }, { bag: "crossroads", titles: [T1] }))
      .rejects.toMatchObject({ refusal: "offer-not-canon" });
  });

  /**
   * THE OFFER'S TWO BOUNDS READ AS ONE LAW. An offer carries at most `CANON_OFFER_MAX_MEMES` MEMES (a root and the slot records
   * it calls count once, so any single meme rides whole), and its board entry holds at most `CANON_OFFER_RECORD_MAX` characters (the
   * bound every reader already folds by). Either bound refuses at the open, by name, before any entry lands.
   */
  test("RED: one meme of 105 slot records offers whole (CONTROL: sixty-five memes refuse offer-too-many, and sixty-four land)", async () => {
    const entries: Record<string, LarTiddlerRecord> = { [T1]: rec(T1, "the root, calling its slots") };
    for (let i = 0; i < 105; i++) entries[`${T1}#/slot-${i}`] = rec(`${T1}#/slot-${i}`, `slot ${i}`);
    const h1 = await signer(11);
    const board = memoryBoard();
    const out = await offerCanonRecords({ ...ports(board, memoryStore()), source: memoryStore(entries), signer: h1 }, { bag: "lararium", titles: [T1] });
    expect(out.landed).toBe(true);
    expect(out.offer.body.records).toHaveLength(106);
    expect(foldCanonOffers(board.doc(), NEXUS).offers.map((o) => o.cid)).toEqual([out.offer.cid]);
    const many = (n: number) => Array.from({ length: n }, (_, i) => `lar:///ha.ka.ba/lares/docs/pono/many-${String(i).padStart(2, "0")}`);
    const pages = Object.fromEntries(many(65).map((t) => [t, rec(t, "a page")]));
    await expect(offerCanonRecords({ ...ports(memoryBoard(), memoryStore()), source: memoryStore(pages), signer: h1 }, { bag: "lararium", titles: many(65) }))
      .rejects.toMatchObject({ refusal: "offer-too-many" });
    expect((await offerCanonRecords({ ...ports(memoryBoard(), memoryStore()), source: memoryStore(pages), signer: h1 }, { bag: "lararium", titles: many(64) })).landed).toBe(true);
  });

  test("RED: an offer whose board entry would pass CANON_OFFER_RECORD_MAX refuses offer-too-large and lands no entry (CONTROL: a meme just under the bound lands and folds)", async () => {
    const h1 = await signer(11);
    const heavy = memoryStore({ [T1]: rec(T1, "x".repeat(CANON_OFFER_RECORD_MAX)) });
    const board = memoryBoard();
    await expect(offerCanonRecords({ ...ports(board, memoryStore()), source: heavy, signer: h1 }, { bag: "lararium", titles: [T1] }))
      .rejects.toMatchObject({ refusal: "offer-too-large" });
    expect(Object.keys(board.doc()!.tiddlers)).toEqual([]);
    const under = memoryStore({ [T1]: rec(T1, "x".repeat(CANON_OFFER_RECORD_MAX - 4096)) });
    const out = await offerCanonRecords({ ...ports(board, memoryStore()), source: under, signer: h1 }, { bag: "lararium", titles: [T1] });
    expect(out.landed).toBe(true);
    const folded = foldCanonOffers(board.doc(), NEXUS);
    expect(folded.offers.map((o) => o.cid)).toEqual([out.offer.cid]);
    expect(folded.setAside).toEqual([]);
  });

  test("RED: a replayed offer lands nothing", async () => {
    const working = memoryStore({ [T2]: rec(T2, "a new page") });
    const board = memoryBoard();
    const h1 = await signer(11);
    const first = await offerCanonRecords({ ...ports(board, memoryStore()), source: working, signer: h1 }, { bag: "lararium", titles: [T2] });
    const before = JSON.stringify(board.doc());
    const again = await offerCanonRecords({ ...ports(board, memoryStore()), source: working, signer: h1 }, { bag: "lararium", titles: [T2] });
    expect(again).toMatchObject({ landed: false, offer: { cid: first.offer.cid } });
    expect(Object.keys(board.doc()!.tiddlers)).toHaveLength(1);
    expect(JSON.stringify(board.doc())).toBe(before);
  });
});

describe("the steward's checkout carries an offer, and canon's own bytes say so", () => {
  async function offered() {
    const canonBefore = rec(T1, "canon says one");
    const canon = memoryStore({ [T1]: canonBefore });
    const base = carrierHashOf(canonBefore.tiddler as Record<string, unknown>);
    const working = memoryStore({ [T1]: rec(T1, "the engineer says one", base), [T2]: rec(T2, "a new page") });
    const board = memoryBoard();
    const out = await offerCanonRecords({ ...ports(board, canon), source: working, signer: await signer(11) }, { bag: "lararium", titles: [T1, T2] });
    return { canon, board, offer: out.offer, working };
  }

  test("RED: once canon carries every offered record the offer reads carried and leaves the open list; the entry stays (CONTROL: partly carried stays open)", async () => {
    const { canon, board, offer } = await offered();
    const open = await readCanonOffers(ports(board, canon));
    expect(open.offers.map((o) => o.carried)).toEqual([false]);
    // CONTROL: one record carried, one still waiting: the offer stays open and names which.
    await canon.put(canonRecordOf(offer.body.records.find((r) => r.title === T2)!));
    const partly = (await readCanonOffers(ports(board, canon))).offers;
    expect(partly).toHaveLength(1);
    expect(partly[0]!.carried).toBe(false);
    expect(partly[0]!.records.map((r) => [r.title, r.freshness])).toEqual([[T1, "base-holds"], [T2, "landed"]]);
    await landInCanon(canon, offer);
    for (const r of offer.body.records) expect(carrierHashOf(canon.entries[r.title]!.tiddler as Record<string, unknown>)).toBe(r.digest);
    expect((await readCanonOffers(ports(board, canon))).offers).toHaveLength(0);
    const all = await readCanonOffers(ports(board, canon), { all: true });
    expect(all.offers[0]!.carried).toBe(true);
    expect(all.offers[0]!.records.map((r) => r.freshness)).toEqual(["landed", "landed"]);
    expect((await showCanonOffer(ports(board, canon), offer.cid)).carried).toBe(true);
    expect(board.doc()!.tiddlers[`${CANON_OFFER_PREFIX}${offer.cid}`]).toBeDefined();
    expect(Object.keys(board.doc()!.tiddlers)).toEqual([`${CANON_OFFER_PREFIX}${offer.cid}`]);
  });

  test("RED: a moved base warns 'canon is fresher' in every listing and the diff names the fields", async () => {
    const { canon, board, offer } = await offered();
    canon.entries[T1] = rec(T1, "the steward moved canon meanwhile");
    const listed = await readCanonOffers(ports(board, canon));
    expect(listed.offers[0]!.fresher).toBe(true);
    expect(listed.offers[0]!.records.find((r) => r.title === T1)!.freshness).toBe("canon-is-fresher");
    const shown = await showCanonOffer(ports(board, canon), offer.cid);
    expect(shown.diffs.find((d) => d.title === T1)!.fields).toEqual([{ field: "text", canon: "the steward moved canon meanwhile", offered: "the engineer says one" }]);
  });
});

describe("both hosts", () => {
  test("RED: an Automerge binding (node) and a memory binding (browser) reach one decision", async () => {
    const canonEntry = rec(T1, "canon says one");
    const base = carrierHashOf(canonEntry.tiddler as Record<string, unknown>);
    const h1 = await signer(31);

    async function run(binding: "node" | "browser") {
      let board: CanonOfferBoard;
      let canon: OfferRecordReader & CanonWriter;
      if (binding === "node") {
        const repo = openRepo({ backend: new MemoryBackend() });
        const handle = await repo.create<LarDoc>(emptyLarDoc());
        board = { doc: () => handle.doc(), change: (fn) => handle.change(fn) };
        const store = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), BAG);
        await store.put({ tiddler: { ...canonEntry.tiddler } }, { kind: "lares-verb", requestId: "seed" });
        canon = { get: (t) => store.get(t), put: (r) => store.put(r, { kind: "lares-verb", requestId: "checkout" }) };
      } else {
        board = memoryBoard();
        canon = memoryStore({ [T1]: { tiddler: { ...canonEntry.tiddler } } });
      }
      const p: CanonOfferPorts = { nexus: NEXUS, board, canon: async () => canon };
      const working = memoryStore({ [T1]: rec(T1, "offered", base), [T2]: rec(T2, "new") });
      const { offer } = await offerCanonRecords({ ...p, source: working, signer: h1 }, { bag: "lararium", titles: [T1, T2] });
      const listed = await readCanonOffers(p);
      await landInCanon(canon, offer);
      const after = await readCanonOffers(p, { all: true });
      const digests = await Promise.all([T1, T2].map(async (t) => carrierHashOf((await canon.get(t))!.tiddler as Record<string, unknown>)));
      return { cid: offer.cid, listed: listed.offers, carried: after.offers.map((o) => o.carried), digests };
    }
    const node = await run("node"), browser = await run("browser");
    expect(node).toEqual(browser);
    expect(node.carried).toEqual([true]);
    // CONTROL: the CID re-derives from the body alone, the same on either host.
    expect(canonOfferCid(openCanonOffer({ nexus: NEXUS, bag: "lararium", offerer: h1.key, records: [{ record: rec(T1, "offered", base), base }, { record: rec(T2, "new"), base: null }] }))).toBe(node.cid);
  });
});

// carrierHash stays the one digest a record carries (a guard that this suite reads the house's identity, not a fresh hash).
test("the offered digest is the carrier identity", () => {
  expect(carrierHashOf({ title: "t", text: "x" })).toBe(carrierHash("title: t\n\nx"));
});


test("spirit swarm functions reach canon offerings after the custody prefix moves", async () => {
  const title = "$:/lares/swarm/functions";
  expect(offerWithheldTitle(title)).toBe(false);
  const canon = memoryStore(), board = memoryBoard();
  const source = memoryStore({ [title]: rec(title, "\\function swarm.ready() [tag[work/ready]]") });
  const out = await offerCanonRecords({ ...ports(board, canon), source, signer: await signer(11) }, { bag: "lararium", titles: [title] });
  expect(out.landed).toBe(true);
  expect(out.offer.body.records.map((r) => r.title)).toEqual([title]);
});
