/**
 * sealed-pending-rest — NEVER CLEAR AND NEVER LOST: a save no session sealed survives its process, one document holds a
 * counted ceiling of them, a signer that stands and signs nothing takes one ask, and the teardown testifies.
 *
 * The live house (boot `8b0515ad`, `research/restand-log-read` L1 and L3) printed `save-unsealed (signer-refused) 4Z7n…
 * waits in memory, never clear, until a session seals it` 142 times in one boot. The document stood as a lit sibling face's
 * daemon working slot (`daemon-slot/working/<group>`); its seated session's signer never read dropped and refused every
 * signature, so each save booked it again, each refused save sat in the store's process memory with no bound, and a crash
 * or a kill past the stop grace dropped them all with no line.
 *
 *   SP1 — a save under a refusing signer rests sealed-pending; the process dies with no stand-down; the save stands after
 *         the restart, and the next live session of the face seals it in place
 *   SP2 — control: with the vessel's key out of reach the same save waits in memory alone, says so, and the kill drops it
 *   SP3 — past one document's counted ceiling a further save refuses `held-bound`: memory stays bounded, the refusal
 *         reaches the writer's owed band, the census record reads at its bound, and another document still holds
 *   SP4 — a signer that stands and refuses takes ONE ask, never one per save; it leaves the standing reading until it acts
 *         again (a rebook) or a count of unbooked saves passes; a live session of the face takes the saves meanwhile
 *   SP5 — the stand-down seals what a live session signs, carries what rests sealed-pending, drops what memory alone held,
 *         and says each
 *   SP6 — four fates, four sentences, each naming its cure, none with a copula
 *   SP7 — the sign book tells the signer's own word for a refused signature, while the island hears `signer-refused` alone
 *   SP8 — a sealed-pending value binds its face: held for face A, its document mapped under face B's bag since, it refuses
 *         for B (never read, never carried, never signed under B's session) and still opens for A; a save no lit face owns
 *         rests nothing and waits in memory alone
 *   SP9 — the measured case (a restand stopped on `held-save · save-unnamed · 2 save(s) in memory · bag (none mapped)`): an
 *         unsolicited peer push rests in the vessel's inbox on arrival, sealed under the vessel's key and never clear; its record
 *         reads kept, so the census counts it landed; a kill keeps it, the next process carries it back (a further push of
 *         it still reads unnamed), and the roster's naming lands it clear. Control: with the vessel's key out of reach it
 *         waits in memory alone and stays owed, until the key comes into reach and the inbox takes it
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/owed
 */
import { describe, expect, it } from "vitest";
import * as A from "@automerge/automerge";
import { Repo, type Chunk, type StorageAdapterInterface, type StorageKey } from "@automerge/automerge-repo";
import { faceProofSubjectRef } from "../src/face-proof-subjects.js";
import { mintHeldRestKey, type HeldRestKey } from "../src/held-rest-key.js";
import type { RecordSigner } from "../src/sealed-records.js";
import { HELD_MAX_SAVES_PER_DOCUMENT, SealedDocumentStore, type HeldNotice } from "../src/sealed-doc-store.js";
import {
  REFUSING_SIGNER_REASK_SAVES, composeSealedRest, heldFateLine, refusedFateLine, restOwedWatch, standDownLine, type StandDownRecord,
} from "../src/sealed-rest.js";
import { SessionSignBook, type BookedSession } from "../src/session-sign-book.js";
import { vessel, world, type Vessel } from "./content-key-fixture.js";

const BAG = "lar:///ha.ka.ba/wikis/daemon/working";
const POINTER = [..."lares-sealed-value:"].map((c) => c.charCodeAt(0));
const AUTOMERGE = [0x85, 0x6f, 0x4a, 0x83];
const starts = (data: Uint8Array, mark: readonly number[]): boolean => mark.every((b, i) => data[i] === b);

type Adapter = StorageAdapterInterface & { readonly bytes: Map<string, Uint8Array> };
function memoryAdapter(from?: Adapter): Adapter {
  const bytes = new Map<string, Uint8Array>([...(from?.bytes ?? [])].map(([key, data]): [string, Uint8Array] => [key, Uint8Array.from(data)]));
  const name = (key: StorageKey): string => key.join("\u0000");
  const under = (key: string, prefix: StorageKey): boolean => key.split("\u0000").slice(0, prefix.length).join("\u0000") === name(prefix);
  return {
    bytes,
    async load(key) { const got = bytes.get(name(key)); return got ? Uint8Array.from(got) : undefined; },
    async save(key, data) { bytes.set(name(key), Uint8Array.from(data)); },
    async remove(key) { bytes.delete(name(key)); },
    async loadRange(prefix): Promise<Chunk[]> {
      return [...bytes].filter(([key]) => under(key, prefix)).map(([key, data]) => ({ key: key.split("\u0000"), data: Uint8Array.from(data) }));
    },
    async removeRange(prefix) { for (const key of [...bytes.keys()]) if (under(key, prefix)) bytes.delete(key); },
  };
}
const chunksOf = (inner: Adapter, docId: string): Uint8Array[] => [...inner.bytes].filter(([key]) => key.startsWith(docId)).map(([, data]) => data);

