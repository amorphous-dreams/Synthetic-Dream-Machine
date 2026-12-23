/**
 * browser-custody — the browser keystore's place tree, and the one record door every custody record rides; a face root rests under its ward.
 *
 * ── WHAT RESTS WHERE ─────────────────────────────────────────────────────────────────────────────
 * The vessel's IndexedDB `keystore` keeps two kinds of custody record (k15-custody-step-zero#/record-census-browser).
 * THE PLACE RECORDS rest under this browser's own place tree (`custody-slots`), each sealed at `sealed/R` under the place key, its
 * AEAD binding the carrier name `browser-keystore/R`, so bytes moved from one record to another open nowhere. Two kinds stand
 * there, sorted by capability (the 2026-10-19 sort), beside the ward's public roster (below):
 *   `floor-rest`  F: the floor's rest seed; the keeper DERIVES the floor's rest key from it (`FLOOR_REST_KEY_INFO`) and no
 *                 session reads it. It may stand clear before the place tree binds, the throwaway rung.
 *   `walk/<gate>` F: the walk a carried invite opens, taken at the boot before any face stands. It holds the invite, the
 *                 wallet's blind tokens and the hearth-signed grant over a per-Nexus public leaf: a walk at that hearth, no
 *                 face secret. A carry receipt (a document key the face's carry secret derives) would read D, and the walk
 *                 store refuses one by name (`walk-receipt-unhomed`, `browser-walk.ts`).
 *   `secret-home` S: the vessel's secret home's address, its document id and the held key its rest seals it under
 *                 (`browser-secret-home.ts`). The home holds this vessel's group-secret seals, dyads and Keyhive cap events.
 * THE FACE RECORDS rest under their own face's tree (`browser-face-custody.ts`, `face-sealed/<custodyId>/<record>`), each named by the
 * face's PersonaGroup and never by a handle index: `veil-archive-g<G>`, `face-atom/<G>`, `face-anchor/<G>`,
 * `face-address-secret/<G>`, `vessel-face-tag/<G>`, `fleet-join-pending/<G>`, `vessel-face-key/<G>|<nexus>|<faceKey>`,
 * `nexus-key/<G>/<aid>`, `promoted/<G>`, `kapae/<G>`, `veil-lift/<G>` and `face-record/<G>/<record>`. A face record never rests under the place tree, and no face's record
 * rests before its own tree binds (`no-custody-slot`). Every other keystore record (`catalog-url`, public by construction)
 * stays as it stood.
 * THE VESSEL KEY rests outside custody, as a node's `.vessel-key.json` rests beside its KEL: clear in the `bootstrap` store
 * beside `place-kel` (`browser-vessel-identity.ts`). It routes the vessel and signs the place KEL alone; no keeper holds it.
 *
 * ── A FACE'S ROOT AND WARD KEY REST UNDER ITS WARD ───────────────────────────────────────────────
 * A face's ROOT, and a face's WARD KEY (the co-sign signer), rest elsewhere: each under a ward of its own (`browser-ward-tree.ts`,
 * `ward-core.ts`, seat-harness#/the-ward), whose key no slot of any tree here wraps. No door here reads, writes, moves or removes
 * one: each refuses `ward-needs-fresh-unlock` by name. The ward's roster (`persona-root-roster`: each held root's face tree and its
 * PUBLIC key, no seed) rests sealed under the place tree beside it.
 *
 * ── A FACE RECORD NEVER RESTS UNDER THE PLACE TREE ──────────────────────────────────────────────────
 * A face record standing under the place tree (clear or sealed), or a custody record spelled by handle index (`persona-root-h<N>`,
 * `nexus-key/h<N>/…`), names no face: the boot refuses `face-record-shared` and the record door `face-names-a-handle`.
 *
 * ── ONE WRITER ───────────────────────────────────────────────────────────────────────────────────
 * Every place byte and the tree itself pass through the mesh's one writer (`sealed-writer.ts`) over an IndexedDB
 * `CustodyIo` port (`browserKeystoreCustodyIo`): the tree key in hand proves itself against the standing tree, a write
 * seals to a sidecar, reads it back, opens it, and only then renames over the carrier. A write never replaces a
 * sealed carrier until the new seal reopens. The act lock (`lares:custody-act:<idbName>`) keeps record doors outside a
 * custody act; the writer lock (`lares:custody:<idbName>`) holds each mesh write inside it.
 *
 * ── THE REFUSAL DESTROYS NOTHING ─────────────────────────────────────────────────────────────────
 * A route that opens no slot reads `no-slot-opens` and the act writes nothing at all: no attempt counter, no
 * settle, no cleanup. A mistyped passphrase once destroyed an identity archive; here it reaches no write.
 *
 * ── LOCKED AND UNLOCKED ──────────────────────────────────────────────────────────────────────────
 * An unlock holds the opened place key in this thread's memory alone, keyed by vessel; `lockBrowserCustody` drops it, and a
 * fresh thread starts locked. While the place tree stands sealed and locked, every place reader and writer refuses
 * `sealed-locked` by name: nothing mints over a sealed seed and nothing writes a clear record beside the tree. A clear
 * place record standing beside the tree (a fault between steps) reads `unsettled`: the next unlock moves it under the seal
 * when its sealed carrier stands absent or equal, and never chooses between two different values.
 *
 * ── THE CLEAR-PASSWORD ACT ASKS THROUGH THE CONFIRM DOOR ─────────────────────────────────────────
 * Returning the place records to the clear takes the route AND a person's answer, asked the way the wiki asks
 * (`$tw.utils.confirm`, `lar:///ha.ka.ba/lares/docs/pono/dreamdom#/the-question`): the door answers false on the
 * first ask, the question parks, and the act abandons having written nothing; the person's "yes" re-dispatches the
 * asking message, the act runs from the top, and the door answers true on that pass. No closure resumes and no
 * blocking prompt stands. A face's own clear names that face (`clearFaceCustody`).
 *
 * ── PIN KINDS ────────────────────────────────────────────────────────────────────────────────────
 * A slot binds the mesh's built kinds: a passphrase, a paper sheet the person holds, or a passkey (a WebAuthn PRF output
 * over the pin's salt, the ceremony document's custody route). A passkey never stands as the tree's only route: a first
 * seal under a passkey alone refuses `passkey-alone-refused`, and a passkey slot binds beside a passphrase or paper slot.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-custody
 */
import {
  bindSlot,
  unbindSlot,
  openTreeKey,
  nobleKdf,
  encodeSlotTree,
  decodeSlotTree,
  confirmHeldPaper,
  type Credential,
  type PinSpec,
  type SlotTree,
} from "@lararium/mesh/keyslot-door";
import { mintTreeKey, treeKeyEquals, type TreeKey } from "@lararium/mesh/tree-key-door";
import {
  writeSealedCarrier,
  openSealedCarrier,
  removeSealedCarrier,
  commitSlotTree,
  settleRotation,
  SEALING_SUFFIX,
  ROTATING_SUFFIX,
  type CustodyIo,
  type SealedCarrier,
} from "@lararium/mesh/sealed-writer";
import { constantTimeBytesEqual } from "@lararium/mesh/crypto";
import { isWalkRecord } from "@lararium/mesh/walk-client";
import { VESSEL_LOCKED } from "@lararium/mesh/answer-home";
import { openVesselIdb } from "./browser-vessel-identity.js";
import { clearCustodyQuestion } from "@lararium/mesh/lar-uris";
import { FaceCustodyRefused, readFaceRecord, removeFaceRecord, writeFaceRecord } from "./browser-face-custody.js";
import { KEYSTORE_HOME, credentialsOf, isKeeperRoute, keeperMirrors, keeperSeatOf, ticketRefused, type CustodyRoute, type KeeperMirror, type KeeperRoute, type KeeperSeat, type KeeperSessionDoor } from "./keeper-seat.js";

