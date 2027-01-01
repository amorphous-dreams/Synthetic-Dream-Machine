import { open, readFile, readdir, rename, rm } from "node:fs/promises";
import { chmodSync, closeSync, openSync } from "node:fs";
import { dirname, join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { Hive, seatHiveArchive } from "@lararium/keyhive/hive";
import { holdingRests, NeverRests } from "@lararium/keyhive/hive-waits";
import type { HiveRests } from "@lararium/keyhive/vessel-hives";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import type { Fold } from "@lararium/keyhive/hive-backend";
import { pieceName } from "@lararium/mesh/piece-trade";
import { ownerOnlyDir, stageAtomicWrite } from "./fs-atomic.js";
import { flockOn, type HeldLock } from "./kernel-lock.js";


export function hiveDir(vesselDir: string, key: string): string {
  return join(vesselDir, "hives", createHash("sha256").update(`lares-hive\n${key}`).digest("hex").slice(0, 32));
}

const name = (value: string): string => { if (!/^[0-9a-f]+$/.test(value)) throw new NeverRests(`hive-files-bad-name: ${value}`); return value; };
const missing = (error: unknown): boolean => (error as NodeJS.ErrnoException).code === "ENOENT";
async function read(path: string): Promise<Uint8Array | null> { try { return Uint8Array.from(await readFile(path)); } catch (error) { if (missing(error)) return null; throw error; } }
async function names(path: string): Promise<string[]> { try { return (await readdir(path)).filter((entry) => /^[0-9a-f]+$/.test(entry)); } catch (error) { if (missing(error)) return []; throw error; } }
async function drop(path: string): Promise<void> {
  const parent = dirname(path), gone = `${path}.${randomUUID()}.tmp`;
  try { await rename(path, gone); } catch (error) { if (missing(error)) return; throw error; }
  const directory = await open(parent, "r");
  try { await directory.sync(); } finally { await directory.close(); }
  await rm(gone, { recursive: true, force: true });
}
async function write(path: string, bytes: string | Uint8Array): Promise<void> { await (await stageAtomicWrite(path, bytes, undefined, { mode: 0o600 })).land(); }

/** One hive's folder, with `holdingRests` over it: a holding hive keeps, sealed, what the disk refuses. */
export const openHiveFiles = (dir: string): Promise<HiveRests> => holdingRests(dir, () => openFolder(dir));

async function openFolder(dir: string): Promise<HiveRests> {
  ownerOnlyDir(dir);
  const lockFile = join(dir, "lock");
  closeSync(openSync(lockFile, "a", 0o600)); chmodSync(lockFile, 0o600);
  const take = async (): Promise<HeldLock> => { const lock = await flockOn(lockFile, false, `hive:${dir}`); if (!lock) throw new Error(`hive-files-held: ${dir}`); return lock; };
  let lock = await take(), taking: Promise<void> | null = null, closing: Promise<void> | undefined;
  /** NO WRITE WITHOUT THE LOCK. Its helper may die while this hive stands, and the kernel then frees the folder to anybody. So each write
   *  asks first and takes a dropped lock back; where another opener holds it by now, the write refuses and its caller still owes the word.
   *  A helper that dies between this asking and the write goes unheard until the next one. */
  const mine = async (): Promise<void> => {
    if (lock.held()) return;
    if (closing) throw new Error(`hive-files-closed: ${dir}`);
    await (taking ??= take().then((again) => { lock = again; console.warn(`[hive] the lock on ${dir} dropped, and this house took it back`); }).finally(() => { taking = null; }));
  };
  const shelf = (kind: string, store: string): string => join(dir, kind, name(store));
  const archive = join(dir, "archive");
  /** Rest one file, its shelf made first. */
  const put = async (path: string, bytes: string | Uint8Array, ...shelves: readonly string[]): Promise<void> => { await mine(); for (const one of shelves) ownerOnlyDir(one); await write(path, bytes); };
  let seen: Uint8Array | null = null;   // the archive this folder last read or landed
  let turn = Promise.resolve();
  let piecesTurn = Promise.resolve();
  return {
    archive: {
      read: async () => seen = await read(archive),
      swap: (next) => {
        const act = turn.then(async () => {
          await mine();
          const current = await read(archive);
          if (current === null || seen === null ? current !== seen : !Buffer.from(current).equals(seen)) throw new NeverRests("hive-files-archive-moved");
          await write(archive, next);
          seen = next;
        });
        turn = act.catch(() => {}); return act;
      },
    },
    pieces: {
      names: (store) => names(shelf("pieces", store)),
      read: (store, piece) => read(join(shelf("pieces", store), name(piece))),
      write: async (store, piece, bytes) => {
        const path = join(shelf("pieces", store), name(piece));
        const act = piecesTurn.then(async () => { const resting = await read(path); if (resting !== null && pieceName(resting) === piece) return; await put(path, bytes, join(dir, "pieces"), shelf("pieces", store)); });
        piecesTurn = act.catch(() => {}); await act;
      },
      drop: async (store) => { const path = shelf("pieces", store); const act = piecesTurn.then(async () => { await mine(); await drop(path); }); piecesTurn = act.catch(() => {}); await act; },
    },
    folds: {
      read: async (store) => { const path = shelf("folds", store); return await Promise.all((await names(path)).map(async (entry) => JSON.parse(await readFile(join(path, entry), "utf8")) as Fold)); },
      write: async (store, fold) => { const path = join(shelf("folds", store), name(fold.name)); await put(path, JSON.stringify(fold), join(dir, "folds"), shelf("folds", store)); },
      drop: async (store) => { await mine(); await drop(shelf("folds", store)); },
    },
    locks: {
      all: async () => { const out: [string, string][] = []; for (const store of await names(join(dir, "locks"))) for (const lock of await names(shelf("locks", store))) out.push([store, lock]); return out; },
      add: async (store, lock) => { const path = join(shelf("locks", store), name(lock)); await put(path, "", join(dir, "locks"), shelf("locks", store)); },
    },
    close: () => closing ??= (async () => { await turn; await piecesTurn; await taking?.catch(() => {}); await lock(); })(),
  };
}

/** The public card of a face's hive. A ceremony hands the `archive` it made, which holds the face's circle, and a hive that never
 *  rested starts on it; with none, a first opening mints an empty one. */
export async function faceHiveCard(vesselDir: string, group: string, atomSeed: Uint8Array, archive?: Uint8Array): Promise<Uint8Array> {
  const rests = await openHiveFiles(hiveDir(vesselDir, faceAtomKeyFromSeed(atomSeed, group).key));
  try {
    if (archive) await seatHiveArchive(rests.archive, archive);
    const hive = await Hive.open({ seed: async () => atomSeed.slice(), rest: rests.archive });
    try { return await hive.card(); }
    finally { await hive.close(); }
  } finally { await rests.close(); }
}