/** A signer the test can make refuse every signature while it never reads dropped (a session its owner's table holds
 *  not-live without dropping it, a place signer whose anchor read fails). */
type Signer = RecordSigner & { dropped: boolean; refuses: boolean };
type Session = { readonly id: string; readonly subject: string; readonly signer: Signer };

/** One face's sealed rest over `inner`, with the vessel's key in reach or not; `watch.standing` names the standing session. */
function standRest(a: Vessel, inner: Adapter, key: HeldRestKey | null, map: { readonly bagFace?: string | null } = {}) {
  const face = faceProofSubjectRef(a.chain.scope);
  // The face the map names for the bag: the vessel's own, unless a vector names another (null: no face has lit for it).
  const bagFace = map.bagFace !== undefined ? map.bagFace : face;
  const asked: string[] = [];
  const held: HeldNotice[] = [];
  const refused: Array<{ readonly documentId: string; readonly refusal: string; readonly cause?: string }> = [];
  const watch = { standing: null as Session | null };
  let repo: Repo | null = null;
  const rest = composeSealedRest<Session>({
    inner,
    bagOf: () => ({ bagId: BAG, face: bagFace }),
    sessionFace: () => face,
    vesselKey: () => key,
    door: {
      // THE ISLAND'S DOOR as the sign book answers it: a signer that refuses its signature reads `signer-refused`.
      seal: async (args) => {
        const session = args.session as Session;
        asked.push(session.id);
        if (session.signer.dropped || session.signer.refuses) return { refusal: "record-refused", cause: "signer-refused:signer-refused" } as never;
        return a.holder.sealValues({ ...args, signer: session.signer });
      },
      open: async (args) => a.holder.openValue(args),
    },
    flushRepo: async () => { await repo?.flush(); },
    onHeld: (h) => held.push(h),
    onRefused: (r) => refused.push(r),
  });
  const session = (id: string): Session => ({ id, subject: face, signer: { ...a.signer, dropped: false, refuses: false } });
  return {
    rest, face, asked, held, refused, watch, session,
    seat(r: Repo): Repo { repo = r; rest.watch(r, () => watch.standing); return r; },
    /** The standing reading alone, with no Repo: each save books whichever session `watch.standing` names, as a vessel's does. */
    standingAlone(): void { rest.watch({ handles: {} } as never, () => watch.standing); },
  };
}

const change = (n: number): Uint8Array => A.save(A.from({ n }));