const STORE = "keystore";
export const CUSTODY_TREE_RECORD = "custody-slots";
export const SEALED_RECORD_PREFIX = "sealed/";
export const KEYSTORE_CARRIER_PREFIX = "browser-keystore/";

/** The floor's rest seed record (`browser-floor-key.ts` `FLOOR_REST_RECORD`): 32 random bytes the floor's rest key derives from. */
const FLOOR_REST_RECORD = "floor-rest";
const CUSTODY_RECORD = /^(?:floor-rest|persona-root-roster|secret-home|admitted-roots|walk\/.+)$/;

/** Is `record` one the place tree wraps: the floor's rest seed, the ward's public roster, the secret home, the keeper's admitted
 *  images (`browser-keeper-admit.ts`; no session reaches it) or a walk. */
export function isCustodyRecord(record: string): boolean { return CUSTODY_RECORD.test(record); }

const hexUtf8 = (s: string): string => [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, "0")).join("");

/** The face-private record spellings: each names its face's PersonaGroup, and rests under that face's tree as the second part. */
const FACE_RECORDS: readonly (readonly [RegExp, (m: RegExpExecArray) => string])[] = [
  [/^veil-archive-g(.+)$/, () => "veil-archive"],
  [/^face-atom\/(.+)$/, () => "face-atom"],
  [/^face-anchor\/(.+)$/, () => "face-anchor"],
  [/^face-address-secret\/(.+)$/, () => "face-address-secret"],
  [/^vessel-face-tag\/(.+)$/, () => "vessel-face-tag"],
  [/^fleet-join-pending\/(.+)$/, () => "fleet-join-pending"],
  [/^promoted\/(.+)$/, () => "promoted"],
  [/^kapae\/(.+)$/, () => "kapae"],
  // The face's private link to the veil that joined it (`browser-veil-lift.ts`): under its own tree alone.
  [/^veil-lift\/(.+)$/, () => "veil-lift"],
  [/^vessel-face-key\/([^|]+)\|([^|]+)\|([^|]+)$/, (m) => `vessel-face-key/${hexUtf8(m[2]!)}/${m[3]!.toLowerCase()}`],
  [/^nexus-key\/([^/]+)\/(.+)$/, (m) => `nexus-key/${hexUtf8(m[2]!)}`],
  // A face record named by its face and record (`faceRecordFile`): the keeper's session spells `readFaceRecord` and kin so.
  [/^face-record\/([^/]+)\/(.+)$/, (m) => m[2]!],
];

/** A face-private record's face (its PersonaGroup) and the record it rests as under that face's own tree; null for any other record. */
export function faceRecordOf(record: string): { readonly face: string; readonly record: string } | null {
  if (HANDLE_RECORD.test(record)) return null;
  for (const [form, inner] of FACE_RECORDS) {
    const m = form.exec(record);
    if (m) return { face: m[1]!, record: inner(m) };
  }
  return null;
}

/** A custody record spelled by handle index, or a vessel Archive: none names a face. (The ward's roster names roots by index
 *  under the ward's law, and rests under the place tree; see the header.) */
const HANDLE_RECORD = /^(?:persona-root-h\d+|nexus-key\/h\d+\/.+|vessel-face-key\/[^|]+\|[^|]+|keyhive-archive)$/;

/** The records a ward holds: a face root's and a face ward key's logical names, and every ward tree and warded record. No custody door reaches one. */
const WARD_RECORD = /^(?:persona-root-h\d+|face-root\/.+|ward-sign\/.+|ward\/.*)$/;
export function isWardRecord(record: string): boolean { return WARD_RECORD.test(record); }

/** A ward act refused by name: no credential and no byte of the root rides the error. */
export class BrowserWardRefused extends Error {
  override readonly name = "BrowserWardRefused";
  constructor(readonly reading: string, detail = "the face root opened to no ward act in this browser", readonly attemptsLeft?: number) { super(`${reading}: ${detail}`); }
}

/** Refuse a ward record at a door of unlocked custody: the root opens only fresh, for one ward act. */
function refuseWardRecord(record: string): void {
  if (isWardRecord(record)) throw new BrowserWardRefused("ward-needs-fresh-unlock", `${record} rests under its face's ward, which opens only fresh from the face's own route for one act; unlocked custody never reaches it`);
}

/** The sealed carrier a custody record rests in once a slot binds. */
export function sealedCarrierOf(record: string): SealedCarrier {
  refuseWardRecord(record);
  if (!isCustodyRecord(record)) throw new Error(`[browser-custody] "${record}" names no custody record`);
  return { name: `${KEYSTORE_CARRIER_PREFIX}${record}`, path: `${SEALED_RECORD_PREFIX}${record}` };
}

export type BrowserCustodyRefusalReading =
  | "sealed-locked" | "no-custody-slot" | "already-sealed" | "not-sealed" | "unsettled" | "tree-unreadable" | "record-unopened" | "torn-without-tree"
  | "face-names-a-handle" | "face-record-shared";

const SAYS: Record<BrowserCustodyRefusalReading, string> = {
  "sealed-locked": "the keystore rests sealed and this page holds no unlock; unlock it with its passphrase first",
  "no-custody-slot": "this secret record needs a passphrase or paper slot before it can be kept",
  "already-sealed": "a slot tree already stands; bind another slot instead of sealing again",
  "not-sealed": "no slot tree stands; the keystore rests in the clear",
  "unsettled": "a clear record stands beside the slot tree; an unlock settles it, and nothing chooses between two values",
  "tree-unreadable": "the slot tree does not read, so no route can be judged against it; nothing was written",
  "record-unopened": "the key this page holds does not open the sealed record; nothing was written",
  "torn-without-tree": "a sealed record stands with no slot tree beside it, so no route can open it; nothing was written",
  "face-names-a-handle": "a face's record names its PersonaGroup, never a local handle index h<N>; this record's shape names no face",
  "face-record-shared": "a face's record rests under this browser's place tree, where no face record rests; nothing here reads that record, and this browser founds afresh once its site data clears",
};

/**
 * Refuse a keystore whose place tree holds a face's record (clear or sealed), or a record spelled by handle index: each face's records
 * rest under its own tree alone. Nothing is read or written past the record names.
 */
export async function refuseSharedTreeFaceRecords(idbName: string): Promise<void> {
  const shared = (await keystoreKeys(idbName)).filter((k) => {
    const record = k.startsWith(SEALED_RECORD_PREFIX) ? k.slice(SEALED_RECORD_PREFIX.length).replace(new RegExp(`(?:${reEscape(SEALING_SUFFIX)}|${reEscape(ROTATING_SUFFIX)})$`), "") : k;
    return HANDLE_RECORD.test(record) || faceRecordOf(record) !== null;
  });
  if (shared.length > 0) throw new BrowserCustodyRefused("face-record-shared", idbName, shared[0], shared.join(", "));
}

/** A custody act or record the keystore's standing state refuses. Nothing was written. */
export class BrowserCustodyRefused extends Error {
  override readonly name = "BrowserCustodyRefused";
  constructor(readonly reading: BrowserCustodyRefusalReading, readonly idbName: string, readonly record?: string, detail?: string) {
    super(`[browser-custody] ${reading} — "${idbName}"${record ? ` record ${record}` : ""}: ${SAYS[reading]}${detail ? ` (${detail})` : ""}`);
  }
  /** THE NAME A CALLER READS, one across platforms: a sealed keystore this page holds no unlock for refuses `vessel-locked`,
   *  the name a node vessel's verb door and the CLI's direct holder answer; every other reading names itself. */
  get refusal(): string { return this.reading === "sealed-locked" ? VESSEL_LOCKED : this.reading; }
}

// ── the page's unlocks ──────────────────────────────────────────────────────────────────────────────

const unlocked = new Map<string, TreeKey>();
/** The slot each held unlock opened through, by vessel: a slot id, never a key. */
const openedSlots = new Map<string, string>();

