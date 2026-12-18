import { describe, test, expect, vi } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { BAG_IDS } from "@lararium/mesh/lar-uris";
import { ENGINE_CORE_ID } from "@lararium/mesh/base-doc";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import type { DocHandle } from "@lararium/mesh/automerge";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { startEngineWatch, ENGINE_WAITING_ALERT_TITLE } from "../src/engine-watch.js";
import type { IslandContext } from "../src/island-context.js";

const BOOTED = { sha256: "aaa111", version: "5.3.6" };

/** A minimal fake oracle DocHandle: mutable doc + manual change firing.
 *  (The engine BLOBs live in the oracle island since the 2026-06-16 carve.) */
function fakeLarariumHandle(initial: { sha256: string; version: string }) {
  let core = { ...initial };
  const listeners = new Set<() => void>();
  const handle = {
    doc: () => ({ blobs: { [ENGINE_CORE_ID]: { ...core } } }),
    on: (_ev: string, fn: () => void) => { listeners.add(fn); },
    off: (_ev: string, fn: () => void) => { listeners.delete(fn); },
  } as unknown as DocHandle<LarDoc>;
  const setCore = (next: { sha256: string; version: string }) => {
    core = { ...next };
    for (const fn of [...listeners]) fn();
  };
  return { handle, setCore, listenerCount: () => listeners.size };
}

const TEMP_BAG = wikiSlotUri("test-wiki", "temp");

