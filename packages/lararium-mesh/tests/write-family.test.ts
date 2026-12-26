/**
 * A MEME FAMILY LANDS AS ONE CHANGE — `writeFamily` writes a root, its new children and its orphans'
 * tombstones inside ONE Automerge change, so a peer receives the whole re-split or none of it and
 * never holds a root that points at a child already tombstoned (or a child whose root has not moved).
 */
import { describe, test, expect } from "vitest";
import { getAllChanges } from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { CompositeStore } from "../src/composite-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin, LarTiddlerChange, LarTiddlerRecord } from "../src/tiddler-store.js";
import { tiddlerText } from "../src/index.js";

import { plainMeta } from "../src/stored-value.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const ROOT = "lar:///t/family";
const origin: ChangeOrigin = { kind: "tw-local", instanceId: "test" };
const rec = (title: string, text: string): LarTiddlerRecord => ({ tiddler: { title, text } });

async function seeded(): Promise<{ store: AutomergeDocStore; changes: () => number; doc: () => LarDoc }> {
  const repo = openRepo({ backend: new MemoryBackend() });
  const handle = await repo.create<LarDoc>(emptyLarDoc());
  const store = new AutomergeDocStore(handle, "bag-f");
  return (async () => {
    await store.put(rec(ROOT, "<<~ kahea ahu slot=`#/old`>>"), origin);
    await store.put(rec(`${ROOT}#/old`, "old"), origin);
    return { store, changes: () => getAllChanges(handle.doc()!).length, doc: () => handle.doc()! };
  })();
}

