import { overDocument } from "./document-root.js";
import { layIslandComposition, standLayersOf } from "@lararium/tw5";
import { beforeEach, describe, expect, test, vi } from "vitest";

const harness = vi.hoisted(() => ({
  resolverArgs: undefined as unknown,
  bindings: vi.fn(),
  slotDoc: vi.fn(),
  boot: vi.fn(),
}));

// The identity gate stands proven on its own (`face-identity-gate.test.ts`); here it clears, so the attach alone decides the boot.
vi.mock("../src/face-identity-gate.js", () => ({ standFaceIdentity: harness.boot, FacelessIdentityRefused: class extends Error {} }));
vi.mock("../src/slot-doc-resolver.js", () => ({
  makeSlotDocResolver: (args: never) => (harness.resolverArgs = args, { bindings: (...args: unknown[]) => harness.bindings(...args), slotDoc: (...args: unknown[]) => harness.slotDoc(...args), userId: async () => null }),
}));

import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { makeOperatorDaemonBehavior, operatorDaemonOptions } from "../src/operator-daemon-behavior.js";
import { faceHivePort } from "./face-hive-port.js";

const saves = wikiSlotUri("daemon", "working");
const daemonBag = wikiBagUri("daemon");
const manifest = {
  daemonAuth: { atom: { key: "b".repeat(64) }, placeVerifyingKey: "a".repeat(64), registerBags: [], archiveOpens: false },
} as never;

/** The worn face's own hive, behind the port a vessel hands its island. */
const hive = async () => ({ hivePort: (await faceHivePort({ atom: { seed: "00".repeat(32), key: "b".repeat(64) } })).port });

function context(options: { daemonHandle?: boolean; composite?: CompositeStore } = {}) {
  const handles = new Map<string, unknown>();
  if (options.daemonHandle) handles.set(daemonBag, { url: "automerge:daemon" });
  const composite = options.composite ?? new CompositeStore();
  if (!composite.hasBag(daemonBag)) {
    // A writable stand-in: the daemon's bag holds the working layer's document ledger entry after attach.
    const state = overDocument() as unknown as { tiddlers: Record<string, unknown> };
    const handle = { doc: () => state, change: async (edit: (doc: typeof state) => void) => { edit(state); }, heads: () => [], on: () => () => {} };
    composite.addLayer({ bagId: daemonBag, store: new AutomergeDocStore(handle as never, daemonBag), writable: true });
  }
  // The island's own start over this composition, as the kernel hands it to the behavior.
  const laid = layIslandComposition({ composite, recipe: { wikiSlug: "daemon" }, ready: [] });
  return {
    standLayers: standLayersOf(laid, handles as never),
    composite,
    answers: new CompositeStore(),
    vesselState: new CompositeStore(),
    repo: {
      create: async () => { throw new Error("working-slot resolver failed: resolver planted"); },
      find: async () => ({ doc: () => overDocument(), heads: () => [], on: () => () => {} }),
    },
    recipe: { wikiSlug: "daemon" },
    // The engine as the marker finds it: its wiki already reads the working layer as the one that takes its saves.
    tw5: { $tw: { wiki: { getTiddlerText: () => saves } } },
    handles,
    post: () => {},
  };
}

beforeEach(() => {
  harness.bindings.mockReset();
  harness.slotDoc.mockReset();
  harness.boot.mockReset();
  harness.boot.mockImplementation(async () => ({ unreadable: null }));
  harness.slotDoc.mockRejectedValue(new Error("working-slot resolver failed: resolver planted"));
});