describe("a save no session sealed rests sealed-pending: never clear, never lost", () => {
  it("SP1 — a save under a refusing signer survives a kill and seals at the next live session of its face", async () => {
    const a = await vessel(world(), "a");
    const key = mintHeldRestKey();
    const inner = memoryAdapter();
    const first = standRest(a, inner, key);
    const repo = first.seat(new Repo({ storage: first.rest.store, network: [] }));
    const seated = first.session("s-seated");
    first.watch.standing = seated;
    const doc = repo.create<{ note?: string }>();
    doc.change((d) => { d.note = "the put"; });
    await repo.flush();
    expect(first.rest.store.waiting(doc.documentId)).toBe(0);

    // THE SIGNER REFUSES AND NEVER READS DROPPED: the save waits, and rests sealed under the vessel's key.
    seated.signer.refuses = true;
    doc.change((d) => { d.note = "after the refusal"; });
    await repo.flush();
    expect(first.rest.store.waiting(doc.documentId)).toBeGreaterThan(0);
    const waiting = first.held.filter((h) => h.documentId === doc.documentId);
    expect(waiting.length).toBeGreaterThan(0);
    expect(waiting.every((h) => h.rests === "sealed-pending" && h.bagId === BAG && h.face === first.face)).toBe(true);
    expect(first.rest.store.held().find((h) => h.documentId === doc.documentId)?.pending).toBeGreaterThan(0);
    // AN OWN WRITE AT REST SEALED-PENDING HAS LANDED: its record reads kept, so the census counts it landed before any stop.
    expect(first.rest.store.held().find((h) => h.documentId === doc.documentId)?.kept).toBe(true);
    // NEVER CLEAR: every chunk at rest names a face pointer or a sealed value; none reads as the engine wrote it.
    const atRest = chunksOf(inner, doc.documentId);
    expect(atRest.some((c) => !starts(c, POINTER))).toBe(true);
    expect(atRest.some((c) => starts(c, AUTOMERGE))).toBe(false);

    // THE KILL: no stand-down, no flush. The next process stands over the bytes exactly as they rested.
    const afterKill = memoryAdapter(inner);
    await repo.shutdown();
    const second = standRest(a, afterKill, key);
    const repo2 = second.seat(new Repo({ storage: second.rest.store, network: [] }));
    const found = await repo2.find<{ note?: string }>(doc.url);
    // NEVER LOST: the change the dead process never sealed reads back, and joins this process's wait by name.
    expect(found.doc()!.note).toBe("after the refusal");
    expect(second.rest.store.waiting(doc.documentId)).toBeGreaterThan(0);
    expect(second.held.some((h) => h.documentId === doc.documentId && h.carried === true && h.rests === "sealed-pending")).toBe(true);

    // THE NEXT LIVE SESSION OF THE FACE SEALS IT, IN PLACE: the pending value gives way to a face pointer.
    expect(await second.rest.rebook(second.session("s-live"))).toBeGreaterThan(0);
    expect(second.rest.store.waiting(doc.documentId)).toBe(0);
    expect(chunksOf(afterKill, doc.documentId).every((c) => starts(c, POINTER))).toBe(true);
    await repo2.shutdown();

    // AND IT READS FROM THE FACE'S SEAL ALONE: a third process with no vessel key in reach opens the same content.
    const third = standRest(a, afterKill, null);
    const repo3 = third.seat(new Repo({ storage: third.rest.store, network: [] }));
    expect((await repo3.find<{ note?: string }>(doc.url)).doc()!.note).toBe("after the refusal");
    await repo3.shutdown();
  });

  it("SP2 — control: with the vessel's key out of reach the save waits in memory alone, says so, and a kill drops it", async () => {
    const a = await vessel(world(), "a");
    const inner = memoryAdapter();
    const first = standRest(a, inner, null);
    const repo = first.seat(new Repo({ storage: first.rest.store, network: [] }));
    const seated = first.session("s-seated");
    first.watch.standing = seated;
    const doc = repo.create<{ note?: string }>();
    doc.change((d) => { d.note = "the put"; });
    await repo.flush();
    seated.signer.refuses = true;
    doc.change((d) => { d.note = "after the refusal"; });
    await repo.flush();
    const waiting = first.held.filter((h) => h.documentId === doc.documentId);
    expect(waiting.length).toBeGreaterThan(0);
    expect(waiting.every((h) => h.rests === "memory")).toBe(true);
    expect(first.rest.store.held().find((h) => h.documentId === doc.documentId)?.pending).toBeUndefined();
    expect(chunksOf(inner, doc.documentId).every((c) => starts(c, POINTER))).toBe(true);

    const afterKill = memoryAdapter(inner);
    await repo.shutdown();
    const second = standRest(a, afterKill, null);
    const repo2 = second.seat(new Repo({ storage: second.rest.store, network: [] }));
    expect((await repo2.find<{ note?: string }>(doc.url)).doc()!.note).toBe("the put");
    expect(second.rest.store.waiting(doc.documentId)).toBe(0);
    await repo2.shutdown();
  });
});

describe("one document holds a counted ceiling of unsealed saves", () => {
  it("SP3 — past the ceiling a save refuses held-bound: memory stays bounded and the refusal reaches the writer", async () => {
    const a = await vessel(world(), "a");
    const r = standRest(a, memoryAdapter(), mintHeldRestKey());
    const owed = restOwedWatch({ waiting: (documentId) => r.rest.store.waiting(documentId) });
    const mark = owed.mark();
    // No session stands: each save waits `save-unbooked`, up to the ceiling.
    for (let i = 0; i < HELD_MAX_SAVES_PER_DOCUMENT; i++) await r.rest.store.save(["doc-busy", "incremental", `k${i}`], change(i));
    expect(r.rest.store.waiting("doc-busy")).toBe(HELD_MAX_SAVES_PER_DOCUMENT);
    expect(r.refused).toEqual([]);
    // THE NEXT ONE REFUSES BY NAME, and nothing more waits.
    await expect(r.rest.store.save(["doc-busy", "incremental", "one-more"], change(-1))).rejects.toThrow(/held-bound/);
    await expect(r.rest.store.save(["doc-busy", "incremental", "and-another"], change(-2))).rejects.toThrow(/held-bound/);
    expect(r.rest.store.waiting("doc-busy")).toBe(HELD_MAX_SAVES_PER_DOCUMENT);
    expect(r.refused.map((x) => `${x.documentId}:${x.refusal}`)).toEqual(["doc-busy:held-bound", "doc-busy:held-bound"]);
    // THE WRITER READS IT OWED, the census record reads at its bound, and the refusal's sentence names the ceiling and a cure.
    for (const x of r.refused) owed.notice({ documentId: x.documentId, refusal: "save-refused", error: x.refusal, ...(x.cause !== undefined ? { cause: x.cause } : {}) });
    expect(owed.owed(mark, ["doc-busy"])?.documents[0]).toMatchObject({ documentId: "doc-busy", refusal: "save-refused", error: "held-bound" });
    expect(r.rest.store.held().find((h) => h.documentId === "doc-busy")).toMatchObject({ saves: HELD_MAX_SAVES_PER_DOCUMENT, atBound: true });
    expect(refusedFateLine(r.refused[0]!)).toMatch(new RegExp(`ceiling of ${HELD_MAX_SAVES_PER_DOCUMENT}`));
    expect(refusedFateLine(r.refused[0]!)).toMatch(/Cure: /);
    // THE CEILING COUNTS PER DOCUMENT: another document still holds, and reads under its bound.
    await r.rest.store.save(["doc-quiet", "incremental", "k"], change(7));
    expect(r.rest.store.waiting("doc-quiet")).toBe(1);
    expect(r.rest.store.held().find((h) => h.documentId === "doc-quiet")?.atBound).toBeUndefined();
    // A SAVE ALREADY WAITING UNDER ITS KEY SAVES AGAIN: the ceiling counts keys, never repeats.
    await r.rest.store.save(["doc-busy", "incremental", "k0"], change(0));
    expect(r.rest.store.waiting("doc-busy")).toBe(HELD_MAX_SAVES_PER_DOCUMENT);
    // THE LIVE SESSION SEALS WHAT WAITS, and the document holds again.
    expect(await r.rest.rebook(r.session("s-live"))).toBe(HELD_MAX_SAVES_PER_DOCUMENT + 1);
    expect(r.rest.store.waiting()).toBe(0);
  });
});

