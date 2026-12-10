/**
 * browser-keeper-holder — THE BROWSER KEYSTORE, seen through the keeper's holder port (`@lararium/mesh/keeper-serve`), so the one
 * session server a node's pūlama runs serves a browser vessel too.
 *
 * ── ONE HOME, ITS ROWS BY NAME ───────────────────────────────────────────────────────────────────
 * The browser keeps its custody in one IndexedDB `keystore`, so the port names one home, `keystore`, and a row rides by its own
 * keystore name (`vessel-key`, `walk/<gate>`, `face-atom/<G>`, …). What crosses is each row's bytes as its own codec writes them
 * (`custodyRowBytes`); the vessel side reads the value back with the same codec, so no frame carries anything a row door would not.
 *
 * ── WHICH ROW A NAME NAMES ───────────────────────────────────────────────────────────────────────
 *   place rows   the place tree's rows (`isCustodyRecord`): hot, served to a session as the node serves its hot rows
 *   face rows    a face-private row (`faceRecordOf`): hot under its own face's key, selected by its PersonaGroup, so a session's
 *                lit set governs it as the node's lit set governs a face row
 *   ward rows    a face root and a ward key (`isWardRow`): warded, `needs-the-human`
 *   cold rows    none stand in a browser: each cold door refuses `needs-the-human`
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
import {
  BrowserCustodyRefused, browserCustodyUnlocked, custodyRowBytes, faceRecordOf, isCustodyRecord, isWardRow, onBrowserCustodyLock,
  onBrowserCustodyUnlock, openedCustodySlot, overwriteBrowserCustody, readKeystoreRecord, withCustodyAct, withCustodyRecords,
  writeKeystoreRecord, custodyRowValue,
} from "./browser-custody.js";
import {
  FaceCustodyRefused, faceGroupDigest, heldFaceIds, heldFaceOf, lockFaceCustody, onFaceIndex, onFaceSeat, overwriteEveryFaceCustody,
  readFaceIndexEntries, type FaceIndexEntryPublic,
} from "./browser-face-custody.js";
import { browserWardStands, readBrowserWardKey } from "./browser-ward-tree.js";
import { ATTEMPT_BUDGET } from "@lararium/mesh/attempt-budget";

import { KEYSTORE_HOME } from "./keeper-seat.js";
export { KEYSTORE_HOME };

const LIFE_SHAPE = /^[0-9a-f]{32}$/;

/** A row's value as its reading: the bytes its codec writes, absent, or locked by name. Any other refusal raises. */
async function readingOf(row: string, read: () => Promise<unknown>): Promise<RecordReading> {
  try {
    const value = await read();
    return value === undefined ? { reading: "absent" } : { reading: "opens", plaintext: custodyRowBytes(row, value) };
  } catch (e) {
    if (e instanceof BrowserCustodyRefused && e.reading === "sealed-locked") return { reading: "locked" };
    if (e instanceof FaceCustodyRefused && e.reading === "face-locked") return { reading: "locked" };
    if (e instanceof FaceCustodyRefused && e.reading === "no-custody-slot") return { reading: "absent" };
    throw e;
  }
}

const plaintextOf = (r: RecordReading): Uint8Array | null => (r.reading === "opens" ? r.plaintext : null);

