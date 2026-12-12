/**
 * gate-memory-records — THE SEALED RECORD DOOR a sovereign gate's withdrawal memory rests behind.
 *
 * A gate that forgets a denial admits the withdrawn vessel again, so what a gate learned of a face's
 * withdrawals outlives a restart (`@lararium/mesh` `gate-withdrawal-store`). That store reads and writes bytes
 * through `GateMemoryRecords`; this module answers that door over the vessel's custody seat.
 *
 * ── ONE RECORD PER FACE KEY, SEALED UNDER THE VESSEL KEY ───────────────────────────────────────────
 * A record rests at `gate-memory/<name>.bin` in the storage home, where `name` reads as the face's proof-subject
 * digest: 64 characters of bare lower-case hex, and nothing else names a record. Its plaintext holds signed,
 * publicly verifiable withdrawal events and no secret. It rests sealed all the same, so the disk of a vessel at
 * rest names no face key: neither a file's name nor its bytes say whose withdrawals a gate learned.
 *
 * ── ONLY AN UNLOCKED VESSEL'S SOVEREIGN GATE READS IT ───────────────────────────────────────────
 * Both doors ask the custody seat. A locked seat, or a home with no seat, refuses `CustodyLocked`; a record that
 * stands and does not open (torn, bare, another key's), or opens to anything but a list, refuses
 * `CustodyRecordUnavailable` at the read and at the write, and its bytes never move: the gate that asked falls
 * silent, and a hand repairs or removes the record. Nothing at a record's path reads as a gate that learned nothing of
 * that face.
 *
 * ── ONE HOLDER PER WRITE, AND A WRITE ONLY ACCRETES ─────────────────────────────────────────────
 * A write reads the standing record, decides and seals under one custody hold (`updateCustodyRecord`), and lands only
 * over nothing or over a record that reads whole. A record's plaintext lists events, and nothing else lands: bytes that
 * read as no list refuse, and a standing record that opens to no list refuses `malformed` and keeps its bytes. The
 * arriving list must hold every event the record holds, each compared in its canonical spelling: a write that would
 * drop one refuses (`GateMemoryRecordRefused`) and the record keeps its bytes, so a writer that joined against an older
 * view never replaces what another writer learned since. The store hears the refusal, drops its view of the record
 * and verifies the record again.
 *
 * ── ONE DOOR PER HOLDER ─────────────────────────────────────────────────────────────────────────
 * `gateMemoryRecords()` answers the SAME door for as long as one holder sits in this home's seat, so every gate of
 * one composition shares the store's one writer queue and its one verified view. A new holder (a restart, an
 * unlock that seats afresh) gets a new door, and with it a view that verifies every record again.
 *
 * ── NO FENCE AGAINST A ROLLBACK ─────────────────────────────────────────────────────────────────
 * Every event of an older copy of a record still verifies, and an older sealed record still opens under the same
 * vessel key, so a hand that restores one makes the gate forget what it learned since; the next honest vessel
 * of the face teaches it again. The custody seat holds no counter a restored disk could not also restore, so it
 * offers no fence here, and this door adds none.
 *
 * ── A FRESH VESSEL KNOWS NOTHING ────────────────────────────────────────────────────────────────
 * The record belongs to its vessel (the carrier table reads its face as `vessel`), so no face's backup bundle
 * carries it: a vessel that stands again from a bundle learns each withdrawal from the next honest dial.
 *
 * Called by the node vessel's sovereign gate (`open-node-vessel`). Node-main only.
 *
 * Canon: lar:///ha.ka.ba/lares/api/pono/face-proof#/the-withdrawal-proof
 */
import { GATE_MEMORY_RECORD_MAX_BYTES, type GateMemoryRecords } from "@lararium/mesh/gate-withdrawal-store-door";
import { canonicalJson } from "@lararium/mesh/crypto";
import { CustodyRecordUnavailable, type CustodyHolder } from "./custody-holder.js";
import { readCustodyRecord, standingCustody, updateCustodyRecord } from "./custody-seat.js";

/** A record's name: a proof-subject digest, 64 characters of bare lower-case hex. */
const RECORD_NAME = /^[0-9a-f]{64}$/;