describe("★ a meme family lands as ONE change ★", () => {
  test("a final guard refusal leaves the entire family and causal history untouched", async () => {
    const { store, changes, doc } = await seeded();
    const before = changes();
    await expect(store.writeFamily([], [], origin, {
      retracts: [ROOT, `${ROOT}#/old`], guard: () => { throw new Error("evidence moved"); },
    })).rejects.toThrow("evidence moved");
    expect(changes()).toBe(before);
    expect(tiddlerText(doc().tiddlers[`${ROOT}#/old`])).toBe("old");
    expect(doc().tiddlers[ROOT]).toBeDefined();
  });
  test("a fence on the origin stops a write right before it lands, and hears the titles a change really moved", async () => {
    const { store, changes, doc } = await seeded();
    const before = changes(), took: string[][] = [];
    const fenced = (look: () => void): ChangeOrigin => ({ ...origin, fence: { look, took: (titles) => took.push([...titles]) } });
    const shut = fenced(() => { throw new Error("the face turned"); });
    await expect(store.put(rec("New", "x"), shut)).rejects.toThrow("the face turned");
    await expect(store.tombstone(ROOT, shut)).rejects.toThrow("the face turned");
    await expect(store.remove(ROOT, shut)).rejects.toThrow("the face turned");
    expect(changes()).toBe(before);
    expect(took).toEqual([]);
    const open = fenced(() => {});
    // Nothing moves: a family that stands as asked, a removal of an absent title, and one that keeps its record.
    await store.put(rec(`${ROOT}#/old`, "old"), open);
    await store.remove("Absent", open);
    await store.remove(ROOT, open, { only: rec(ROOT, "other words") } as never);
    expect(took).toEqual([]);
    expect(doc().tiddlers[ROOT]).toBeDefined();
    await store.writeFamily([rec(ROOT, "new"), rec(`${ROOT}#/old`, "old")], [], open);
    await store.remove(ROOT, open);
    expect(took).toEqual([[ROOT], [ROOT]]);
  });
  test("root rewrite + new child + orphan tombstone → exactly one Automerge change", async () => {
    const { store, changes, doc } = await seeded();
    const before = changes();

    await store.writeFamily([rec(ROOT, "<<~ kahea ahu slot=`#/new`>>"), rec(`${ROOT}#/new`, "fresh")], [`${ROOT}#/old`], origin);

    expect(changes() - before).toBe(1);
    expect(tiddlerText(doc().tiddlers[ROOT])).toBe("<<~ kahea ahu slot=`#/new`>>");
    expect(tiddlerText(doc().tiddlers[`${ROOT}#/new`])).toBe("fresh");
    expect(plainMeta(doc().tiddlers[`${ROOT}#/old`], "deleted")).toBe(true);
  });

  test("every member fans out to projections, as a single put or tombstone would", async () => {
    const { store } = await seeded();
    const seen: string[] = [];
    store.subscribe((c) => seen.push(`${c.record?.meta?.deleted ? "tombstone" : "put"} ${c.title}`));

    await store.writeFamily([rec(ROOT, "<<~ kahea ahu slot=`#/new`>>"), rec(`${ROOT}#/new`, "fresh")], [`${ROOT}#/old`], origin);

    expect(seen).toEqual([`put ${ROOT}`, `put ${ROOT}#/new`, `tombstone ${ROOT}#/old`]);
  });

  test("a family RETRACTS inside the one change: the keys drop to absent (never a kāpae), each fires `record: null`; CONTROL: a retract of an absent title makes no change", async () => {
    const { store, changes, doc } = await seeded();
    const seen: string[] = [];
    store.subscribe((c) => seen.push(`${c.record === null ? "absent" : c.record.meta?.deleted ? "tombstone" : "put"} ${c.title}`));
    const before = changes();

    await store.writeFamily([], [], origin, { retracts: [ROOT, `${ROOT}#/old`] });

    expect(changes() - before).toBe(1);
    expect(doc().tiddlers[ROOT]).toBeUndefined();
    expect(doc().tiddlers[`${ROOT}#/old`]).toBeUndefined();
    expect(await store.get(ROOT)).toBeNull();
    expect(seen).toEqual([`absent ${ROOT}`, `absent ${ROOT}#/old`]);
    await store.writeFamily([], [], origin, { retracts: [ROOT] });
    expect(changes() - before).toBe(1);
  });

  test("CONTROL — a family whose content already stands makes no change at all", async () => {
    const { store, changes } = await seeded();
    const before = changes();
    await store.writeFamily([rec(ROOT, "<<~ kahea ahu slot=`#/old`>>"), rec(`${ROOT}#/old`, "old")], [], origin);
    expect(changes()).toBe(before);
  });

  test("the composite hands the whole family to the ONE layer `put` would route to", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const target   = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), "bag-target");
    const fallback = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), "bag-default");
    const composite = new CompositeStore();
    composite.addLayer({ bagId: "bag-target",  store: target,   writable: true, defaultWritable: false });
    composite.addLayer({ bagId: "bag-default", store: fallback, writable: true });

    await composite.writeFamily([rec(ROOT, "r"), rec(`${ROOT}#/a`, "a")], [`${ROOT}#/gone`], origin, { bag: "bag-target" });

    expect((await target.get(`${ROOT}#/a`))?.tiddler.text).toBe("a");
    expect((await target.get(`${ROOT}#/gone`))?.meta?.deleted).toBe(true);
    expect(await fallback.get(ROOT)).toBeNull();
    await expect(composite.writeFamily([rec(ROOT, "r")], [], origin, { bag: "bag-unmounted" })).rejects.toThrow(/no layer/);
  });

  test("CONTROL — a layer store with no writeFamily still receives every member, one write each", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const layer = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), "bag-plain");
    // The same store with its atomic door hidden — every other member reads through, bound to it.
    const plain = new Proxy(layer, {
      get: (t, k) => {
        if (k === "writeFamily") return undefined;
        const v = Reflect.get(t, k, t) as unknown;
        return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(t) : v;
      },
    });
    const composite = new CompositeStore();
    composite.addLayer({ bagId: "bag-plain", store: plain, writable: true });

    await composite.writeFamily([rec(ROOT, "r"), rec(`${ROOT}#/a`, "a")], [`${ROOT}#/gone`], origin, { bag: "bag-plain" });

    expect((await layer.get(`${ROOT}#/a`))?.tiddler.text).toBe("a");
    expect((await layer.get(`${ROOT}#/gone`))?.meta?.deleted).toBe(true);
  });
});

/**
 * A BAGGED RETRACT IS A RESIDENCY ACTION, never a user edit: `tombstoneInBag` and `removeInBag` reach
 * the bag's own WRITABLE layer or refuse. A read-only layer for the bag never copies the retract up
 * into the default writable (that is `put`'s Law-4 copy-up, a different relation).
 */
describe("a bagged retract lands in the bag's writable layer or nowhere", () => {
  const twoLayers = async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const own      = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), "bag-own");
    const library  = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), "bag-library");
    const composite = new CompositeStore();
    composite.addLayer({ bagId: "bag-library", store: library, writable: false });
    composite.addLayer({ bagId: "bag-own",     store: own,     writable: true });
    return { composite, own, library };
  };

  test("tombstoneInBag and removeInBag land in the named writable bag", async () => {
    const { composite, own } = await twoLayers();
    await own.put(rec("T", "t"), origin);
    await own.put(rec("U", "u"), origin);
    await composite.tombstoneInBag("bag-own", "T", origin);
    await composite.removeInBag("bag-own", "U", origin);
    expect((await own.get("T"))?.meta?.deleted).toBe(true);
    expect(await own.get("U")).toBeNull();
  });

  test("CONTROL — a read-only or unmounted bag refuses, and the default writable is never touched", async () => {
    const { composite, own } = await twoLayers();
    await expect(composite.tombstoneInBag("bag-library", "T", origin)).rejects.toThrow(/no writable layer for bag "bag-library"/);
    await expect(composite.removeInBag("bag-gone", "T", origin)).rejects.toThrow(/no writable layer for bag "bag-gone"/);
    expect(await own.get("T")).toBeNull();
  });
});