/** Whether this thread holds the place tree's unlock for a vessel. */
export function browserCustodyUnlocked(idbName: string): boolean {
  const keeper = keeperSeatOf(idbName);
  return keeper ? keeper.mirror().place : unlocked.has(idbName);
}
/** The slot the held unlock opened through, or null where this thread holds none. */
export function openedCustodySlot(idbName: string): string | null {
  const keeper = keeperSeatOf(idbName);
  return keeper ? keeper.mirror().slot : openedSlots.get(idbName) ?? null;
}

/** THE KEEPER'S MIRROR MOVED for store `idbName` (`browser-keeper-client.ts`): the place's unlock and lock listeners hear it here
 *  as they hear this thread's own. */
export function tellPlaceStanding(idbName: string, before: KeeperMirror, after: KeeperMirror): void {
  if (!before.place && after.place) for (const listener of [...unlockListeners.get(idbName) ?? []]) listener();
  if (before.place && !after.place) for (const listener of [...lockListeners.get(idbName) ?? []]) listener();
}

const unlockListeners = new Map<string, Set<() => void>>();
/** Hear this thread's unlock of the vessel: a keeper tells its sessions the holder's standing moved. */
export function onBrowserCustodyUnlock(idbName: string, listener: () => void): () => void {
  const set = unlockListeners.get(idbName) ?? new Set<() => void>();
  set.add(listener); unlockListeners.set(idbName, set);
  return () => { set.delete(listener); };
}

/** Drop this page's unlock of the vessel. The sealed records stay; every custody read refuses until the next unlock. */
export function lockBrowserCustody(idbName: string): void {
  const keeper = keeperSeatOf(idbName);
  if (keeper) { keeper.actNow("lock", [], (m) => ({ ...m, place: false, slot: null })); return; }
  unlocked.delete(idbName);
  openedSlots.delete(idbName);
  for (const listener of [...lockListeners.get(idbName) ?? []]) listener();
}

/**
 * The last session's lock (vessel-sessions.ts): wait out any custody act in flight, then overwrite the tree key's bytes and
 * drop the unlock. Answers true when a key stood. Taking the act lock exclusive first means no act seals under a key this
 * overwrites midway; an act that starts after reads no key and refuses `sealed-locked`.
 */
export async function overwriteBrowserCustody(idbName: string): Promise<boolean> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.act<boolean>("overwrite", []);
  return withCustodyActLock(idbName, "exclusive", async () => {
    const held = unlocked.get(idbName);
    held?.fill(0);
    lockBrowserCustody(idbName);
    return held !== undefined;
  });
}

/** How many vessels this thread holds an unlock for: a count, never a key, for the lock's instrument. */
export function browserCustodyKeysHeld(): number { return unlocked.size + keeperMirrors().filter((m) => m.place).length; }

const lockListeners = new Map<string, Set<() => void>>();
/** Hear this page's lock of the vessel: a tab that told the holder it can seal tells it again when it cannot. */
export function onBrowserCustodyLock(idbName: string, listener: () => void): () => void {
  const set = lockListeners.get(idbName) ?? new Set<() => void>();
  set.add(listener); lockListeners.set(idbName, set);
  return () => { set.delete(listener); };
}

// ── the IndexedDB port ─────────────────────────────────────────────────────────────────────────────

function txDone(tx: IDBTransaction, what: string): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error(`[browser-custody] ${what} aborted`));
  });
}

function asBytes(held: unknown, idbName: string, record: string): Uint8Array | null {
  if (held === undefined) return null;
  if (held instanceof Uint8Array) return new Uint8Array(held);
  throw new Error(`[browser-custody] the ${record} record of "${idbName}" holds no bytes; the custody port reads bytes alone`);
}

/**
 * The mesh `CustodyIo` over the vessel's keystore: each path names one keystore record, each write completes with its
 * transaction, a rename moves one record onto another inside ONE transaction, and `exclusive` holds the vessel's one
 * custody Web Lock. `list` names only records that hold bytes. An engine without Web Locks refuses: no lock, no holder.
 */
export function browserKeystoreCustodyIo(idbName: string): CustodyIo {
  const run = async <T>(mode: IDBTransactionMode, what: string, body: (s: IDBObjectStore, tx: IDBTransaction) => Promise<T> | T): Promise<T> => {
    const idb = await openVesselIdb(idbName);
    try {
      const tx = idb.transaction(STORE, mode, { durability: "strict" });
      const done = txDone(tx, what);
      done.catch(() => undefined);   // a body that aborts rejects `done` too; the body's own rejection carries the cause
      const out = await body(tx.objectStore(STORE), tx);
      await done;
      return out;
    } finally { idb.close(); }
  };
  const get = (s: IDBObjectStore, key: string): Promise<unknown> => new Promise((resolve, reject) => {
    const req = s.get(key); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
  return {
    read: (path) => run("readonly", `read ${path}`, async (s) => asBytes(await get(s, path), idbName, path)),
    write: (path, bytes) => run("readwrite", `write ${path}`, (s) => { s.put(new Uint8Array(bytes), path); }),
    rename: (from, to) => run("readwrite", `rename ${from}`, (s, tx) => new Promise<void>((resolve, reject) => {
      const req = s.get(from);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        if (!(req.result instanceof Uint8Array)) { tx.abort(); reject(new Error(`[browser-custody] nothing to rename at ${from}`)); return; }
        s.put(req.result, to); s.delete(from); resolve();
      };
    })),
    remove: (path) => run("readwrite", `remove ${path}`, (s) => { s.delete(path); }),
    list: () => run("readonly", "list", (s) => new Promise<string[]>((resolve, reject) => {
      const out: string[] = [];
      const req = s.openCursor();
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const c = req.result;
        if (!c) { resolve(out); return; }
        if (c.value instanceof Uint8Array) out.push(String(c.key));
        c.continue();
      };
    })),
    exclusive: <T>(fn: () => Promise<T>): Promise<T> => {
      const locks = (globalThis as { navigator?: { locks?: LockManager } }).navigator?.locks;
      if (!locks) throw new Error("[browser-custody] this engine offers no Web Locks, so no custody act can hold the keystore alone");
      return locks.request(`lares:custody:${idbName}`, { mode: "exclusive" }, fn) as Promise<T>;
    },
  };
}

// ── the records, raw ──────────────────────────────────────────────────────────────────────────────────

interface RecordState { readonly tree: unknown; readonly clear: unknown; readonly sealed: unknown }

