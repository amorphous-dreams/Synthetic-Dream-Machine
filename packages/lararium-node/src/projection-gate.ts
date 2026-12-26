/**
 * projection-gate — the pure decision at the heart of records→disk projection: what the projector does with one carrier
 * before a single byte writes. A FILE HOLDS ITS TIDDLER'S OWN DRAWING, WHOLE. Three states meet per carrier:
 *   - the DRAWING (what the records would write),
 *   - the BASE (the one state both sides last agreed on AT THIS PATH: the bytes the house drew there, or found already drawn),
 *   - the DISK bytes (what stands there now).
 *
 * THE PROJECTOR RENDERS; THE CRDT MERGES. Merge authority routes through the CRDT alone, so this gate never weighs two
 * sides against each other and never holds a carrier for a person. It asks one question before a write: did a hand move
 * the file since the projector last wrote it or last saw it captured? Where it did, the write waits and the file goes to
 * the capture door (`capture`): its words enter the records through the ingest grade (or stand as parallel drafts where
 * the records moved too), the base moves to those bytes, and the next reconcile projects whatever the records then say.
 * No bytes a hand left on disk get overwritten before the house holds them.
 *
 * Decision law (in order):
 *   1. disk == drawing                 → NOOP `disk-matches-records` (the echo gate: the bytes already stand there)
 *   2. no content file on disk:
 *        a base stands at this path    → PENDING-REMOVAL `vanished` (the file left where an agreement stood; nothing writes
 *                                        back and nothing tombstones until a person answers; `answer: "restore"` → PROJECT)
 *        no base at this path          → PROJECT `absent-on-disk` (no file stands there to lose)
 *      A content file whose declared `.meta` left reads as a disk state of its own (the caller hashes the body alone and
 *      hands in no canonical view), so the base clauses decide it.
 *   3. the house holds these very bytes' words (it took them in and has not drawn since)
 *                                      → PROJECT `words-held`
 *   4. disk == base, and the records still hold the history that base read
 *                                      → PROJECT `disk-unmoved` (the file stands as the house last drew it)
 *   5. anything else                   → CAPTURE, naming why: `no-base` (a file no agreement covers), `disk-moved` (only the
 *                                        disk moved), `both-moved`, or `records-behind-base` (the document read back without
 *                                        the write the base saw, so the file holds the newer words)
 *
 * A FILE IN ANOTHER LAYOUT TAKES THE SAME ROAD AS ANY EDIT: its words come in, nothing in the records moves, and the house draws.
 * Where words do not come in (refused, torn, no door), the file never reads `words-held`, so nothing writes over it.
 *
 * Hashes arrive as opaque strings: the gate compares and never computes, so it stays isomorphic and hash-agnostic.
 */

import { digestsEqual } from "@lararium/mesh/agile-digest";

export type ProjectionDecision =
  | { readonly kind: "noop"; readonly reason: "disk-matches-records" }
  | { readonly kind: "project"; readonly reason: "absent-on-disk" | "disk-unmoved" | "words-held" | "restore-answered" }
  | { readonly kind: "pending-removal"; readonly reason: "vanished" }
  | { readonly kind: "capture"; readonly reason: "no-base" | "disk-moved" | "both-moved" | "records-behind-base" };
export interface ProjectionGateInput {
  /**
   * Whole-carrier hash of the bytes STANDING on disk (body + `.meta`, folded the
   * same way the Synced-tree observation folds them — `carrierHash`), computed by
   * the caller. Null names a path that holds no content file.
   */
  readonly diskHash: string | null;
  /** THE BASE: whole-carrier hash of the bytes both sides last agreed on AT THIS PATH; null = no agreement ever stood here
   *  (an agreement reached at another path names no base at this one). */
  readonly syncedHash: string | null;
  /** Whole-carrier hash of the render the projector would write — the merge seat's present view. */
  readonly recordsHash: string;
  /** The house took in the words of exactly these disk bytes, and has not drawn over them yet. */
  readonly wordsHeld?: boolean;
  /**
   * THE RECORDS FELL BEHIND THE BASE: the base names the heads its document stood at, and the document the caller
   * reads now lacks them (it read back without the write the agreement saw). True sends the file to capture where
   * clause 4 would write; absent or false reads as records that moved on from the agreement.
   */
  readonly recordsBehindBase?: boolean;
  /** A person's answer to a pending removal (`restore`). Absent = no person answered. */
  readonly answer?: "restore";
}

/**
 * Decide ONE carrier's projection. Pure: no I/O, no clock, no hashing.
 *
 * Digest comparison rides `digestsEqual` throughout, as the ingest gate's does: every
 * tagged spelling of one digest reads equal, and a base hash resting bare in the tree
 * names no algorithm and matches nothing — the carrier reads as moved, and the write
 * (or the byte-skip's re-observation) records the tagged base.
 */
export function decideProjection(input: ProjectionGateInput): ProjectionDecision {
  const { diskHash, syncedHash, recordsHash } = input;

  // 1 — the echo gate: the disk already holds exactly what we would write.
  if (diskHash !== null && digestsEqual(diskHash, recordsHash)) {
    return { kind: "noop", reason: "disk-matches-records" };
  }

  // 2 — no content file stands at this path. Where an agreement stood here, the file vanished: a person
  // answers. Where none did, nothing stands there to lose and the first projection writes.
  if (diskHash === null) {
    if (syncedHash === null) return { kind: "project", reason: "absent-on-disk" };
    return input.answer === "restore" ? { kind: "project", reason: "restore-answered" } : { kind: "pending-removal", reason: "vanished" };
  }

  // 3 — the words of these very bytes rest inside: the drawing writes over them.
  if (input.wordsHeld === true) return { kind: "project", reason: "words-held" };

  // 4 — the file stands as the house last drew it: the write applies cleanly.
  if (syncedHash !== null && digestsEqual(diskHash, syncedHash) && input.recordsBehindBase !== true) {
    return { kind: "project", reason: "disk-unmoved" };
  }

  // 5 — a hand moved the file (or no agreement covers it, or the records lost the history the base read): the file goes
  // to capture, and nothing writes over it.
  if (syncedHash === null) return { kind: "capture", reason: "no-base" };
  if (input.recordsBehindBase === true) return { kind: "capture", reason: "records-behind-base" };
  return digestsEqual(recordsHash, syncedHash)
    ? { kind: "capture", reason: "disk-moved" }
    : { kind: "capture", reason: "both-moved" };
}
