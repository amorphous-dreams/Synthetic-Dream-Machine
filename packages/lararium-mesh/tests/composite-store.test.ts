/**
 * CompositeStore — causal island layering contracts.
 *
 * Local-first law: every read fans out across all island bags, highest-priority wins.
 * Every write routes to the designated writable layer. Layers arrive async — corpus
 * islands may attach after wiki is already live.
 *
 * Bag order (lowest → highest priority):
 *   lararium (ha) → catalog (ka) → corpus:* → wiki (writable) → draft (writable)
 *
 * Bag ID law (M21): bag ID = lar: URI of the owning Automerge doc.
 * No opaque prefixes (e.g. "corpus:") — every bag carries a stable lar:/// address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/automerge-tiga
 */

import { describe, test, expect, beforeEach, vi } from "vitest";
import { CompositeStore, corpusBagId } from "../src/composite-store.js";
import { BAG_IDS } from "../src/lar-uris.js";
import { wikiBagUri } from "../src/wiki-recipe.js";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import { AtomicMemoryStore } from "../../lararium-tw5/tests/atomic-memory-store.js";
import type { LarTiddlerChange, ChangeOrigin } from "../src/tiddler-store.js";
import { AutomergeDocStore, markStandIn, releaseStandIn } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";

describe("CompositeStore.unknownBeneath — a layer beneath that stands unread", () => {
  test("★ an unreached recipe slot beneath reads unread until it mounts; one above never does ★", () => {
    const c = new CompositeStore();
    c.addLayer({ bagId: "low", store: new MemoryTiddlerStore(), writable: false });
    c.addLayer({ bagId: "top", store: new MemoryTiddlerStore(), writable: true });
    c.markUnreached(["above", "top", "realm", "low"], ["above", "realm"]);
    expect(c.unknownBeneath("top")).toBe(true);
    expect(c.unknownBeneath("low")).toBe(false);
    c.addLayer({ bagId: "realm", store: new MemoryTiddlerStore(), writable: false }, 1);
    expect(c.unknownBeneath("top"), "the slot mounted: its own layer answers now").toBe(false);
  });

  test("★ an AutomergeDocStore over a stand-in handle reads unread beneath until the handle is released ★", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const blank = await repo.create<LarDoc>(emptyLarDoc());
    markStandIn(blank);
    const c = new CompositeStore();
    c.addLayer({ bagId: "low", store: new AutomergeDocStore(blank, "low"), writable: false });
    c.addLayer({ bagId: "top", store: new MemoryTiddlerStore(), writable: true });
    expect(c.unknownBeneath("top")).toBe(true);
    releaseStandIn(blank);
    expect(c.unknownBeneath("top")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const TEST_WIKI_URI  = wikiBagUri("test-wiki");
const TEST_DRAFT_URI = "draft";

function systemOrigin(): ChangeOrigin { return { kind: "canon-hydrate", receipt: "system" }; }
function wikiOrigin():   ChangeOrigin { return { kind: "crdt-remote", edgeIsland: TEST_WIKI_URI }; }
function draftOrigin():  ChangeOrigin { return { kind: "tw-local", instanceId: "wiki:1" }; }

function record(title: string, text: string, bag?: string) {
  return { tiddler: { title, ...(bag ? { bag } : {}), text } };
}

// ---------------------------------------------------------------------------
// Construction + layer management
// ---------------------------------------------------------------------------

describe("CompositeStore — layer management", () => {
  test("precheck refuses a non-atomic destination before any family member lands; CONTROL: atomic layer writes", async () => {
    const plainBacking = new MemoryTiddlerStore();
    const plain = new Proxy(plainBacking, { get(target, key) {
      if (key === "writeFamily") return undefined;
      const value = Reflect.get(target, key, target) as unknown;
      return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
    } });
    const composite = new CompositeStore();
    composite.addLayer({ bagId: "plain", store: plain, writable: true });
    await expect(composite.precheckFamily([record("One", "a"), record("Two", "b")], [], { bag: "plain" }))
      .rejects.toMatchObject({ reason: "non-atomic-layer" });
    expect(await plainBacking.get("One")).toBeNull();
    expect(await plainBacking.get("Two")).toBeNull();
    const atomic = new AtomicMemoryStore();
    composite.addLayer({ bagId: "atomic", store: atomic, writable: true });
    await composite.precheckFamily([record("One", "a"), record("Two", "b")], [], { bag: "atomic" });
    await composite.writeFamily([record("One", "a"), record("Two", "b")], [], wikiOrigin(), { bag: "atomic" });
    expect(await atomic.get("One")).not.toBeNull();
    expect(await atomic.get("Two")).not.toBeNull();
  });
  test("precheck refuses a layer that never vows to tell its family in the write itself; CONTROL: one that vows it passes", async () => {
    const late = new Proxy(new AtomicMemoryStore(), { get(target, key) {
      if (key === "notifiesSynchronously") return undefined;
      const value = Reflect.get(target, key, target) as unknown;
      return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
    } });
    const composite = new CompositeStore();
    composite.addLayer({ bagId: "late", store: late, writable: true });
    composite.addLayer({ bagId: "prompt", store: new AtomicMemoryStore(), writable: true });
    await expect(composite.precheckFamily([record("One", "a")], [], { bag: "late" })).rejects.toMatchObject({ reason: "late-notifying-layer" });
    await expect(composite.precheckFamily([record("One", "a")], [], { bag: "prompt" })).resolves.toBeUndefined();
  });
  test("composite-family-fire-synchronous: subscribers run before writeFamily resolves; CONTROL: written records persist", async () => {
    const composite = new CompositeStore();
    composite.addLayer({ bagId: TEST_WIKI_URI, store: new AtomicMemoryStore(), writable: true });
    const seen: string[] = [];
    const unsubscribe = composite.subscribe(change => { seen.push(change.title); });
    const writing = composite.writeFamily([record("One", "a"), record("Two", "b")], [], wikiOrigin());
    await writing;
    expect(seen).toEqual(["One", "Two"]);
    expect(await composite.get("One")).not.toBeNull();
    expect(await composite.get("Two")).not.toBeNull();
    unsubscribe();
  });
  test("starts with zero layers", () => {
    const store = new CompositeStore();
    expect(store.layerCount).toBe(0);
    expect(store.layerIds).toEqual([]);
  });

  test("addLayer registers bag id", () => {
    const store = new CompositeStore();
    store.addLayer({ bagId: BAG_IDS.lararium, store: new MemoryTiddlerStore(), writable: false });
    expect(store.hasBag(BAG_IDS.lararium)).toBe(true);
  });

  test("addLayer with duplicate bagId throws", () => {
    const store = new CompositeStore();
    const ms = new MemoryTiddlerStore();
    store.addLayer({ bagId: TEST_WIKI_URI, store: ms, writable: true });
    expect(() =>
      store.addLayer({ bagId: TEST_WIKI_URI, store: new MemoryTiddlerStore(), writable: false }),
    ).toThrow(/already registered/);
  });

  test("removeLayer de-registers bag", () => {
    const store = new CompositeStore();
    const ms = new MemoryTiddlerStore();
    const corpusId = corpusBagId("elyncia");
    store.addLayer({ bagId: corpusId, store: ms, writable: false });
    store.removeLayer(corpusId);
    expect(store.hasBag(corpusId)).toBe(false);
  });

  test("corpusBagId produces a bags/<slug> bag URI (the split's content plane)", () => {
    // Every corpus is a first-class bag; the KIND rides the first path segment,
    // so a bag's canonical address is `bags/<slug>` (bag-wiki-uri-split).
    expect(corpusBagId("elyncia")).toBe("lar:///ha.ka.ba/bags/elyncia");
    expect(corpusBagId("sdm")).toBe("lar:///ha.ka.ba/bags/sdm");
  });
});

// ---------------------------------------------------------------------------
// Read fan-out — highest-priority layer wins
// ---------------------------------------------------------------------------

describe("CompositeStore — read priority (ha < corpus < wiki)", () => {
  let system: MemoryTiddlerStore;
  let corpus: MemoryTiddlerStore;
  let wiki:   MemoryTiddlerStore;
  let store:  CompositeStore;

  beforeEach(async () => {
    system = new MemoryTiddlerStore();
    corpus = new MemoryTiddlerStore();
    wiki   = new MemoryTiddlerStore();
    store  = new CompositeStore();
    store.addLayer({ bagId: BAG_IDS.lararium, store: system, writable: false });
    store.addLayer({ bagId: corpusBagId("elyncia"), store: corpus, writable: false });
    store.addLayer({ bagId: TEST_WIKI_URI, store: wiki, writable: true });
  });

  test("get() returns null when no layer has the title", async () => {
    expect(await store.get("lar:///missing")).toBeNull();
  });

  test("get() returns system record when only system has it", async () => {
    await system.put(record("lar:///AGENTS", "canon body"), systemOrigin());
    const rec = await store.get("lar:///AGENTS");
    expect(rec?.tiddler.text).toBe("canon body");
  });

  test("wiki layer overrides system for same title", async () => {
    await system.put(record("lar:///AGENTS", "canon"), systemOrigin());
    await wiki.put(record("lar:///AGENTS", "override"), wikiOrigin());
    const rec = await store.get("lar:///AGENTS");
    expect(rec?.tiddler.text).toBe("override");
  });

  test("corpus overrides system but wiki overrides corpus", async () => {
    await system.put(record("lar:///t", "sys"), systemOrigin());
    await corpus.put(record("lar:///t", "corp"), systemOrigin());
    await wiki.put(record("lar:///t", "wiki"), wikiOrigin());
    expect((await store.get("lar:///t"))?.tiddler.text).toBe("wiki");

    // Remove wiki record — corpus should surface on get() (wiki tombstone wins over corpus)
    await wiki.tombstone("lar:///t", wikiOrigin());
    // get() returns the highest-priority record (the tombstone from wiki)
    const afterTombstone = await store.get("lar:///t");
    expect(afterTombstone?.meta?.deleted).toBe(true);
    // listVisible() deduplicates from high→low; wiki's listVisible() omits the tombstoned title,
    // so corpus's copy surfaces. Composite does not retroactively suppress lower layers.
    const visible = await store.listVisible();
    expect(visible).toContain("lar:///t");
  });

  test("listVisible() deduplicates — each title appears once", async () => {
    await system.put(record("lar:///shared", "sys"), systemOrigin());
    await corpus.put(record("lar:///shared", "corp"), systemOrigin());
    await wiki.put(record("lar:///own", "wiki"), wikiOrigin());

    const visible = await store.listVisible();
    const shared = visible.filter((t) => t === "lar:///shared");
    expect(shared).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// Write routing — always routes to the writable layer
// ---------------------------------------------------------------------------

describe("CompositeStore — write routing", () => {
  test("put() without a working layer refuses by name", async () => {
    const store = new CompositeStore();
    store.addLayer({ bagId: BAG_IDS.lararium, store: new MemoryTiddlerStore(), writable: false });
    await expect(
      store.put({ tiddler: { title: "lar:///x" } }, systemOrigin()),
    ).rejects.toBeInstanceOf(NoWorkingLayerRefusal);
  });

  test("put() writes to the registered writable store, not ha island", async () => {
    const system = new MemoryTiddlerStore();
    const wiki   = new MemoryTiddlerStore();
    const store  = new CompositeStore();
    store.addLayer({ bagId: BAG_IDS.lararium, store: system, writable: false });
    store.addLayer({ bagId: TEST_WIKI_URI,    store: wiki,   writable: true });

    await store.put(record("lar:///new", "data"), wikiOrigin());

    expect(await system.get("lar:///new")).toBeNull();
    expect((await wiki.get("lar:///new"))?.tiddler.text).toBe("data");
  });

  test("when draft is writable, put() routes to draft (last registered wins)", async () => {
    const wiki  = new MemoryTiddlerStore();
    const draft = new MemoryTiddlerStore();
    const store = new CompositeStore();
    store.addLayer({ bagId: TEST_WIKI_URI,    store: wiki,  writable: true });
    store.addLayer({ bagId: TEST_DRAFT_URI, store: draft, writable: true });

    await store.put(record("lar:///edit", "draft"), draftOrigin());
    expect((await draft.get("lar:///edit"))?.tiddler.text).toBe("draft");
    expect(await wiki.get("lar:///edit")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Per-bag store getters — the no-`reach` residency resolver's foundation.
// A residency WRITE targets a writable layer only (read-only → null → the
// executor fails loud, never a shadow-up misroute); a residency READ reaches
// any mounted layer (a source bag MAY be a read-only library).
// ---------------------------------------------------------------------------

describe("CompositeStore — per-bag store getters", () => {
  test("writableStoreForBag returns the writable layer's store; null for read-only or absent", () => {
    const lib  = new MemoryTiddlerStore();
    const wiki = new MemoryTiddlerStore();
    const store = new CompositeStore();
    store.addLayer({ bagId: BAG_IDS.lararium, store: lib,  writable: false });
    store.addLayer({ bagId: TEST_WIKI_URI,    store: wiki, writable: true });

    expect(store.writableStoreForBag(TEST_WIKI_URI)).toBe(wiki);
    expect(store.writableStoreForBag(BAG_IDS.lararium)).toBeNull();           // read-only → no write store
    expect(store.writableStoreForBag("lar:///ha.ka.ba/bags/unmounted")).toBeNull();
  });

  test("storeForBag returns ANY layer's store (read reaches a read-only library)", () => {
    const lib = new MemoryTiddlerStore();
    const store = new CompositeStore();
    store.addLayer({ bagId: BAG_IDS.lararium, store: lib, writable: false });

    expect(store.storeForBag(BAG_IDS.lararium)).toBe(lib);
    expect(store.storeForBag("lar:///ha.ka.ba/bags/unmounted")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Subscribe — fan-out and synthetic events on addLayer
// ---------------------------------------------------------------------------

describe("CompositeStore — subscribe fan-out", () => {
  test("subscriber receives changes from all layers", async () => {
    const system = new MemoryTiddlerStore();
    const wiki   = new MemoryTiddlerStore();
    const store  = new CompositeStore();

    const changes: LarTiddlerChange[] = [];
    store.subscribe((c) => changes.push(c));

    store.addLayer({ bagId: BAG_IDS.lararium, store: system, writable: false });
    store.addLayer({ bagId: TEST_WIKI_URI,    store: wiki,   writable: true });

    await system.put(record("lar:///A", "sys"), systemOrigin());
    await wiki.put(record("lar:///B", "wiki"), wikiOrigin());

    expect(changes.some((c) => c.title === "lar:///A")).toBe(true);
    expect(changes.some((c) => c.title === "lar:///B")).toBe(true);
  });

  test("unsubscribe stops notifications", async () => {
    const wiki  = new MemoryTiddlerStore();
    const store = new CompositeStore();
    store.addLayer({ bagId: TEST_WIKI_URI, store: wiki, writable: true });

    const changes: LarTiddlerChange[] = [];
    const unsub = store.subscribe((c) => changes.push(c));

    await wiki.put(record("lar:///before", "x"), wikiOrigin());
    unsub();
    await wiki.put(record("lar:///after", "y"), wikiOrigin());

    expect(changes.some((c) => c.title === "lar:///before")).toBe(true);
    expect(changes.some((c) => c.title === "lar:///after")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// CompositeLayer readPolicy / writePolicy (TW5 Bags access controls model)
// ---------------------------------------------------------------------------

describe("CompositeStore — CompositeLayer access policy fields", () => {
  test("layers carry optional readPolicy and writePolicy", () => {
    const store = new CompositeStore();
    store.addLayer({
      bagId:       BAG_IDS.lararium,
      store:       new MemoryTiddlerStore(),
      writable:    false,
      readPolicy:  "public",
      writePolicy: "private",
    });
    const ids = store.layerIds;
    expect(ids).toContain(BAG_IDS.lararium);
    // Policy fields are carried on the layer object (no runtime enforcement yet;
    // this test asserts the field is accepted without type error).
  });
});

// ---------------------------------------------------------------------------
// addProjection — per-island causal fan-out (M25 Loop 1)
// ---------------------------------------------------------------------------

describe("CompositeStore — addProjection fan-out", () => {
  test("projection receives onUriChanged from a MemoryTiddlerStore layer", async () => {
    const mem   = new MemoryTiddlerStore();
    const store = new CompositeStore();
    store.addLayer({ bagId: TEST_WIKI_URI, store: mem, writable: true });

    const received: LarTiddlerChange[] = [];
    const unsub = store.addProjection({
      onUriChanged: (c) => received.push(c),
    });

    await store.put(record("lar:///proj-test", "v1"), wikiOrigin());
    // MemoryTiddlerStore fires subscribe synchronously → addProjection fan-out.
    expect(received.some((c) => c.title === "lar:///proj-test")).toBe(true);
    unsub();
  });

  test("unsubscribe stops projection from receiving future events", async () => {
    const mem   = new MemoryTiddlerStore();
    const store = new CompositeStore();
    store.addLayer({ bagId: TEST_WIKI_URI, store: mem, writable: true });

    const received: LarTiddlerChange[] = [];
    const unsub = store.addProjection({ onUriChanged: (c) => received.push(c) });
    unsub(); // disconnect immediately

    await store.put(record("lar:///proj-test2", "v1"), wikiOrigin());
    expect(received).toHaveLength(0);
  });

  test("projection receives events from multiple layers independently", async () => {
    const layerA = new MemoryTiddlerStore();
    const layerB = new MemoryTiddlerStore();
    const store  = new CompositeStore();
    store.addLayer({ bagId: BAG_IDS.lararium, store: layerA, writable: false });
    store.addLayer({ bagId: TEST_WIKI_URI,    store: layerB, writable: true });

    const received: LarTiddlerChange[] = [];
    const unsub = store.addProjection({ onUriChanged: (c) => received.push(c) });

    // Only writable layer accepts put() — but we can fire directly on layerA via _seed.
    layerA._seed({ tiddler: { title: "lar:///from-a", bag: BAG_IDS.lararium } });
    await store.put(record("lar:///from-b", "b-body"), wikiOrigin());

    // layerB fires via store.put(); layerA was seeded (no subscriber fired).
    // Projection should at minimum get the layerB event.
    expect(received.some((c) => c.title === "lar:///from-b")).toBe(true);
    unsub();
  });

  test("multiple projections each receive every event", async () => {
    const mem   = new MemoryTiddlerStore();
    const store = new CompositeStore();
    store.addLayer({ bagId: TEST_WIKI_URI, store: mem, writable: true });

    const p1: LarTiddlerChange[] = [];
    const p2: LarTiddlerChange[] = [];
    const u1 = store.addProjection({ onUriChanged: (c) => p1.push(c) });
    const u2 = store.addProjection({ onUriChanged: (c) => p2.push(c) });

    await store.put(record("lar:///multi", "v1"), wikiOrigin());

    expect(p1.some((c) => c.title === "lar:///multi")).toBe(true);
    expect(p2.some((c) => c.title === "lar:///multi")).toBe(true);
    u1(); u2();
  });
});

// ---------------------------------------------------------------------------
// CompositeStore — put() bag routing (M25 Loop 3)
// ---------------------------------------------------------------------------

describe("CompositeStore — put() bag routing", () => {
  test("put() with explicit bag option routes to the matching writable layer", async () => {
    const roomMem  = new MemoryTiddlerStore();
    const draftMem = new MemoryTiddlerStore();
    const store    = new CompositeStore();
    store.addLayer({ bagId: TEST_WIKI_URI,  store: roomMem,  writable: true });
    store.addLayer({ bagId: TEST_DRAFT_URI, store: draftMem, writable: true });

    await store.put({ tiddler: { title: "lar:///routed", text: "wiki-body" } }, wikiOrigin(), { bag: TEST_WIKI_URI });

    const inRoom  = await roomMem.get("lar:///routed");
    const inDraft = await draftMem.get("lar:///routed");
    expect(inRoom).not.toBeNull();
    expect(inDraft).toBeNull();
  });

  test("put() with no explicit bag option falls back to writableStore (last registered)", async () => {
    const roomMem  = new MemoryTiddlerStore();
    const draftMem = new MemoryTiddlerStore();
    const store    = new CompositeStore();
    store.addLayer({ bagId: TEST_WIKI_URI,  store: roomMem,  writable: true });
    store.addLayer({ bagId: TEST_DRAFT_URI, store: draftMem, writable: true });

    await store.put(record("lar:///fallback", "any"), wikiOrigin());

    // writableStore = last writable = draftMem
    const inDraft = await draftMem.get("lar:///fallback");
    expect(inDraft).not.toBeNull();
  });

  test("put() with explicit bag option pointing to a non-writable layer falls back to writableStore", async () => {
    const readMem  = new MemoryTiddlerStore();
    const writeMem = new MemoryTiddlerStore();
    const store    = new CompositeStore();
    store.addLayer({ bagId: BAG_IDS.lararium, store: readMem,  writable: false });
    store.addLayer({ bagId: TEST_WIKI_URI,    store: writeMem, writable: true });

    await store.put(record("lar:///fallback2", "v"), systemOrigin(), { bag: BAG_IDS.lararium });

    const inWrite = await writeMem.get("lar:///fallback2");
    expect(inWrite).not.toBeNull();
  });

  test("put() with explicit bag option naming an UNMOUNTED bag (no layer) throws — no silent misroute", async () => {
    // The confused-deputy guard (operator ruling 2026-06-16, prior-art-grounded):
    // an explicit {bag} with no layer at all must FAIL LOUD (overlayfs EROFS /
    // git pathspec), never fall through to the default writable. Distinct from
    // the read-only-layer case above, which shadows up (copy-up).
    const writeMem = new MemoryTiddlerStore();
    const store    = new CompositeStore();
    store.addLayer({ bagId: TEST_WIKI_URI, store: writeMem, writable: true });

    await expect(
      store.put(record("lar:///nowhere", "v"), systemOrigin(), { bag: BAG_IDS.lararium }),
    ).rejects.toThrow(/no layer/i);

    // and nothing leaked into the default writable
    expect(await writeMem.get("lar:///nowhere")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// CompositeStore — dynamic addProjection (M25 Loop 3)
// ---------------------------------------------------------------------------

describe("CompositeStore — dynamic addProjection fan-out to future layers", () => {
  test("projection registered before addLayer receives events from that new layer", async () => {
    const store  = new CompositeStore();
    const early  = new MemoryTiddlerStore();
    store.addLayer({ bagId: TEST_WIKI_URI, store: early, writable: true });

    const received: LarTiddlerChange[] = [];
    const unsub = store.addProjection({ onUriChanged: (c) => received.push(c) });

    // Add a second layer AFTER addProjection was called.
    const late = new MemoryTiddlerStore();
    store.addLayer({ bagId: BAG_IDS.lararium, store: late, writable: false });

    // Trigger an event from the late layer's store so the subscriber fires.
    await late.put({ tiddler: { title: "lar:///late-event", text: "late" } }, systemOrigin());

    expect(received.some((c) => c.title === "lar:///late-event")).toBe(true);
    unsub();
  });

  test("stop() unsubscribes from all layers including those added after registration", async () => {
    const store = new CompositeStore();
    const mem1  = new MemoryTiddlerStore();
    store.addLayer({ bagId: TEST_WIKI_URI, store: mem1, writable: true });

    const received: LarTiddlerChange[] = [];
    const unsub = store.addProjection({ onUriChanged: (c) => received.push(c) });

    const mem2 = new MemoryTiddlerStore();
    store.addLayer({ bagId: BAG_IDS.catalog, store: mem2, writable: false });

    unsub(); // stop before any events

    await mem2.put({ tiddler: { title: "lar:///after-stop" } }, systemOrigin());
    await mem1.put({ tiddler: { title: "lar:///also-after" } }, wikiOrigin());

    expect(received).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Live composition reconcile surface (recipe-watch substrate)
// ---------------------------------------------------------------------------

describe("CompositeStore live layer surgery", () => {
  test("addLayer at an index splices into the cascade, not the top", () => {
    const composite = new CompositeStore();
    composite.addLayer({ bagId: "lar:///low",  store: new MemoryTiddlerStore("lar:///low"),  writable: false });
    composite.addLayer({ bagId: "lar:///high", store: new MemoryTiddlerStore("lar:///high"), writable: false });
    composite.addLayer({ bagId: "lar:///mid",  store: new MemoryTiddlerStore("lar:///mid"),  writable: false }, 1);
    expect(composite.layerIds).toEqual(["lar:///low", "lar:///mid", "lar:///high"]);
    expect(composite.layerIndexOf("lar:///mid")).toBe(1);
  });

  test("removeLayerLive tombstones departed titles and reveals unshadowed lower records", async () => {
    const composite = new CompositeStore();
    const low  = new MemoryTiddlerStore("lar:///low");
    const high = new MemoryTiddlerStore("lar:///high");
    await low.put({ tiddler: { title: "shared", text: "from low" } }, systemOrigin());
    await high.put({ tiddler: { title: "shared", text: "from high" } }, systemOrigin());
    await high.put({ tiddler: { title: "only-high", text: "departing" } }, systemOrigin());
    composite.addLayer({ bagId: "lar:///low",  store: low,  writable: false });
    composite.addLayer({ bagId: "lar:///high", store: high, writable: false });

    const heard: LarTiddlerChange[] = [];
    composite.subscribe((c) => heard.push(c));
    const projected: LarTiddlerChange[] = [];
    composite.addProjection({ onUriChanged: (c: LarTiddlerChange) => { projected.push(c); } } as never);

    await composite.removeLayerLive("lar:///high");

    expect(composite.hasBag("lar:///high")).toBe(false);
    // departed-with-nothing-beneath → tombstone (record null)
    const gone = heard.find((c) => c.title === "only-high");
    expect(gone?.record).toBeNull();
    // shadowed lower record resurfaces
    const revealed = heard.find((c) => c.title === "shared");
    expect(revealed?.record?.tiddler["text"]).toBe("from low");
    // projections hear the same surgery
    expect(projected.some((c) => c.title === "only-high" && c.record === null)).toBe(true);
  });

  test("RED: a late layer whose titles a higher layer already covers lands zero tiddlers; CONTROL: a title it alone answers lands once, to subscribers and projections both", async () => {
    const composite = new CompositeStore();
    const low  = new MemoryTiddlerStore("lar:///low");
    const high = new MemoryTiddlerStore("lar:///high");
    await high.put({ tiddler: { title: "covered", text: "from high" } }, systemOrigin());
    composite.addLayer({ bagId: "lar:///low",  store: low,  writable: false });
    composite.addLayer({ bagId: "lar:///high", store: high, writable: false });
    const heard: LarTiddlerChange[] = [];
    composite.subscribe((c) => heard.push(c));
    const projected: LarTiddlerChange[] = [];
    composite.addProjection({ onUriChanged: (c: LarTiddlerChange) => { projected.push(c); } });

    const late = new MemoryTiddlerStore("lar:///late");
    await late.put({ tiddler: { title: "covered", text: "from late" } }, systemOrigin());
    await late.put({ tiddler: { title: "fresh", text: "from late" } }, systemOrigin());
    await composite.addLayer({ bagId: "lar:///late", store: late, writable: false }, 1);

    expect(heard.filter((c) => c.title === "covered"), "a covered title moves nothing").toEqual([]);
    expect(projected.filter((c) => c.title === "covered")).toEqual([]);
    for (const seen of [heard, projected]) {
      const fresh = seen.filter((c) => c.title === "fresh");
      expect(fresh, "the title the join moved lands once").toHaveLength(1);
      expect(fresh[0]).toMatchObject({ bag: "lar:///late", record: { tiddler: { text: "from late" } } });
    }
  });

  test("removeLayerLive on an absent bag stays a no-op", async () => {
    const composite = new CompositeStore();
    await expect(composite.removeLayerLive("lar:///ghost")).resolves.toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// The default writable — working only, temp NEVER
// ---------------------------------------------------------------------------

import { defaultWritableSlot, expandRecipe, slotLayerFlags, wikiSlotUri, FLOOR_BAG } from "../src/wiki-recipe.js";
import { NoWorkingLayerRefusal } from "../src/composite-store.js";

describe("CompositeStore.viewOver — a composite over granted bags alone", () => {
  const rec = (title: string, text: string) => ({ tiddler: { title, text } }) as never;
  async function stand() {
    const stores = Object.fromEntries(["floor", "secret", "working", "late", "hush"].map((bag) => [bag, new AtomicMemoryStore()]));
    await stores["floor"]!.put(rec("Shared", "floor"), systemOrigin());
    for (const title of ["Shared", "Hidden"]) await stores["secret"]!.put(rec(title, "secret"), systemOrigin());
    await stores["late"]!.put(rec("Late", "late"), systemOrigin());
    const whole = new CompositeStore(), lay = (bagId: string, writable = false, at?: number) => whole.addLayer({ bagId, store: stores[bagId]!, writable, defaultWritable: bagId === "working" }, at);
    void lay("floor"); void lay("secret", true); void lay("working", true);
    const { view, end } = whole.viewOver(["floor", "working", "late"]), heard: string[] = [];
    view.subscribe(({ title, record }) => { heard.push(`${record ? "+" : "-"}${title}`); });
    return { stores, whole, lay, view, end, heard };
  }

  test("no read, count, change or write reaches a bag past the list, and a title a hidden layer covers reads as the granted ones hold it", async () => {
    const { stores, whole, view, heard } = await stand();
    expect((await whole.get("Shared"))?.tiddler["text"]).toBe("secret");
    expect((await view.get("Shared"))?.tiddler["text"]).toBe("floor");
    expect([await view.get("Hidden"), await view.getLive("Hidden"), await view.resolveLayered("Hidden"), await view.resolveAll("Hidden"), await view.listBagsHolding("Hidden")]).toEqual([null, null, null, [], []]);
    expect([await view.listVisible(), (await view.entries()).map((entry) => entry.bagId), view.layerIds]).toEqual([["Shared"], ["floor"], ["floor", "working"]]);
    expect([view.hasBag("secret"), view.storeForBag("secret"), view.writableStoreForBag("secret")]).toEqual([false, null, null]);
    await stores["secret"]!.put(rec("Hidden", "moved"), systemOrigin());
    await expect(view.put(rec("Planted", "x"), systemOrigin(), { bag: "secret" })).rejects.toThrow();
    await view.put(rec("Mine", "x"), systemOrigin());
    expect([heard, await stores["secret"]!.get("Planted"), (await whole.get("Mine"))?.tiddler["text"]]).toEqual([["+Mine"], null, "x"]);
    expect([view.unknownBeneath("working"), view.unknownBeneath("floor")], "a delete above a hidden layer counts it").toEqual([true, false]);
  });

  test("a layer that joins or leaves the whole joins or leaves the view where the list names it, in its order; an ended view follows nothing", async () => {
    const { whole, lay, view, end, heard } = await stand();
    await lay("hush", false, 0); await lay("late", false, 3);
    await vi.waitFor(() => { expect(heard).toEqual(["+Late"]); });
    expect([whole.layerIds, view.layerIds]).toEqual([["hush", "floor", "secret", "late", "working"], ["floor", "late", "working"]]);
    await whole.removeLayerLive("secret");
    expect(heard).toEqual(["+Late"]);
    await whole.removeLayerLive("late");
    expect([heard, view.layerIds]).toEqual([["+Late", "-Late"], ["floor", "working"]]);
    end();
    await lay("late");
    expect([view.layerIds, await view.listVisible()]).toEqual([[], []]);
  });
});

describe("CompositeStore — the default writable under the recipe layer model", () => {
  /** Lay every slot `expandRecipe` names, bottom-up, with the flags the mounters register. */
  const lay = (slug: string, includeWorking: boolean): CompositeStore => {
    const composite = new CompositeStore();
    const slots = expandRecipe({ wikiSlug: slug });
    for (let i = slots.length - 1; i >= 0; i--) {
      const slot = slots[i]!;
      if (slot === wikiSlotUri(slug, "working") && !includeWorking) continue;
      composite.addLayer({ bagId: slot, store: new MemoryTiddlerStore(slot), ...slotLayerFlags(slot, slug) });
    }
    return composite;
  };

  test("★ default writable always names working ★", () => {
    expect(defaultWritableSlot("w")).toBe(wikiSlotUri("w", "working"));
    expect(lay("w", true).defaultWritableBagId()).toBe(wikiSlotUri("w", "working"));
  });

  test("no working layer means no default writable", async () => {
    const composite = lay("w", false);
    expect(composite.defaultWritableBagId()).toBeNull();
    await expect(composite.put(record("lar:///no-working", "refused"), wikiOrigin())).rejects.toBeInstanceOf(NoWorkingLayerRefusal);
  });

  test("temp NEVER holds the default — it registers last, and a bagless tombstone there resurrects at boot", () => {
    const composite = lay("w", true);
    expect(composite.layerIds[composite.layerIds.length - 1]).toBe(wikiSlotUri("w", "temp"));
    expect(composite.defaultWritableBagId()).toBe(wikiSlotUri("w", "working"));
  });

  // The oracle floor is the system island every vessel shares: a wiki mounts it read-only, and an
  // edit aimed at it copies UP into the wiki's own default writable (Law 4) — never into the floor.
  test("the oracle floor mounts read-only; every other slot keeps its flag", () => {
    const composite = lay("w", true);
    expect(composite.hasBag(FLOOR_BAG)).toBe(true);
    expect(composite.hasWritableBag(FLOOR_BAG)).toBe(false);
    expect(composite.hasWritableBag(wikiBagUri("w"))).toBe(true);
    expect(composite.hasWritableBag(wikiSlotUri("w", "working"))).toBe(true);
  });

  test("a put naming the oracle floor copies up into the wiki's working layer and survives there", async () => {
    const composite = lay("w", true);
    const floor = composite.storeForBag(FLOOR_BAG)!;
    const before = await floor.listVisible();
    await composite.put(record("lar:///floor-title", "a person's edit", FLOOR_BAG), wikiOrigin(), { bag: FLOOR_BAG });
    expect(await floor.listVisible()).toEqual(before);
    const working = composite.storeForBag(wikiSlotUri("w", "working"))!;
    expect((await working.get("lar:///floor-title"))?.tiddler.text).toBe("a person's edit");
    expect((await composite.get("lar:///floor-title"))?.tiddler.text).toBe("a person's edit");
  });
});

describe("CompositeStore — a listener's fault stays its own", () => {
  test("a throwing listener never starves a later one across a forwarded change, a populated add and a live remove; CONTROL: the later one hears all three", async () => {
    const composite = new CompositeStore();
    composite.subscribe(() => { throw new Error("earlier listener fault"); });
    const heard: string[] = [];
    composite.subscribe(change => heard.push(change.title));
    const working = new MemoryTiddlerStore("w");
    composite.addLayer({ bagId: "w", store: working, writable: true });
    await working.put({ tiddler: { title: "Forwarded", text: "x" } }, wikiOrigin());
    const library = new MemoryTiddlerStore("lib");
    await library.put({ tiddler: { title: "Populated", text: "y" } }, wikiOrigin());
    composite.addLayer({ bagId: "lib", store: library, writable: false });
    await composite.removeLayerLive("lib");
    expect(heard).toContain("Forwarded");
    expect(heard.filter(title => title === "Populated").length).toBeGreaterThanOrEqual(2);
  });
});

import { buildEffectRecordTiddler, effectRecordUri } from "../src/effect-record.js";

import { plainMeta, plainRecord } from "../src/stored-value.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

describe("RED (#428 F1) — the engine cascade never writes a residency ledger", () => {
  const BAG = wikiBagUri("ledger-test");
  const real = () => buildEffectRecordTiddler({ eventId: "e1", archivalVerb: "accession", actionVerb: "ADD", requestId: "r", bag: BAG, actor: "lares", timestamp: "2026-11-21T00:00:00.000Z" });
  const rig = () => { const c = new CompositeStore(); c.addLayer({ bagId: BAG, store: new AtomicMemoryStore(BAG), writable: true }); return c; };

  test("a tw-local, mcp-draft or canvas-draft put, family, tombstone or remove of a ledger title refuses `effect-ledger-house-only`", async () => {
    const c = await rig();
    const title = effectRecordUri(BAG, "e1");
    for (const origin of [{ kind: "tw-local", instanceId: "i" }, { kind: "mcp-draft", toolCallId: "t" }, { kind: "canvas-draft", shapeId: "s" }] as ChangeOrigin[]) {
      await expect(c.put(real(), origin, { bag: BAG })).rejects.toMatchObject({ reason: "effect-ledger-house-only" });
      await expect(c.writeFamily([real()], [], origin, { bag: BAG })).rejects.toMatchObject({ reason: "effect-ledger-house-only" });
      await expect(c.writeFamily([], [title], origin, { bag: BAG })).rejects.toMatchObject({ reason: "effect-ledger-house-only" });
      await expect(c.tombstoneInBag(BAG, title, origin)).rejects.toMatchObject({ reason: "effect-ledger-house-only" });
      await expect(c.removeInBag(BAG, title, origin)).rejects.toMatchObject({ reason: "effect-ledger-house-only" });
    }
    expect(await c.storeForBag(BAG)!.get(title)).toBeNull();
  });

  test("CONTROL: the house's own writer lands its ledger record", async () => {
    const c = await rig();
    await c.put(real(), { kind: "lares-verb", requestId: "r" }, { bag: BAG });
    expect(await c.storeForBag(BAG)!.get(effectRecordUri(BAG, "e1"))).not.toBeNull();
  });
});

describe("a bare tombstone sheds the record's fields; a kāpae keeps them", () => {
  const BAG = "lar:///ha.ka.ba/test/bare-tombstone";
  const ORIGIN: ChangeOrigin = { kind: "lares-verb", requestId: "bare" };
  const rig = async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const handle = await repo.create<LarDoc>(emptyLarDoc());
    const composite = new CompositeStore();
    composite.addLayer({ bagId: BAG, store: new AutomergeDocStore(handle as never, BAG), writable: true });
    const fieldsOf = (title: string): string[] => Object.keys(plainRecord(handle.doc()!.tiddlers[title]!).tiddler).sort();
    return { handle, composite, fieldsOf };
  };
  const body = (title: string) => ({ tiddler: { title, text: "x".repeat(4096), verb: "tiddler-get" } });

  test("★ a ring's tombstone rides bare: the title and the deleted mark stand, and the body leaves the document ★", async () => {
    const { handle, composite, fieldsOf } = await rig();
    await composite.put(body("lar:///evicted"), ORIGIN, { bag: BAG });
    await composite.put(body("lar:///hidden"), ORIGIN, { bag: BAG });
    await composite.tombstoneInBag(BAG, "lar:///evicted", ORIGIN, { bare: true });
    await composite.tombstoneInBag(BAG, "lar:///hidden", ORIGIN);
    expect(plainMeta(handle.doc()!.tiddlers["lar:///evicted"], "deleted")).toBe(true);
    expect(fieldsOf("lar:///evicted")).toEqual(["title"]);
    // CONTROL: the kāpae hide keeps every field its record held.
    expect(plainMeta(handle.doc()!.tiddlers["lar:///hidden"], "deleted")).toBe(true);
    expect(fieldsOf("lar:///hidden")).toEqual(["text", "title", "verb"]);
  });

  test("a bare tombstone over a title a kāpae already hid sheds the fields that hide kept", async () => {
    const { handle, composite, fieldsOf } = await rig();
    await composite.put(body("lar:///t"), ORIGIN, { bag: BAG });
    await composite.tombstoneInBag(BAG, "lar:///t", ORIGIN);
    expect(fieldsOf("lar:///t")).toEqual(["text", "title", "verb"]);
    await composite.tombstoneInBag(BAG, "lar:///t", ORIGIN, { bare: true });
    expect(plainMeta(handle.doc()!.tiddlers["lar:///t"], "deleted")).toBe(true);
    expect(fieldsOf("lar:///t")).toEqual(["title"]);
  });

  test("a bare tombstone over an absent title mints the same key a kāpae mints", async () => {
    const { handle, composite, fieldsOf } = await rig();
    await composite.tombstoneInBag(BAG, "lar:///never", ORIGIN, { bare: true });
    expect(plainMeta(handle.doc()!.tiddlers["lar:///never"], "deleted")).toBe(true);
    expect(fieldsOf("lar:///never")).toEqual(["title"]);
  });
});

describe("a layer that joins says how far its document had come", () => {
  const joining = (heads: readonly string[] | null, read: () => Promise<string[]>) => ({
    listVisible: read, get: async () => null, subscribe: () => () => {}, addProjection: () => () => {}, headsNow: () => heads,
  }) as never;

  test("a layer that shows nothing names its heads; one unread, or whose read fails, names none", async () => {
    const composite = new CompositeStore();
    const heard: Array<[string, readonly string[]]> = [];
    composite.addProjection({ onUriChanged: () => {}, onLayerJoined: (bag, heads) => { heard.push([bag, heads]); } });
    await composite.addLayer({ bagId: "quiet", store: joining(["aa"], async () => []), writable: false });
    await composite.addLayer({ bagId: "unread", store: joining(null, async () => []), writable: false });
    await expect(composite.addLayer({ bagId: "failed", store: joining(["bb"], async () => { throw new Error("no read"); }), writable: false })).rejects.toThrow("no read");
    expect(heard).toEqual([["quiet", ["aa"]]]);
  });
});
