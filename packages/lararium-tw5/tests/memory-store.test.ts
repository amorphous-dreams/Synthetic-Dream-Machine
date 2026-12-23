/**
 * MemoryTiddlerStore — in-memory LarTiddlerStore, origin taxonomy.
 *
 * Local-first model: every tiddler mutation carries a ChangeOrigin so
 * projections can distinguish causal source (canon hydration, CRDT remote,
 * canvas draft, MCP tool call, operator import, TW5 local edit).
 *
 * Tombstoned titles disappear from listVisible() but remain readable via
 * get() with deleted:true — CRDT law: data only grows; tombstones are markers.
 *
 * Meme: lar:///ha.ka.ba/lares/api/lararium/schema/change-origin
 */

import { describe, test, expect } from "vitest";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import type { ChangeOrigin } from "@lararium/mesh/tiddler-store";

// ---------------------------------------------------------------------------
// All valid ChangeOrigin kinds
// ---------------------------------------------------------------------------

const ORIGINS: ChangeOrigin[] = [
  { kind: "canon-hydrate",   receipt:    "sha256:abc" },
  { kind: "mcp-draft",       toolCallId: "tool:mcp-1" },
  { kind: "operator-import", sessionId:  "sess:op-1" },
  { kind: "tw-local",        instanceId: "wiki:1" },
  { kind: "crdt-remote",     edgeIsland: "automerge" },
  { kind: "canvas-draft",    shapeId:    "shape:tldr-1" },
];

describe("MemoryTiddlerStore — origin taxonomy (exhaustive)", () => {
  for (const origin of ORIGINS) {
    test(`put() accepts ${origin.kind} origin and stores record`, async () => {
      const store = new MemoryTiddlerStore();
      await store.put({ tiddler: { title: `lar:///test/${origin.kind}`, text: "body" } }, origin);
      const rec = await store.get(`lar:///test/${origin.kind}`);
      expect(rec?.tiddler.text).toBe("body");
    });

    test(`subscriber receives ${origin.kind} origin on put()`, async () => {
      const store    = new MemoryTiddlerStore();
      const received: string[] = [];
      store.subscribe((c) => received.push(c.origin.kind));
      await store.put({ tiddler: { title: `lar:///sub/${origin.kind}` } }, origin);
      expect(received).toContain(origin.kind);
    });
  }
});

// ---------------------------------------------------------------------------
// listVisible — CRDT tombstone law
// ---------------------------------------------------------------------------