async function recordState(idbName: string, record: string): Promise<RecordState> {
  const idb = await openVesselIdb(idbName);
  try {
    const tx = idb.transaction(STORE, "readonly");
    const s = tx.objectStore(STORE);
    const req = (k: string) => new Promise<unknown>((resolve, reject) => { const r = s.get(k); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
    const [tree, clear, sealed] = await Promise.all([req(CUSTODY_TREE_RECORD), req(record), req(`${SEALED_RECORD_PREFIX}${record}`)]);
    return { tree, clear, sealed };
  } finally { idb.close(); }
}

async function keystoreKeys(idbName: string): Promise<string[]> {
  const idb = await openVesselIdb(idbName);
  try {
    return await new Promise((resolve, reject) => {
      const req = idb.transaction(STORE, "readonly").objectStore(STORE).getAllKeys();
      req.onsuccess = () => resolve((req.result as IDBValidKey[]).map(String));
      req.onerror = () => reject(req.error);
    });
  } finally { idb.close(); }
}

/** Put a clear record only while the keystore holds no tree, checked inside the same transaction. */
async function putClearWhileNoTree(idbName: string, record: string, value: unknown): Promise<void> {
  const idb = await openVesselIdb(idbName);
  try {
    const tx = idb.transaction(STORE, "readwrite", { durability: "strict" });
    const done = txDone(tx, `write ${record}`);
    const s = tx.objectStore(STORE);
    const refused = await new Promise<BrowserCustodyRefused | null>((resolve, reject) => {
      const t = s.get(CUSTODY_TREE_RECORD);
      t.onerror = () => reject(t.error);
      t.onsuccess = () => {
        if (t.result !== undefined) { resolve(new BrowserCustodyRefused("sealed-locked", idbName, record)); return; }
        s.put(value instanceof Uint8Array ? new Uint8Array(value) : value, record);
        resolve(null);
      };
    });
    if (refused) { tx.abort(); await done.catch(() => undefined); throw refused; }
    await done;
  } finally { idb.close(); }
}

/** Delete a clear record only while it still holds `expected`: a record another hand changed meanwhile stays. */
async function deleteClearIfUnchanged(idbName: string, record: string, expected: Uint8Array): Promise<boolean> {
  const idb = await openVesselIdb(idbName);
  try {
    const tx = idb.transaction(STORE, "readwrite", { durability: "strict" });
    const done = txDone(tx, `settle ${record}`);
    const s = tx.objectStore(STORE);
    const gone = await new Promise<boolean>((resolve, reject) => {
      const g = s.get(record);
      g.onerror = () => reject(g.error);
      g.onsuccess = () => {
        if (g.result === undefined) { resolve(false); return; }
        let now: Uint8Array;
        try { now = codecOf(record).toBytes(g.result); } catch { resolve(false); return; }
        if (!constantTimeBytesEqual(now, expected)) { resolve(false); return; }
        s.delete(record); resolve(true);
      };
    });
    await done;
    return gone;
  } finally { idb.close(); }
}

// ── the codecs: a record's clear value and its sealed plaintext ─────────────────────────────────────

interface RecordCodec { toBytes(value: unknown): Uint8Array; fromBytes(bytes: Uint8Array): unknown }

const archiveCodec: RecordCodec = {
  toBytes(value) {
    if (!(value instanceof Uint8Array) || value.byteLength === 0) throw new Error("[browser-custody] an Archive record holds non-empty bytes");
    return new Uint8Array(value);
  },
  fromBytes: (bytes) => new Uint8Array(bytes),
};

/** A face record named by its face and record holds its own bytes as the face custody module keeps them, an empty record too. */
const faceRecordCodec: RecordCodec = {
  toBytes(value) {
    if (!(value instanceof Uint8Array)) throw new Error("[browser-custody] a face record holds bytes");
    return new Uint8Array(value);
  },
  fromBytes: (bytes) => new Uint8Array(bytes),
};

const key32Codec: RecordCodec = {
  toBytes(value) {
    if (!(value instanceof Uint8Array) || value.length !== 32) throw new Error("[browser-custody] a face key holds exactly 32 bytes");
    return new Uint8Array(value);
  },
  fromBytes(bytes) { return this.toBytes(bytes); },
};

/** JSON carries nested typed bytes as numbered data, and rejects malformed byte tags on opening. */
function jsonRecordCodec(check: (value: unknown) => boolean, name: string): RecordCodec {
  const unpack = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(unpack);
    if (value && typeof value === "object") {
      const obj = value as Record<string, unknown>;
      if (Object.prototype.hasOwnProperty.call(obj, "$bytes")) {
        const items = obj.$bytes;
        if (Object.keys(obj).length !== 1 || !Array.isArray(items) || !items.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) throw new Error(`[browser-custody] ${name} holds malformed bytes`);
        return Uint8Array.from(items);
      }
      return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, unpack(v)]));
    }
    return value;
  };
  const pack = (value: unknown): unknown => {
    if (value instanceof Uint8Array) return { $bytes: [...value] };
    if (Array.isArray(value)) return value.map(pack);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, pack(v)]));
    return value;
  };
  return {
    toBytes(value) {
      if (!check(value)) throw new Error(`[browser-custody] ${name} holds no valid record`);
      return new TextEncoder().encode(JSON.stringify(pack(value)));
    },
    fromBytes(bytes) {
      const value = unpack(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
      this.toBytes(value);
      return value;
    },
  };
}

const pendingCodec = jsonRecordCodec((v) => {
  const p = v as { offer?: { kind?: unknown }; request?: { kind?: unknown }; sealSecret?: unknown; landed?: unknown } | null;
  return !!p && p.offer?.kind === "fleet-join-offer" && p.request?.kind === "fleet-join-request"
    && typeof p.sealSecret === "string" && /^[0-9a-f]+$/.test(p.sealSecret) && (p.landed === undefined || (p.landed as { kind?: unknown } | null)?.kind === "fleet-join-answer");
}, "fleet join pending");
const walkCodec = jsonRecordCodec(isWalkRecord, "walk");

/** The roster: one line per held root, its face's custody tree and its PUBLIC key, so a possession check or a signer's key reads no seed. */
const personaRosterCodec: RecordCodec = {
  toBytes(value) {
    const roots = (value as { roots?: unknown } | null)?.roots;
    const line = (l: unknown): boolean => {
      const { tree, verifyingKey } = (l ?? {}) as { tree?: unknown; verifyingKey?: unknown };
      return typeof tree === "string" && /^[0-9a-f]{32}$/.test(tree) && typeof verifyingKey === "string" && /^[0-9a-f]{64}$/.test(verifyingKey);
    };
    if (!Array.isArray(roots) || !roots.every(line)) {
      throw new Error("[browser-custody] the persona-root roster holds no { roots: [{ tree, verifyingKey }] } record");
    }
    return new TextEncoder().encode(JSON.stringify({ roots: roots.map((l: { tree: string; verifyingKey: string }) => ({ tree: l.tree, verifyingKey: l.verifyingKey })) }));
  },
  fromBytes(bytes) {
    const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
    this.toBytes(value);
    return value;
  },
};

/** A custody record's value as the bytes its own codec writes: what a keeper seals and hands back, the same on either side of a channel. */
export function custodyRecordBytes(record: string, value: unknown): Uint8Array { return codecOf(record).toBytes(value); }
/** A custody record's bytes as its own codec reads them. */
export function custodyRecordValue(record: string, bytes: Uint8Array): unknown { return codecOf(record).fromBytes(bytes); }

const codecOf = (record: string): RecordCodec =>
  record === "persona-root-roster" ? personaRosterCodec
    : record === FLOOR_REST_RECORD || record.startsWith("nexus-key/") || record.startsWith("vessel-face-key/") || record.startsWith("face-atom/") || record.startsWith("vessel-face-tag/") ? key32Codec
    : record.startsWith("face-anchor/") ? archiveCodec
    : record.startsWith("fleet-join-pending/") ? pendingCodec
    : record.startsWith("walk/") ? walkCodec
    : record.startsWith("face-record/") ? faceRecordCodec : archiveCodec;

// ── the record door: every custody reader and writer rides it ───────────────────────────────────────

/** Hold the vessel's custody act lock for one body: `exclusive` keeps every record door and act out, `shared` runs beside other readers. */
export function withCustodyAct<T>(idbName: string, mode: LockMode, body: () => Promise<T>): Promise<T> { return withCustodyActLock(idbName, mode, body); }

async function withCustodyActLock<T>(idbName: string, mode: LockMode, body: () => Promise<T>): Promise<T> {
  const locks = (globalThis as { navigator?: { locks?: LockManager } }).navigator?.locks;
  // NO WEB LOCKS: record doors run unlocked; acts that write refuse at the mesh writer's exclusive lock.
  if (!locks) return body();
  return locks.request(`lares:custody-act:${idbName}`, { mode }, body) as Promise<T>;
}

function treeOrRefuse(idbName: string, held: unknown, record?: string): SlotTree {
  const reading = decodeSlotTree(held instanceof Uint8Array ? held : null);
  if (reading.reading === "readable") return reading.tree;
  if (reading.reading === "absent") throw new BrowserCustodyRefused("tree-unreadable", idbName, record, "the tree record holds no bytes");
  throw new BrowserCustodyRefused("tree-unreadable", idbName, record, reading.why);
}

/**
 * A custody record's clear value: as it rests in the clear, or opened under this page's unlock. `undefined` when the
 * record never stood. Sealed and locked refuses `sealed-locked`; a clear record beside a tree refuses `unsettled`.
 */
