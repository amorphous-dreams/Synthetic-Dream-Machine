/**
 * stale-base-write-reads-its-titles — a write at a stale base asks whether the titles IT touches moved since that base,
 * never whether the whole document moved (lar:///write.reads.its-titles).
 *
 * The engine's `changeAt` forks the whole history at the base under an isolation actor; every such actor widens the
 * document chunk's inferred op span by every op written since the base. The daemon working doc's replay measured 1,392 of
 * 1,392 isolated-actor writes touching no title moved since their base. So:
 *
 *   W1  RED: a stale-base write to an unmoved title lands as a plain change at the current heads, under the writer's own
 *       actor (no isolation actor), and names the document's heads as `writtenAt`
 *   W2  RED: the same under a worn face: the face's own actor, at the current heads
 *   W3  RED: a stale-base tombstone of an unmoved title lands plain too
 *   W4  CONTROL: a write whose title moved since its base keeps the `changeAt` road: the isolation actor, beside the moved
 *       value, so a concurrent field value merges and a same-field one stands as a conflict (fields merge, never refuse)
 *   W5  CONTROL: a title rewritten since the base to the SAME value counts as moved (the engine's diff names the op),
 *       so a concurrent op the visible value hides never gets overwritten unseen
 *   W6  RED: a page that left since the base stands again with the whole record the late save carries, worn or not
 */
import { describe, expect, test, afterEach } from "vitest";
import * as A from "@automerge/automerge";
import { Repo, type Chunk, type StorageAdapterInterface, type StorageKey } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { wireIdentityOf } from "../src/wire-identity.js";
import type { ChangeOrigin, LarTiddlerChange, LarTiddlerRecord } from "../src/tiddler-store.js";

