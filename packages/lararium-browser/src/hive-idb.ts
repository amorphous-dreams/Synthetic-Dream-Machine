/**
 * hive-idb: where a browser's hive rests: its key archive, its sealed pieces, its notes on folds and on locks, in one IndexedDB database.
 *
 * Every write asks for `strict` durability and answers only once its transaction completes, so a tab that closes or a worker that
 * ends mid-write leaves one whole piece, never a mix. The bytes arrive sealed; nothing here opens them.
 *
 * ONE HOLDER AT A TIME. A hive reads its archive once and swaps it whole, so two holders over one database would each overwrite the
 * keys the other just earned. Opening takes the browser's own lock on the database's name and keeps it for the holder's life. A
 * second one waits its turn, however long; the browser hands the turn on when the first closes, ends or crashes.
 *
 * A FULL STORAGE KEEPS THE SEALED WORD IN THIS WORKER (`hive-waits`), from the first refusal on, and in the page's `localStorage` beside it
 * (`sealed-overflow`). A page may sit frozen in the background when a lock comes, so no lock asks a page for its words: each one it
 * sent waits here already, sealed. The worker ends with the tab that built it; what `localStorage` refused as well ends there too.
 */
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { Fold } from "@lararium/keyhive/hive-backend";
import { forgetHive, holdHive, holdingRests } from "@lararium/keyhive/hive-waits";
import type { HiveRests } from "@lararium/keyhive/vessel-hives";

/** Wait for this name's turn, and hold it until the answered function gets called or this realm ends. */
const turn = (name: string): Promise<() => void> => new Promise((mine, no) => {
  void navigator.locks.request(`lares:hive:${name}`, () => new Promise<void>((leave) => { mine(leave); })).catch(no);
});

type Shelf = "archive" | "pieces" | "folds" | "locks";
const ARCHIVE = "archive";
/** The database one home of one vessel rests in; the name tells a reader of the origin's database list neither vessel nor face. */
export const browserHiveName = (idbName: string, key: string): string =>
  `lares-hive-${sha256HexBytesSync(new TextEncoder().encode(JSON.stringify([idbName, key]))).slice(0, 32)}`;

/** Every key of one store: `[store, name]`, for any name. */
const of = (store: string): IDBKeyRange => IDBKeyRange.bound([store], [store, []]);

/** What the browser said, its name first: `QuotaExceededError` reads as no room, and only the message crosses a port. */
const refusal = (error: DOMException | null): Error => error ? new Error(error.message === "" ? error.name : `${error.name}: ${error.message}`, { cause: error }) : new Error("hive-idb-aborted: the browser ended the write");

/** One home's database, with `holdingRests` over it. */
export const openHiveIdb = (name: string): Promise<HiveRests> => { holdHive(name, "this browser"); return holdingRests(name, () => openDatabase(name)); };

async function openDatabase(name: string): Promise<HiveRests> {
  const leave = await turn(name);
  const db = await new Promise<IDBDatabase>((ok, no) => {
    const asked = indexedDB.open(name, 1);
    asked.onupgradeneeded = () => { for (const shelf of ["archive", "pieces", "folds", "locks"] satisfies Shelf[]) asked.result.createObjectStore(shelf); };
    asked.onsuccess = () => { ok(asked.result); };
    asked.onerror = () => { leave(); no(asked.error!); };
  });
  // A clearing of the store, or a later build's new shape, asks every holder to let go first.
  db.onversionchange = (asked) => { db.close(); leave(); if (asked.newVersion === null) forgetHive(name); };
  const ask = <T>(shelf: Shelf, make: (at: IDBObjectStore) => IDBRequest<T>): Promise<T> => new Promise((ok, no) => {
    const asked = make(db.transaction(shelf, "readonly").objectStore(shelf));
    asked.onsuccess = () => { ok(asked.result); };
    asked.onerror = () => { no(asked.error!); };
  });
  const move = (shelf: Shelf, make: (at: IDBObjectStore) => void): Promise<void> => new Promise((ok, no) => {
    const act = db.transaction(shelf, "readwrite", { durability: "strict" });
    act.oncomplete = () => { ok(); };
    act.onerror = act.onabort = () => { no(refusal(act.error)); };
    make(act.objectStore(shelf));
  });
  return {
    archive: {
      read: async () => await ask<Uint8Array | undefined>("archive", (at) => at.get(ARCHIVE)) ?? null,
      swap: (next) => move("archive", (at) => { at.put(next, ARCHIVE); }),
    },
    pieces: {
      names: async (store) => (await ask("pieces", (at) => at.getAllKeys(of(store)))).map((key) => (key as [string, string])[1]),
      read: async (store, piece) => await ask<Uint8Array | undefined>("pieces", (at) => at.get([store, piece])) ?? null,
      write: (store, piece, bytes) => move("pieces", (at) => { at.put(bytes, [store, piece]); }),
      drop: (store) => move("pieces", (at) => { at.delete(of(store)); }),
    },
    folds: {
      read: (store) => ask<Fold[]>("folds", (at) => at.getAll(of(store))),
      write: (store, fold) => move("folds", (at) => { at.put(fold, [store, fold.name]); }),
      drop: (store) => move("folds", (at) => { at.delete(of(store)); }),
    },
    locks: {
      all: async () => (await ask("locks", (at) => at.getAllKeys())).map((key) => key as [string, string]),
      add: (store, lock) => move("locks", (at) => { at.put(true, [store, lock]); }),
    },
    close: () => { db.close(); leave(); },
  };
}