export async function readKeystoreRecord(idbName: string, record: string): Promise<unknown> {
  refuseWardRecord(record);
  const session = await keeperSessionOf(idbName);
  if (session) return valueOfReading(idbName, record, await session.ask("record.read", { home: KEYSTORE_HOME, file: record }));
  const face = faceRecordOf(record);
  if (face) return readFaceDoor(face, record, idbName);
  return withCustodyActLock(idbName, "shared", () => readKeystoreRecordHeld(idbName, record));
}

/** A face record through its own face's tree: `no-custody-slot` before the tree binds, `face-locked` while it stands locked. */
async function readFaceDoor(face: { readonly face: string; readonly record: string }, record: string, idbName: string): Promise<unknown> {
  const bytes = await readFaceRecord(idbName, face.face, face.record);
  if (bytes === null) return undefined;
  try { return codecOf(record).fromBytes(bytes); } finally { bytes.fill(0); }
}

async function writeFaceDoor(face: { readonly face: string; readonly record: string }, record: string, idbName: string, value: unknown): Promise<void> {
  const plaintext = codecOf(record).toBytes(value);
  try { await writeFaceRecord(idbName, face.face, face.record, plaintext); } finally { plaintext.fill(0); }
}

function refuseHandleRecord(idbName: string, record: string): void {
  if (HANDLE_RECORD.test(record)) throw new BrowserCustodyRefused("face-names-a-handle", idbName, record);
}

async function readKeystoreRecordHeld(idbName: string, record: string): Promise<unknown> {
    const face = faceRecordOf(record);
    if (face) return readFaceDoor(face, record, idbName);
    refuseHandleRecord(idbName, record);
    const carrier = sealedCarrierOf(record);
    const st = await recordState(idbName, record);
    if (st.tree === undefined) {
      if (st.sealed !== undefined) throw new BrowserCustodyRefused("torn-without-tree", idbName, record);
      return st.clear;
    }
    treeOrRefuse(idbName, st.tree, record);
    if (st.clear !== undefined) throw new BrowserCustodyRefused("unsettled", idbName, record);
    // LOCKED REFUSES BEFORE ABSENT ANSWERS: a sealed keystore whose record never stood still names its lock, so no mint
    // reads "no seed yet" off a keystore it cannot open.
    const treeKey = unlocked.get(idbName);
    if (!treeKey) throw new BrowserCustodyRefused("sealed-locked", idbName, record);
    if (st.sealed === undefined) return undefined;
    const opened = await openSealedCarrier({ io: browserKeystoreCustodyIo(idbName), treeKey, carrier });
    if (opened.reading !== "opens") throw new BrowserCustodyRefused("record-unopened", idbName, record, opened.reading);
    return codecOf(record).fromBytes(opened.plaintext);
}

/**
 * Keep a custody record: device and Archive records may stand clear before binding; roots require a slot. A sealed
 * write lands through the mesh writer, so the standing seal stays until the new one reads back and opens.
 */
export async function writeKeystoreRecord(idbName: string, record: string, value: unknown): Promise<void> {
  refuseWardRecord(record);
  const session = await keeperSessionOf(idbName);
  if (session) { await askWithBytes(session, "record.write", { home: KEYSTORE_HOME, file: record }, codecOf(record).toBytes(value)); return; }
  const face = faceRecordOf(record);
  if (face) return writeFaceDoor(face, record, idbName, value);
  return withCustodyActLock(idbName, "shared", () => writeKeystoreRecordHeld(idbName, record, value));
}

async function writeKeystoreRecordHeld(idbName: string, record: string, value: unknown): Promise<void> {
    const face = faceRecordOf(record);
    if (face) return writeFaceDoor(face, record, idbName, value);
    refuseHandleRecord(idbName, record);
    const carrier = sealedCarrierOf(record);
    const plaintext = codecOf(record).toBytes(value);
    const st = await recordState(idbName, record);
    if (st.tree === undefined) {
      if (st.sealed !== undefined) throw new BrowserCustodyRefused("torn-without-tree", idbName, record);
      // THE PRE-BIND WINDOW: the floor's rest seed (the veil floor's own key, the-veil-ladder#/the-base-model, in-house
      // ruling 6) stands clear before the place tree binds, and the first bind moves it under the seal
      // (`settleClearRecords`). The page reports that window as open. The secret home's address never stands here: it mints
      // with a face, under the seal (operator ruling 2026-11-09). A walk takes the slot first.
      if (record !== FLOOR_REST_RECORD) throw new BrowserCustodyRefused("no-custody-slot", idbName, record);
      return putClearWhileNoTree(idbName, record, value);
    }
    treeOrRefuse(idbName, st.tree, record);
    if (st.clear !== undefined) throw new BrowserCustodyRefused("unsettled", idbName, record);
    const treeKey = unlocked.get(idbName);
    if (!treeKey) throw new BrowserCustodyRefused("sealed-locked", idbName, record);
    await writeSealedCarrier({ io: browserKeystoreCustodyIo(idbName), treeKey, treePath: CUSTODY_TREE_RECORD, carrier, plaintext });
}

/** Hold one exclusive act across a read, decision and any number of custody record writes. */
export interface CustodyRecordsAct {
  read(record: string): Promise<unknown>;
  write(record: string, value: unknown): Promise<void>;
  delete(record: string): Promise<void>;
}

export function withCustodyRecords<T>(idbName: string, body: (records: CustodyRecordsAct) => Promise<T>): Promise<T> {
  if (keeperSeatOf(idbName)) return keeperRecordsAct(idbName, body);
  if (!(globalThis as { navigator?: { locks?: LockManager } }).navigator?.locks) {
    throw new Error("[browser-custody] this engine offers no Web Locks, so a custody records act cannot hold the keystore alone");
  }
  return withCustodyActLock(idbName, "exclusive", () => body(localRecordsAct(idbName)));
}

/** The records act on this thread's own keys, under the act lock its caller holds. */
function localRecordsAct(idbName: string): CustodyRecordsAct {
  return {
    read: async (record) => { refuseWardRecord(record); return readKeystoreRecordHeld(idbName, record); },
    write: async (record, value) => { refuseWardRecord(record); return writeKeystoreRecordHeld(idbName, record, value); },
    delete: async (record) => {
      refuseWardRecord(record);
      const face = faceRecordOf(record);
      if (face) { await removeFaceRecord(idbName, face.face, face.record); return; }
      refuseHandleRecord(idbName, record);
      const carrier = sealedCarrierOf(record);
      const st = await recordState(idbName, record);
      if (st.tree === undefined) throw new BrowserCustodyRefused("no-custody-slot", idbName, record);
      treeOrRefuse(idbName, st.tree, record);
      if (st.clear !== undefined) throw new BrowserCustodyRefused("unsettled", idbName, record);
      const treeKey = heldOrRefuse(idbName);
      await removeSealedCarrier({ io: browserKeystoreCustodyIo(idbName), treeKey, treePath: CUSTODY_TREE_RECORD, carrier });
    },
  };
}

// ── the keeper's session: the record doors where a keeper worker holds the keys (`keeper-seat.ts`) ──────

/** The session a seated keeper serves this store, or null where none seats or it holds the hello pending. */
async function keeperSessionOf(idbName: string): Promise<KeeperSessionDoor | null> {
  const keeper = keeperSeatOf(idbName);
  return keeper ? keeper.session() : null;
}

/** A record's reading off the session, as the record door answers it: its value, `undefined` absent, or the lock's refusal by name. */
function valueOfReading(idbName: string, record: string, raw: unknown): unknown {
  const r = raw as { reading?: unknown; plaintext?: unknown; why?: unknown } | null;
  if (r?.reading === "absent") return undefined;
  if (r?.reading === "opens" && r.plaintext instanceof Uint8Array) {
    try { return codecOf(record).fromBytes(r.plaintext); } finally { r.plaintext.fill(0); }
  }
  if (r?.reading === "locked") {
    if (faceRecordOf(record)) throw new FaceCustodyRefused("face-locked", record);
    throw new BrowserCustodyRefused("sealed-locked", idbName, record);
  }
  throw new BrowserCustodyRefused("record-unopened", idbName, record, typeof r?.why === "string" ? r.why : "the keeper's session named no reading");
}