class MemoryStore implements StorageAdapterInterface {
  readonly #records = new Map<string, { key: StorageKey; data: Uint8Array }>();
  async load(key: StorageKey) { return this.#records.get(key.join("\u0000"))?.data; }
  async save(key: StorageKey, data: Uint8Array) { this.#records.set(key.join("\u0000"), { key: [...key], data }); }
  async remove(key: StorageKey) { this.#records.delete(key.join("\u0000")); }
  async loadRange(prefix: StorageKey): Promise<Chunk[]> { return [...this.#records.values()].filter((r) => prefix.every((p, i) => r.key[i] === p)); }
  async removeRange(prefix: StorageKey) { for (const [name, r] of [...this.#records]) if (prefix.every((p, i) => r.key[i] === p)) this.#records.delete(name); }
}

const FACE = "persona-group-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const BAG = "lar:///ha.ka.ba/wikis/probe/working";
const T = "lar:///ha.ka.ba/probe/written";
const OTHER = "lar:///ha.ka.ba/probe/elsewhere";
const engine: ChangeOrigin = { kind: "lares-verb", requestId: "engine" };
const worn: ChangeOrigin = { kind: "lares-verb", requestId: "worn", face: FACE };
const rec = (title: string, fields: Record<string, string>): LarTiddlerRecord => ({ tiddler: { title, ...fields }, meta: {} });

const downs: Array<() => Promise<void>> = [];
afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });

function stand() {
  const wire = wireIdentityOf({ store: new MemoryStore(), face: FACE });
  const repo = new Repo({ storage: wire.storage, peerId: wire.peerId, network: [] });
  downs.push(() => repo.shutdown());
  const handle = repo.create<LarDoc>(emptyLarDoc());
  const store = new AutomergeDocStore(handle, BAG, { wear: wire });
  const fired: LarTiddlerChange[] = [];
  store.subscribe((change) => fired.push(change));
  return { wire, handle, store, fired };
}

/** The changes a write added, decoded as any holder decodes them. */
function added(before: ReadonlySet<string>, doc: A.Doc<LarDoc>) {
  return A.getAllChanges(doc).map((c) => A.decodeChange(c)).filter((c) => !before.has(c.hash!));
}
const hashes = (doc: A.Doc<LarDoc>) => new Set(A.getAllChanges(doc).map((c) => A.decodeChange(c).hash!));
const actors = (doc: A.Doc<LarDoc>) => new Set(A.getAllChanges(doc).map((c) => A.decodeChange(c).actor));
const sorted = (heads: readonly string[] | undefined) => [...(heads ?? [])].sort();

describe("a stale-base write reads its own titles", () => {
  test("W1 RED: a stale-base write to an unmoved title mints no actor and lands at the current heads", async () => {
    const { handle, store, fired } = stand();
    await store.put(rec(T, { text: "v0" }), engine);
    const base = store.headsNow()!;
    await store.put(rec(OTHER, { text: "moved elsewhere" }), engine);
    const headsBefore = store.headsNow()!;
    const before = hashes(handle.doc()!);
    const actorsBefore = actors(handle.doc()!);
    fired.length = 0;
    await store.put(rec(T, { text: "v1" }), engine, { base });
    const [change, ...rest] = added(before, handle.doc()!);
    expect(rest, "one change lands").toHaveLength(0);
    expect(actorsBefore.has(change!.actor), `the write rides an actor the document already held (wrote ${change!.actor})`).toBe(true);
    expect(sorted(change!.deps), "the change builds on the current heads").toEqual(sorted(headsBefore));
    expect(store.headsNow(), "one head stands").toEqual([change!.hash]);
    expect(store.parallelDrafts(T)).toEqual([]);
    expect((await store.get(T))?.tiddler.text).toBe("v1");
    expect(sorted(fired[0]?.writtenAt), "a plain write names the document's own heads").toEqual(sorted(store.headsNow()!));
  });

  test("W2 RED: under a worn face the write lands under the face's own actor, at the current heads", async () => {
    const { wire, handle, store } = stand();
    await store.put(rec(T, { text: "v0" }), engine);
    const base = store.headsNow()!;
    await store.put(rec(OTHER, { text: "moved elsewhere" }), engine);
    const headsBefore = store.headsNow()!;
    const before = hashes(handle.doc()!);
    await store.put(rec(T, { text: "v1" }), worn, { base });
    const [change, ...rest] = added(before, handle.doc()!);
    expect(rest).toHaveLength(0);
    expect(change!.actor, "the face's own actor, never its isolation form").toBe(await wire.actor(FACE, handle.documentId));
    expect(sorted(change!.deps)).toEqual(sorted(headsBefore));
  });

  test("W3 RED: a stale-base tombstone of an unmoved title lands plain", async () => {
    const { handle, store } = stand();
    await store.put(rec(T, { text: "v0" }), engine);
    const base = store.headsNow()!;
    await store.put(rec(OTHER, { text: "moved elsewhere" }), engine);
    const before = hashes(handle.doc()!);
    const actorsBefore = actors(handle.doc()!);
    await store.tombstone(T, engine, { base });
    const [change] = added(before, handle.doc()!);
    expect(actorsBefore.has(change!.actor)).toBe(true);
    expect((await store.get(T))?.meta?.deleted).toBe(true);
  });

  test("W4 CONTROL: a moved title keeps the changeAt road, and fields merge as they read today", async () => {
    const { handle, store, fired } = stand();
    await store.put(rec(T, { text: "base", caption: "base" }), engine);
    const base = store.headsNow()!;
    await store.put(rec(T, { text: "base", caption: "remote" }), engine);
    const before = hashes(handle.doc()!);
    const actorsBefore = actors(handle.doc()!);
    fired.length = 0;
    await store.put(rec(T, { text: "hand", caption: "base" }), engine, { base });
    const [change] = added(before, handle.doc()!);
    expect(actorsBefore.has(change!.actor), "the based change rides an isolation actor").toBe(false);
    expect(change!.deps, "the change lands at its base").toEqual(base);
    expect(fired[0]?.writtenAt, "writtenAt names the based change alone").toEqual([change!.hash]);
    const standing = (await store.get(T))!.tiddler;
    expect(standing.text, "the hand's field lands").toBe("hand");
    expect(standing.caption, "the concurrent field value merges in").toBe("remote");
    // the same field written on both sides stands as a conflict, never a refusal
    const base2 = store.headsNow()!;
    await store.put(rec(T, { text: "other", caption: "remote" }), engine);
    await store.put(rec(T, { text: "mine", caption: "remote" }), engine, { base: base2 });
    expect(store.parallelDrafts(T).length).toBeGreaterThan(0);
  });

  test("W5 CONTROL: a same-value rewrite since the base counts as moved", async () => {
    const { handle, store } = stand();
    await store.put(rec(T, { text: "v0" }), engine);
    const base = store.headsNow()!;
    handle.change((doc) => { (doc.tiddlers as any)[T].tiddler.text = "v0"; });
    const before = hashes(handle.doc()!);
    const actorsBefore = actors(handle.doc()!);
    await store.put(rec(T, { text: "v1" }), engine, { base });
    const [change] = added(before, handle.doc()!);
    expect(actorsBefore.has(change!.actor), "the write keeps the changeAt road").toBe(false);
    expect(change!.deps).toEqual(base);
  });

  test("W6 CONTROL: a peer's concurrent same-value write merged in after the base counts as moved", async () => {
    const { handle, store } = stand();
    await store.put(rec(T, { text: "v0" }), engine);
    const base = store.headsNow()!;
    const peer = A.change(A.clone(handle.doc()!, { actor: "ee".repeat(16) }), (doc) => { (doc.tiddlers as any)[T].tiddler.text = "v0"; });
    handle.update((doc) => A.merge(doc, peer));
    await store.put(rec(OTHER, { text: "moved elsewhere" }), engine);
    const before = hashes(handle.doc()!);
    const actorsBefore = actors(handle.doc()!);
    await store.put(rec(T, { text: "v1" }), engine, { base });
    const [change] = added(before, handle.doc()!);
    expect(actorsBefore.has(change!.actor), "the write keeps the changeAt road").toBe(false);
    expect(store.parallelDrafts(T).length, "the peer's value stands beside the hand's").toBeGreaterThan(0);
  });

  test.each([["the engine's hand", engine], ["a worn face", worn]] as const)("W6: %s, saving at heads from before the page left, stands the page again whole", async (_who, origin) => {
    const { store } = stand();
    await store.put(rec(T, { text: "first", caption: "c" }), engine);
    const base = store.headsNow()!;
    await store.writeFamily([], [], engine, { retracts: [T] });
    expect(await store.get(T)).toBeNull();
    await store.writeFamily([rec(T, { text: "late words", caption: "c" })], [], origin, { base });
    expect((await store.get(T))?.tiddler).toEqual({ title: T, text: "late words", caption: "c" });
  });
});
