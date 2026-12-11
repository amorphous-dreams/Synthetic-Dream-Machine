/**
 * node-walk-store — a node vessel WALKS like any leaf (operator-ruled): it keeps, per hearth it walks at, the
 * carried invite until it settles, the grant that hearth pushed, its wallet, its receipts and where that hearth's
 * relay answers. One record per hearth, sealed under the vessel key, never federated.
 *
 * The hearth's sorter reads only what a socket presents, never what kind of device it is, so a node walks on the
 * one platform-blind walk client (`walk-client`, mesh) exactly as a browser does. Walking grants the node no carry
 * duty and touches its own Nexus not at all: the record names the hearth's Nexus and nothing of this vessel's.
 *
 * ── A SECRET RECORD ────────────────────────────────────────────────────────────────────────────────
 * A record holds unspent bearer invites, the hearth's grant, and one receipt per carried document
 * (`{ cid: "blake3:<hex>", ref, key }`, where `key` opens that document). So each record rests as a HOT record under
 * the vessel key (`walk/<digest of the hearth's gate key>.json`), and the file's own name says nothing a reader
 * could dial. A vessel at the floor reads no walk record and presents no walk.
 *
 * ── THE RECORD RESTS IN THE CUSTODY HOME ───────────────────────────────────────────────────────────
 * A walk record rests where every sealed record of this vessel rests: under the storage home of the custody seat. The
 * store takes no directory. Whatever directory a Repo's storage adapter got handed, the record resolves through the
 * seat alone, so no caller files a secret record beside a document store the vessel key never spans.
 *
 * ── A RECORD READS WHOLE OR REFUSES ────────────────────────────────────────────────────────────────
 * Nothing at a hearth's path reads as no walk there. A record that stands and does not open (another key's seal, a
 * torn file, bare bytes, another shape, a record filed under another hearth's name) refuses by name at the read,
 * at the list and at the update: a wallet never gets written over a record nobody could read. An update writes a
 * whole record or refuses.
 *
 * ── ONE HAND AT A TIME ──────────────────────────────────────────────────────────────────────────
 * `update` reads the standing record, decides and seals under ONE custody holder (`updateCustodyRecord`), so no other
 * writer in any process lands between the read and the write.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/membership-doctrine#/the-invite
 */

import { decodeInvite } from "@lararium/mesh/hosting";
import { isWalkRecord, type WalkRecord, type WalkStore } from "@lararium/mesh/walk-client";
import { sha256HexSync } from "@lararium/mesh/crypto";
import { CustodyRecordUnavailable } from "./custody-holder.js";
import { readCustodyRecord, unlockedFaceOrdinals, updateCustodyRecord } from "./custody-seat.js";
import { faceFileNames } from "./face-index.js";
import { larIdentityDir } from "./vessel-paths.js";

/** A walk record: `walk-h<N>-<32 hex of the hearth's gate key digest>.json`, in the face that walks; the handle index spells the face. */
const WALK_FILE = /^walk-h(0|[1-9]\d*)-([0-9a-f]{32})\.json$/;

/** The record one hearth's walk record rests in for face `face`: keyed by a digest of its gate key. */
export function walkRecordFile(face: number, gatePubKey: string): string {
  if (!Number.isSafeInteger(face) || face < 0) throw new RangeError(`node-walk-store: handle-index out of range: ${face}`);
  return `walk-h${face}-${sha256HexSync(gatePubKey.toLowerCase()).slice(0, 32)}.json`;
}

interface WalkFile { readonly gatePubKey: string; readonly record: WalkRecord }

/**
 * Whether a whole record AGREES with the hearth its record names: a carried invite names that hearth's gate key and
 * the record's Nexus, and a grant names the record's Nexus. A record that disagrees would present another
 * hearth's token on this hearth's dial, or derive a leaf for another Nexus.
 */
function agrees(gate: string, record: WalkRecord): boolean {
  const nexus = record.nexusAid.toLowerCase();
  if (record.invite !== undefined) {
    const invite = decodeInvite(record.invite);
    if (!invite || invite.gatePubKey.toLowerCase() !== gate || invite.nexusAid.toLowerCase() !== nexus) return false;
  }
  return record.grant === undefined || record.grant.nexusAid.toLowerCase() === nexus;
}

