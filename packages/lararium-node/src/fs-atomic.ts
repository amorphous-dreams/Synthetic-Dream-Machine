/**
 * fs-atomic — crash-safe file write via write-temp → fsync → rename → fsync-dir.
 *
 * A plain `writeFileSync` can be TORN by a crash mid-write, leaving a half-written file — fatal for
 * watermark/state JSON (a torn idempotency watermark loses exactly-once tracking) and for the identity
 * keel (anchors + keyhive archive). The cure holds two disciplines together:
 *   - ATOMICITY: write a sibling temp then `rename` over the target — rename is atomic within one
 *     filesystem, so a reader/crash sees the whole old file or the whole new one, never a tear.
 *   - DURABILITY: `fsync` the temp FILE before the rename (its bytes reach disk), then `fsync` the
 *     containing DIRECTORY after (the rename's dirent survives a crash). `rename` alone gives the
 *     atomic pointer-swap but NOT durability — a crash can leave the swap or the bytes un-flushed.
 *
 * The temp rides the SAME directory as the target (so the rename stays intra-filesystem = atomic) and
 * carries the pid, so two processes never share a temp path. A sync write runs whole before the next
 * starts, so the pid alone parts its writers; async writes of one path overlap inside one process, so
 * each async write's temp also carries its own random suffix.
 */

import { writeFileSync, renameSync, rmSync, openSync, fsyncSync, closeSync, mkdirSync, chmodSync } from "node:fs";
import { open, rm, type FileHandle } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { lockedAt } from "./file-stands.js";

/** A write whose bytes stand durable in their temp, waiting for its caller's word, off the thread's own time. */
export interface StagedFile {
  /** Rename the temp over the target at once, then fsync the directory; on a fault the temp leaves and the error rethrows. */
  land(): Promise<void>;
  /** Remove the temp of a write that never landed: the target keeps its prior bytes. After `land`, it removes nothing. */
  drop(): Promise<void>;
}

/**
 * THE FIRST HALF OF {@link atomicWriteFile}: the temp written and fsynced through `fs.promises`, the rename still owed, so the
 * thread goes on with other work while the disk confirms. The caller reads the target again before `land`, whose rename runs
 * before anything else on this thread, and never lands over bytes that moved. `mode` names the temp's permission at creation.
 */
export async function stageAtomicWrite(
  path: string, data: string | Uint8Array, tmp = `${path}.${process.pid}.${randomUUID()}.tmp`, opts: { readonly mode?: number } = {},
): Promise<StagedFile> {
  let landed = false;
  const clear = (): Promise<void> => rm(tmp, { force: true }).catch(() => { /* the write's own error rethrows */ });
  try {
    if (opts.mode !== undefined) await rm(tmp, { force: true });
    const fh = await open(tmp, "w", opts.mode);
    try {
      await fh.writeFile(data);
      await durableSyncIo.sync(fh);      // flush the payload BEFORE the rename exposes it
    } finally { await fh.close(); }
  } catch (err) { await clear(); throw err; }
  return {
    async land() {
      landed = true;
      try {
        swapOver(tmp, path);   // atomic pointer swap
      } catch (err) { await clear(); throw err; }
      // fsync the DIRECTORY so the rename dirent survives a crash. Best-effort: it rejects on some platforms
      // (e.g. Windows), where the filesystem already lands the rename durably.
      try {
        const dfd = await open(dirname(path), "r");
        try { await durableSyncIo.sync(dfd); } finally { await dfd.close(); }
      } catch { /* platform without dir-fsync: the fs handles rename durability */ }
    },
    async drop() { if (!landed) await clear(); },
  };
}

/**
 * Async sibling of `atomicWriteFileSync`: the same temp, fsync, rename, fsync-dir order, so a hot write path (the CRDT
 * storage adapter's per-chunk `save`) lands every byte durably and never blocks its thread on the disk.
 */
export async function atomicWriteFile(path: string, data: string | Uint8Array): Promise<void> {
  await (await stageAtomicWrite(path, data)).land();
}

/**
 * The sync calls both roads make, held on one object so a suite can watch them land (the fsync law
 * reads only as calls made; no file state shows a skipped fsync until a crash).
 */
export const durableSyncIo = { fsyncSync, renameSync, sync: (fh: FileHandle): Promise<void> => fh.sync() };

/**
 * A SWAP NEVER COVERS WHAT IT CANNOT READ. A rename asks no leave of the file it replaces, so a caller that took a locked file for an
 * absent one would write over words nobody saw. The one place every durable write passes refuses it by name, and the file stays.
 */
function swapOver(tmp: string, path: string): void {
  const why = lockedAt(path);
  if (why !== null) throw new Error(`locked-file: nothing writes over ${path}: ${why}. Give this user leave to read it, and try again`);
  durableSyncIo.renameSync(tmp, path);
}

/**
 * Atomically + durably write `data` to `path` (temp → fsync → rename → fsync-dir). `tmp` names the sibling
 * temp when a caller's temp spelling is part of its contract; it must sit in `path`'s directory. `mode` names the
 * permission the temp takes at creation (a stale temp clears first, so the mode always applies), and the target
 * carries it after the rename. On any fault the temp is removed and the WRITE's error rethrows, so `path` keeps its
 * prior bytes and nothing strands.
 */
export function atomicWriteFileSync(
  path: string, data: string | Uint8Array, tmp = `${path}.${process.pid}.tmp`, opts: { readonly mode?: number } = {},
): void {
  const clear = (): void => { try { rmSync(tmp, { force: true }); } catch { /* the write's own error rethrows */ } };
  try {
    if (opts.mode !== undefined) {
      rmSync(tmp, { force: true });
      writeFileSync(tmp, data, { mode: opts.mode });
    } else {
      writeFileSync(tmp, data);
    }
    // fsync the FILE: flush the payload to disk BEFORE the rename exposes it.
    const fd = openSync(tmp, "r+");
    try { durableSyncIo.fsyncSync(fd); } finally { closeSync(fd); }
    // Atomic pointer swap.
    swapOver(tmp, path);
  } catch (err) {
    // Never leave a stranded temp on failure. A temp the remove itself cannot clear (a directory planted at
    // the path) stays, and the write's own error still surfaces rather than the remove's.
    clear();
    throw err;
  }
  // fsync the DIRECTORY: persist the rename itself. Best-effort — a dir fsync rejects on some
  // platforms (e.g. Windows), where the filesystem already lands the rename durably.
  try {
    const dfd = openSync(dirname(path), "r");
    try { durableSyncIo.fsyncSync(dfd); } finally { closeSync(dfd); }
  } catch { /* platform without dir-fsync — rename durability handled by the fs */ }
}

/** The operator-only directory mode: a store holding bearer material is read by its own operator alone. */
export const OWNER_ONLY_DIR_MODE = 0o700;

/**
 * Make `dir` (and any missing parents) and hold it at the owner-only mode — RE-MODING a directory that already
 * stands, since `mkdir`'s mode applies only to a directory it creates.
 */
export function ownerOnlyDir(dir: string): void {
  mkdirSync(dir, { recursive: true, mode: OWNER_ONLY_DIR_MODE });
  chmodSync(dir, OWNER_ONLY_DIR_MODE);
}
