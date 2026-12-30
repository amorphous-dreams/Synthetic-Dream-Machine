/**
 * THE HASH BEFORE THE WRITE, AND THE CAPTURE IT HANDS OFF: every flush the byte-identity skip did not answer reads what
 * stands on disk against the base at that path (the bytes the house last drew there) through
 * the one gate (`projection-gate.decideProjection`). A file that stands as the base left it takes the write. A file a hand
 * moved goes to the capture door instead: its words enter the records (or stand as parallel drafts where the records
 * moved too), and the carrier marks for one more reading, which draws whatever the records then say. The note that these bytes
 * came in (`wordsHeldAt`) rests in memory alone: a stop before the drawing reads the same file as moved once more, and the
 * same words land again and change nothing. A refusal remembers only the bytes it named, so it speaks once per state of the file.
 * Heleuma ha: see lararium/mesh/disk-projector-capture.
 */

import { existsSync, readFileSync, rmSync } from "fs";
import { damagedAt, lockedAt } from "../file-stands.js";
import { digestsEqual } from "@lararium/mesh/agile-digest";
import { carrierHash } from "@lararium/mesh/crypto";
import type { CarrierFile } from "@lararium/tw5";
import type { BagMirrorConfig } from "../bag-paths.js";
import { decideProjection } from "../projection-gate.js";
import { syncedTreeKey } from "../synced-tree.js";
import type { SyncedBase } from "../synced-tree.js";
import type { ProjectorCore } from "./core.js";
import { refusedFileAlertTitle, sitedKey } from "./entries.js";
import type { MovedFile, CaptureOutcome } from "./entries.js";
import { otherDocument, pastRecords, ownBaseAt, ownBases, headBaseAt, pin, observe, fileKey, wordsHeld } from "./bases.js";
import { sweepLeftMirrors } from "./flush.js";
import { _enterPending, _leavePending } from "./pending.js";
import { strandedSidecar } from "./temp-name.js";
import { diskCarrierText } from "./write.js";

/** One carrier at its sited path in one bag's mirror, as the flush hands it to the gate. */
export interface LegCarrier {
  readonly mirror: BagMirrorConfig;
  readonly bagId: string;
  readonly tiddlerUri: string;
  readonly file: CarrierFile;
  readonly candidate: string;
  readonly metaPath: string | null;
  readonly isBinary: boolean;
  readonly bodyPending: boolean;
  /** The records' side the gate weighs: the whole carrier, or the sidecar alone under a pending pointer. */
  readonly gateRecords: string;
  /** The whole carrier's hash, for the sweep of mirrors the carrier left. */
  readonly obsHash: string;
}

/**
 * A DRAWING READS A WHOLE LANDING OR NONE. A family lands in the wiki tiddler by tiddler, so a drawing made meanwhile holds its
 * root's new date beside a section's old words, and the file whose words are still landing reads as moved on both sides. Where the
 * wiki still lands the bag's document, this waits until it falls quiet and answers true: the judgement goes, and the carrier reads
 * afresh. A wiki the quiet brings no further (a wave stays owed, no shore stands) answers false, and the file goes to capture.
 */
async function landedMeanwhile(core: ProjectorCore, bagId: string, uri: string): Promise<boolean> {
  if (core.pipelineQuiet === undefined || core.viewHeads === undefined) return false;
  const landing = (): boolean => core.viewHeads!(bagId) === null;
  const behind = (): boolean => {
    const heads = core.lineageOf?.(bagId)?.heads ?? null;
    return heads !== null && core.viewHolds?.(bagId, uri, heads) === false;
  };
  const [landed, held] = [!landing(), !behind()];
  if (landed && held) return false;
  await core.pipelineQuiet(bagId);
  return (!landed && !landing()) || (!held && !behind());
}

/**
 * A FILE THAT MOVED HOME HOLDS WORDS ALREADY INSIDE. The wave that carries a rename lands the family under its new title and a
 * forwarder at the title it left, and moves the base only once it settles; a reading between the two meets a file with no base. The
 * forwarder names the rename, and the base of the title it left names the bytes the house last agreed to: where both hold, no hand's word
 * waits in the file. A copied file has no forwarder, and an edit made with the move has other bytes: each goes to capture.
 */
