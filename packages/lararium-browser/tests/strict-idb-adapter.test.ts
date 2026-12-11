/**
 * The browser vessel's IndexedDB adapter opens every write transaction `{ durability: "strict" }` (ruling 2026-12-09:
 * acknowledge only after durable). A fake IndexedDB records each transaction's arguments; reads keep the stock call.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { StrictIndexedDBStorageAdapter, STRICT_DURABILITY, idbOpenBlocked } from "../src/strict-idb-adapter.js";

interface Opened { readonly store: unknown; readonly mode: unknown; readonly options: unknown; readonly args: number }

function fakeIndexedDb(opened: Opened[]): unknown {
  const kept = new Map<string, unknown>();
  const db = {
    close: () => {},
    transaction(...args: unknown[]) {
      const [store, mode, options] = args;
      opened.push({ store, mode, options, args: args.length });
      const tx: Record<string, unknown> & { oncomplete?: () => void } = { error: null };
      const finish = (request: Record<string, unknown> & { onsuccess?: (e: unknown) => void }, result: unknown): void => {
        queueMicrotask(() => { request.onsuccess?.({ target: { result } }); tx.oncomplete?.(); });
      };
      tx.objectStore = () => ({
        put(value: unknown, key: unknown) { kept.set(JSON.stringify(key), value); const r = {}; finish(r, undefined); return r; },
        delete(key: unknown) { kept.delete(JSON.stringify(key)); const r = {}; finish(r, undefined); return r; },
        get(key: unknown) { const r = {}; finish(r, kept.get(JSON.stringify(key))); return r; },
      });
      return tx;
    },
  };
  return {
    open() {
      const request: Record<string, unknown> & { onsuccess?: (e: unknown) => void } = {};
      queueMicrotask(() => request.onsuccess?.({ target: { result: db } }));
      return request;
    },
  };
}

describe("StrictIndexedDBStorageAdapter", () => {
  const opened: Opened[] = [];
  const g = globalThis as { indexedDB?: unknown };
  let before: unknown;
  beforeEach(() => { opened.length = 0; before = g.indexedDB; g.indexedDB = fakeIndexedDb(opened); });
  afterEach(() => { g.indexedDB = before; });

  it("opens save and remove transactions readwrite under strict durability", async () => {
    const adapter = new StrictIndexedDBStorageAdapter("vessel:replica");
    await adapter.save(["doc", "snapshot", "h"], new Uint8Array([1, 2, 3]));
    await adapter.remove(["doc", "snapshot", "h"]);
    expect(opened).toHaveLength(2);
    for (const tx of opened) {
      expect(tx.mode).toBe("readwrite");
      expect(tx.options).toEqual(STRICT_DURABILITY);
    }
  });

  it("leaves reads on the stock call and still answers the bytes a save wrote", async () => {
    const adapter = new StrictIndexedDBStorageAdapter("vessel:custody");
    await adapter.save(["doc", "incremental", "a"], new Uint8Array([9]));
    expect(await adapter.load(["doc", "incremental", "a"])).toEqual(new Uint8Array([9]));
    const read = opened[opened.length - 1]!;
    expect(read.args).toBe(1);
    expect(read.mode).toBeUndefined();
  });
});

describe("the open names its blocker (lar:///waits.end-by-a-hand/teardown)", () => {
  const g = globalThis as { indexedDB?: unknown };
  let before: unknown;
  beforeEach(() => { before = g.indexedDB; });
  afterEach(() => { g.indexedDB = before; });

  it("RED: an open another connection blocks names that blocker, and the words leave once the open settles", async () => {
    const db = { close: () => {}, transaction: () => { throw new Error("unused"); } };
    let request: { onblocked?: () => void; onsuccess?: (e: unknown) => void } = {};
    let openedName = "";
    g.indexedDB = { open(name: string) { openedName = name; request = {}; return request; } };
    const adapter = new StrictIndexedDBStorageAdapter("lares:vessel:replica");
    expect(openedName, "the adapter opens its database itself, once").toBe("lares:vessel:replica");
    expect(idbOpenBlocked(adapter), "an open that waits on nothing named names nothing").toBeNull();
    request.onblocked?.();
    expect(idbOpenBlocked(adapter)).toContain("\"lares:vessel:replica\" stands blocked");
    request.onsuccess?.({ target: { result: db } });
    await (adapter as unknown as { dbPromise: Promise<unknown> }).dbPromise;
    expect(idbOpenBlocked(adapter), "the open settled, so nothing blocks it").toBeNull();
  });
});
