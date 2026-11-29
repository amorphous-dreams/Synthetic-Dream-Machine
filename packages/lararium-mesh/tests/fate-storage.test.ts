/**
 * fate-storage — one adapter over three homes: custody, replica, transit. Fate follows the mirror, never a bag's kind.
 *
 *   F1  a save routes by its document's fate at first save: custody to custody, replica to replica, unnamed to transit;
 *       each home holds its own documents alone.
 *   F2  the directory records fate after the first save: a document already resting in a home stays there, whatever the
 *       fate reading says later; a load looks custody → replica → transit.
 *   F3  a transit document that gains a name moves its chunks home once and drops the transit copy; a second settle
 *       moves nothing (idempotent), and a save after the move lands home.
 *   F4  non-document keys: sync state (`[docId, "sync-state", storageId]`) rests in transit whatever the document's fate;
 *       the storage id (`["storage-adapter-id"]`, and a scoped `storage-adapter-id-<scope>`) rests in replica, so a replica
 *       wipe mints a fresh id.
 *   F5  a caller names a document before its bytes (`name`): it rests in replica unless its fate reads custody.
 *   F6  a range over every document (`loadRange([])`) answers all three homes; a document's remove clears it in each.
 *   F7  a transit document whose custody rest seals stays in transit and names itself stranded (never raw into custody);
 *       one whose custody rests clear (`sealsInCustody` false) moves home like any other.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/fate-storage
 */
import { describe, expect, test } from "vitest";
import { generateAutomergeUrl, parseAutomergeUrl } from "@automerge/automerge-repo";
import { fateStorage, memoryStorage, type Fate } from "../src/fate-storage.js";

const docId = (): string => parseAutomergeUrl(generateAutomergeUrl()).documentId;
const bytes = (s: string): Uint8Array => new TextEncoder().encode(s);
const text = (b: Uint8Array | undefined): string | undefined => (b === undefined ? undefined : new TextDecoder().decode(b));

function rig(fates: Map<string, Exclude<Fate, "transit">>) {
  const homes = { custody: memoryStorage(), replica: memoryStorage(), transit: memoryStorage() };
  const stranded: string[] = [];
  const store = fateStorage({ homes, fateOf: (id) => fates.get(id) ?? null, onStranded: (id) => stranded.push(id) });
  return { homes, store, stranded };
}