function makeCtx(handle?: DocHandle<LarDoc>) {
  const composite = new CompositeStore();
  composite.addLayer({ bagId: TEMP_BAG, store: new MemoryTiddlerStore(TEMP_BAG), writable: true });
  const handles = new Map<string, DocHandle<LarDoc>>();
  if (handle) handles.set(BAG_IDS.floor, handle);
  return {
    composite,
    ctx: { composite, handles, engine: { ...BOOTED }, recipe: { wikiSlug: "test-wiki" } } as unknown as IslandContext,
  };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

describe("engine-watch", () => {
  test("no oracle slot → no watch, no alert", async () => {
    const { composite, ctx } = makeCtx();
    expect(startEngineWatch(ctx)).toBeUndefined();
    await settle();
    expect(await composite.get(ENGINE_WAITING_ALERT_TITLE)).toBeNull();
  });

  test("booted engine matches the doc → quiet, even across change events", async () => {
    const { handle, setCore } = fakeLarariumHandle(BOOTED);
    const { composite, ctx } = makeCtx(handle);
    const stop = startEngineWatch(ctx);
    setCore(BOOTED);
    await settle();
    expect(await composite.get(ENGINE_WAITING_ALERT_TITLE)).toBeNull();
    stop?.();
  });

  test("an incoming engine with a HIGHER display version uses the hash alert shape", async () => {
    const { handle, setCore } = fakeLarariumHandle(BOOTED);
    const { composite, ctx } = makeCtx(handle);
    const stop = startEngineWatch(ctx);
    setCore({ sha256: "bbb222", version: "5.4.0" });
    await settle();
    const alert = await composite.get(ENGINE_WAITING_ALERT_TITLE);
    expect(alert).not.toBeNull();
    expect(alert?.tiddler["tags"]).toBe("$:/tags/Alert");
    expect(alert?.tiddler["alert-kind"]).toBe("engine-waiting");
    expect(alert?.tiddler["waiting-sha256"]).toBe("bbb222");
    expect(alert?.tiddler["booted-sha256"]).toBe(BOOTED.sha256);
    expect(alert?.tiddler["waiting-version"]).toBeUndefined();
    expect(alert?.tiddler["booted-version"]).toBeUndefined();
    expect(String(alert?.tiddler["text"])).toMatch(/different engine/i);
    expect(String(alert?.tiddler["text"])).toContain("bbb222");
    expect(String(alert?.tiddler["text"])).toContain("aaa111");
    expect(String(alert?.tiddler["text"])).not.toMatch(/upgrade|newer/i);
    stop?.();
  });

  test("an incoming engine with a LOWER display version uses the hash alert shape", async () => {
    const { handle, setCore } = fakeLarariumHandle(BOOTED);
    const { composite, ctx } = makeCtx(handle);
    const stop = startEngineWatch(ctx);
    setCore({ sha256: "ccc333", version: "5.2.0" });
    await settle();
    const alert = await composite.get(ENGINE_WAITING_ALERT_TITLE);
    expect(String(alert?.tiddler["text"])).toMatch(/different engine/i);
    expect(String(alert?.tiddler["text"])).toContain("ccc333");
    expect(String(alert?.tiddler["text"])).toContain("aaa111");
    expect(String(alert?.tiddler["text"])).not.toMatch(/rollback|backward/i);
    stop?.();
  });

  test("same sha with a changed display version stays quiet; changed sha alerts", async () => {
    const { handle, setCore } = fakeLarariumHandle(BOOTED);
    const { composite, ctx } = makeCtx(handle);
    const stop = startEngineWatch(ctx);
    setCore({ sha256: BOOTED.sha256, version: "5.9.0" });
    await settle();
    expect(await composite.get(ENGINE_WAITING_ALERT_TITLE)).toBeNull();
    setCore({ sha256: "fff666", version: "5.9.0" });
    await settle();
    expect(await composite.get(ENGINE_WAITING_ALERT_TITLE)).not.toBeNull();
    stop?.();
  });

  test("the request id names the waiting sha and carries no time", async () => {
    const { handle, setCore } = fakeLarariumHandle(BOOTED);
    const { composite, ctx } = makeCtx(handle);
    const putSpy = vi.spyOn(composite, "put");
    const stop = startEngineWatch(ctx);
    setCore({ sha256: "bbb222", version: "5.4.0" });
    await settle();
    expect(putSpy.mock.calls[0]?.[1]).toEqual({ kind: "lares-verb", requestId: "engine-watch-bbb222" });
    stop?.();
  });

  test("repeated change events for the same epoch coalesce to one put", async () => {
    const { handle, setCore } = fakeLarariumHandle(BOOTED);
    const { composite, ctx } = makeCtx(handle);
    const putSpy = vi.spyOn(composite, "put");
    const stop = startEngineWatch(ctx);
    setCore({ sha256: "bbb222", version: "5.4.0" });
    setCore({ sha256: "bbb222", version: "5.4.0" });
    setCore({ sha256: "bbb222", version: "5.4.0" });
    await settle();
    expect(putSpy).toHaveBeenCalledTimes(1);
    stop?.();
  });

  test("a late failure of an earlier engine's write leaves the later engine's guard standing", async () => {
    const { handle, setCore } = fakeLarariumHandle(BOOTED);
    const { composite, ctx } = makeCtx(handle);
    const realPut = composite.put.bind(composite);
    let failFirst: (err: Error) => void = () => {};
    const putSpy = vi
      .spyOn(composite, "put")
      .mockImplementationOnce(() => new Promise((_, reject) => { failFirst = reject; }))
      .mockImplementation((...args: Parameters<typeof composite.put>) => realPut(...args));
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const stop = startEngineWatch(ctx);
    setCore({ sha256: "bbb222", version: "5.4.0" });   // its write hangs
    setCore({ sha256: "ccc333", version: "5.5.0" });   // a second engine, written at once
    await settle();
    failFirst(new Error("store offline"));             // the first write fails after the second landed
    await settle();
    setCore({ sha256: "ccc333", version: "5.5.0" });   // the same engine again: already alerted
    await settle();
    expect(putSpy).toHaveBeenCalledTimes(2);
    expect((await composite.get(ENGINE_WAITING_ALERT_TITLE))?.tiddler["waiting-sha256"]).toBe("ccc333");
    warnSpy.mockRestore();
    stop?.();
  });

  test("a doc that returns to the booted engine and leaves again alerts again", async () => {
    const { handle, setCore } = fakeLarariumHandle(BOOTED);
    const { composite, ctx } = makeCtx(handle);
    const putSpy = vi.spyOn(composite, "put");
    const stop = startEngineWatch(ctx);
    setCore({ sha256: "bbb222", version: "5.4.0" });
    await settle();
    setCore(BOOTED);
    await settle();
    setCore({ sha256: "bbb222", version: "5.4.0" });
    await settle();
    expect(putSpy).toHaveBeenCalledTimes(2);
    stop?.();
  });

  test("RED (engine.follows.the-holder): a founding record whose core differs at ea reads as the record a followed engine booted past, never a waiting engine; a later move to a third engine alerts", async () => {
    const { handle, setCore } = fakeLarariumHandle({ sha256: "ddd444", version: "5.4.1" });
    const { composite, ctx } = makeCtx(handle);
    const stop = startEngineWatch(ctx);
    await settle();
    expect(await composite.get(ENGINE_WAITING_ALERT_TITLE)).toBeNull();
    setCore({ sha256: "eee555", version: "5.5.1" });
    await settle();
    expect(await composite.get(ENGINE_WAITING_ALERT_TITLE)).not.toBeNull();
    stop?.();
  });

  test("a FAILED alert write surfaces LOUD and does NOT stay suppressed (retries next change)", async () => {
    const { handle, setCore } = fakeLarariumHandle(BOOTED);
    const { composite, ctx } = makeCtx(handle);
    // First put rejects (e.g. a transient store fault), the second succeeds.
    const realPut = composite.put.bind(composite);
    const putSpy = vi
      .spyOn(composite, "put")
      .mockRejectedValueOnce(new Error("store offline"))
      .mockImplementation((...args: Parameters<typeof composite.put>) => realPut(...args));
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const stop = startEngineWatch(ctx);

    // Epoch arrives — the write fails, the alert is absent, but the failure was surfaced LOUD.
    setCore({ sha256: "bbb222", version: "5.4.0" });
    await settle();
    expect(putSpy).toHaveBeenCalledTimes(1);
    expect(await composite.get(ENGINE_WAITING_ALERT_TITLE)).toBeNull();
    expect(warnSpy).toHaveBeenCalledOnce();
    expect(String(warnSpy.mock.calls[0]?.[0])).toContain("FAILED to write the engine-waiting alert");

    // The SAME epoch changes again — because the guard rolled back, it RETRIES (not swallowed).
    setCore({ sha256: "bbb222", version: "5.4.0" });
    await settle();
    expect(putSpy).toHaveBeenCalledTimes(2);
    const alert = await composite.get(ENGINE_WAITING_ALERT_TITLE);
    expect(alert).not.toBeNull();
    expect(alert?.tiddler["waiting-sha256"]).toBe("bbb222");

    warnSpy.mockRestore();
    stop?.();
  });

  test("cleanup unsubscribes — post-stop changes stay silent", async () => {
    const { handle, setCore, listenerCount } = fakeLarariumHandle(BOOTED);
    const { composite, ctx } = makeCtx(handle);
    const stop = startEngineWatch(ctx);
    expect(listenerCount()).toBe(1);
    stop?.();
    expect(listenerCount()).toBe(0);
    setCore({ sha256: "eee555", version: "6.0.0" });
    await settle();
    expect(await composite.get(ENGINE_WAITING_ALERT_TITLE)).toBeNull();
  });
});
