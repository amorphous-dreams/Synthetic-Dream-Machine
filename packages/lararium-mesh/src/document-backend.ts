/** What a document backend speaks, lent by the Repo library behind this one subpath: the records it takes and gives, and how it refuses. */
export { BackendError, copyRecord, isZeroSuffixed, sedimentreeId } from "@automerge/automerge-repo/sedimentree";
export type { BackendOperation, RecordBatch, SedimentreeBackend as DocumentBackend, SedimentreeEvent as DocumentEvent, SedimentreeId as DocumentAddress, SedimentreeRecord as DocumentRecord, SedimentreeSession as DocumentSession } from "@automerge/automerge-repo/sedimentree";
/**
 * A disk took no word, and the store keeps it sealed in this process until the disk has room (node's `hive-waits`). A flush refuses with
 * this, so nobody hears "saved" too early; whoever closes a wiki reads it as kept, since the store outlives that wiki.
 */
export class WordsWait extends Error {
  override readonly name = "WordsWait";
  constructor(readonly why: string) { super(waitsHere(why)); }
}
/** The one sentence a lock and a save both say of what waits. `named` lists the words where the speaker knows them. */
export const waitsHere = (why: string, named = ""): string =>
  `The disk took no word${why === "" ? "" : ` (${why})`}, so some wait here, sealed${named === "" ? "" : `: ${named}`}. They land once the disk has room. Ending this vessel before that loses them`;
/** Whether every reason behind this error says the words wait, so nothing else went wrong. */
export function onlyWaits(error: unknown): boolean {
  if (error instanceof WordsWait) return true;
  if (error instanceof AggregateError) return error.errors.length > 0 && error.errors.every(onlyWaits);
  return error instanceof Error && error.cause !== undefined && onlyWaits(error.cause);
}
/** The store's own reason in an error `onlyWaits` answers for. */
export const waitOf = (error: unknown): string => error instanceof WordsWait ? error.why : waitOf(error instanceof AggregateError ? error.errors[0] : (error as Error).cause);
/** A closing's own flush: words that wait sealed outlive whatever closes, so only another refusal stops it. */
export const restsOrWaits = (flush: Promise<void>): Promise<void> => flush.catch((error: unknown) => { if (!onlyWaits(error)) throw error; });
/** Reads which changes one folded record holds. */
export { readBundle } from "@automerge/automerge";
/** A backend that keeps its records in memory alone: a test's vessel, and an answer that rests nowhere. */
export { MemoryBackend } from "@automerge/automerge-repo";

/** Whether a store's reason speaks of room: a full disk, a person's share of one, or a browser's quota. */
export const noRoom = (why: string): boolean => /ENOSPC|EDQUOT|QuotaExceeded/.test(why);
