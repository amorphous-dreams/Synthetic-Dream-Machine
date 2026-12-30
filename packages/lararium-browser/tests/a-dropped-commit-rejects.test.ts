/** A full storage takes a request and drops the transaction behind it: a keystore write ends at its commit, never before. */
import { expect, test } from "vitest";
import { idbDelete, idbPut } from "../src/browser-vessel-identity.js";

test("a record the storage dropped at its commit rejects, though the request itself succeeded", async () => {
  const dropped = (error: Error | null): IDBDatabase => ({ transaction: () => {
    const tx: Record<string, unknown> = { error, objectStore: () => ({ put: later, delete: later }) };
    function later(): object { const req: Record<string, () => void> = {}; queueMicrotask(() => { req["onsuccess"]?.(); queueMicrotask(() => { (tx["onabort"] as () => void)(); }); }); return req; }
    return tx;
  } }) as unknown as IDBDatabase;
  await expect(idbPut(dropped(new Error("QuotaExceededError")), "keystore", "a-key", 1)).rejects.toThrow("QuotaExceededError");
  await expect(idbDelete(dropped(null), "keystore", "a-key")).rejects.toThrow("the storage dropped the write");
});
