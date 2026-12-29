import { open, readFile, readdir, rename, rm } from "node:fs/promises";
import { chmodSync, closeSync, openSync } from "node:fs";
import { dirname, join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { Hive, seatHiveArchive, type HiveRest } from "@lararium/keyhive/hive";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import type { Fold, FoldNotes, LockNotes } from "@lararium/keyhive/hive-backend";
import { pieceName, type PieceRest } from "@lararium/mesh/piece-trade";
import { ownerOnlyDir, stageAtomicWrite } from "./fs-atomic.js";
import { flockOn } from "./kernel-lock.js";
import { forgetWaits, landOrWait, leaveHive, rejoinHive, stillWaits, waitingAt, waitingPaths } from "./hive-waits.js";

export interface HiveFiles { readonly archive: HiveRest; readonly pieces: PieceRest; readonly folds: FoldNotes; readonly locks: LockNotes; close(): Promise<void> }

export function hiveDir(vesselDir: string, key: string): string {
  return join(vesselDir, "hives", createHash("sha256").update(`lares-hive\n${key}`).digest("hex").slice(0, 32));
}

const name = (value: string): string => { if (!/^[0-9a-f]+$/.test(value)) throw new Error(`hive-files-bad-name: ${value}`); return value; };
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

/** The archive each hive here last read or landed: one that waited lands under whichever opening stands by then. */
const archiveSeen = new Map<string, Uint8Array | null>();

export async function openHiveFiles(dir: string): Promise<HiveFiles> {
  ownerOnlyDir(dir);
  const lockFile = join(dir, "lock");
  closeSync(openSync(lockFile, "a", 0o600)); chmodSync(lockFile, 0o600);
  // A hive that closed here with files waiting still holds its lock: this opening takes it over.
  const leave = await rejoinHive(dir) ?? await flockOn(lockFile, false, `hive:${dir}`);
  if (!leave) throw new Error(`hive-files-held: ${dir}`);
  const shelf = (kind: string, store: string): string => join(dir, kind, name(store));
  const archive = join(dir, "archive");
  /** What a path reads as: a file still waiting for the disk, or the one that rests. */
  const readHere = async (path: string): Promise<Uint8Array | null> => { const held = waitingAt(dir, path); return held === undefined ? await read(path) : typeof held === "string" ? new TextEncoder().encode(held) : held.slice(); };
  const namesHere = async (path: string): Promise<string[]> => [...new Set([...await names(path), ...waitingPaths(dir).filter((one) => one.startsWith(`${path}/`)).map((one) => one.slice(path.length + 1).split("/")[0]!)])];
  /** Rest one file, its shelf made first; a holding hive keeps it where the disk refuses (`hive-waits`). */
  const put = (path: string, bytes: string | Uint8Array, ...shelves: readonly string[]): Promise<void> =>
    landOrWait(dir, archive, path, bytes, async () => { for (const one of shelves) ownerOnlyDir(one); await write(path, bytes); });
  let turn = Promise.resolve();
  let piecesTurn = Promise.resolve();
  let closing: Promise<void> | undefined;
  return {
    archive: {
      read: async () => { const resting = await read(archive); archiveSeen.set(dir, resting); return await readHere(archive); },
      swap: (next) => {
        const act = turn.then(async () => {
          const was = archiveSeen.get(dir) ?? null, current = await read(archive), now = archiveSeen.get(dir) ?? null;
          const same = (one: Uint8Array | null): boolean => current === null || one === null ? current === one : Buffer.from(current).equals(one);
          if (!same(was) && !same(now)) throw new Error("hive-files-archive-moved");
          const own = next.slice();
          await landOrWait(dir, archive, archive, own, async () => { await write(archive, own); archiveSeen.set(dir, own); });
        });
        turn = act.catch(() => {}); return act;
      },
    },
    pieces: {
      names: (store) => namesHere(shelf("pieces", store)),
      read: (store, piece) => readHere(join(shelf("pieces", store), name(piece))),
      write: async (store, piece, bytes) => {
        const path = join(shelf("pieces", store), name(piece));
        const act = piecesTurn.then(async () => { const resting = await read(path); if (resting !== null && pieceName(resting) === piece) return; await put(path, bytes, join(dir, "pieces"), shelf("pieces", store)); });
        piecesTurn = act.catch(() => {}); await act;
      },
      waits: (stores) => stillWaits(dir, stores === undefined ? [dir] : stores.flatMap((store) => ["pieces", "folds", "locks"].map((kind) => shelf(kind, store)))),
      drop: async (store) => { const path = shelf("pieces", store); const act = piecesTurn.then(() => { forgetWaits(dir, path); return drop(path); }); piecesTurn = act.catch(() => {}); await act; },
    },
    folds: {
      read: async (store) => { const path = shelf("folds", store); return await Promise.all((await namesHere(path)).map(async (entry) => JSON.parse(new TextDecoder().decode((await readHere(join(path, entry)))!)) as Fold)); },
      write: async (store, fold) => { const path = join(shelf("folds", store), name(fold.name)); await put(path, JSON.stringify(fold), join(dir, "folds"), shelf("folds", store)); },
      drop: (store) => { forgetWaits(dir, shelf("folds", store)); return drop(shelf("folds", store)); },
    },
    locks: {
      all: async () => { const out: [string, string][] = []; for (const store of await namesHere(join(dir, "locks"))) for (const lock of await namesHere(shelf("locks", store))) out.push([store, lock]); return out; },
      add: async (store, lock) => { const path = join(shelf("locks", store), name(lock)); await put(path, "", join(dir, "locks"), shelf("locks", store)); },
    },
    close: () => closing ??= (async () => { await turn; await piecesTurn; await leaveHive(dir, leave); })(),
  };
}

/** The public card of a face's hive. A ceremony hands the `archive` it made, which holds the face's circle, and a hive that never
 *  rested starts on it; with none, a first opening mints an empty one. */
export async function faceHiveCard(vesselDir: string, group: string, atomSeed: Uint8Array, archive?: Uint8Array): Promise<Uint8Array> {
  const rests = await openHiveFiles(hiveDir(vesselDir, faceAtomKeyFromSeed(atomSeed, group).key));
  try {
    if (archive) await seatHiveArchive(atomSeed, rests.archive, archive);
    const hive = await Hive.open({ seed: async () => atomSeed.slice(), rest: rests.archive });
    try { return await hive.card(); }
    finally { await hive.close(); }
  } finally { await rests.close(); }
}
