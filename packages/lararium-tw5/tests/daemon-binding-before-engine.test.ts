/**
 * daemon-binding-before-engine — custody stands over the composition: the daemon behavior starts it before its engine boots
 * (`onComposed`), and claims a slot binding over the composed context (`onComposedSignal`), so a face wiki's boot waits on custody
 * alone, never on the daemon's TW5 boot. Every other signal keeps waiting for the whole context.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-seeding (#/waves "split")
 */
import { describe, expect, test, vi } from "vitest";
import { makeDaemonBehavior } from "../src/daemon-behavior.js";
import { composeIsland } from "../src/island-caps.js";
import type { ComposedIslandContext } from "../src/island-context.js";

/** A composed context: documents and the port, no engine. A read of the engine throws by name. */
function composed(post = vi.fn()): ComposedIslandContext {
  return new Proxy({ post } as unknown as ComposedIslandContext, { get: (target, key, receiver) => {
    if (key === "tw5") throw new Error("the composed context holds no engine");
    return Reflect.get(target, key, receiver);
  } });
}

describe("the daemon answers a binding over its composition", () => {
  test("onComposed starts the behavior's custody stand; a binding ask answers over the composed context", async () => {
    const started: ComposedIslandContext[] = [];
    const post = vi.fn();
    const ctx = composed(post);
    const behavior = makeDaemonBehavior({
      onComposed: (c) => { started.push(c); },
      resolveBinding: async (_c, fingerprint) => ({ personalUrl: `p:${fingerprint}`, draftUrl: "d", workingUrl: null }),
    });
    behavior.onComposed?.(ctx);
    expect(started).toEqual([ctx]);
    expect(behavior.onComposedSignal?.("daemon:resolve-binding-request", { type: "daemon:resolve-binding-request", requestId: "r1", fingerprint: "f", recipeTrace: { wikiDocId: "w", libraryBagDocIds: [] }, wikiSlug: "home" }, ctx)).toBe(true);
    await vi.waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]![0]).toMatchObject({ requestId: "r1", personalUrl: "p:f", draftUrl: "d" });
  });

  test("a signal that reads the engine or the dispatcher stays unclaimed until the whole context stands", () => {
    const behavior = makeDaemonBehavior({});
    expect(behavior.onComposedSignal?.("daemon:place-verb", { type: "daemon:place-verb" }, composed())).toBe(false);
    expect(behavior.onComposedSignal?.("daemon:worldline-compare-request", { type: "daemon:worldline-compare-request" }, composed())).toBe(false);
  });

  test("the cap stack folds both hooks: every cap starts, the first claim wins", () => {
    const order: string[] = [];
    const island = composeIsland([
      { onComposed: () => order.push("a"), onComposedSignal: (type) => type === "x" },
      { onComposed: () => order.push("b"), onComposedSignal: (type) => { order.push(`b:${type}`); return true; } },
    ]);
    const ctx = composed();
    island.onComposed?.(ctx);
    expect(island.onComposedSignal?.("x", {}, ctx)).toBe(true);
    expect(island.onComposedSignal?.("y", {}, ctx)).toBe(true);
    expect(order).toEqual(["a", "b", "b:y"]);
  });
});
