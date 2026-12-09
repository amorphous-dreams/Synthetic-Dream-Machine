/**
 * strict-idb-adapter — the browser vessel's IndexedDB storage, each write transaction opened `{ durability: "strict" }`.
 *
 * Ruling 2026-12-09, "acknowledge only after durable": a receipt names disk. The stock adapter opens its readwrite
 * transactions with no durability hint, so the engine's default holds (Chromium reads it `relaxed`: `complete` fires once
 * the write reaches the OS, before the flush to disk). This adapter wraps the stock one and hands its every readwrite
 * transaction the `strict` hint, so `complete` (the adapter's `save`/`remove` answer, and through it `repo.flush`) fires
 * only after the engine flushed the write to disk. Reads keep the stock call. An engine that ignores the hint (one
 * predating it) reads it as an unknown dictionary member and carries its own default.
 *
 * The stock adapter keeps its database promise in `dbPromise` (private in its types, present at runtime); the wrap swaps
 * that promise for one that answers a strict-writing view of the same database. `strictDurability` reads whether the swap
 * took, so a stock adapter that renamed the field fails loud at construction, never silently relaxed.
 */
import { IndexedDBStorageAdapter } from "@automerge/automerge-repo-storage-indexeddb";

/** The transaction options every readwrite transaction this adapter opens carries. */
export const STRICT_DURABILITY = Object.freeze({ durability: "strict" as const });

interface TransactingDb {
  transaction(store: string | string[], mode?: IDBTransactionMode, options?: IDBTransactionOptions): IDBTransaction;
  close(): void;
}

/** A view of `db` that opens each readwrite transaction under `STRICT_DURABILITY`; reads and `close` pass through. */
export function strictWritingDb(db: TransactingDb): TransactingDb {
  return {
    transaction: (store, mode, options) => mode === "readwrite"
      ? db.transaction(store, mode, { ...options, ...STRICT_DURABILITY })
      : mode === undefined ? db.transaction(store) : db.transaction(store, mode, options),
    close: () => db.close(),
  };
}

export class StrictIndexedDBStorageAdapter extends IndexedDBStorageAdapter {
  constructor(database?: string, store?: string) {
    super(database, store);
    const self = this as unknown as { dbPromise?: Promise<TransactingDb> };
    if (!(self.dbPromise instanceof Promise)) throw new Error("strict-idb-adapter: the stock IndexedDB adapter keeps no dbPromise to wrap; its writes would rest relaxed");
    self.dbPromise = self.dbPromise.then(strictWritingDb);
  }
}