describe("daemon working-layer attachment is a boot condition", () => {
  // sealed-store#/U1: at the floor each daemon layer stands on the floor's own document (the floor registry
  // names it under the floor's key), so a faceless floor's verb outcomes land there (a herm's verb answers) and never meet
  // NO_WORKING_LAYER. No floor anchor gates it: the daemon's layers read none.
  test("a faceless floor attaches its daemon working slot as the default writable, on the marker and on ea", async () => {
    const floorAuth = { daemonAuth: { placeVerifyingKey: "a".repeat(64), registerBags: [] } } as never;
    harness.slotDoc.mockResolvedValue({ url: "automerge:daemon-working-floor", reach: "vessel-only" });
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    for (const hook of ["onWritable", "verifierFactory"] as const) {
      harness.slotDoc.mockClear();
      const ctx = context({ daemonHandle: true }) as unknown as ReturnType<typeof context>;
      const workingDoc = overDocument() as unknown as { tiddlers: Record<string, unknown> };
      const workingHandle = { url: "automerge:daemon-working-floor", doc: () => workingDoc, heads: () => [], on: () => () => {}, change: async (fn: (doc: typeof workingDoc) => void) => { fn(workingDoc); } };
      (ctx.repo as unknown as { find: () => Promise<typeof workingHandle> }).find = async () => workingHandle;
      // The marker rides the behavior; the verifier rides the options the behavior stands on.
      const out = hook === "onWritable"
        ? await makeOperatorDaemonBehavior(floorAuth).onWritable!(ctx as never)
        : await operatorDaemonOptions(floorAuth).verifierFactory!(ctx as never);
      if (hook === "onWritable") expect(out).toMatchObject({ state: "standing" });
      expect(harness.slotDoc).toHaveBeenCalledWith("daemon", "working");
      expect(harness.boot).not.toHaveBeenCalled();
      expect(ctx.composite.defaultWritableBagId()).toBe(saves);
      await ctx.composite.put({ tiddler: { title: "lar:///ha.ka.ba/floor-outcome", text: "landed" } }, { kind: "lares-verb", requestId: "test" });
      expect(workingDoc.tiddlers["lar:///ha.ka.ba/floor-outcome"]).toBeDefined();
      // The floor verifier reaches the slot it attached, on the local channel alone.
      if (hook === "verifierFactory") {
        const verifier = out as { verify: (a: unknown) => Promise<{ ok: boolean }> };
        await expect(verifier.verify({ bagUrl: saves, channel: "local" })).resolves.toMatchObject({ ok: true });
        await expect(verifier.verify({ bagUrl: saves, channel: "peer" })).resolves.toMatchObject({ ok: false });
      }
    }
    log.mockRestore();
  });


  test("a resolver failure rejects boot with the named slot refusal", async () => {
    const behavior = makeOperatorDaemonBehavior(manifest, await hive());
    const error = await behavior.onWritable!(context({ daemonHandle: true }) as never).catch((err: unknown) => err);
    expect((error as Error | undefined)?.name).toBe("WorkingLayerAttachRefusal");
    expect(error?.constructor.name).toBe("WorkingLayerAttachRefusal");
    expect((error as Error | undefined)?.message).toContain(saves);
    expect((error as Error | undefined)?.message).toContain("resolver planted");
    expect((error as Error | undefined)?.message).toMatch(/nothing here gets deleted/);
  });

  test("a missing daemon handle refuses with the same name", async () => {
    const behavior = makeOperatorDaemonBehavior(manifest, await hive());
    const error = await behavior.onWritable!(context() as never).catch((err: unknown) => err);
    expect((error as Error | undefined)?.name).toBe("WorkingLayerAttachRefusal");
    expect(error?.constructor.name).toBe("WorkingLayerAttachRefusal");
    expect((error as Error | undefined)?.message).toContain(saves);
  });

  test("a daemon test rig without Keyhive fails closed by the same refusal name", async () => {
    const behavior = makeOperatorDaemonBehavior({} as never);
    const error = await Promise.resolve(behavior.onEa(context() as never)).catch((err: unknown) => err);
    expect((error as Error | undefined)?.name).toBe("WorkingLayerAttachRefusal");
    expect((error as Error | undefined)?.message).toContain(saves);
  });

  test("CONTROL — successful attachment announces the slot and makes it the default writable", async () => {
    harness.slotDoc.mockResolvedValue({ url: "automerge:daemon-working", reach: "face" });
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const ctx = context({ daemonHandle: true }) as unknown as ReturnType<typeof context>;
    const workingDoc = overDocument() as unknown as { tiddlers: Record<string, unknown> };
    const workingHandle = { url: "automerge:daemon-working", doc: () => workingDoc, heads: () => [], on: () => () => {}, change: async (fn: (doc: typeof workingDoc) => void) => { fn(workingDoc); } };
    (ctx.repo as unknown as { find: () => Promise<typeof workingHandle> }).find = async () => workingHandle;
    await makeOperatorDaemonBehavior(manifest, await hive()).onWritable!(ctx as never);
    expect(harness.slotDoc).toHaveBeenCalledWith("daemon", "working");
    expect(harness.bindings).not.toHaveBeenCalled();
    expect(log.mock.calls.flat().join(" ")).toContain(`[daemon] layers attached; saves land in ${saves}`);
    expect(ctx.composite.defaultWritableBagId()).toBe(saves);
    await ctx.composite.put({ tiddler: { title: "lar:///ha.ka.ba/working-attach-save", text: "landed" } }, { kind: "lares-verb", requestId: "test" });
    expect(workingDoc.tiddlers["lar:///ha.ka.ba/working-attach-save"]).toBeDefined();
    await expect((ctx.composite.storeForBag(daemonBag) as unknown as { get: (title: string) => Promise<unknown> }).get("lar:///ha.ka.ba/working-attach-save")).resolves.toBeNull();
    log.mockRestore();
  });

});