describe("MemoryTiddlerStore — CRDT tombstone law", () => {
  const origin: ChangeOrigin = { kind: "crdt-remote", edgeIsland: "room" };

  test("live record appears in listVisible()", async () => {
    const store = new MemoryTiddlerStore();
    await store.put({ tiddler: { title: "lar:///alive" } }, origin);
    expect(await store.listVisible()).toContain("lar:///alive");
  });

  test("tombstoned record disappears from listVisible()", async () => {
    const store = new MemoryTiddlerStore();
    await store.put({ tiddler: { title: "lar:///dead" } }, origin);
    await store.tombstone("lar:///dead", origin);
    expect(await store.listVisible()).not.toContain("lar:///dead");
  });

  test("get() on tombstoned title returns deleted:true (data only grows)", async () => {
    const store = new MemoryTiddlerStore();
    await store.put({ tiddler: { title: "lar:///ghost" } }, origin);
    await store.tombstone("lar:///ghost", origin);
    const rec = await store.get("lar:///ghost");
    expect(rec).toBeDefined();
    expect(rec?.meta?.deleted).toBe(true);
  });

  test("tombstone subscriber event carries null record (deletion signal)", async () => {
    const store = new MemoryTiddlerStore();
    await store.put({ tiddler: { title: "lar:///t" } }, origin);

    const changes: Array<{ title: string; record: unknown }> = [];
    store.subscribe((c) => changes.push({ title: c.title, record: c.record }));
    await store.tombstone("lar:///t", origin);

    const del = changes.find((c) => c.title === "lar:///t");
    expect(del?.record).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// subscribe — unsubscribe contract
// ---------------------------------------------------------------------------

describe("MemoryTiddlerStore — unsubscribe", () => {
  test("unsubscribing stops future notifications", async () => {
    const store  = new MemoryTiddlerStore();
    const seen:  string[] = [];
    const unsub  = store.subscribe((c) => seen.push(c.title));
    const origin: ChangeOrigin = { kind: "tw-local", instanceId: "w1" };

    await store.put({ tiddler: { title: "lar:///before" } }, origin);
    unsub();
    await store.put({ tiddler: { title: "lar:///after" } }, origin);

    expect(seen).toContain("lar:///before");
    expect(seen).not.toContain("lar:///after");
  });
});

// ---------------------------------------------------------------------------
// _seed / _snapshot test helpers
// ---------------------------------------------------------------------------

describe("MemoryTiddlerStore — test helpers", () => {
  test("_seed injects without triggering subscribers", async () => {
    const store = new MemoryTiddlerStore();
    const seen: string[] = [];
    store.subscribe((c) => seen.push(c.title));

    store._seed({ tiddler: { title: "lar:///injected", text: "seeded" } });

    expect(seen).not.toContain("lar:///injected");
    expect((await store.get("lar:///injected"))?.tiddler.text).toBe("seeded");
  });

  test("_snapshot returns full record map at point-in-time", async () => {
    const store = new MemoryTiddlerStore();
    const origin: ChangeOrigin = { kind: "canon-hydrate", receipt: "r1" };
    await store.put({ tiddler: { title: "lar:///A" } }, origin);
    await store.put({ tiddler: { title: "lar:///B" } }, origin);
    const snap = store._snapshot();
    expect(snap.size).toBe(2);
    expect(snap.has("lar:///A")).toBe(true);
    expect(snap.has("lar:///B")).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Session-local tiddlers MUST NOT surface as heleuma sync candidates
// ---------------------------------------------------------------------------

describe("MemoryTiddlerStore — session-local guard", () => {
  test("$:/temp/* titles stored but are NOT canonical lar: URIs", async () => {
    const store  = new MemoryTiddlerStore();
    const origin: ChangeOrigin = { kind: "tw-local", instanceId: "w1" };
    await store.put({ tiddler: { title: "$:/temp/StoryList", text: "session" } }, origin);
    const rec = await store.get("$:/temp/StoryList");
    // Stored locally — but the title starts with $:/temp/; sync guards must filter.
    expect(rec?.tiddler.title.startsWith("$:/temp/")).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// A guarded family lands through the store's own doors (sweep-triage cause B)
// ---------------------------------------------------------------------------

describe("MemoryTiddlerStore — a guarded family rides the store's own doors", () => {
  class WatchingStore extends MemoryTiddlerStore {
    readonly seen: string[] = [];
    override async put(...args: Parameters<MemoryTiddlerStore["put"]>): Promise<void> { this.seen.push(`put ${args[0].tiddler.title}`); return super.put(...args); }
    override async tombstone(...args: Parameters<MemoryTiddlerStore["tombstone"]>): Promise<void> { this.seen.push(`tombstone ${args[0]}`); return super.tombstone(...args); }
    override async remove(...args: Parameters<MemoryTiddlerStore["remove"]>): Promise<void> { this.seen.push(`remove ${args[0]}`); return super.remove(...args); }
  }
  const origin: ChangeOrigin = { kind: "tw-local", instanceId: "w1" };

  test("the guard runs first, then each member lands through put, tombstone and remove, notified before the promise settles", async () => {
    const store = new WatchingStore();
    store._seed({ tiddler: { title: "lar:///gone", text: "x" } });
    store._seed({ tiddler: { title: "lar:///retracted", text: "y" } });
    const heard: string[] = [];
    store.subscribe((c) => heard.push(c.title));
    const order: string[] = [];
    const landing = store.writeFamily([{ tiddler: { title: "lar:///kept", text: "z" } }], ["lar:///gone"], origin, {
      retracts: ["lar:///retracted"], guard: () => { order.push("guard"); },
    });
    // Every member lands inside the call's synchronous stretch: the guard sees the last state before any mutation.
    expect(order).toEqual(["guard"]);
    expect(heard).toEqual(["lar:///kept", "lar:///gone", "lar:///retracted"]);
    await landing;
    expect(store.seen).toEqual(["put lar:///kept", "tombstone lar:///gone", "remove lar:///retracted"]);
    expect((await store.get("lar:///gone"))?.meta?.deleted).toBe(true);
    expect(await store.get("lar:///retracted")).toBeNull();
  });

  test("a guard refusal leaves every member untouched", async () => {
    const store = new WatchingStore();
    store._seed({ tiddler: { title: "lar:///gone", text: "x" } });
    await expect(store.writeFamily([{ tiddler: { title: "lar:///kept" } }], ["lar:///gone"], origin, {
      guard: () => { throw new Error("evidence moved"); },
    })).rejects.toThrow("evidence moved");
    expect(store.seen).toEqual([]);
    expect((await store.get("lar:///gone"))?.meta?.deleted).toBeUndefined();
  });

  test("a fence on the origin stops each write as it lands, and hears what the layer took", async () => {
    const store = new WatchingStore(), took: string[] = [];
    store._seed({ tiddler: { title: "lar:///gone", text: "x" } });
    const shut: ChangeOrigin = { ...origin, fence: { look: () => { throw new Error("the face turned"); }, took: (titles) => { took.push(...titles); } } };
    await expect(store.put({ tiddler: { title: "lar:///kept" } }, shut)).rejects.toThrow("the face turned");
    await expect(store.tombstone("lar:///gone", shut)).rejects.toThrow("the face turned");
    await expect(store.remove("lar:///gone", shut)).rejects.toThrow("the face turned");
    expect((await store.get("lar:///gone"))?.meta?.deleted).toBeUndefined();
    expect(await store.get("lar:///kept")).toBeNull();
    const open: ChangeOrigin = { ...origin, fence: { look: () => {}, took: (titles) => { took.push(...titles); } } };
    await store.remove("lar:///absent", open);
    await store.remove("lar:///gone", open);
    expect(took).toEqual(["lar:///gone"]);
  });
});
