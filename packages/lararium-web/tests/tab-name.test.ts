import { expect, test } from "vitest";
import { claimTabName, type TabLocks } from "../src/page/tab-name.js";

/** A browser's store over one map. */
const storeOver = (held: Map<string, string>, quota = Infinity) => ({
  get length() { return held.size; },
  key: (i: number) => [...held.keys()][i] ?? null,
  getItem: (key: string) => held.get(key) ?? null,
  setItem: (key: string, value: string) => { if (value.length > quota) throw new Error("QuotaExceededError"); held.set(key, value); },
  removeItem: (key: string) => { held.delete(key); },
});

/** One origin's lock manager that answers `ifAvailable` as a browser does; `ends` drops what a document held. */
const originLocks = () => {
  const held = new Set<string>();
  /** A document's own view of the manager: two documents of one origin never share the object. */
  const document = () => {
    const mine = new Set<string>();
    const locks = {
      request: async (name: string, ...rest: unknown[]) => {
        const callback = rest.at(-1) as (lock: unknown) => unknown;
        const options = rest.length > 1 ? rest[0] as { ifAvailable?: boolean } : {};
        if (!name.startsWith("lares:unsent-tab:")) return callback({ name });
        if (held.has(name)) { if (options.ifAvailable) return callback(null); return new Promise(() => {}); }
        held.add(name); mine.add(name);
        return callback({ name });
      },
      query: async () => ({ held: [...held].map((name) => ({ name })), pending: [] }),
    };
    return { locks: locks as unknown as TabLocks, ends: () => { for (const name of mine) held.delete(name); mine.clear(); } };
  };
  return { document, held };
};

test("T-a: a document that loads where the last one ended takes the tab's stored name and holds it", async () => {
  const origin = originLocks(), session = new Map<string, string>();
  let minted = 0;
  const env = (locks: TabLocks) => ({ session: () => storeOver(session), locks, mint: () => `tab-${++minted}` });
  const first = origin.document();
  expect(await claimTabName(env(first.locks))).toEqual({ name: "tab-1", held: true });
  first.ends();
  expect(await claimTabName(env(origin.document().locks))).toEqual({ name: "tab-1", held: true });
  expect(minted).toBe(1);
  expect([...origin.held]).toEqual(["lares:unsent-tab:tab-1"]);
});

test("T-b: a duplicate that carries a living tab's name takes a fresh one, stores it and holds it", async () => {
  const origin = originLocks(), session = new Map<string, string>();
  let minted = 0;
  const env = (store: Map<string, string>) => ({ session: () => storeOver(store), locks: origin.document().locks, mint: () => `tab-${++minted}` });
  expect(await claimTabName(env(session))).toEqual({ name: "tab-1", held: true });
  const copy = new Map(session);
  expect(await claimTabName(env(copy))).toEqual({ name: "tab-2", held: true });
  expect([session.get("lares:unsent-tab"), copy.get("lares:unsent-tab")]).toEqual(["tab-1", "tab-2"]);
  expect([...origin.held].sort()).toEqual(["lares:unsent-tab:tab-1", "lares:unsent-tab:tab-2"]);
});

test("a browser that withholds its tab store or its locks claims no name as held, and the stored name stands", async () => {
  const session = new Map<string, string>([["lares:unsent-tab", "kept"]]);
  expect(await claimTabName({ session: () => storeOver(session), locks: undefined, mint: () => "fresh" })).toEqual({ name: "kept", held: false });
  const origin = originLocks();
  expect(await claimTabName({ session: () => { throw new Error("SecurityError"); }, locks: origin.document().locks, mint: () => "fresh" })).toEqual({ name: "fresh", held: true });
  const refusing = { request: async () => { throw new Error("SecurityError"); } } as unknown as TabLocks;
  expect(await claimTabName({ session: () => storeOver(session), locks: refusing, mint: () => "fresh" })).toEqual({ name: "kept", held: false });
});
