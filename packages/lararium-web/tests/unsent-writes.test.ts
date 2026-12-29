import { expect, test } from "vitest";
import { claimTabName } from "../src/page/tab-name.js";
import { standUnsentWrites, type UnsentLocks, type UnsentWritesEnv } from "../src/page/unsent-writes.js";

/** A browser's store over one map. */
const storeOver = (held: Map<string, string>, quota = Infinity) => ({
  get length() { return held.size; },
  key: (i: number) => [...held.keys()][i] ?? null,
  getItem: (key: string) => held.get(key) ?? null,
  setItem: (key: string, value: string) => { if (value.length > quota) throw new Error("QuotaExceededError"); held.set(key, value); },
  removeItem: (key: string) => { held.delete(key); },
});
/** One origin's lock manager: a held name stays held until its tab `ends`. */
const lockManager = () => {
  const held = new Set<string>();
  const locks: UnsentLocks = {
    request: async (name, callback) => { if (name.startsWith("lares:unsent-tab:")) { held.add(name); return callback(); } return callback(); },
    query: async () => ({ held: [...held].map((name) => ({ name })), pending: [] }),
  };
  return { locks, ends: (tab: string) => held.delete(`lares:unsent-tab:${tab}`) };
};
const browser = () => {
  const local = new Map<string, string>(), origin = lockManager();
  let minted = 0;
  /** A tab: its own session store, the origin's local store and locks. */
  const tab = (session = new Map<string, string>(), over: Partial<UnsentWritesEnv> = {}): { env: UnsentWritesEnv; session: Map<string, string> } =>
    ({ session, env: { local: () => storeOver(local), session: () => storeOver(session), locks: origin.locks, mint: () => `tab-${++minted}`, ...over } });
  return { local, origin, tab };
};

test("a kept write reads back on the same tab's next page, by wiki, and leaves at its drop", async () => {
  const b = browser(), tab = b.tab();
  const first = (await standUnsentWrites(tab.env))("herm");
  first.keep({ title: "Note: one", fields: { text: "words", tags: "a [[b c]]" } });
  first.keep({ title: "Gone", fields: {}, tombstone: true, mode: "reveal", from: "lar:///ha.ka.ba/wikis/herm/working" });
  expect([...b.local.keys()]).toEqual(["lares:unsent:tab-1:herm:Note: one", "lares:unsent:tab-1:herm:Gone"]);
  // The reload: the same session store, a fresh stand.
  const next = await standUnsentWrites(tab.env);
  expect(next("herm").read()).toEqual([
    { title: "Note: one", fields: { text: "words", tags: "a [[b c]]" } },
    { title: "Gone", fields: {}, tombstone: true, mode: "reveal", from: "lar:///ha.ka.ba/wikis/herm/working" },
  ]);
  expect(next("daemon").read()).toEqual([]);
  // A refused write keeps its code and the titles refused beside it across the reload.
  next("herm").keep({ title: "Gone", fields: {}, tombstone: true, mode: "reveal", refused: "receipt-refused", beside: ["Note: one"] });
  expect((await standUnsentWrites(tab.env))("herm").read()[1]).toEqual({ title: "Gone", fields: {}, tombstone: true, mode: "reveal", refused: "receipt-refused", beside: ["Note: one"] });
  next("herm").drop("Note: one"); next("herm").drop("Gone");
  expect(b.local.size).toBe(0);
});

test("a page takes the writes of a tab that ended and leaves a living tab's where they rest", async () => {
  const b = browser();
  const living = (await standUnsentWrites(b.tab().env))("herm");      // tab-1
  const ended = (await standUnsentWrites(b.tab().env))("herm");       // tab-2
  living.keep({ title: "Mine", fields: { text: "still on its way" } });
  ended.keep({ title: "Left", fields: { text: "typed, then the tab ended" } });
  b.origin.ends("tab-2");
  const third = (await standUnsentWrites(b.tab().env))("herm");       // tab-3
  expect(third.read()).toEqual([{ title: "Left", fields: { text: "typed, then the tab ended" } }]);
  expect([...b.local.keys()].sort()).toEqual(["lares:unsent:tab-1:herm:Mine", "lares:unsent:tab-3:herm:Left"]);
  // CONTROL: once the living tab ends too, the next page takes its write.
  b.origin.ends("tab-1");
  expect((await standUnsentWrites(b.tab().env))("herm").read()).toEqual([{ title: "Mine", fields: { text: "still on its way" } }]);
});

test("a word past the store's quota rests nowhere and takes the title's earlier word with it; an unreadable entry leaves at the read", async () => {
  const b = browser(), session = new Map<string, string>();
  const small = { local: () => storeOver(b.local, 60) };
  const journal = (await standUnsentWrites(b.tab(session, small).env))("herm");
  journal.keep({ title: "Note", fields: { text: "short" } });
  expect(b.local.size).toBe(1);
  journal.keep({ title: "Note", fields: { text: "w".repeat(200) } });
  expect(b.local.size).toBe(0);
  b.local.set("lares:unsent:tab-1:herm:Torn", "{not json");
  expect((await standUnsentWrites(b.tab(session).env))("herm").read()).toEqual([]);
  expect(b.local.size).toBe(0);
});