/** The browser keystore of vessel `idbName` as the keeper's holder port. `dispose` lets go of every listener it seated. */
export async function browserKeeperHolder(idbName: string, opts: { readonly life?: () => string | null } = {}): Promise<KeeperHolder & { dispose(): void }> {
  let index: ReadonlyArray<FaceIndexEntryPublic | null> = await readFaceIndexEntries(idbName);
  /** Each face's opening, as this holder numbers its seats: a lock and re-seat names a new one. */
  const openings = new Map<string, number>();
  let nextOpening = 1;
  for (const fcid of heldFaceIds(idbName)) openings.set(fcid, nextOpening++);
  const opened = new Set<() => void>(), closed = new Set<() => void>();
  const tell = (set: Set<() => void>): void => { for (const l of [...set]) l(); };
  const unseats = [
    onFaceIndex(idbName, (entries) => { index = entries; }),
    onFaceSeat(idbName, (fcid, open) => {
      if (open) { openings.set(fcid, nextOpening++); tell(opened); } else { openings.delete(fcid); tell(closed); }
    }),
    onBrowserCustodyUnlock(idbName, () => tell(opened)),
    onBrowserCustodyLock(idbName, () => tell(closed)),
  ];

  const row = (home: string, file: string): string => {
    if (home !== KEYSTORE_HOME) throw new PulamaRefused("pulama-frame-malformed", `a browser keystore names one home, ${KEYSTORE_HOME}`);
    return file;
  };
  const noCold = (): never => { throw new PulamaRefused("needs-the-human", "a browser keystore holds no cold row"); };

  const standingOf = async (face: KeeperFaceRef): Promise<KeeperFaceStanding | null> => {
    const live = (await readFaceIndexEntries(idbName));
    index = live;
    let ordinal = -1;
    if ("ordinal" in face) ordinal = live[face.ordinal] ? face.ordinal : -1;
    else if ("fcid" in face) ordinal = live.findIndex((e) => e?.fcid === face.fcid);
    else if ("group" in face) { const digest = await faceGroupDigest(face.group); ordinal = live.findIndex((e) => e?.group === digest); }
    if (ordinal < 0) return null;
    const entry = live[ordinal]!;
    return { ordinal, fcid: entry.fcid, group: entry.group, ask: null, unlocked: heldFaceOf(idbName, entry.fcid) !== null };
  };

  return {
    isUnlocked: () => browserCustodyUnlocked(idbName),
    attemptsLeft: () => ATTEMPT_BUDGET,
    openedSlot: () => openedCustodySlot(idbName),
    unlockedFaces: () => heldFaceIds(idbName),
    faceOpening: (fcid) => { const n = openings.get(fcid); return n === undefined ? null : String(n); },
    onOpened: (l) => { opened.add(l); return () => { opened.delete(l); }; },
    onClosed: (l) => { closed.add(l); return () => { closed.delete(l); }; },
    derive: (domain) => { throw new PulamaRefused("derive-unregistered", `a browser keeper derives under no domain (${domain})`); },
    readRecord: (home, file) => { const r = row(home, file); return readingOf(r, () => readKeystoreRecord(idbName, r)); },
    writeRecord: (home, file, plaintext) => { const r = row(home, file); return writeKeystoreRecord(idbName, r, custodyRowValue(r, plaintext)); },
    updateRecord: <T>(home: string, file: string, decide: (standing: RecordReading) => KeeperRecordUpdate<T>): Promise<T> => {
      const r = row(home, file);
      return withCustodyRecords(idbName, async (rows) => {
        const { plaintext, value } = decide(await readingOf(r, () => rows.read(r)));
        if (plaintext !== null) await rows.write(r, custodyRowValue(r, plaintext));
        return value;
      });
    },
    updateColdRecord: noCold,
    removeRecord: (home, file, when) => {
      const r = row(home, file);
      return withCustodyRecords(idbName, async (rows) => {
        const bytes = plaintextOf(await readingOf(r, () => rows.read(r)));
        if (bytes === null) return false;
        try { if (when && !when(bytes)) return false; } finally { bytes.fill(0); }
        await rows.delete(r);
        return true;
      });
    },
    removeColdRecord: noCold,
    openColdRecord: noCold,
    moveRecord: (home, source, destination, expected) => {
      const from = row(home, source), to = row(home, destination);
      return withCustodyRecords(idbName, async (rows) => {
        const bytes = plaintextOf(await readingOf(from, () => rows.read(from)));
        const same = bytes !== null && bytes.length === expected.length && bytes.every((b, i) => b === expected[i]);
        bytes?.fill(0);
        if (!same) throw new PulamaRefused("move-source-moved", `${from} no longer holds the bytes the move names; nothing moved`);
        await rows.write(to, custodyRowValue(to, expected));
        await rows.delete(from);
      });
    },
    withRecords: (act) => withCustodyRecords(idbName, (rows) => act({
      // A claim's read keeps the lock's refusal: a locked row never reads as absent inside a decision.
      read: async (home, file) => { const r = row(home, file); const value = await rows.read(r); return value === undefined ? null : custodyRowBytes(r, value); },
      remove: async (home, file, when) => {
        const r = row(home, file);
        const bytes = plaintextOf(await readingOf(r, () => rows.read(r)));
        if (bytes === null) return false;
        try { if (when && !when(bytes)) return false; } finally { bytes.fill(0); }
        await rows.delete(r);
        return true;
      },
      write: async (home, file, plaintext) => { const r = row(home, file); await rows.write(r, custodyRowValue(r, plaintext)); },
    })),
    exclusive: (act) => withCustodyAct(idbName, "exclusive", act),
    faceStanding: standingOf,
    wardPublicKey: async (face) => {
      const found = await standingOf(face);
      if (found === null || !(await browserWardStands(idbName, found.fcid))) return null;
      return readBrowserWardKey(idbName, found.fcid);
    },
    lockFace: async (fcid) => { const face = heldFaceOf(idbName, fcid); if (face !== null) lockFaceCustody(idbName, face); },
    lock: async () => { overwriteEveryFaceCustody(idbName); await overwriteBrowserCustody(idbName); },
    isHome: (home) => home === KEYSTORE_HOME,
    classify: (home, file): KeeperRecordClass => {
      if (home !== KEYSTORE_HOME) return { kind: "unknown" };
      if (isWardRow(file)) return { kind: "warded" };
      const face = faceRecordOf(file);
      if (face) return { kind: "face", cold: false, row: face.row.split("/")[0]!, selector: { group: face.face } };
      if (isCustodyRecord(file)) return { kind: "node", cold: false, row: file.split("/")[0]! };
      return { kind: "unknown" };
    },
    faceIds: () => index.map((e) => e?.fcid ?? null),
    hearthLife: () => opts.life?.() ?? null,
    isLife: (value): value is string => typeof value === "string" && LIFE_SHAPE.test(value),
    dispose: () => { for (const u of unseats) u(); },
  };
}