describe("fateStorage routes each document by its fate", () => {
  test("F1 — custody, replica and unnamed each rest in their own home", async () => {
    const c = docId(), r = docId(), u = docId();
    const { homes, store } = rig(new Map([[c, "custody"], [r, "replica"]]));
    await store.save([c, "incremental", "h1"], bytes("c1"));
    await store.save([r, "incremental", "h1"], bytes("r1"));
    await store.save([u, "incremental", "h1"], bytes("u1"));
    expect(text(await homes.custody.load([c, "incremental", "h1"]))).toBe("c1");
    expect(text(await homes.replica.load([r, "incremental", "h1"]))).toBe("r1");
    expect(text(await homes.transit.load([u, "incremental", "h1"]))).toBe("u1");
    expect(await homes.replica.loadRange([c])).toEqual([]);
    expect(await homes.custody.loadRange([r])).toEqual([]);
    expect(await homes.replica.loadRange([u])).toEqual([]);
    expect(await store.homeOf(c)).toBe("custody");
    expect(await store.homeOf(r)).toBe("replica");
    expect(await store.homeOf(u)).toBe("transit");
    expect(store.transits(u)).toBe(true);
    expect(store.transits(r)).toBe(false);
  });

  test("F2 — the directory records fate after the first save; a load looks custody, then replica, then transit", async () => {
    const d = docId();
    const fates = new Map<string, Exclude<Fate, "transit">>([[d, "replica"]]);
    const { homes, store } = rig(fates);
    await store.save([d, "snapshot", "s1"], bytes("one"));
    fates.set(d, "custody");   // a later reading never moves a document that rests
    await store.save([d, "incremental", "h2"], bytes("two"));
    expect((await homes.replica.loadRange([d])).length).toBe(2);
    expect(await homes.custody.loadRange([d])).toEqual([]);
    // a fresh router over the same homes finds the document where it rests (no index file)
    const again = fateStorage({ homes, fateOf: () => "custody" });
    expect(text(await again.load([d, "snapshot", "s1"]))).toBe("one");
    expect((await again.loadRange([d, "incremental"])).map((ch) => text(ch.data))).toEqual(["two"]);
    expect(await again.homeOf(d)).toBe("replica");
  });

  test("F3 — a transit document that gains a name moves home once and drops the transit copy", async () => {
    const d = docId();
    const fates = new Map<string, Exclude<Fate, "transit">>();
    const { homes, store } = rig(fates);
    await store.save([d, "incremental", "h1"], bytes("a"));
    await store.save([d, "sync-state", "peer-storage"], bytes("heads"));
    expect(await store.homeOf(d)).toBe("transit");
    fates.set(d, "replica");
    expect(await store.settle(d)).toBe("replica");
    expect(text(await homes.replica.load([d, "incremental", "h1"]))).toBe("a");
    expect(await homes.transit.load([d, "incremental", "h1"])).toBeUndefined();
    // sync state never leaves transit
    expect(text(await homes.transit.load([d, "sync-state", "peer-storage"]))).toBe("heads");
    expect(await homes.replica.load([d, "sync-state", "peer-storage"])).toBeUndefined();
    // idempotent: a second settle moves nothing and loses nothing
    expect(await store.settle(d)).toBe("replica");
    expect((await homes.replica.loadRange([d])).length).toBe(1);
    await store.save([d, "incremental", "h2"], bytes("b"));
    expect((await homes.replica.loadRange([d, "incremental"])).length).toBe(2);
    expect((await homes.transit.loadRange([d, "incremental"])).length).toBe(0);
  });

  test("F3b — a save of a transit document after its naming moves it home (no separate settle needed)", async () => {
    const d = docId();
    const fates = new Map<string, Exclude<Fate, "transit">>();
    const { homes, store } = rig(fates);
    await store.save([d, "incremental", "h1"], bytes("a"));
    fates.set(d, "replica");
    await store.save([d, "incremental", "h2"], bytes("b"));
    expect((await homes.replica.loadRange([d, "incremental"])).length).toBe(2);
    expect(await homes.transit.loadRange([d, "incremental"])).toEqual([]);
  });

  test("F3c — moved() settles every transit document the fate reading now names", async () => {
    const a = docId(), b = docId();
    const fates = new Map<string, Exclude<Fate, "transit">>();
    const { homes, store } = rig(fates);
    await store.save([a, "incremental", "h"], bytes("a"));
    await store.save([b, "incremental", "h"], bytes("b"));
    fates.set(a, "replica");
    expect(await store.moved()).toBe(1);
    expect(text(await homes.replica.load([a, "incremental", "h"]))).toBe("a");
    expect(text(await homes.transit.load([b, "incremental", "h"]))).toBe("b");
    expect(store.transitDocuments()).toEqual([b]);
  });

  test("F4 — sync state rests in transit for any fate; the storage id rests in replica", async () => {
    const c = docId(), r = docId();
    const { homes, store } = rig(new Map([[c, "custody"], [r, "replica"]]));
    await store.save([c, "snapshot", "s"], bytes("c"));
    await store.save([c, "sync-state", "st"], bytes("cs"));
    await store.save([r, "sync-state", "st"], bytes("rs"));
    await store.save(["storage-adapter-id"], bytes("id-1"));
    await store.save(["storage-adapter-id-face"], bytes("id-2"));
    expect(text(await homes.transit.load([c, "sync-state", "st"]))).toBe("cs");
    expect(text(await homes.transit.load([r, "sync-state", "st"]))).toBe("rs");
    expect(await homes.custody.load([c, "sync-state", "st"])).toBeUndefined();
    expect(text(await homes.replica.load(["storage-adapter-id"]))).toBe("id-1");
    expect(text(await homes.replica.load(["storage-adapter-id-face"]))).toBe("id-2");
    expect(text(await store.load(["storage-adapter-id"]))).toBe("id-1");
    expect(text(await store.load([c, "sync-state", "st"]))).toBe("cs");
    // the snapshot range carries no sync state, and a whole-document range carries both
    expect((await store.loadRange([c, "snapshot"])).length).toBe(1);
    expect((await store.loadRange([c])).length).toBe(2);
    // a replica wipe takes the storage id with it
    await homes.replica.removeRange([]);
    expect(await store.load(["storage-adapter-id"])).toBeUndefined();
  });

  test("F5 — a document named before its bytes rests in replica unless its fate reads custody", async () => {
    const n = docId(), c = docId();
    const { homes, store } = rig(new Map([[c, "custody"]]));
    store.name(n);
    store.name(c);
    await store.save([n, "incremental", "h"], bytes("n"));
    await store.save([c, "incremental", "h"], bytes("c"));
    expect(text(await homes.replica.load([n, "incremental", "h"]))).toBe("n");
    expect(text(await homes.custody.load([c, "incremental", "h"]))).toBe("c");
  });

  test("F6 — a range over every document answers all three homes; a remove clears each", async () => {
    const c = docId(), r = docId(), u = docId();
    const { homes, store } = rig(new Map([[c, "custody"], [r, "replica"]]));
    for (const d of [c, r, u]) await store.save([d, "incremental", "h"], bytes(d));
    expect((await store.loadRange([])).map((ch) => ch.key[0]).sort()).toEqual([c, r, u].sort());
    await store.removeRange([r]);
    await store.remove([u, "incremental", "h"]);
    expect(await homes.replica.loadRange([r])).toEqual([]);
    expect(await homes.transit.loadRange([u])).toEqual([]);
    expect((await store.loadRange([])).map((ch) => ch.key[0])).toEqual([c]);
  });

  test("F7 — a transit document whose fate reads custody stays in transit and names itself stranded", async () => {
    const d = docId();
    const fates = new Map<string, Exclude<Fate, "transit">>();
    const { homes, store, stranded } = rig(fates);
    await store.save([d, "incremental", "h1"], bytes("clear"));
    fates.set(d, "custody");
    expect(await store.settle(d)).toBe("transit");
    expect(await homes.custody.loadRange([d])).toEqual([]);
    expect(text(await homes.transit.load([d, "incremental", "h1"]))).toBe("clear");
    expect(stranded).toEqual([d]);
  });

  test("F7b — a custody document the seal layer rests clear moves home raw", async () => {
    const d = docId();
    const fates = new Map<string, Exclude<Fate, "transit">>();
    const homes = { custody: memoryStorage(), replica: memoryStorage(), transit: memoryStorage() };
    const store = fateStorage({ homes, fateOf: (id) => fates.get(id) ?? null, sealsInCustody: () => false });
    await store.save([d, "incremental", "h1"], bytes("plane"));
    fates.set(d, "custody");
    expect(await store.settle(d)).toBe("custody");
    expect(text(await homes.custody.load([d, "incremental", "h1"]))).toBe("plane");
    expect(await homes.transit.loadRange([d])).toEqual([]);
  });
});
