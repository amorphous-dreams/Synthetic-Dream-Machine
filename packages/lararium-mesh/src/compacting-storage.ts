/**
 * compacting-storage — a document's incremental chunks stay bounded by COUNT and by BYTES, whatever its snapshot weighs.
 *
 * The engine's own policy compacts a document once its incremental bytes reach its snapshot's bytes. A document that grew
 * a large snapshot therefore carries thousands of small chunks before its next compaction: measured on a live hearth, the
 * vessel's control document held a 30 MB snapshot beside 4,396 incremental chunks (12 MB), written about one a second
 * under door load, each one more file to seal, open and replay at the next boot. No clock decides here: a document
 * compacts when its incremental chunks reach `maxIncrementals`, or their bytes reach `maxIncrementalBytes`.
 *
 * ONE WHOLE COPY STANDS. The engine weighs its incremental bytes against every snapshot at rest together, so each spare
 * snapshot pushes its next compaction further off: fourteen copies of one 2.6 MB document rested on a live hearth, and
 * every load paid for them all. A second counted snapshot therefore
 * owes a compaction, at the next save or as the load that counted it ends (`tend`).
 *
 * ONLY WHAT THE REPO MOVED LEAVES. The wrapper stands directly beneath one Repo and counts the chunk keys that Repo
 * loaded (`loadRange` answers) or saved. A compaction saves one snapshot of the Repo's LIVE document, which holds every
 * chunk the Repo loaded or saved, then removes exactly the keys it counted before that snapshot: a chunk the Repo never
 * received (a refused open, a planted key) is never counted and never removed, and a save that lands while the compaction
 * runs stays at rest. A snapshot the inner rest refuses removes nothing. The rest beneath keeps its own laws over each
 * removal (a sealed rest defers a removal while that document's saves wait unsealed).
 *
 * A COMPACTION ASKS AGAIN BEFORE IT RESTS. Saves of one document overlap (the Repo's throttled save beside each `flush`), and a
 * chunk that lands while a compaction runs stands outside the set that compaction counted. Each compaction therefore reads
 * the bounds again as it ends and runs once more while they still read owed, so the last save to land leaves no owed chunk
 * behind and no later save has to arrive to clear it. A snapshot already at rest under the document's heads carries every
 * chunk the Repo holds, so that pass saves nothing and only removes.
 */
import * as A from "@automerge/automerge";
import type { DocStorageChunk, DocStorage, DocStorageKey } from "./automerge-repo.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { hex, utf8Bytes } from "./crypto.js";

/** Past this many incremental chunks a document compacts, whatever its snapshot weighs. */
export const COMPACT_AT_INCREMENTALS = 1024;
/** Past this many incremental bytes a document compacts, whatever its snapshot weighs. */
export const COMPACT_AT_INCREMENTAL_BYTES = 16 * 1024 * 1024;

export interface CompactingStorageOptions {
  /** The Repo's live document for `documentId`, or null where none stands ready. */
  readonly liveDoc: (documentId: string) => A.Doc<unknown> | null | undefined;
  readonly maxIncrementals?: number;
  readonly maxIncrementalBytes?: number;
  /** Hears each compaction that landed: the document, the chunks it replaced, the snapshot's bytes. */
  readonly onCompacted?: (event: { readonly documentId: string; readonly replaced: number; readonly snapshotBytes: number }) => void;
  /** Hears a compaction that faulted; the save that asked it has already landed. */
  readonly onFault?: (documentId: string, error: unknown) => void;
}

type Role = "snapshot" | "incremental";
interface Counted { readonly key: DocStorageKey; readonly role: Role; readonly size: number }

const roleOf = (key: DocStorageKey): Role | null => {
  const role = key[1];
  return key.length === 3 && typeof key[0] === "string" && (role === "snapshot" || role === "incremental") ? role : null;
};
const nameOf = (key: DocStorageKey): string => key.join("\u0000");
const under = (key: DocStorageKey, prefix: DocStorageKey): boolean => prefix.every((part, i) => key[i] === part);