describe("a signer that stands and signs nothing stands for no save", () => {
  it("SP4 — it takes one ask, leaves the standing reading, and returns at its own next act or a count of unbooked saves", async () => {
    const a = await vessel(world(), "a");
    const r = standRest(a, memoryAdapter(), mintHeldRestKey());
    r.standingAlone();
    // Opaque bytes carry no actor, so each save books the session the standing reading names (never a peer's writer).
    const bytes = (n: number): Uint8Array => new Uint8Array([7, 7, 7, n]);
    const refuser = r.session("s-refuser");
    refuser.signer.refuses = true;
    r.watch.standing = refuser;
    expect(r.rest.signs(refuser)).toBe(true);
    await r.rest.store.save(["doc", "incremental", "k0"], bytes(0));
    expect(r.asked).toEqual(["s-refuser"]);
    expect(r.rest.signs(refuser)).toBe(false);
    expect(r.held.map((h) => `${h.refusal}:${h.error ?? ""}`)).toEqual(["save-unsealed:record-refused"]);
    // THE SAVES THAT FOLLOW NEVER ASK IT: each waits `save-unbooked`, the honest state, until a count of them passes.
    for (let i = 1; i <= REFUSING_SIGNER_REASK_SAVES; i++) await r.rest.store.save(["doc", "incremental", `k${i}`], bytes(i));
    expect(r.asked).toEqual(["s-refuser"]);
    expect(r.held.length).toBe(1 + REFUSING_SIGNER_REASK_SAVES);
    expect(r.held.slice(1).every((h) => h.refusal === "save-unbooked" && h.rests === "sealed-pending")).toBe(true);
    // THE COUNT PASSED: the next save asks it once more, and it leaves again.
    await r.rest.store.save(["doc", "incremental", "after-the-count"], bytes(99));
    expect(r.asked).toEqual(["s-refuser", "s-refuser"]);
    expect(r.rest.signs(refuser)).toBe(false);
    // ITS OWN NEXT ACT (a rebook) asks it once, whatever waits: a reseal's pass over the waiting saves counts nothing.
    r.asked.length = 0;
    expect(await r.rest.rebook(refuser)).toBe(0);
    expect(r.asked).toEqual(["s-refuser"]);
    expect(r.rest.signs(refuser)).toBe(false);
    // A LIVE SESSION OF THE SAME FACE TAKES THE NEXT SAVE AT ONCE, and its rebook seals every save that waited.
    const live = r.session("s-live");
    r.watch.standing = live;
    r.asked.length = 0;
    await r.rest.store.save(["doc", "incremental", "under-the-live-one"], bytes(100));
    expect(r.asked).toEqual(["s-live"]);
    expect(await r.rest.rebook(live)).toBe(2 + REFUSING_SIGNER_REASK_SAVES);
    expect(r.rest.store.waiting("doc")).toBe(0);
    expect(r.asked).not.toContain("s-refuser");
    // THE REFUSER ACTS AGAIN AND SIGNS: its rebook lifts the mark, and it stands for saves once more.
    refuser.signer.refuses = false;
    expect(await r.rest.rebook(refuser)).toBe(0);
    expect(r.rest.signs(refuser)).toBe(true);
  });
});