async function askWithBytes(session: KeeperSessionDoor, op: string, a: Record<string, unknown>, plaintext: Uint8Array): Promise<unknown> {
  try { return await session.ask(op, { ...a, plaintext }); } finally { plaintext.fill(0); }
}

/** ONE RECORDS ACT AT THE KEEPER: the keeper holds its own claim across the body; each record rides the claim. With the hello
 *  pending, the act runs on this thread, which holds no key. */
async function keeperRecordsAct<T>(idbName: string, body: (records: CustodyRecordsAct) => Promise<T>): Promise<T> {
  const session = await keeperSessionOf(idbName);
  if (!session) return withCustodyActLock(idbName, "exclusive", () => body(localRecordsAct(idbName)));
  const { claim } = await session.ask("claim.begin", { kind: "records" }) as { claim: number };
  try {
    return await body({
      read: async (record) => {
        refuseWardRecord(record);
        const bytes = await session.ask("records.read", { claim, home: KEYSTORE_HOME, file: record });
        if (!(bytes instanceof Uint8Array)) return undefined;
        try { return codecOf(record).fromBytes(bytes); } finally { bytes.fill(0); }
      },
      write: async (record, value) => { refuseWardRecord(record); await askWithBytes(session, "records.write", { claim, home: KEYSTORE_HOME, file: record }, codecOf(record).toBytes(value)); },
      delete: async (record) => { refuseWardRecord(record); await session.ask("records.remove", { claim, home: KEYSTORE_HOME, file: record }); },
    });
  } finally { await session.ask("claim.end", { claim }).catch(() => false); }
}

// ── the acts ─────────────────────────────────────────────────────────────────────────────────────

/**
 * A CLEAR AT THE KEEPER, its confirm door asked here: the keeper runs the act once with no answer (it opens every record and names
 * whether it reached the question, writing nothing), then this thread asks the person with no lock held and the keeper runs the
 * act again on that answer. A route that opens no slot never reaches the question, so the person is never asked for it.
 */
export async function keeperClear<T>(seat: KeeperSeat, name: string, args: readonly unknown[], confirm: ConfirmDoor): Promise<T> {
  const first = await seat.act<{ readonly asked: string | null; readonly answer: T }>(name, [...args, null]);
  if (first.asked === null) return first.answer;
  return (await seat.act<{ readonly answer: T }>(name, [...args, { said: confirm(first.asked) }])).answer;
}

export type BrowserCustodyStatus =
  | { readonly reading: "clear" }
  | { readonly reading: "sealed"; readonly unlocked: boolean; readonly slots: readonly { readonly id: string; readonly t: number; readonly kinds: readonly ("passphrase" | "paper" | "passkey")[] }[] }
  | { readonly reading: "unreadable"; readonly why: string };

/** What the keystore's custody reads as: clear, sealed (and whether this page holds an unlock), or unreadable. */
export async function readBrowserCustody(idbName: string): Promise<BrowserCustodyStatus> {
  // A status read takes the shared act lock, so it never names an act's midway state as its outcome.
  return withCustodyActLock(idbName, "shared", () => readBrowserCustodyHeld(idbName));
}

async function readBrowserCustodyHeld(idbName: string): Promise<BrowserCustodyStatus> {
  const held = await browserKeystoreCustodyIo(idbName).read(CUSTODY_TREE_RECORD).catch((e: unknown) => e as Error);
  if (held instanceof Error) return { reading: "unreadable", why: held.message };
  const reading = decodeSlotTree(held);
  if (reading.reading === "absent") {
    const torn = (await keystoreKeys(idbName)).filter((k) => k.startsWith(SEALED_RECORD_PREFIX));
    return torn.length > 0 ? { reading: "unreadable", why: `sealed records stand with no slot tree: ${torn.join(", ")}` } : { reading: "clear" };
  }
  if (reading.reading === "unreadable") return { reading: "unreadable", why: reading.why };
  return {
    reading: "sealed",
    unlocked: browserCustodyUnlocked(idbName),
    slots: reading.tree.slots.map((s) => ({ id: s.id, t: s.t, kinds: s.pins.map((p) => p.kind) })),
  };
}

/** A route a slot binds under: a credential, where a passkey also names the PRF salt its output answered. */
export type CustodyBindRoute =
  | Exclude<Credential, { readonly kind: "passkey" }>
  | { readonly kind: "passkey"; readonly credentialId: Uint8Array; readonly prfSalt: Uint8Array; readonly prfOutput: Uint8Array }
  /** A route a keeper holds (`keeper-seat`); a passkey's names its salt beside the ticket. */
  | (KeeperRoute & { readonly prfSalt?: Uint8Array });

/** The pin a bind route makes (one face's tree binds through it too, `browser-face-custody.ts`). */
export function custodyPinOf(route: CustodyBindRoute): PinSpec { return pinOf(route); }

function pinOf(route: CustodyBindRoute): PinSpec {
  if (isKeeperRoute(route)) return ticketRefused();
  if (route.kind === "passphrase") return { kind: "passphrase", passphrase: route.passphrase };
  if (route.kind === "paper") return { kind: "paper", confirmed: confirmHeldPaper(route.sheets) };
  if (route.kind === "passkey") return { kind: "passkey", credentialId: route.credentialId, prfSalt: route.prfSalt, prfOutput: route.prfOutput };
  throw new Error(`[browser-custody] a slot binds a passphrase, a paper sheet or a passkey; got "${String((route as { kind: unknown }).kind)}"`);
}

/** The passkey pins' public halves (credential id and PRF salt), for the ceremony's assertion. A clear or unreadable tree names none. */
export async function readBrowserCustodyPasskeys(idbName: string): Promise<readonly { readonly credentialId: Uint8Array; readonly prfSalt: Uint8Array }[]> {
  const reading = decodeSlotTree(await browserKeystoreCustodyIo(idbName).read(CUSTODY_TREE_RECORD).catch(() => null));
  if (reading.reading !== "readable") return [];
  return reading.tree.slots.flatMap((s) => s.pins.flatMap((p) => p.kind === "passkey" ? [{ credentialId: p.credentialId.slice(), prfSalt: p.prfSalt.slice() }] : []));
}

/** Prove `route` opens `tree`'s encoded bytes to `treeKey` through `slotId`, before the tree lands anywhere. */
async function proveRouteOpens(tree: SlotTree, treeKey: TreeKey, route: CustodyBindRoute, slotId: string): Promise<void> {
  const back = decodeSlotTree(encodeSlotTree(tree));
  if (back.reading !== "readable") throw new Error("[browser-custody] the bound slot tree does not read back; nothing was written");
  const opened = await openTreeKey(back.tree, credentialsOf([route]), nobleKdf);
  if (opened.reading !== "opens" || !treeKeyEquals(opened.treeKey, treeKey) || opened.slot !== slotId) {
    throw new Error("[browser-custody] the route does not reopen the slot it just bound; nothing was written");
  }
}

const reEscape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function standingCarriers(idbName: string): Promise<SealedCarrier[]> {
  const records = new Set<string>();
  for (const key of await keystoreKeys(idbName)) {
    if (isCustodyRecord(key)) records.add(key);
    else if (key.startsWith(SEALED_RECORD_PREFIX)) {
      const record = key.slice(SEALED_RECORD_PREFIX.length).replace(new RegExp(`(?:${reEscape(SEALING_SUFFIX)}|${reEscape(ROTATING_SUFFIX)})$`), "");
      if (isCustodyRecord(record)) records.add(record);
    }
  }
  return [...records].sort().map(sealedCarrierOf);
}