function movedHome(core: ProjectorCore, given: MovedFile): boolean {
  const wiki = core._tw5?.$tw.wiki;
  if (given.base !== null || wiki === undefined) return false;
  return wiki.allTitles().some((from: string) =>
    wiki.getTiddler(from)?.fields["forward-to"] === given.uri
    && ownBases(core, given.bagId, from).some((base) => digestsEqual(base.disk, given.disk)));
}

/**
 * A REFUSED FILE SAYS SO IN ITS OWN WIKI, whether or not the face names a home wiki for the ward rail to reach. A null
 * `reason` ends the refusal: the alert leaves, and the same bytes saved again speak afresh.
 */
function sayRefused(core: ProjectorCore, given: { readonly bagId: string; readonly uri: string; readonly path: string }, reason: string | null): void {
  const wiki = core._tw5?.$tw.wiki as unknown as { addTiddler?: (f: Record<string, unknown>) => void; deleteTiddler?: (t: string) => void } | undefined;
  const title = refusedFileAlertTitle(given.path);
  if (reason === null) { if (core.refusedAt.delete(fileKey(given.bagId, given.uri, given.path))) wiki?.deleteTiddler?.(title); return; }
  wiki?.addTiddler?.({ title, text: reason, tags: "$:/tags/Alert", "alert-kind": "refused-file", path: given.path, uri: given.uri, bag: given.bagId });
}

/** A REFUSAL ENDS WITH THE BYTES IT NAMED: put back, taken away or saved anew, the file's refusal leaves and so does its alert. */
export function refusalEnds(core: ProjectorCore, given: { readonly bagId: string; readonly uri: string; readonly path: string }, disk: string | null): void {
  const named = core.refusedAt.get(fileKey(given.bagId, given.uri, given.path));
  if (named !== undefined && named !== disk) sayRefused(core, given, null);
}

/** Every file that keeps words of its own while the records hold others, and why nothing writes over it. */
export interface RefusedCarrier { readonly uri: string; readonly bagId: string; readonly path: string; readonly why: string }
export function refusedCarriers(core: Pick<ProjectorCore, "refusedAt">): RefusedCarrier[] {
  return [...core.refusedAt.keys()].map((key) => {
    const [bagId = "", uri = "", path = ""] = key.split("\n");
    const shut = [lockedAt, damagedAt].flatMap((read) => [read(path), read(`${path}.meta`)]).find((why) => why !== null);
    return { uri, bagId, path, why: `the file at ${path} keeps its older words: ${shut ?? "somebody changed it, and the house could not take those words in"}` };
  });
}

/**
 * A FILE THAT WILL NOT OPEN KEEPS ITS WORDS: nobody here can say what a write would cover, so nothing writes, and a person hears
 * why once until it opens. Answers whether the lock holds this carrier's write back.
 */
export function heldByLock(core: ProjectorCore, at: { readonly bagId: string; readonly uri: string; readonly path: string }, metaPath: string | null): boolean {
  const why = lockedAt(at.path) ?? (metaPath === null ? null : lockedAt(metaPath));
  if (why === null) return false;
  const key = fileKey(at.bagId, at.uri, at.path);
  if (core.refusedAt.get(key) === why) return true;
  core.refusedAt.set(key, why);
  const reason = `nothing writes over the file at ${at.path}: ${why}`;
  console.error(`[capture] ${at.bagId} <- ${at.uri}: ${reason}`);
  sayRefused(core, at, reason);
  core.onRefusal?.({ bagId: at.bagId, uri: at.uri, reason });
  return true;
}

/**
 * HAND ONE MOVED FILE TO THE CAPTURE DOOR, and answer whether the house now holds its words. Captured (landed in the
 * records, or standing as parallel drafts), the carrier marks for one more reading, which writes the records' render over these
 * very bytes, or unlinks a home the carrier left.
 * Refused, or with no door standing, nothing writes over the file and nothing unlinks it; the refusal rides the ward rail.
 */
