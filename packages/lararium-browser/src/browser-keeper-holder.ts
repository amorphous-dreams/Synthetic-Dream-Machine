/**
 * browser-keeper-holder — THE BROWSER KEYSTORE, seen through the keeper's holder port (`@lararium/mesh/keeper-serve`), so the one
 * session server a node's pūlama runs serves a browser vessel too.
 *
 * ── ONE HOME, ITS RECORDS BY NAME ───────────────────────────────────────────────────────────────────
 * The browser keeps its custody in one IndexedDB `keystore`, so the port names one home, `keystore`, and a record rides by its own
 * keystore name (`walk/<gate>`, `secret-home`, `face-atom/<G>`, …). What crosses is each record's bytes as its own codec writes them
 * (`custodyRecordBytes`); the vessel side reads the value back with the same codec, so no frame carries anything a record door would not.
 *
 * ── WHICH RECORD A NAME NAMES ───────────────────────────────────────────────────────────────────────
 *   place records   the place tree's records (`isCustodyRecord`): hot, served to a session as the node serves its hot records
 *   face records    a face-private record (`faceRecordOf`): hot under its own face's key, selected by its PersonaGroup, so a session's
 *                lit set governs it as the node's lit set governs a face record
 *   ward records    a face root and a ward key (`isWardRecord`): warded, `needs-the-human`
 *   floor-rest   the floor's rest seed: no session reads it; the holder DERIVES the floor's rest key from it under
 *                `FLOOR_REST_KEY_INFO` (the bytes a node's custody root derives through `custodyDerive`), and the child rides
 *                the session frame, as a node's does. The seed loads (minting once where it stands absent) at each place
 *                unlock before the holder tells `opened`, and zero-fills at the lock; the place reads unlocked only once it holds
 *                the seed, so no session frame ever meets a derivation that cannot answer
 *   cold records    none stand in a browser: each cold door refuses `needs-the-human`
 *
 * ── THE FACE INDEX NAMES THE ORDINALS ────────────────────────────────────────────────────────────
 * An index entry's place names its face's ordinal, a cleared face's tombstone keeping its place, as the node's face index does.
 * The holder mirrors the index (read once at seating, then each write the face custody module tells), so the server's
 * synchronous standing reads it without a store round trip.
 *
 * ── THE LIFE ─────────────────────────────────────────────────────────────────────────────────────
 * A browser vessel names its life where the caller seats it (`hearthLife`); a holder seated with none names no life, and its
 * sessions stand with none (a close then waits on the operator's hand, never on a clock).
 *
 * The keys stay in the custody modules' own maps on this thread: no method here hands one out.
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-custody
 */
import { PulamaRefused, type RecordReading } from "@lararium/mesh/keeper-wire";
import type { KeeperFaceRef, KeeperFaceStanding, KeeperHolder, KeeperRecordClass, KeeperRecordUpdate } from "@lararium/mesh/keeper-serve";
import { ADMITTED_ROOTS_RECORD } from "./browser-keeper-admit.js";
import {
  BrowserCustodyRefused, browserCustodyUnlocked, custodyRecordBytes, faceRecordOf, isCustodyRecord, isWardRecord, onBrowserCustodyLock,
  onBrowserCustodyUnlock, openedCustodySlot, overwriteBrowserCustody, readKeystoreRecord, withCustodyAct, withCustodyRecords,
  writeKeystoreRecord, custodyRecordValue,
} from "./browser-custody.js";
import {
  FaceCustodyRefused, faceGroupDigest, heldFaceIds, heldFaceOf, lockFaceCustody, onFaceIndex, onFaceSeat, overwriteEveryFaceCustody,
  readFaceIndexEntries, type FaceIndexEntryPublic,
} from "./browser-face-custody.js";
import { browserWardStands, readBrowserWardKey } from "./browser-ward-tree.js";
import { ATTEMPT_BUDGET } from "@lararium/mesh/attempt-budget";
import { FLOOR_REST_KEY_INFO } from "@lararium/mesh/domains";
import { HELD_REST_KEY_LEN, seedFloorDoor } from "@lararium/mesh/held-rest-key";

import { KEYSTORE_HOME } from "./keeper-seat.js";
export { KEYSTORE_HOME };

const LIFE_SHAPE = /^[0-9a-f]{32}$/;
const FLOOR_REST_RECORD = "floor-rest";

/** A record's value as its reading: the bytes its codec writes, absent, or locked by name. Any other refusal raises. */
async function readingOf(record: string, read: () => Promise<unknown>): Promise<RecordReading> {
  try {
    const value = await read();
    return value === undefined ? { reading: "absent" } : { reading: "opens", plaintext: custodyRecordBytes(record, value) };
  } catch (e) {
    if (e instanceof BrowserCustodyRefused && e.reading === "sealed-locked") return { reading: "locked" };
    if (e instanceof FaceCustodyRefused && e.reading === "face-locked") return { reading: "locked" };
    if (e instanceof FaceCustodyRefused && e.reading === "no-custody-slot") return { reading: "absent" };
    throw e;
  }
}

