/**
 * hand-store-wiki — the hand's store records as ONE sealed custody record on this vessel (`hand-records.json`), never a document.
 *
 * A hand-store record (a lei and its returns, an unstringing, a tessera's halves) carries custody testimony: it
 * rests where the vessel's custody holder seals it, under the device key, hot. A vessel riding a pūlama asks that record of the
 * pūlama's own holder, so the record rests among the pūlama's sealed records; a standing vessel's own holder seals it alike.
 * No Repo announces the record and no fleet syncs it, so no hand-store control reaches a peer or a mirror by placement.
 *
 * `writeNew` claims a title inside ONE read-decide-write under the holder, so two racing writers land exactly one. A record
 * that opens and reads malformed refuses by name: no reader folds a refusal to empty, so no writer mints over it.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import type { HandStoreWikiPort } from "@lararium/mesh/hand-store-tiddlers";
import { readCustodyRecord, updateCustodyRecord } from "./custody-seat.js";

/** The custody record the hand store's records rest in (identity home, hot, sealed under the device key). */
export const HAND_STORE_RECORDS_FILE = "hand-records.json";

/** The record opened and held no map of hand-store records. */
export class HandStoreRecordsMalformed extends Error {
  override readonly name = "HandStoreRecordsMalformed";
  constructor(readonly reason: string) { super(`hand-store-records-malformed: the hand-store-records record ${reason}; set the record aside by hand to start it afresh`); }
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function parse(bytes: Uint8Array | null): Map<string, string> {
  if (bytes === null) return new Map();
  let read: unknown;
  try { read = JSON.parse(dec.decode(bytes)); } catch { throw new HandStoreRecordsMalformed("reads no JSON"); }
  if (!Array.isArray(read) || !read.every((p) => Array.isArray(p) && p.length === 2 && typeof p[0] === "string" && typeof p[1] === "string")) {
    throw new HandStoreRecordsMalformed("holds no list of [title, text] pairs");
  }
  return new Map(read as Array<[string, string]>);
}

const encode = (records: Map<string, string>): Uint8Array => enc.encode(JSON.stringify([...records].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))));

/** The hand store's wiki port over the vessel's sealed custody record. */
export function custodyHandStoreWiki(): HandStoreWikiPort {
  const records = async (): Promise<Map<string, string>> => parse(await readCustodyRecord("identity", HAND_STORE_RECORDS_FILE));
  return {
    // A Map keyed by title answers no inherited member, so a prototype-keyed title reads absent.
    read: async (title) => (await records()).get(title) ?? null,
    write: async (title, text) => {
      await updateCustodyRecord("identity", HAND_STORE_RECORDS_FILE, (plaintext) => {
        const standing = parse(plaintext);
        if (standing.get(title) === text) return { plaintext: null, value: undefined };
        standing.set(title, text);
        return { plaintext: encode(standing), value: undefined };
      });
    },
    writeNew: (title, text) => updateCustodyRecord("identity", HAND_STORE_RECORDS_FILE, (plaintext) => {
      const standing = parse(plaintext);
      if (standing.has(title)) return { plaintext: null, value: false };
      standing.set(title, text);
      return { plaintext: encode(standing), value: true };
    }),
    list: async (prefix) => [...(await records()).keys()].filter((title) => title.startsWith(prefix)),
  };
}