/** Wrap the Repo's storage so every document compacts by count and bytes (see the module head). */
export function compactingStorage(inner: DocStorage, opts: CompactingStorageOptions): DocStorage & {
  /** The incremental chunks this wrapper counts for `documentId` (a reading, for tests and the census). */
  incrementalsOf(documentId: string): number;
  /** Compact `documentId` now where it reads owed and its live document stands; a fault goes to `onFault`. */
  tend(documentId: string): Promise<void>;
} {
  const maxCount = opts.maxIncrementals ?? COMPACT_AT_INCREMENTALS;
  const maxBytes = opts.maxIncrementalBytes ?? COMPACT_AT_INCREMENTAL_BYTES;
  const counted = new Map<string, Map<string, Counted>>();
  const compacting = new Set<string>();

  const count = (key: DocStorageKey, size: number): void => {
    const role = roleOf(key);
    if (role === null) return;
    const doc = key[0]!;
    const records = counted.get(doc) ?? new Map<string, Counted>();
    records.set(nameOf(key), { key: [...key], role, size });
    counted.set(doc, records);
  };
  const uncount = (key: DocStorageKey): void => { counted.get(key[0] ?? "")?.delete(nameOf(key)); };

  const owed = (documentId: string): boolean => {
    let n = 0, bytes = 0, snapshots = 0;
    for (const record of counted.get(documentId)?.values() ?? []) if (record.role === "snapshot") snapshots++; else { n++; bytes += record.size; }
    return n >= maxCount || bytes >= maxBytes || snapshots > 1;
  };

  const standsLive = (documentId: string): boolean => { const doc = opts.liveDoc(documentId); return doc !== null && doc !== undefined; };

  async function compact(documentId: string): Promise<void> {
    const doc = opts.liveDoc(documentId);
    if (doc === null || doc === undefined) return;
    const before = [...(counted.get(documentId)?.values() ?? [])];
    const heads = [...A.getHeads(doc)].sort();
    const key: DocStorageKey = [documentId, "snapshot", hex(sha256(utf8Bytes(heads.join(","))))];
    let snapshotBytes = counted.get(documentId)?.get(nameOf(key))?.size;
    if (snapshotBytes === undefined) {
      const binary = A.save(doc);
      await inner.save(key, binary);
      count(key, binary.length);
      snapshotBytes = binary.length;
    }
    let replaced = 0;
    for (const record of before) {
      if (nameOf(record.key) === nameOf(key)) continue;
      await inner.remove(record.key);
      uncount(record.key);
      replaced++;
    }
    opts.onCompacted?.({ documentId, replaced, snapshotBytes });
  }

  const tend = async (documentId: string): Promise<void> => {
    if (compacting.has(documentId) || !owed(documentId)) return;
    compacting.add(documentId);
    try { while (owed(documentId) && standsLive(documentId)) await compact(documentId); }
    catch (error) { opts.onFault?.(documentId, error); }
    finally { compacting.delete(documentId); }
  };

  return {
    tend,
    load: (key) => inner.load(key),
    async save(key, data) {
      await inner.save(key, data);
      count(key, data.length);
      if (roleOf(key) !== null) await tend(key[0]!);
    },
    async remove(key) { await inner.remove(key); uncount(key); },
    async loadRange(prefix): Promise<DocStorageChunk[]> {
      const chunks = await inner.loadRange(prefix);
      for (const chunk of chunks) if (chunk.data !== undefined) count(chunk.key, chunk.data.length);
      return chunks;
    },
    async removeRange(prefix) {
      await inner.removeRange(prefix);
      const records = counted.get(prefix[0] ?? "");
      if (records) for (const [name, record] of [...records]) if (under(record.key, prefix)) records.delete(name);
    },
    ...(inner.close !== undefined ? { close: () => inner.close!() } : {}),
    incrementalsOf: (documentId) => [...(counted.get(documentId)?.values() ?? [])].filter((r) => r.role === "incremental").length,
  };
}