/** A clear custody record a settle left standing beside the tree, and why. Readers name it `unsettled`. */
export interface UnsettledRecord { readonly record: string; readonly why: string }

/**
 * Move every clear custody record under the seal: write its sealed carrier when none stands (the writer's read-back
 * proves the seal opens), or meet an equal one; then remove the clear record, only while it still holds what got
 * sealed. A clear record whose sealed carrier holds a DIFFERENT value stays, and so does every record the settle cannot
 * judge; each one returns in `left` with its reason, and the readers name it `unsettled`.
 */
async function settleClearRecords(idbName: string, treeKey: TreeKey): Promise<{ moved: string[]; left: UnsettledRecord[] }> {
  const io = browserKeystoreCustodyIo(idbName);
  const moved: string[] = [];
  const left: UnsettledRecord[] = [];
  for (const key of (await keystoreKeys(idbName)).filter(isCustodyRecord).sort()) {
    const carrier = sealedCarrierOf(key);
    const st = await recordState(idbName, key);
    if (st.clear === undefined) continue;
    let plaintext: Uint8Array;
    try { plaintext = codecOf(key).toBytes(st.clear); } catch (e) { left.push({ record: key, why: `the clear record holds no ${key} value (${(e as Error).message})` }); continue; }
    const standing = await openSealedCarrier({ io, treeKey, carrier });
    if (standing.reading === "absent") {
      await writeSealedCarrier({ io, treeKey, treePath: CUSTODY_TREE_RECORD, carrier, plaintext });
    } else if (standing.reading !== "opens") {
      left.push({ record: key, why: `its sealed record reads ${standing.reading}` }); continue;
    } else if (!constantTimeBytesEqual(standing.plaintext, plaintext)) {
      left.push({ record: key, why: "its sealed record holds a different value; nothing chooses between the two" }); continue;
    }
    const back = await openSealedCarrier({ io, treeKey, carrier });
    if (back.reading !== "opens" || !constantTimeBytesEqual(back.plaintext, plaintext)) { left.push({ record: key, why: "its seal did not read back" }); continue; }
    if (await deleteClearIfUnchanged(idbName, key, plaintext)) moved.push(key);
    else left.push({ record: key, why: "the clear record changed while it settled" });
  }
  return { moved, left };
}

/**
 * Bind the keystore's first slot under `route` and move every custody record under the seal. The route reopens the
 * tree before the tree lands; the tree lands before any record moves; each record moves only after its seal reads back
 * and opens. An empty keystore seals too, so the slot stands before the first mint. Leaves this page unlocked.
 */
export async function sealBrowserKeystore(idbName: string, route: CustodyBindRoute): Promise<{ readonly slot: string; readonly sealed: readonly string[]; readonly unsettled: readonly UnsettledRecord[] }> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.act("seal", [route]);
  return withCustodyActLock(idbName, "exclusive", async () => {
    const io = browserKeystoreCustodyIo(idbName);
    if ((await io.read(CUSTODY_TREE_RECORD)) !== null) throw new BrowserCustodyRefused("already-sealed", idbName);
    const treeKey = mintTreeKey();
    const tree = await bindSlot(null, treeKey, { t: 1, pins: [pinOf(route)] }, nobleKdf);
    const slot = tree.slots[0]!.id;
    await proveRouteOpens(tree, treeKey, route, slot);
    await commitSlotTree({ io, path: CUSTODY_TREE_RECORD, expected: null, treeKey, tree, carriers: await standingCarriers(idbName) });
    unlocked.set(idbName, treeKey);
    openedSlots.set(idbName, slot);
    const { moved, left } = await settleClearRecords(idbName, treeKey);
    // THE FIRST SEAL OPENS THE PLACE, as an unlock does: its listeners hear it (a keeper's holder loads the floor's rest seed
    // and lets its held hello through), or a founding vessel waits forever on its first keystore read.
    for (const listener of [...unlockListeners.get(idbName) ?? []]) listener();
    return { slot, sealed: moved, unsettled: left };
  });
}

export type BrowserCustodyUnlock =
  | { readonly reading: "opens"; readonly slot: string; readonly settled: readonly string[]; readonly unsettled: readonly UnsettledRecord[] }
  | { readonly reading: "no-slot-opens"; readonly notes: readonly string[] };

async function openWith(idbName: string, credentials: readonly Credential[]): Promise<{ tree: SlotTree; bytes: Uint8Array } & ({ opened: { treeKey: TreeKey; slot: string } } | { opened: null; notes: readonly string[] })> {
  const bytes = await browserKeystoreCustodyIo(idbName).read(CUSTODY_TREE_RECORD);
  if (bytes === null) throw new BrowserCustodyRefused("not-sealed", idbName);
  const tree = treeOrRefuse(idbName, bytes);
  const r = await openTreeKey(tree, credentials, nobleKdf);
  return r.reading === "opens" ? { tree, bytes, opened: { treeKey: r.treeKey, slot: r.slot } } : { tree, bytes, opened: null, notes: r.notes };
}

/**
 * Open the keystore's tree key with the person's route and hold it for this page. A route that opens no slot answers
 * `no-slot-opens` and writes nothing. An opening settles first: a stray sidecar goes, and a clear record a fault left
 * moves under the seal.
 */
export async function unlockBrowserCustody(idbName: string, routes: readonly CustodyRoute[]): Promise<BrowserCustodyUnlock> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.act("unlock", [routes]);
  const credentials = credentialsOf(routes);
  return withCustodyActLock(idbName, "exclusive", async () => {
    const o = await openWith(idbName, credentials);
    if (!o.opened) return { reading: "no-slot-opens", notes: o.notes };
    const io = browserKeystoreCustodyIo(idbName);
    await settleRotation({ io, treePath: CUSTODY_TREE_RECORD, carriers: await standingCarriers(idbName) });
    // A later session's own unlock opens the same key afresh: the copy it replaces gets overwritten, inside this act's lock.
    const prior = unlocked.get(idbName);
    unlocked.set(idbName, o.opened.treeKey);
    openedSlots.set(idbName, o.opened.slot);
    if (prior && prior !== o.opened.treeKey) prior.fill(0);
    const { moved, left } = await settleClearRecords(idbName, o.opened.treeKey);
    for (const listener of [...unlockListeners.get(idbName) ?? []]) listener();
    return { reading: "opens", slot: o.opened.slot, settled: moved, unsettled: left };
  });
}

function heldOrRefuse(idbName: string): TreeKey {
  const treeKey = unlocked.get(idbName);
  if (!treeKey) throw new BrowserCustodyRefused("sealed-locked", idbName);
  return treeKey;
}

/** Bind one more slot under `route`, over the tree key this page holds. The route reopens the new tree before it lands. */
export async function bindBrowserCustodySlot(idbName: string, route: CustodyBindRoute): Promise<{ readonly slot: string }> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.act("bind", [route]);
  return withCustodyActLock(idbName, "exclusive", async () => {
    const treeKey = heldOrRefuse(idbName);
    const io = browserKeystoreCustodyIo(idbName);
    const expected = await io.read(CUSTODY_TREE_RECORD);
    if (expected === null) throw new BrowserCustodyRefused("not-sealed", idbName);
    const tree = await bindSlot(treeOrRefuse(idbName, expected), treeKey, { t: 1, pins: [pinOf(route)] }, nobleKdf);
    const slot = tree.slots[tree.slots.length - 1]!.id;
    await proveRouteOpens(tree, treeKey, route, slot);
    await commitSlotTree({ io, path: CUSTODY_TREE_RECORD, expected, treeKey, tree, carriers: [] });
    return { slot };
  });
}

/**
 * Remove one slot, over the tree key this page holds. The last slot never leaves. The answer carries the rotation offer:
 * a copy of the tree taken before the unbind still opens through the removed slot until the tree key rotates.
 */