export async function captureMoved(core: ProjectorCore, given: MovedFile): Promise<boolean> {
  const { bagId, uri, path } = given;
  observe(core, bagId, uri, path, given.disk);
  // HOUSEHOLD CANON AT ITS SOURCE NEVER COMES INSIDE (floor-design §18 G9): the checkout floor's hint hears the same file, its
  // cut adopts those bytes beneath the overlay, and adoption retracts a matching live entry. The file stands as the hand left
  // it, no base moves, and nothing writes over it until the floor or the shore settles the title.
  if (core.mirrors.some((m) => m.bagId === bagId && m.canonSource === true)) return false;
  const moved = given;
  if (await landedMeanwhile(core, bagId, uri)) {
    if (core.gate !== null && !core.stopping) core.gate.mark(uri);
    return false;
  }
  const outcome: CaptureOutcome = movedHome(core, given) ? { kind: "landed" } : core.capture === undefined
    ? { kind: "refused" as const, why: "this projector stands no capture door" }
    : await core.capture(moved).catch((err: unknown) => ({ kind: "refused" as const, why: err instanceof Error ? err.message : String(err) }));
  const key = fileKey(bagId, uri, path);
  if (outcome.kind === "refused") {
    // ONCE PER STATE OF THE FILE: the same bytes refuse silently at every later reading, and a new edit speaks again.
    if (core.refusedAt.get(key) === moved.disk) return false;
    core.refusedAt.set(key, moved.disk);
    const reason = `the file at ${path} moved since the projector last wrote it, and its words did not enter the records (${outcome.why}); nothing writes over it`;
    console.error(`[capture] ${bagId} <- ${uri}: ${reason}`);
    sayRefused(core, given, reason);
    core.onRefusal?.({ bagId, uri, reason });
    return false;
  }
  sayRefused(core, given, null);
  core.wordsHeldAt.set(key, moved.disk);
  if (core.gate !== null && !core.stopping) core.gate.mark(uri);
  return true;
}

/**
 * Weigh one carrier through the gate. Answers true where the write goes ahead; false where the gate settled the carrier
 * itself: a pending removal entered, a file already drawn, or a moved file handed to capture.
 */
