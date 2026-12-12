/**
 * strict-idb-adapter — the browser vessel's IndexedDB storage, each write transaction opened `{ durability: "strict" }`.
 *
 * Ruling 2026-12-09, "acknowledge only after durable": a receipt names disk. The stock adapter opens its readwrite
 * transactions with no durability hint, so the engine's default holds (Chromium reads it `relaxed`: `complete` fires once
 * the write reaches the OS, before the flush to disk). This adapter wraps the stock one and hands its every readwrite
 * transaction the `strict` hint, so `complete` (the adapter's `save`/`remove` answer, and through it `repo.flush`) fires
 * only after the engine flushed the write to disk. Reads keep the stock call. An engine that ignores the hint
 * reads it as an unknown dictionary member and carries its own default.
 *
 * The stock adapter keeps its database promise in `dbPromise` (private in its types, present at runtime); the wrap swaps
 * that promise for one that answers a strict-writing view of the same database. `strictDurability` reads whether the swap
 * took, so a stock adapter that renamed the field fails loud at construction, never silently relaxed.
 *
 * THE OPEN NAMES ITS BLOCKER. The stock open hears no `blocked`, so an open that another connection holds waits silent and
 * every flush behind it waits too. This adapter opens the database itself (the stock steps, plus `onblocked`), and
 * `idbOpenBlocked` reads the words while that open stands blocked, for the teardown that waits on it to name.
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

/** The words an adapter whose open stands blocked carries; absent once the open settles. */
const BLOCKED = Symbol("idb-open-blocked");
type Blockable = { [BLOCKED]?: string };

/** Why this adapter's database open waits, while another connection blocks it; null otherwise. */
export function idbOpenBlocked(adapter: object): string | null {
  return (adapter as Blockable)[BLOCKED] ?? null;
}

export class StrictIndexedDBStorageAdapter extends IndexedDBStorageAdapter {
  constructor(database?: string, store?: string) {
    super(database, store);
    const self = this as unknown as { dbPromise?: Promise<TransactingDb> };
    if (!(self.dbPromise instanceof Promise)) throw new Error("strict-idb-adapter: the stock IndexedDB adapter keeps no dbPromise to wrap; its writes would rest relaxed");
    self.dbPromise = self.dbPromise.then(strictWritingDb);
  }
}

/**
 * The stock open, plus `onblocked`. The stock constructor calls `createDatabasePromise` (private in its types), so the override
 * rides the prototype: the base constructor reaches it before any field of this class stands, and the blocked words ride a
 * symbol rather than a field.
 */
Object.defineProperty(StrictIndexedDBStorageAdapter.prototype, "createDatabasePromise", {
  configurable: true,
  writable: true,
  value: function createDatabasePromise(this: { database: string; store: string } & Blockable): Promise<IDBDatabase> {
    return new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(this.database, 1);
      const settled = (): void => { delete this[BLOCKED]; };
      request.onerror = () => { settled(); reject(request.error); };
      request.onblocked = () => {
        this[BLOCKED] = `the IndexedDB open of "${this.database}" stands blocked: another connection of this site (a tab or a worker) holds it open; closing that tab lets it go`;
      };
      request.onupgradeneeded = (event) => { (event.target as IDBOpenDBRequest).result.createObjectStore(this.store); };
      request.onsuccess = (event) => { settled(); resolve((event.target as IDBOpenDBRequest).result); };
    });
  },
});
