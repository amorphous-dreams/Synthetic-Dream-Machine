/**
 * browser-worn-home — THE FACE LAST WORN, as the browser keeper remembers it on this device (B4; node parity with the host
 * shim's `config/last-worn-face`, `pulama-seat.ts`).
 *
 * One record per store, in an IndexedDB the keeper owns alone (`lares:keeper-worn`): the worn face's ordinal and its group
 * digest (`faceGroupDigest`), and nothing beside them. It holds no secret, rests outside every face's custody, never syncs
 * (the vessel's state doc syncs; this record stays on the device), and outlives a tab (sessionStorage dies with one). The
 * keeper reads it once as it opens a store and serves it in every session's standing where its memory holds no wear
 * (`serveKeeper`'s `wornHome`); each `face.worn` a vessel's wear door sends writes it.
 *
 * The digest guards the ordinal: a record whose digest no longer matches the face index at its ordinal (a face removed, the
 * index re-founded) names no face, and the vessel wears its own first face.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { idbGet, idbPut } from "./browser-vessel-identity.js";

/** The keeper's own database for the worn record: one key per store (its `idbName`). */
export const BROWSER_WORN_HOME_DB = "lares:keeper-worn";
const WORN_STORE = "worn";

/** The record: the worn face's ordinal on this device and its group digest. */
export interface BrowserWornRecord { readonly ordinal: number; readonly group: string }

function openWornIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(BROWSER_WORN_HOME_DB, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(WORN_STORE)) req.result.createObjectStore(WORN_STORE); };
    req.onsuccess = () => { req.result.onversionchange = () => req.result.close(); resolve(req.result); };
    req.onerror = () => reject(req.error);
  });
}

const isRecord = (v: unknown): v is BrowserWornRecord =>
  typeof v === "object" && v !== null && Number.isSafeInteger((v as BrowserWornRecord).ordinal) && (v as BrowserWornRecord).ordinal >= 0
  && typeof (v as BrowserWornRecord).group === "string";

/** The worn record for store `idbName`, or null where no wear ever landed here (or the record reads malformed). */
export async function readBrowserWornRecord(idbName: string): Promise<BrowserWornRecord | null> {
  const db = await openWornIdb();
  try { const v = await idbGet<unknown>(db, WORN_STORE, idbName); return isRecord(v) ? { ordinal: v.ordinal, group: v.group } : null; } finally { db.close(); }
}

/** Keep `record` as the worn face for store `idbName`. */
export async function writeBrowserWornRecord(idbName: string, record: BrowserWornRecord): Promise<void> {
  const db = await openWornIdb();
  try { await idbPut(db, WORN_STORE, idbName, { ordinal: record.ordinal, group: record.group }); } finally { db.close(); }
}