describe("a single put or tombstone is a family of one", () => {
  test("put and tombstone each make one change and fire once; a standing put does neither", async () => {
    const { store, changes } = await seeded();
    const seen: string[] = [];
    store.subscribe((c) => seen.push(`${c.record?.meta?.deleted ? "tombstone" : "put"} ${c.title}`));

    let before = changes();
    await store.put(rec(`${ROOT}#/old`, "old"), origin);   // content already stands
    expect(changes()).toBe(before);
    expect(seen).toEqual([]);

    before = changes();
    await store.put(rec(`${ROOT}#/a`, "a"), origin);
    expect(changes() - before).toBe(1);

    before = changes();
    await store.tombstone(`${ROOT}#/old`, origin);
    expect(changes() - before).toBe(1);

    expect(seen).toEqual([`put ${ROOT}#/a`, `tombstone ${ROOT}#/old`]);
  });

  test("CONTROL — remove stays a hard delete: the key is absent and the fire carries no record", async () => {
    const { store, doc } = await seeded();
    const seen: Array<string | null> = [];
    store.subscribe((c) => seen.push(c.record === null ? null : c.title));
    await store.remove(`${ROOT}#/old`, origin);
    expect(doc().tiddlers[`${ROOT}#/old`]).toBeUndefined();
    expect(seen).toEqual([null]);
  });
});

describe("a store's own write reaches every projection with its writer's origin", () => {
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const tag = (c: LarTiddlerChange) => `${c.title}:${c.origin.kind}${c.redelivery ? ":redelivery" : ""}`;
  const watched = async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const handle = await repo.create<LarDoc>(emptyLarDoc());
    const store = new AutomergeDocStore(handle, "bag-o");
    const perUri: string[] = [];
    const perSet: string[] = [];
    store.addProjection({ onUriChanged: (c) => perUri.push(tag(c)) });
    store.addProjection({ onUriChanged: (c) => perSet.push(tag(c)), onChangeset: (cs) => perSet.push(cs.map(tag).join(",")) });
    const outside = (title: string, text: string) => handle.change((doc) => {
      (doc.tiddlers as Record<string, unknown>)[title] = { tiddler: { title, text } };
    });
    return { store, perUri, perSet, outside };
  };
  const CLI = "lar:///t/cli-put";
  const writer: ChangeOrigin = { kind: "lares-verb", requestId: "cli-put" };

  test("the debounced wave after the write re-reads the title under the writer's origin, marked a redelivery, never crdt-remote; CONTROL: a change made on the handle outside the store arrives as crdt-remote", async () => {
    const { store, perUri, perSet, outside } = await watched();
    await store.writeFamily([rec(CLI, "hello")], [], writer);
    const atReturn = { perUri: [...perUri], perSet: [...perSet] };
    await sleep(200);                                                                   // past the provider's 40 ms debounce
    expect(atReturn).toEqual({ perUri: [`${CLI}:lares-verb`], perSet: [`${CLI}:lares-verb`] });
    // The debounced wave stands (a shore lands from it: the island adaptor's own-write wave, then the disk projector) and names its writer.
    expect(perUri).toEqual([`${CLI}:lares-verb`, `${CLI}:lares-verb:redelivery`]);
    expect(perSet).toEqual([`${CLI}:lares-verb`, `${CLI}:lares-verb:redelivery`]);
    outside("lar:///t/remote", "from elsewhere");
    await sleep(200);
    expect(perUri.at(-1)).toBe("lar:///t/remote:crdt-remote");
    expect(perSet.at(-1)).toBe("lar:///t/remote:crdt-remote");
  });

  test("a remote change still pending when the store writes the same title keeps its delivery: the coalesced wave reads crdt-remote, unmarked; CONTROL: remove re-reads under its writer's origin", async () => {
    const { store, perUri, perSet, outside } = await watched();
    outside(CLI, "remote first");
    await store.writeFamily([rec(CLI, "local after")], [], writer);
    await sleep(200);
    expect(perUri).toEqual([`${CLI}:lares-verb`, `${CLI}:crdt-remote`]);
    expect(perSet).toEqual([`${CLI}:lares-verb`, `${CLI}:crdt-remote`]);
    perUri.length = 0;
    await store.remove(CLI, writer);
    await sleep(200);
    expect(perUri).toEqual([`${CLI}:lares-verb`, `${CLI}:lares-verb:redelivery`]);
  });
});