/** A record this door refuses before the custody seat hears of it: a name outside the one spelling, or bytes past the bound. */
export class GateMemoryRecordRefused extends Error {
  override readonly name = "GateMemoryRecordRefused";
}

/**
 * The file of the record `name` in the memory of the gate of face `gateFace`: `gate-memory-h<N>-<name>.bin`, resting in that face's
 * own directory under its key. Refuses a name outside the one spelling.
 */
export function gateMemoryRecordFile(gateFace: number, name: string): string {
  if (typeof name !== "string" || !RECORD_NAME.test(name)) {
    throw new GateMemoryRecordRefused("a gate memory record answers to a proof-subject digest (64 characters of bare lower-case hex) and to no other name");
  }
  if (!Number.isSafeInteger(gateFace) || gateFace < 0) throw new GateMemoryRecordRefused(`a gate memory record belongs to a gate's face (a handle index), not ${String(gateFace)}`);
  return `gate-memory-h${gateFace}-${name}.bin`;
}
/** The events a record's plaintext lists, each by its canonical spelling; `null` where the bytes read as no list. */
function eventsOf(bytes: Uint8Array): Set<string> | null {
  try {
    const parsed: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    return Array.isArray(parsed) ? new Set(parsed.map((event) => canonicalJson(event))) : null;
  } catch { return null; }
}

function makeRecords(gateFace: number): GateMemoryRecords {
  return Object.freeze({
    async read(name: string): Promise<Uint8Array | null> {
      const file = gateMemoryRecordFile(gateFace, name);
      const bytes = await readCustodyRecord("identity", file);
      // A record that opens to no list refuses by name, exactly as one that does not open: the gate that asked
      // falls silent, where a record read as nothing would let it treat the face as never learned.
      if (bytes !== null && eventsOf(bytes) === null) throw new CustodyRecordUnavailable("identity", file, "malformed");
      return bytes;
    },
    async write(name: string, bytes: Uint8Array): Promise<void> {
      const file = gateMemoryRecordFile(gateFace, name);
      if (!(bytes instanceof Uint8Array) || bytes.length === 0 || bytes.length > GATE_MEMORY_RECORD_MAX_BYTES) {
        throw new GateMemoryRecordRefused(`a gate memory record holds between 1 and ${GATE_MEMORY_RECORD_MAX_BYTES} bytes`);
      }
      const next = Uint8Array.from(bytes);
      const arriving = eventsOf(next);
      if (arriving === null) throw new GateMemoryRecordRefused("a gate memory record lists events: these bytes read as no list");
      // The decision runs only over a record that reads whole or over nothing: every other reading refuses first,
      // and a locked seat refuses before the decision runs, so a refused write leaves no directory behind.
      await updateCustodyRecord("identity", file, (standing) => {
        if (standing !== null) {
          const held = eventsOf(standing);
          if (held === null) throw new CustodyRecordUnavailable("identity", file, "malformed");
          for (const event of held) {
            if (!arriving.has(event)) throw new GateMemoryRecordRefused("a gate's memory only accretes: this write lacks an event the record holds, so the record keeps its bytes");
          }
        }
        return { plaintext: next, value: undefined };
      });
    },
  });
}

const DOORS = new WeakMap<CustodyHolder, Map<number, GateMemoryRecords>>();

/**
 * The door for the memory of ONE face's gate, over the custody seat of the home the vessel's resolvers name. A gate reads and
 * writes only its own face's records: another unlocked face's withdrawals read absent through this door. One door per
 * (seated holder, face); a home with no seat answers a door of its own that refuses every record `CustodyLocked`.
 */
export function gateMemoryRecords(gateFace: number): GateMemoryRecords {
  const holder = standingCustody();
  if (holder === null) return makeRecords(gateFace);
  let byFace = DOORS.get(holder);
  if (byFace === undefined) { byFace = new Map(); DOORS.set(holder, byFace); }
  let door = byFace.get(gateFace);
  if (door === undefined) { door = makeRecords(gateFace); byFace.set(gateFace, door); }
  return door;
}