/** A hearth this vessel does not walk at holds a record while a take for another hearth commits. */
export class WalksElsewhere extends Error {
  override readonly name = "WalksElsewhere";
  constructor() { super("another hearth's walk record stands: a vessel walks at one hearth"); }
}

/** A record's plaintext as a whole walk record filed under its own hearth; any other shape refuses `malformed`. */
function parseWalkFile(bytes: Uint8Array, file: string, face: number): WalkFile {
  const malformed = (): CustodyRecordUnavailable => new CustodyRecordUnavailable("identity", file, "malformed");
  let raw: unknown;
  try { raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); } catch { throw malformed(); }
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw malformed();
  const { gatePubKey, record, ...rest } = raw as Record<string, unknown>;
  if (Object.keys(rest).length > 0 || typeof gatePubKey !== "string" || !isWalkRecord(record)) throw malformed();
  // The record's name derives from the hearth it names: a record filed under another hearth's name refuses.
  if (gatePubKey !== gatePubKey.toLowerCase() || walkRecordFile(face, gatePubKey) !== file) throw malformed();
  if (!agrees(gatePubKey, record)) throw malformed();
  return { gatePubKey, record };
}

/**
 * The walk store of face `face` over its own sealed records. `oneHearth` makes each update refuse `WalksElsewhere` when a record for
 * any OTHER hearth stands in ANY face: the check reads the faces' file names inside the same custody hold that seals the
 * record, so two takes for two hearths, in one process or in two, keep one hearth.
 */
export function nodeWalkStore(opts: { readonly face: number; readonly oneHearth?: boolean }): WalkStore {
  const { face } = opts;
  return {
    async read(gatePubKey) {
      const file = walkRecordFile(face, gatePubKey);
      const bytes = await readCustodyRecord("identity", file);
      return bytes === null ? null : parseWalkFile(bytes, file, face).record;
    },
    async update(gatePubKey, decide) {
      const gate = gatePubKey.toLowerCase();
      const file = walkRecordFile(face, gate);
      return updateCustodyRecord<WalkRecord | null>("identity", file, (standing) => {
        const next = decide(standing === null ? null : parseWalkFile(standing, file, face).record);
        if (next === null) return { plaintext: null, value: null };
        // The record takes a whole record that agrees with its hearth, so the next read opens what this write sealed.
        if (!isWalkRecord(next) || !agrees(gate, next)) throw new Error(`[node-walk-store] the walk record for ${file} reads malformed; nothing sealed`);
        // A record's name alone says a hearth stands there, readable or not: a take never lands beside one.
        if (opts.oneHearth && faceFileNames(larIdentityDir()).some((name) => WALK_FILE.test(name) && name !== file)) throw new WalksElsewhere();
        const rec: WalkFile = { gatePubKey: gate, record: next };
        return { plaintext: new TextEncoder().encode(JSON.stringify(rec)), value: next };
      });
    },
  };
}

/**
 * Every hearth the UNLOCKED faces walk at: the face, the gate key and the record, ascending by gate key. A face that rests
 * locked walks unread. A record that stands and does not read whole refuses the list by name; a file no walk record could carry reads as no hearth.
 */
export async function listWalkRecords(): Promise<ReadonlyArray<{ readonly face: number; readonly gatePubKey: string; readonly record: WalkRecord }>> {
  const open = new Set(await unlockedFaceOrdinals());          // a locked seat refuses here, by its own name
  const out: Array<WalkFile & { face: number }> = [];
  for (const name of faceFileNames(larIdentityDir()).sort()) {
    const m = WALK_FILE.exec(name);
    if (!m || !open.has(Number(m[1]))) continue;
    const bytes = await readCustodyRecord("identity", name);
    if (bytes !== null) out.push({ ...parseWalkFile(bytes, name, Number(m[1])), face: Number(m[1]) });
  }
  return out.sort((a, b) => a.gatePubKey.localeCompare(b.gatePubKey));
}