export async function projectingLeg(core: ProjectorCore, leg: LegCarrier): Promise<boolean> {
  const { bagId, tiddlerUri, candidate, metaPath, isBinary, bodyPending, gateRecords, obsHash } = leg;
  const onDisk  = bodyPending ? null : diskCarrierText(candidate, metaPath, isBinary);
  const sidecar = onDisk?.meta === undefined ? undefined : carrierHash("", onDisk.meta);
  // A SIDECAR STANDING WITH NO BODY BESIDE IT names a disk state of its own (the empty body and the sidecar's bytes)
  // under a pending pointer, and where the base itself names such a state, or none stands.
  const loneHash = (() => {
    if (onDisk !== null || metaPath === null) return null;
    try { return existsSync(metaPath) ? carrierHash("", readFileSync(metaPath, "utf-8")) : null; } catch { return null; }
  })();
  // A base that names ANOTHER DOCUMENT names no agreement of this one, and its file mirrors that document's records.
  let another = otherDocument(core, bagId, core.syncedTree.baseAt(syncedTreeKey(bagId, tiddlerUri), candidate));
  // NO SYNCED BASE AND NO OTHER DOCUMENT'S: the pool's HEAD stands in where it holds the file (a re-found cleared the tree).
  // A base of this carrier standing ANYWHERE says the tree remembers it: the house moved the file itself, and HEAD's older
  // path vouches for nothing.
  let headed = false;
  const baseOf = (): SyncedBase | null => {
    const own = ownBaseAt(core, bagId, tiddlerUri, candidate);
    const head = own === null && !another && ownBases(core, bagId, tiddlerUri).length === 0 ? headBaseAt(core, candidate, isBinary) : null;
    headed = head !== null;
    return own ?? head;
  };
  let base = baseOf();
  const weigh = (): { diskHash: string | null; behind: boolean; decision: ReturnType<typeof decideProjection> } => {
    const diskHash = onDisk !== null ? carrierHash(onDisk.body, onDisk.meta)
      : loneHash !== null && (bodyPending || base === null || digestsEqual(base.disk, loneHash)) ? loneHash
      : null;
    // A HEAD base rests in no tree and names no heads; a synced base past the records vouches for no write.
    const behind = !headed && pastRecords(core, bagId, base);
    const decision = decideProjection({
      diskHash,
      syncedHash:        base?.disk ?? null,
      recordsHash:       gateRecords,
      wordsHeld:         diskHash !== null && wordsHeld(core, bagId, tiddlerUri, candidate, diskHash),
      ...(behind ? { recordsBehindBase: true } : {}),
      ...(core.restoreAsked.has(sitedKey(bagId, tiddlerUri)) ? { answer: "restore" as const } : {}),
    });
    return { diskHash, behind, decision };
  };
  let weighed = weigh();
  // A SIBLING MAY HAVE MOVED THE BASE since this projector loaded the tree (another island, the ingest gesture): before
  // the carrier writes, pends or goes to capture, the tree reads afresh and the gate decides again.
  if (weighed.decision.kind !== "noop") {
    core.syncedTree.reread(syncedTreeKey(bagId, tiddlerUri), candidate);
    another = otherDocument(core, bagId, core.syncedTree.baseAt(syncedTreeKey(bagId, tiddlerUri), candidate));
    base = baseOf();
    weighed = weigh();
  }
  const { diskHash, behind, decision } = weighed;
  refusalEnds(core, { bagId, uri: tiddlerUri, path: candidate }, diskHash);
  // The note that these bytes came in leaves with them: the same bytes put back later speak for a new hand.
  if (diskHash === null) core.wordsHeldAt.delete(fileKey(bagId, tiddlerUri, candidate));
  // Missing or unread bytes supply no new evidence. A sidecar-only observation names a whole carrier only
  // when no body stands; an unresolved pointer must not overwrite the observation of a body still on disk.
  if (diskHash !== null && (onDisk !== null || (bodyPending && !existsSync(candidate) && loneHash !== null))) {
    observe(core, bagId, tiddlerUri, candidate, diskHash);
  }
  if (decision.kind === "pending-removal") {
    // THE FILE VANISHED WHERE A BASE STANDS: nothing writes back and nothing tombstones until a person answers.
    _enterPending(core, bagId, tiddlerUri, candidate);
    return false;
  }
  _leavePending(core, bagId, tiddlerUri);
  if (decision.kind === "noop") {
    // A PENDING POINTER'S SIDECAR STANDS AS THE RECORDS RENDER IT, and no base stands here: that agreement holds a sidecar alone.
    if (bodyPending && base === null && !another && diskHash !== null && decision.reason === "disk-matches-records") {
      pin(core, bagId, tiddlerUri, candidate, diskHash);
    }
    await sweepLeftMirrors(core, bagId, tiddlerUri, candidate, bodyPending ? null : obsHash);
    return false;
  }
  if (decision.kind === "capture") {
    // ANOTHER DOCUMENT'S FILE stays whole: it mirrors that document's records, and this document writes nothing over it.
    if (another || diskHash === null) return false;
    // A CRASH BETWEEN THE BODY AND ITS SIDECAR: the body on disk and the sidecar still staged beside it make the records'
    // own render, and the `.meta` standing there reads as the base agreed to (none, where no base stands). No hand moved this
    // file, so the write finishes what the crash cut. A `.meta` that reads any other way holds a hand's words, and goes to capture.
    const stranded = metaPath !== null && onDisk !== null ? strandedSidecar(candidate) : null;
    if (stranded !== null) {
      const untouched = base === null ? onDisk!.sidecarGone : base.meta !== undefined && sidecar !== undefined && digestsEqual(base.meta, sidecar);
      const ours = untouched && digestsEqual(carrierHash(onDisk!.body, stranded.text), gateRecords);
      rmSync(stranded.temp, { force: true });   // Its words rest in the records either way.
      if (ours) return true;
    }
    await captureMoved(core, {
      bagId, uri: tiddlerUri, path: candidate, disk: diskHash, records: gateRecords,
      base,
      ...(sidecar !== undefined ? { meta: sidecar } : {}),
      ...(behind ? { behind: true as const } : {}),
    });
    return false;
  }
  return true;
}