const plaintextOf = (r: RecordReading): Uint8Array | null => (r.reading === "opens" ? r.plaintext : null);

/** The browser keystore of vessel `idbName` as the keeper's holder port. `dispose` lets go of every listener it seated. */
export async function browserKeeperHolder(idbName: string, opts: { readonly life?: () => string | null } = {}): Promise<KeeperHolder & { dispose(): void; settled(): Promise<void> }> {
  let index: ReadonlyArray<FaceIndexEntryPublic | null> = await readFaceIndexEntries(idbName);
  /** Each face's opening, as this holder numbers its seats: a lock and re-seat names a new one. */
  const openings = new Map<string, number>();
  let nextOpening = 1;
  for (const custodyId of heldFaceIds(idbName)) openings.set(custodyId, nextOpening++);
  const opened = new Set<() => void>(), closed = new Set<() => void>();
  const tell = (set: Set<() => void>): void => { for (const l of [...set]) l(); };

  // THE FLOOR'S REST SEED, held while the place stands unlocked: loaded (minted once where absent) before `opened` tells.
  let seed: Uint8Array | null = null;
  const dropSeed = (): void => { seed?.fill(0); seed = null; };
  const loadSeed = async (): Promise<void> => {
    if (!browserCustodyUnlocked(idbName)) return;
    const held = await withCustodyRecords(idbName, async (records) => {
      const standing = await records.read(FLOOR_REST_RECORD);
      if (standing instanceof Uint8Array && standing.length === HELD_REST_KEY_LEN) return Uint8Array.from(standing);
      if (standing !== undefined) throw new Error("[browser-keeper-holder] the floor-rest record reads malformed");
      const minted = globalThis.crypto.getRandomValues(new Uint8Array(HELD_REST_KEY_LEN));
      await records.write(FLOOR_REST_RECORD, minted);
      return minted;
    });
    if (!browserCustodyUnlocked(idbName)) { held.fill(0); return; }
    dropSeed();
    seed = held;
  };
  let loading: Promise<void> = loadSeed().catch((e: unknown) => { console.warn("[keeper-holder] the floor's rest seed did not load:", e); });
  await loading;
  const unseats = [
    onFaceIndex(idbName, (entries) => { index = entries; }),
    onFaceSeat(idbName, (custodyId, open) => {
      if (open) { openings.set(custodyId, nextOpening++); tell(opened); } else { openings.delete(custodyId); tell(closed); }
    }),
    onBrowserCustodyUnlock(idbName, () => {
      loading = loadSeed().then(() => tell(opened), (e: unknown) => { console.warn("[keeper-holder] the floor's rest seed did not load:", e); });
    }),
    onBrowserCustodyLock(idbName, () => { dropSeed(); tell(closed); }),
  ];

  const record = (home: string, file: string): string => {
    if (home !== KEYSTORE_HOME) throw new PulamaRefused("pulama-frame-malformed", `a browser keystore names one home, ${KEYSTORE_HOME}`);
    if (file === FLOOR_REST_RECORD) throw new PulamaRefused("needs-the-human", "the floor's rest seed derives at the keeper; no session reads it");
    return file;
  };
  const noCold = (): never => { throw new PulamaRefused("needs-the-human", "a browser keystore holds no cold record"); };

  const standingOf = async (face: KeeperFaceRef): Promise<KeeperFaceStanding | null> => {
    const live = (await readFaceIndexEntries(idbName));
    index = live;
    let ordinal = -1;
    if ("ordinal" in face) ordinal = live[face.ordinal] ? face.ordinal : -1;
    else if ("custodyId" in face) ordinal = live.findIndex((e) => e?.custodyId === face.custodyId);
    else if ("group" in face) { const digest = await faceGroupDigest(face.group); ordinal = live.findIndex((e) => e?.group === digest); }
    if (ordinal < 0) return null;
    const entry = live[ordinal]!;
    return { ordinal, custodyId: entry.custodyId, group: entry.group, ask: null, unlocked: heldFaceOf(idbName, entry.custodyId) !== null };
  };

  return {
    isUnlocked: () => browserCustodyUnlocked(idbName) && seed !== null,
    attemptsLeft: () => ATTEMPT_BUDGET,
    openedSlot: () => openedCustodySlot(idbName),
    unlockedFaces: () => heldFaceIds(idbName),
    faceOpening: (custodyId) => { const n = openings.get(custodyId); return n === undefined ? null : String(n); },
    onOpened: (l) => { opened.add(l); return () => { opened.delete(l); }; },
    onClosed: (l) => { closed.add(l); return () => { closed.delete(l); }; },
    derive: (domain) => {
      if (domain !== FLOOR_REST_KEY_INFO) throw new PulamaRefused("derive-unregistered", `a browser keeper derives under ${FLOOR_REST_KEY_INFO} alone (${domain})`);
      if (seed === null) throw new PulamaRefused("pulama-locked", "the place stands locked, so the floor's rest seed rests unread");
      return seedFloorDoor(seed)(domain);
    },
    readRecord: (home, file) => { const r = record(home, file); return readingOf(r, () => readKeystoreRecord(idbName, r)); },
    writeRecord: (home, file, plaintext) => { const r = record(home, file); return writeKeystoreRecord(idbName, r, custodyRecordValue(r, plaintext)); },
    updateRecord: <T>(home: string, file: string, decide: (standing: RecordReading) => KeeperRecordUpdate<T>): Promise<T> => {
      const r = record(home, file);
      return withCustodyRecords(idbName, async (records) => {
        const { plaintext, value } = decide(await readingOf(r, () => records.read(r)));
        if (plaintext !== null) await records.write(r, custodyRecordValue(r, plaintext));
        return value;
      });
    },
    updateColdRecord: noCold,
    removeRecord: (home, file, when) => {
      const r = record(home, file);
      return withCustodyRecords(idbName, async (records) => {
        const bytes = plaintextOf(await readingOf(r, () => records.read(r)));
        if (bytes === null) return false;
        try { if (when && !when(bytes)) return false; } finally { bytes.fill(0); }
        await records.delete(r);
        return true;
      });
    },
    removeColdRecord: noCold,
    openColdRecord: noCold,
    moveRecord: (home, source, destination, expected) => {
      const from = record(home, source), to = record(home, destination);
      return withCustodyRecords(idbName, async (records) => {
        const bytes = plaintextOf(await readingOf(from, () => records.read(from)));
        const same = bytes !== null && bytes.length === expected.length && bytes.every((b, i) => b === expected[i]);
        bytes?.fill(0);
        if (!same) throw new PulamaRefused("move-source-moved", `${from} no longer holds the bytes the move names; nothing moved`);
        await records.write(to, custodyRecordValue(to, expected));
        await records.delete(from);
      });
    },
    withRecords: (act) => withCustodyRecords(idbName, (records) => act({
      // A claim's read keeps the lock's refusal: a locked record never reads as absent inside a decision.
      read: async (home, file) => { const r = record(home, file); const value = await records.read(r); return value === undefined ? null : custodyRecordBytes(r, value); },
      remove: async (home, file, when) => {
        const r = record(home, file);
        const bytes = plaintextOf(await readingOf(r, () => records.read(r)));
        if (bytes === null) return false;
        try { if (when && !when(bytes)) return false; } finally { bytes.fill(0); }
        await records.delete(r);
        return true;
      },
      write: async (home, file, plaintext) => { const r = record(home, file); await records.write(r, custodyRecordValue(r, plaintext)); },
    })),
    exclusive: (act) => withCustodyAct(idbName, "exclusive", act),
    faceStanding: standingOf,
    wardPublicKey: async (face) => {
      const found = await standingOf(face);
      if (found === null || !(await browserWardStands(idbName, found.custodyId))) return null;
      return readBrowserWardKey(idbName, found.custodyId);
    },
    lockFace: async (custodyId) => { const face = heldFaceOf(idbName, custodyId); if (face !== null) lockFaceCustody(idbName, face); },
    lock: async () => { overwriteEveryFaceCustody(idbName); await overwriteBrowserCustody(idbName); },
    isHome: (home) => home === KEYSTORE_HOME,
    classify: (home, file): KeeperRecordClass => {
      if (home !== KEYSTORE_HOME) return { kind: "unknown" };
      if (isWardRecord(file)) return { kind: "warded" };
      // THE KEEPER'S OWN ADMISSIONS reach no session (each session record refuses `needs-the-human`, as a warded record does): a
      // vessel that could write them would admit itself, and only the person's hand admits.
      if (file === ADMITTED_ROOTS_RECORD) return { kind: "warded" };
      const face = faceRecordOf(file);
      if (face) return { kind: "face", cold: false, record: face.record.split("/")[0]!, selector: { group: face.face } };
      if (isCustodyRecord(file)) return { kind: "node", cold: false, record: file.split("/")[0]! };
      return { kind: "unknown" };
    },
    faceIds: () => index.map((e) => e?.custodyId ?? null),
    hearthLife: () => opts.life?.() ?? null,
    isLife: (value): value is string => typeof value === "string" && LIFE_SHAPE.test(value),
    settled: () => loading,
    dispose: () => { for (const u of unseats) u(); dropSeed(); },
  };
}