describe("the teardown testifies", () => {
  const stand = async (key: HeldRestKey | null) => {
    const a = await vessel(world(), "a");
    const r = standRest(a, memoryAdapter(), key);
    const records: StandDownRecord[] = [];
    return { r, records, testify: (record: StandDownRecord) => { records.push(record); } };
  };

  it("SP5a — a save a live session signs seals at the stand-down, and the record says sealed", async () => {
    const { r, records, testify } = await stand(mintHeldRestKey());
    await r.rest.store.save(["doc", "incremental", "k0"], change(0));
    await r.rest.store.save(["doc", "incremental", "k1"], change(1));
    expect(await r.rest.standDown([r.session("s-live")], testify)).toBe(0);
    expect(records).toEqual([{ documentId: "doc", refusal: "save-unbooked", bagId: BAG, sealed: 2, carried: 0, dropped: 0 }]);
    expect(standDownLine(records[0]!)).toMatch(/2 save\(s\) sealed/);
  });

  it("SP5b — a save no signer signs leaves carried where it rests sealed-pending, and the record says carried", async () => {
    const { r, records, testify } = await stand(mintHeldRestKey());
    const refuser = r.session("s-refuser");
    refuser.signer.refuses = true;
    await r.rest.store.save(["doc", "incremental", "k0"], change(0));
    await r.rest.store.save(["doc", "incremental", "k1"], change(1));
    expect(await r.rest.standDown([refuser], testify)).toBe(2);
    expect(records).toEqual([{ documentId: "doc", refusal: "save-unbooked", bagId: BAG, sealed: 0, carried: 2, dropped: 0 }]);
    expect(standDownLine(records[0]!)).toMatch(/2 carried at rest sealed-pending/);
    // THE STOP ASKED THE SEATED SIGNER ONCE, never once per save.
    expect(r.asked).toEqual(["s-refuser"]);
  });

  it("SP5c — control: with no vessel key in reach the same save leaves in memory alone, and the record says dropped", async () => {
    const { r, records, testify } = await stand(null);
    await r.rest.store.save(["doc", "incremental", "k0"], change(0));
    expect(await r.rest.standDown([], testify)).toBe(1);
    expect(records).toEqual([{ documentId: "doc", refusal: "save-unbooked", bagId: BAG, sealed: 0, carried: 0, dropped: 1 }]);
    expect(standDownLine(records[0]!)).toMatch(/1 leave in this process's memory alone and drop with it/);
  });

  it("SP5d — a stand-down with nothing waiting testifies no record and answers zero", async () => {
    const { r, records, testify } = await stand(mintHeldRestKey());
    expect(await r.rest.standDown([r.session("s-live")], testify)).toBe(0);
    expect(records).toEqual([]);
  });
});

describe("each held save names its own fate", () => {
  const COPULA = /\b(is|are|was|were|be|been|being|am)\b/i;
  const base = { documentId: "4Z7nNfywXcoGg7zH8y3fUGqCgqBK" };

  it("SP6 — five fates, five sentences, each naming its cure, none with a copula", () => {
    const unnamedContent = heldFateLine({ ...base, refusal: "save-unnamed", bagId: null, face: null, rests: "memory", syncState: false });
    const unnamedInbox = heldFateLine({ ...base, refusal: "save-unnamed", bagId: null, face: null, rests: "sealed-pending", syncState: false });
    const unnamedSync = heldFateLine({ ...base, refusal: "save-unnamed", bagId: null, face: null, rests: "memory", syncState: true });
    const pending = heldFateLine({ ...base, refusal: "save-unsealed", error: "signer-refused", bagId: BAG, face: "face-subject-of-a-lit-sibling", rests: "sealed-pending" });
    const memory = heldFateLine({ ...base, refusal: "save-unbooked", bagId: BAG, face: null, rests: "memory" });
    const refused = refusedFateLine({ ...base, refusal: "held-bound", cause: "64 save(s) of this document already wait unsealed" });
    // EACH FATE READS ITS OWN WAY ON.
    expect(unnamedContent).toMatch(/the vessel's key stands out of reach: it waits in this process's memory alone, never clear on a guess, until an unlock rests it in the vessel's inbox/);
    expect(unnamedInbox).toMatch(/rests in the vessel's inbox, sealed under the vessel's own key and never clear, so a stop or a crash keeps it/);
    expect(unnamedInbox).not.toMatch(/a stop drops it/);
    expect(unnamedSync).toMatch(/drops once a sealed bag names it; a stop loses no content here/);
    expect(pending).toMatch(/rests sealed-pending under the vessel's own key, never clear: a stop or a crash keeps it/);
    expect(memory).toMatch(/waits in this process's memory alone, never clear .* a stop drops it unless a live session of its face seals it first/);
    expect(refused).toMatch(/neither waits nor rests/);
    expect(new Set([unnamedContent, unnamedInbox, unnamedSync, pending, memory, refused]).size).toBe(6);
    // AN UNNAMED SAVE NEVER PROMISES A SESSION'S SEAL, and a pending one never claims memory alone.
    expect(unnamedContent).not.toMatch(/until a session seals it/);
    expect(unnamedSync).not.toMatch(/until a session seals it/);
    expect(pending).not.toMatch(/memory alone/);
    // THE RECORD BEHIND THE DOCUMENT: the sealed-class sentences name the bag, and the face where one stands lit.
    expect(pending).toContain(`bag ${BAG}, face face-subject-of-`);
    expect(memory).toContain(`bag ${BAG}, no lit face`);
    for (const line of [unnamedContent, unnamedInbox, unnamedSync, pending, memory, refused]) {
      expect(line).toMatch(/Cure: /);
      expect(line).not.toMatch(COPULA);
    }
    // A CARRIED SAVE SAYS WHERE IT CAME FROM.
    const carried = heldFateLine({ ...base, refusal: "save-unbooked", bagId: BAG, face: "f", rests: "sealed-pending", carried: true });
    expect(carried).toMatch(/stood at rest sealed-pending from an earlier boot/);
    expect(carried).not.toMatch(COPULA);
  });
});

describe("the sign book tells the signer's own word", () => {
  it("SP7 — a refused signature answers the island signer-refused and tells the vessel the signer's own refusal, with its session", async () => {
    const heard: string[] = [];
    const book = new SessionSignBook({ onRefused: (session, verb, why) => heard.push(`${verb}:${session.subject}:${why}`) });
    const frozen: BookedSession = {
      signer: { dropped: false, certificate: {}, sign: async () => ({ refusal: "session-not-live" }) },
      anchor: { kind: "place" }, subject: "face-of-a-lit-sibling",
    };
    const release = book.hold("ask-1", "docstore-seal", frozen);
    const door = book.door(() => ({ place: {} }) as never);
    expect(await door({ op: "sign", ask: "ask-1", verb: "docstore-seal", payload: new Uint8Array([1]) } as never)).toEqual({ refusal: "signer-refused" });
    expect(heard).toEqual(["docstore-seal:face-of-a-lit-sibling:session-not-live"]);
    // THE SIGNER NEVER READ DROPPED, so the book's own standing reading still names it: only the sealed rest's `signs` passes over it.
    expect(book.standing()).toEqual([frozen]);
    release();
  });
});

describe("a sealed-pending value binds the face it waited for", () => {
  it("SP8 — held for face A, its document remapped under face B: B's read refuses, carries nothing and signs nothing; A's still opens", async () => {
    const w = world();
    const a = await vessel(w, "a");
    const b = await vessel(w, "b");
    // ONE VESSEL, ONE KEY, TWO FACES: the vessel's key serves both, so the key alone tells no face from another.
    const key = mintHeldRestKey();
    const inner = memoryAdapter();
    const forA = standRest(a, inner, key);
    const saved = change(41);
    await forA.rest.store.save(["doc", "incremental", "k0"], saved);
    expect(forA.held.map((h) => `${h.refusal}:${h.rests}:${h.face}`)).toEqual([`save-unbooked:sealed-pending:${forA.face}`]);
    const atRest = Uint8Array.from(inner.bytes.get(["doc", "incremental", "k0"].join("\u0000"))!);

    // THE NEXT PROCESS MAPS THE SAME DOCUMENT UNDER FACE B'S BAG (a control record that moved, a sibling's slot naming it).
    const afterKill = memoryAdapter(inner);
    const forB = standRest(b, afterKill, key);
    expect(forB.face).not.toBe(forA.face);
    await expect(forB.rest.store.loadRange(["doc"])).rejects.toThrow(/sealed document store/);
    await expect(forB.rest.store.load(["doc", "incremental", "k0"])).rejects.toThrow(/sealed document store/);
    // NEVER CARRIED, NEVER SIGNED: nothing joined B's wait, B's session seals nothing of it, and the value rests as it rested.
    expect(forB.rest.store.waiting("doc")).toBe(0);
    expect(forB.held).toEqual([]);
    expect(await forB.rest.rebook(forB.session("s-face-b"))).toBe(0);
    expect(forB.asked).toEqual([]);
    expect(afterKill.bytes.get(["doc", "incremental", "k0"].join("\u0000"))).toEqual(atRest);

    // CONTROL: the face it waited for reads it back, carries it, and its own session seals it.
    const againA = standRest(a, afterKill, key);
    const read = await againA.rest.store.loadRange(["doc"]);
    expect(read.map((c) => c.data)).toEqual([saved]);
    expect(againA.held.map((h) => `${h.refusal}:${h.carried === true}:${h.face}`)).toEqual([`save-unbooked:true:${againA.face}`]);
    expect(await againA.rest.rebook(againA.session("s-face-a"))).toBe(1);
    expect(againA.rest.store.waiting("doc")).toBe(0);
  });

  it("SP8b — a save whose bag no lit face wears rests nothing: bound to no face it would open for any, so it waits in memory alone", async () => {
    const a = await vessel(world(), "a");
    const inner = memoryAdapter();
    const r = standRest(a, inner, mintHeldRestKey(), { bagFace: null });
    await r.rest.store.save(["doc", "incremental", "k0"], change(1));
    expect(r.held.map((h) => `${h.refusal}:${h.rests}:${h.face}`)).toEqual(["save-unmapped:memory:null"]);
    expect(r.rest.store.held().find((h) => h.documentId === "doc")?.pending).toBeUndefined();
    expect([...inner.bytes.keys()].some((k) => k.startsWith("doc"))).toBe(false);
  });
});

describe("an unsolicited peer push lands in the vessel's inbox on arrival", () => {
  const PUSH = "2ieLtAdTzp8jRAwUFaEDx8h3brkj";
  /** A vessel's store over `inner` whose roster names `named` alone and whose map names no bag: every other document arrives
   *  unsolicited. `key` reads fresh at each ask (an unlock brings it into reach). */
  function inboxStore(inner: Adapter, key: () => HeldRestKey | null, named: Set<string>) {
    const held: HeldNotice[] = [];
    const store = new SealedDocumentStore({
      inner, namesClear: (id) => named.has(id), waitOverSealed: true, vesselKey: key,
      bagOf: () => null, sessionFace: () => null, sessionOf: () => null,
      seal: async () => ({ refusal: "signer-unavailable" }) as never, open: async () => ({ refusal: "value-absent" }) as never,
      onHeld: (h) => held.push(h),
    });
    return { store, held };
  }

  it("SP9 RED — the measured case: a peer's push rests in the inbox at receipt, reads kept, survives a kill, and lands clear once named", async () => {
    const key = mintHeldRestKey();
    const inner = memoryAdapter();
    const named = new Set<string>();
    const first = inboxStore(inner, () => key, named);
    const pushed = A.save(A.from({ note: "a-peers-own-words" }, { actor: "aa".repeat(16) as A.ActorId }));
    const more = change(2);
    await first.store.save([PUSH, "snapshot", "a"], pushed);
    await first.store.save([PUSH, "incremental", "b"], more);
    await first.store.save([PUSH, "sync-state", "a-peer-storage-id"], Uint8Array.of(0x43, 0x00));

    // NAMED ON ARRIVAL: each content save rests at its own key sealed under the vessel's key; no clear byte, no face's pointer.
    const atRest = chunksOf(inner, PUSH);
    expect(atRest.length).toBe(2);
    for (const data of atRest) { expect(starts(data, AUTOMERGE)).toBe(false); expect(starts(data, POINTER)).toBe(false); }
    expect(first.held).toEqual([{ refusal: "save-unnamed", documentId: PUSH, bagId: null, face: null, rests: "sealed-pending", syncState: false }]);
    // THE CENSUS RECORD READS KEPT: every content save rests; the sync state alone waits in memory, and it carries no content.
    expect(first.store.held()).toEqual([{
      documentId: PUSH, refusal: "save-unnamed", saves: 3, bagId: null, pending: 2, kept: true,
      bytes: pushed.byteLength + more.byteLength + 2, contentFree: false, heldAcross: 2,
    }]);
    expect(first.store.loose(PUSH)).toBe(0);

    // THE KILL: no stand-down; the next process stands over the same rest, and a further push of the document arrives.
    const afterKill = memoryAdapter(inner);
    const second = inboxStore(afterKill, () => key, named);
    const later = change(3);
    await second.store.save([PUSH, "incremental", "c"], later);
    // AN INBOX VALUE NAMES NO SEALED CLASS: the further push still waits unnamed, never `save-unmapped`.
    expect(second.store.heldRefusalOf(PUSH)).toBe("save-unnamed");
    // THE READ CARRIES THE INBOX BACK INTO THE WAIT, each value once, never clear at rest.
    const read = await second.store.loadRange([PUSH]);
    expect(read.map((c) => c.key[2]).sort()).toEqual(["a", "b", "c"]);
    expect(read.find((c) => c.key[2] === "a")!.data).toEqual(pushed);
    expect(second.held.filter((h) => h.carried === true).every((h) => h.rests === "sealed-pending" && h.refusal === "save-unnamed")).toBe(true);
    expect(second.held.some((h) => h.carried === true)).toBe(true);
    expect(second.store.held()).toMatchObject([{ documentId: PUSH, refusal: "save-unnamed", saves: 3, pending: 3, kept: true }]);
    for (const data of chunksOf(afterKill, PUSH)) expect(starts(data, AUTOMERGE)).toBe(false);

    // THE ROSTER NAMES IT: every save lands clear as the engine wrote it, and nothing waits.
    named.add(PUSH);
    await second.store.reseal();
    expect(afterKill.bytes.get([PUSH, "snapshot", "a"].join("\u0000"))).toEqual(pushed);
    expect(afterKill.bytes.get([PUSH, "incremental", "c"].join("\u0000"))).toEqual(later);
    expect(second.store.held()).toEqual([]);
  });

  it("SP9b CONTROL — with the vessel's key out of reach the push waits in memory alone and stays owed; the key in reach rests it in the inbox", async () => {
    const inner = memoryAdapter();
    let key: HeldRestKey | null = null;
    const r = inboxStore(inner, () => key, new Set());
    await r.store.save([PUSH, "incremental", "a"], change(1));
    expect(r.held.map((h) => `${h.refusal}:${h.rests}`)).toEqual(["save-unnamed:memory"]);
    expect(r.store.held()[0]?.kept).toBeUndefined();
    expect(r.store.loose(PUSH)).toBe(1);
    expect(chunksOf(inner, PUSH)).toEqual([]);
    // THE UNLOCK: the key comes into reach and the map moves; the waiting save rests in the inbox, and the record reads kept.
    key = mintHeldRestKey();
    await r.store.reseal();
    expect(r.store.held()).toMatchObject([{ documentId: PUSH, refusal: "save-unnamed", saves: 1, pending: 1, kept: true }]);
    expect(chunksOf(inner, PUSH).length).toBe(1);
    expect(starts(chunksOf(inner, PUSH)[0]!, AUTOMERGE)).toBe(false);
  });
});

describe("a receipt means disk (ruling 2026-12-09, acknowledge only after durable)", () => {
  /** The receipt as both hosts ask it, reading this store's holds: the refusal's text, or null where it issued. */
  const receiptOf = async (repo: Repo, store: SealedDocumentStore, documentId: string): Promise<string | null> => {
    const { receiptInStore } = await import("../src/receipt-with-heads.js");
    try {
      await receiptInStore(repo, [documentId as never], undefined, undefined, { heldOf: (id) => store.heldRefusalOf(id), looseOf: (id) => store.loose(id) });
      return null;
    } catch (error) { return error instanceof Error ? error.message : String(error); }
  };

  it("RD1 — a save held unbooked in memory alone refuses the receipt by name; CONTROL: the vessel's key in reach rests it sealed-pending, and the receipt issues", async () => {
    const a = await vessel(world(), "a");
    const loose = standRest(a, memoryAdapter(), null);
    const repo = loose.seat(new Repo({ storage: loose.rest.store, network: [] }));
    const doc = repo.create<{ note?: string }>();
    doc.change((d) => { d.note = "no session books this"; });
    await repo.flush();
    expect(loose.held.some((h) => h.refusal === "save-unbooked" && h.rests === "memory")).toBe(true);
    expect(await receiptOf(repo, loose.rest.store, doc.documentId)).toMatch(new RegExp(`^save-rests-in-memory: ${doc.documentId} \\(\\d+ save\\(s\\) held save-unbooked\\)`));

    const kept = standRest(a, memoryAdapter(), mintHeldRestKey());
    const keptRepo = kept.seat(new Repo({ storage: kept.rest.store, network: [] }));
    const keptDoc = keptRepo.create<{ note?: string }>();
    keptDoc.change((d) => { d.note = "no session books this either"; });
    await keptRepo.flush();
    expect(kept.held.every((h) => h.rests === "sealed-pending")).toBe(true);
    expect(kept.rest.store.loose(keptDoc.documentId)).toBe(0);
    expect(await receiptOf(keptRepo, kept.rest.store, keptDoc.documentId)).toBeNull();
  });

  it("RD2 — a save held unsealed (the signer refuses) with no key in reach refuses the receipt by name", async () => {
    const a = await vessel(world(), "a");
    const r = standRest(a, memoryAdapter(), null);
    const repo = r.seat(new Repo({ storage: r.rest.store, network: [] }));
    const seated = r.session("s-refusing");
    r.watch.standing = seated;
    const doc = repo.create<{ note?: string }>();
    doc.change((d) => { d.note = "sealed"; });
    await repo.flush();
    seated.signer.refuses = true;
    doc.change((d) => { d.note = "the signer refuses this"; });
    await repo.flush();
    expect(r.held.some((h) => h.refusal === "save-unsealed" && h.rests === "memory")).toBe(true);
    expect(await receiptOf(repo, r.rest.store, doc.documentId)).toMatch(/^save-rests-in-memory: .*held save-unsealed/);
  });
});
