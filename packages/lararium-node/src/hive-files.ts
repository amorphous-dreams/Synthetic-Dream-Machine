import { open, readFile, readdir, rename, rm } from "node:fs/promises";
import { chmodSync, closeSync, openSync } from "node:fs";
import { dirname, join } from "node:path";
import { randomUUID } from "node:crypto";
import type { HiveRest } from "@lararium/keyhive/hive";
import type { Fold, FoldNotes } from "@lararium/keyhive/hive-backend";
import type { PieceRest } from "@lararium/mesh/piece-trade";
import { ownerOnlyDir, stageAtomicWrite } from "./fs-atomic.js";
import { flockOn } from "./kernel-lock.js";

// The keyhive export replaces this local shape once it lands.
export interface LockNotes { all(): Promise<readonly (readonly [store: string, lock: string])[]>; add(store: string, lock: string): Promise<void> }
export interface HiveFiles { readonly archive: HiveRest; readonly pieces: PieceRest; readonly folds: FoldNotes; readonly locks: LockNotes; close(): Promise<void> }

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

export async function openHiveFiles(dir: string): Promise<HiveFiles> {
  ownerOnlyDir(dir);
  const lockFile = join(dir, "lock");
  closeSync(openSync(lockFile, "a", 0o600)); chmodSync(lockFile, 0o600);
  const leave = await flockOn(lockFile, false, `hive:${dir}`);
  if (!leave) throw new Error(`hive-files-held: ${dir}`);
  const shelf = (kind: string, store: string): string => join(dir, kind, name(store));
  const prepare = (path: string): void => { ownerOnlyDir(path); };
  const archive = join(dir, "archive");
  let seen: Uint8Array | null = null;
  let turn = Promise.resolve();
  let piecesTurn = Promise.resolve();
  let closing: Promise<void> | undefined;
  return {
    archive: {
      read: async () => { seen = await read(archive); return seen?.slice() ?? null; },
      swap: (next) => {
        const act = turn.then(async () => {
          const current = await read(archive);
          if (current === null ? seen !== null : seen === null || !Buffer.from(current).equals(seen)) throw new Error("hive-files-archive-moved");
          await write(archive, next); seen = next.slice();
        });
        turn = act.catch(() => {}); return act;
      },
    },
    pieces: {
      names: (store) => names(shelf("pieces", store)),
      read: (store, piece) => read(join(shelf("pieces", store), name(piece))),
      write: async (store, piece, bytes) => {
        const path = join(shelf("pieces", store), name(piece));
        const act = piecesTurn.then(async () => { if (await read(path) !== null) return; prepare(join(dir, "pieces")); prepare(shelf("pieces", store)); await write(path, bytes); });
        piecesTurn = act.catch(() => {}); await act;
      },
      drop: async (store) => { const path = shelf("pieces", store); const act = piecesTurn.then(() => drop(path)); piecesTurn = act.catch(() => {}); await act; },
    },
    folds: {
      read: async (store) => { const path = shelf("folds", store); return await Promise.all((await names(path)).map(async (entry) => JSON.parse(new TextDecoder().decode((await read(join(path, entry)))!)) as Fold)); },
      write: async (store, fold) => { const path = join(shelf("folds", store), name(fold.name)); prepare(join(dir, "folds")); prepare(shelf("folds", store)); await write(path, JSON.stringify(fold)); },
      drop: (store) => drop(shelf("folds", store)),
    },
    locks: {
      all: async () => { const out: [string, string][] = []; for (const store of await names(join(dir, "locks"))) for (const lock of await names(shelf("locks", store))) out.push([store, lock]); return out; },
      add: async (store, lock) => { const path = join(shelf("locks", store), name(lock)); prepare(join(dir, "locks")); prepare(shelf("locks", store)); await write(path, ""); },
    },
    close: () => closing ??= (async () => { await turn; await piecesTurn; await leave(); })(),
  };
}