export async function unbindBrowserCustodySlot(idbName: string, slotId: string): Promise<{ readonly rotationOffer: string }> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.act("unbind", [slotId]);
  return withCustodyActLock(idbName, "exclusive", async () => {
    const treeKey = heldOrRefuse(idbName);
    const io = browserKeystoreCustodyIo(idbName);
    const expected = await io.read(CUSTODY_TREE_RECORD);
    if (expected === null) throw new BrowserCustodyRefused("not-sealed", idbName);
    const { tree, rotationOffer } = unbindSlot(treeOrRefuse(idbName, expected), slotId);
    await commitSlotTree({ io, path: CUSTODY_TREE_RECORD, expected, treeKey, tree, carriers: [] });
    return { rotationOffer };
  });
}

/** The door the clear-password act asks through: false parks the question, true on the person's confirmed pass. */
export type ConfirmDoor = (question: string) => boolean;

/** What this browser's place clear returns to the clear, as the question names it: the place records alone; a face's records clear
 *  with that face, and each face root stays under its face's ward. */
export const CLEAR_CUSTODY_CLEARS = "this browser's place custody: the floor's rest seed, its walk records and the persona-root roster (each face root stays under its face's ward)";
export const CLEAR_CUSTODY_QUESTION = clearCustodyQuestion(CLEAR_CUSTODY_CLEARS);

export type BrowserCustodyClear =
  | { readonly reading: "asks"; readonly question: string }
  | { readonly reading: "cleared"; readonly cleared: readonly string[] }
  | { readonly reading: "no-slot-opens"; readonly notes: readonly string[] };

/**
 * THE CLEAR-PASSWORD ACT: return every custody record to the clear. The route opens first (a wrong one answers
 * `no-slot-opens`, asks nothing and writes nothing); then the confirm door asks, and a parked question abandons the
 * act with nothing written. On the confirmed pass every sealed record opens before any byte moves; each clear record
 * lands before its sealed carrier leaves; the tree leaves last, once no sealed record stands.
 */
export async function clearBrowserCustody(idbName: string, routes: readonly CustodyRoute[], confirm: ConfirmDoor): Promise<BrowserCustodyClear> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeperClear(keeper, "clear", [routes], confirm);
  const credentials = credentialsOf(routes);
  // THE QUESTION HOLDS NO LOCK: the route and every sealed record open, reading only, and the person answers before the
  // act lock is taken, so a door that waits on a person never holds another tab's record doors.
  const o = await openWith(idbName, credentials);
  if (!o.opened) return { reading: "no-slot-opens", notes: o.notes };
  const { treeKey } = o.opened;
  // Every sealed record opens BEFORE the person is asked, so a confirmed clear never meets a refusal it could have named.
  await openEverySealedRecord(idbName, treeKey);
  // Only a literal `true` answers: a door that hands back anything else (a pending promise, a truthy string) parks.
  if (confirm(CLEAR_CUSTODY_QUESTION) !== true) return { reading: "asks", question: CLEAR_CUSTODY_QUESTION };
  return withCustodyActLock(idbName, "exclusive", async () => {
    const io = browserKeystoreCustodyIo(idbName);
    // The tree must still read as the one the route opened: another tab's bind, unbind or rotation meanwhile refuses.
    const tree = await io.read(CUSTODY_TREE_RECORD);
    if (tree === null || !constantTimeBytesEqual(tree, o.bytes)) {
      throw new BrowserCustodyRefused("unsettled", idbName, undefined, "the slot tree moved since the question; nothing was written");
    }
    await settleRotation({ io, treePath: CUSTODY_TREE_RECORD, carriers: await standingCarriers(idbName) });
    const cleared: string[] = [];
    for (const { record, carrier, frame, plaintext } of await openEverySealedRecord(idbName, treeKey)) {
      // ONE TRANSACTION: the clear record lands only while the sealed record still holds the very frame this act opened, so
      // a newer seal another tab wrote meanwhile refuses the clear rather than losing to an older value.
      await putClearWhileSealedHolds(idbName, record, codecOf(record).fromBytes(plaintext), frame);
      const back = (await recordState(idbName, record)).clear;
      if (back === undefined || !constantTimeBytesEqual(codecOf(record).toBytes(back), plaintext)) {
        throw new Error(`[browser-custody] the clear ${record} record did not read back as opened; its sealed record stays`);
      }
      // The sealed carrier leaves only while it still opens to what now rests in the clear.
      const gone = await removeSealedCarrier({ io, treeKey, treePath: CUSTODY_TREE_RECORD, carrier, when: (p) => constantTimeBytesEqual(p, plaintext) });
      if (!gone) throw new BrowserCustodyRefused("unsettled", idbName, record, "its sealed record changed during the clear; both records stay");
      cleared.push(record);
    }
    await io.exclusive(async () => {
      const left = (await io.list()).filter((k) => k.startsWith(SEALED_RECORD_PREFIX));
      if (left.length > 0) throw new Error(`[browser-custody] sealed records still stand (${left.join(", ")}); the tree stays`);
      const now = await io.read(CUSTODY_TREE_RECORD);
      if (now === null || !constantTimeBytesEqual(now, o.bytes)) throw new Error("[browser-custody] the slot tree moved during the clear; it stays");
      await io.remove(CUSTODY_TREE_RECORD);
    });
    unlocked.delete(idbName);
    return { reading: "cleared", cleared };
  });
}

/** Open every sealed custody record under `treeKey`, reading only: a record that will not open, or a clear record beside it, refuses. */
async function openEverySealedRecord(idbName: string, treeKey: TreeKey): Promise<{ record: string; carrier: SealedCarrier; frame: Uint8Array; plaintext: Uint8Array }[]> {
  const io = browserKeystoreCustodyIo(idbName);
  const out: { record: string; carrier: SealedCarrier; frame: Uint8Array; plaintext: Uint8Array }[] = [];
  for (const carrier of await standingCarriers(idbName)) {
    const record = carrier.path.slice(SEALED_RECORD_PREFIX.length);
    const st = await recordState(idbName, record);
    if (st.clear !== undefined) throw new BrowserCustodyRefused("unsettled", idbName, record);
    if (st.sealed === undefined) continue;
    if (!(st.sealed instanceof Uint8Array)) throw new BrowserCustodyRefused("record-unopened", idbName, record, "the sealed record holds no bytes");
    const sealed = await openSealedCarrier({ io, treeKey, carrier });
    if (sealed.reading !== "opens") throw new BrowserCustodyRefused("record-unopened", idbName, record, sealed.reading);
    out.push({ record, carrier, frame: new Uint8Array(st.sealed), plaintext: sealed.plaintext });
  }
  return out;
}

/** Put a clear record in ONE transaction that first reads its sealed record still holding `frame` and no clear record standing. */
async function putClearWhileSealedHolds(idbName: string, record: string, value: unknown, frame: Uint8Array): Promise<void> {
  const idb = await openVesselIdb(idbName);
  try {
    const tx = idb.transaction(STORE, "readwrite", { durability: "strict" });
    const done = txDone(tx, `clear ${record}`);
    done.catch(() => undefined);
    const s = tx.objectStore(STORE);
    const refused = await new Promise<BrowserCustodyRefused | null>((resolve, reject) => {
      const g = s.get(`${SEALED_RECORD_PREFIX}${record}`);
      g.onerror = () => reject(g.error);
      g.onsuccess = () => {
        if (!(g.result instanceof Uint8Array) || !constantTimeBytesEqual(g.result, frame)) {
          resolve(new BrowserCustodyRefused("unsettled", idbName, record, "its sealed record changed since the clear opened it; nothing was written")); return;
        }
        const c = s.get(record);
        c.onerror = () => reject(c.error);
        c.onsuccess = () => {
          if (c.result !== undefined) { resolve(new BrowserCustodyRefused("unsettled", idbName, record)); return; }
          s.put(value, record); resolve(null);
        };
      };
    });
    if (refused) { tx.abort(); throw refused; }
    await done;
  } finally { idb.close(); }
}
