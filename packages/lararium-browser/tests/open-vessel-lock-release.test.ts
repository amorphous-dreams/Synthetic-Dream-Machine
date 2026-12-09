/**
 * A boot that throws gives the store lock back — a `sealed-locked` (or any refused) boot retries in the same page.
 * The lock host is injected (`opts.locks`); the boot reaches the lock, then dies on an engine whose IndexedDB the
 * vector swaps out. The page's `indexedDB` is a getter, so the swap redefines the property and restores its descriptor. The fake host mirrors the platform: a lock held until its callback's promise settles.
 */
import { describe, expect, test } from "vitest";
import { openBrowserVessel } from "../src/open-browser-vessel.js";
import { holdVesselLock, type LockHost } from "../src/vessel-lock.js";

function lockHost(): { host: LockHost; held: Set<string>; requests: string[] } {
  const held = new Set<string>();
  const requests: string[] = [];
  const host: LockHost = {
    request: async (name, _opts, cb) => {
      requests.push(name);
      if (held.has(name)) return cb(null);
      held.add(name);
      try { return await cb({ name }); } finally { held.delete(name); }
    },
    query: async () => ({ held: [...held].map((name) => ({ name, clientId: "c1", mode: "exclusive" })) }),
  };
  return { host, held, requests };
}

/** Run `body` with `globalThis.indexedDB` read as `value` (or absent), then restore the page's own descriptor. */
async function withIndexedDB<T>(value: unknown, body: () => Promise<T>): Promise<T> {
  const owner = Object.hasOwn(globalThis, "indexedDB") ? globalThis : Object.getPrototypeOf(globalThis);
  const prior = Object.getOwnPropertyDescriptor(owner, "indexedDB");
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, get: () => value });
  try { return await body(); } finally {
    delete (globalThis as { indexedDB?: unknown }).indexedDB;
    if (prior !== undefined && owner === globalThis) Object.defineProperty(globalThis, "indexedDB", prior);
  }
}

describe("openBrowserVessel and the store lock when the boot throws", () => {
  test("a boot that dies before it stands anything gives the lock back, and the same store holds again", async () => {
    const { host, held } = lockHost();
    const idbName = "lares:vessel:test:release-early";
    // No `indexedDB` at all: the boot dies before any Repo stands.
    // The storage adapter opens its store off the constructor; with no engine it rejects a promise nobody holds.
    const mute = (event: PromiseRejectionEvent): void => { event.preventDefault(); };
    globalThis.addEventListener("unhandledrejection", mute);
    try {
      await withIndexedDB(undefined, () =>
        expect(openBrowserVessel({ wikiId: "w", idbName, locks: host } as never)).rejects.toThrow());
    } finally { await new Promise((r) => setTimeout(r, 20)); globalThis.removeEventListener("unhandledrejection", mute); }
    expect(held.size).toBe(0);
    const again = await holdVesselLock(idbName, host);
    expect(again.held).toBe(true);
    await again.release();
  });
});
