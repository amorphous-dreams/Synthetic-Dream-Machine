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
import { open, rename, rm } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Async sibling of `atomicWriteFileSync` — the same temp → fsync → rename → fsync-dir
 * discipline over `fs.promises`, so a hot write path (the CRDT storage adapter's per-chunk
 * `save`) stays off the sync-blocking calls while still landing every byte durably. A
 * `FileHandle.sync()` flushes the payload before the rename exposes it; the directory sync
 * persists the rename's dirent. Same crash-atomicity guarantee, non-blocking shape.
 */
export async function atomicWriteFile(path: string, data: string | Uint8Array): Promise<void> {
  const tmp = `${path}.${process.pid}.${randomUUID()}.tmp`;
  try {
    const fh = await open(tmp, "w");
    try {
      await fh.writeFile(data);
      await fh.sync();                 // flush the payload BEFORE the rename exposes it
    } finally {
      await fh.close();
    }
    await rename(tmp, path);           // atomic pointer swap
    // fsync the DIRECTORY so the rename dirent survives a crash. Best-effort — rejects on
    // some platforms (e.g. Windows), where the filesystem already lands the rename durably.
    try {
      const dfd = await open(dirname(path), "r");
      try { await dfd.sync(); } finally { await dfd.close(); }
    } catch { /* platform without dir-fsync — rename durability handled by the fs */ }
  } catch (err) {
    await rm(tmp, { force: true });    // never leave a stranded temp on failure
    throw err;
  }
}

/**
 * The sync calls {@link atomicWriteFileSync} makes, held on one object so a suite can watch them land (the fsync law
 * reads only as calls made; no file state shows a skipped fsync until a crash).
 */
export const durableSyncIo = { fsyncSync, renameSync };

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
  stageAtomicWriteSync(path, data, tmp, opts).land();
}

/** A write whose bytes stand durable in their temp, and which has not yet reached its target. */
export interface StagedWrite {
  /** Rename the temp over the target and fsync the directory; on a fault the temp leaves and the error rethrows. */
  land(): void;
  /** Remove the temp a write that never landed left: the target keeps its prior bytes. After `land`, it removes nothing. */
  drop(): void;
}

/**
 * THE FIRST HALF OF {@link atomicWriteFileSync}: the temp written and fsynced, the rename still owed. A caller landing
 * two files in a fixed order stages the second before the first lands, so its temp stands beside the first file
 * through the gap and names the write in flight to any reader of the folder. On a fault the temp leaves and the
 * write's error rethrows.
 */
export function stageAtomicWriteSync(
  path: string, data: string | Uint8Array, tmp = `${path}.${process.pid}.tmp`, opts: { readonly mode?: number } = {},
): StagedWrite {
  const clear = (): void => { try { rmSync(tmp, { force: true }); } catch { /* the write's own error rethrows */ } };
  let landed = false;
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
  } catch (err) {
    // Never leave a stranded temp on failure. A temp the remove itself cannot clear (a directory planted at
    // the path) stays, and the write's own error still surfaces rather than the remove's.
    clear();
    throw err;
  }
  return {
    land() {
      landed = true;
      try {
        // Atomic pointer swap.
        durableSyncIo.renameSync(tmp, path);
        // fsync the DIRECTORY: persist the rename itself. Best-effort — a dir fsync rejects on some
        // platforms (e.g. Windows), where the filesystem already lands the rename durably.
        try {
          const dfd = openSync(dirname(path), "r");
          try { durableSyncIo.fsyncSync(dfd); } finally { closeSync(dfd); }
        } catch { /* platform without dir-fsync — rename durability handled by the fs */ }
      } catch (err) {
        clear();
        throw err;
      }
    },
    drop() { if (!landed) clear(); },
  };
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