test("a refused edit past the store's quota keeps a small entry with its code and weight and no words; every wiki's entries read as left", async () => {
  const b = browser(), session = new Map<string, string>(), small = { local: () => storeOver(b.local, 160) };
  const unsent = await standUnsentWrites(b.tab(session, small).env);
  const text = "w".repeat(400);
  unsent("herm").keep({ title: "Note", fields: { text }, refused: "too-many-fields", beside: ["Other"] });
  const next = await standUnsentWrites(b.tab(session).env);
  const [entry] = next("herm").read();
  expect(entry).toMatchObject({ title: "Note", fields: {}, refused: "too-many-fields", beside: ["Other"] });
  expect(entry!.lost).toBeGreaterThanOrEqual(400);
  next("camp").keep({ title: "Room 5", fields: { text: "short" } });
  expect(next.left()).toEqual([{ wiki: "herm", title: "Note", refused: "too-many-fields" }, { wiki: "camp", title: "Room 5" }]);
});

test("a browser that withholds its storage answers a journal that keeps nothing; one without locks sends its own tab's writes alone", async () => {
  const withheld = (await standUnsentWrites({ local: () => { throw new Error("SecurityError"); }, session: () => { throw new Error("SecurityError"); }, locks: undefined, mint: () => "t" }))("herm");
  withheld.keep({ title: "Note", fields: { text: "words" } });
  expect(withheld.read()).toEqual([]);
  const b = browser(), mine = b.tab(new Map(), { locks: undefined }), other = b.tab(new Map(), { locks: undefined });
  (await standUnsentWrites(other.env))("herm").keep({ title: "Theirs", fields: { text: "another tab's" } });
  (await standUnsentWrites(mine.env))("herm").keep({ title: "Mine", fields: { text: "this tab's" } });
  expect((await standUnsentWrites(mine.env))("herm").read()).toEqual([{ title: "Mine", fields: { text: "this tab's" } }]);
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
    return { locks: locks as unknown as UnsentLocks, ends: () => { for (const name of mine) held.delete(name); mine.clear(); } };
  };
  return { document, held };
};

test("T-a: a document that loads where the last one ended takes the tab's stored name and holds it", async () => {
  const origin = originLocks(), session = new Map<string, string>();
  let minted = 0;
  const env = (locks: UnsentLocks) => ({ session: () => storeOver(session), locks, mint: () => `tab-${++minted}` });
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

test("a browser that withholds its tab store or its locks claims no name as held, and unsent writes keep the stored one", async () => {
  const session = new Map<string, string>([["lares:unsent-tab", "kept"]]);
  expect(await claimTabName({ session: () => storeOver(session), locks: undefined, mint: () => "fresh" })).toEqual({ name: "kept", held: false });
  const origin = originLocks();
  expect(await claimTabName({ session: () => { throw new Error("SecurityError"); }, locks: origin.document().locks, mint: () => "fresh" })).toEqual({ name: "fresh", held: true });
  const refusing = { request: async () => { throw new Error("SecurityError"); } } as unknown as UnsentLocks;
  expect(await claimTabName({ session: () => storeOver(session), locks: refusing, mint: () => "fresh" })).toEqual({ name: "kept", held: false });
});

test("T-d: a duplicate leaves the living original's unsent writes alone, so one tab alone sends them", async () => {
  const origin = originLocks(), local = new Map<string, string>(), session = new Map<string, string>();
  let minted = 0;
  const env = (store: Map<string, string>): UnsentWritesEnv => ({ local: () => storeOver(local), session: () => storeOver(store), locks: origin.document().locks, mint: () => `tab-${++minted}` });
  const original = (await standUnsentWrites(env(session)))("herm");
  original.keep({ title: "On its way", fields: { text: "the original still sends this" } });
  const twin = (await standUnsentWrites(env(new Map(session))))("herm");
  expect(twin.read()).toEqual([]);
  expect(original.read()).toEqual([{ title: "On its way", fields: { text: "the original still sends this" } }]);
  expect([...local.keys()]).toEqual(["lares:unsent:tab-1:herm:On its way"]);
});

test("a write kept under one face waits: a tab under another face neither reads nor drops it, and its own face reads it", async () => {
  const b = browser(), session = new Map<string, string>();
  let face: string | null = "face/a";
  const stand = () => standUnsentWrites(b.tab(session).env, () => face);
  const under = await stand();
  under.seat?.(0);
  under("daemon").keep({ title: "Heron count", fields: { text: "three" } });
  // The tab comes back wearing another face.
  face = "face/b";
  const other = await stand();
  other.seat?.(1);
  expect(other("daemon").read(), "the write stays out of this face's daemon wiki").toEqual([]);
  expect(other.left()).toEqual([]);
  expect(other.waiting()).toEqual([{ h: 0, n: 1 }]);
  other("daemon").drop("Heron count");
  other("daemon").keep({ title: "Heron count", fields: { text: "its own word" } });
  expect(b.local.size, "both words and both ordinals rest").toBe(4);
  face = "face/a";
  const back = await stand();
  expect(back("daemon").read()).toEqual([{ title: "Heron count", fields: { text: "three" } }]);
  expect(back.waiting()).toEqual([{ h: 1, n: 1 }]);
});

test("an ended tab's write keeps its face as another tab takes it", async () => {
  const b = browser();
  const ended = await standUnsentWrites(b.tab().env, () => "face-a");
  ended.seat?.(0);
  ended("daemon").keep({ title: "Left", fields: { text: "typed under a" } });
  b.origin.ends("tab-1");
  const next = await standUnsentWrites(b.tab().env, () => "face-b");
  expect(next("daemon").read()).toEqual([]);
  expect(next.waiting()).toEqual([{ h: 0, n: 1 }]);
});

