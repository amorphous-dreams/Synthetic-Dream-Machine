/**
 * has-capture — the IN=accumulate cap. onEa recovers the WAL + wires the OUT post→ctx.post and
 * arms no timer (each arrival owes its own drain); onSignal routes a raw turn to engine.enqueue;
 * teardown awaits the engine's drain, then disposes.
 */

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { hasCapture, TELEMETRY_FRAME } from "../src/capture/has-capture.js";
import type { CaptureEngine, CapturePost } from "@lararium/mesh/capture/capture-engine";
import type { IslandContext } from "../src/island-context.js";

function fakeEngine() {
  const calls = { recover: 0, drained: 0, enqueue: [] as Array<[string, string]>, branches: [] as Array<unknown>, dispose: 0 };
  let postRef: CapturePost | null = null;
  const engine: CaptureEngine = {
    enqueue: async (t, s, b) => void (calls.enqueue.push([t, s]), calls.branches.push(b)),
    drained: async () => void calls.drained++,
    retry: () => 0,
    recover: async () => (calls.recover++, 0),
    stats: () => ({ depth: 0, failures: 0, spilled: 0, deadLettered: 0, held: 0, drained: 0, reach: null }),
    gate: () => ({ maxDepth: 64, maxRetries: 5 }),
    compactIfDrained: async () => {},
    dispose: () => void calls.dispose++,
  };
  return { engine, calls, makeEngine: (p: CapturePost) => ((postRef = p), engine), firePost: () => postRef };
}

function fakeCtx() {
  const posted: Array<{ listenable?: string; payload?: unknown }> = [];
  const ctx = { wikiUri: "lar:///ha.ka.ba/bags/telemetry/island", post: (m: unknown) => void posted.push(m as never) } as unknown as IslandContext;
  return { ctx, posted };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("hasCapture — the capture cap inside a causal island", () => {
  test("onEa recovers the WAL, arms no timer, and wires post→ctx.post; teardown awaits the drain", async () => {
    const f = fakeEngine();
    const { ctx, posted } = fakeCtx();
    const cap = hasCapture({ makeEngine: f.makeEngine });

    const teardown = await cap.onEa!(ctx);
    expect(f.calls.recover).toBe(1);

    // no tick: the island holds no interval, and time passing calls nothing
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(f.calls.drained).toBe(0);

    // the OUT post shore emits a coalesced telemetry:frame through ctx.post
    f.firePost()!({ stats: { depth: 3, failures: 0, spilled: 0, deadLettered: 0, held: 0, drained: 0, reach: 8 }, gate: { maxDepth: 64, maxRetries: 5 }, rev: 1 });
    expect(posted).toHaveLength(1);
    const frame = posted[0] as { listenable: string; payload: Record<string, number> };
    expect(frame.listenable).toBe(TELEMETRY_FRAME);
    expect(frame.payload.stat_depth).toBe(3);
    expect(frame.payload.stat_reach).toBe(8); // the reach the waves taught is visible in the frame
    expect(Object.keys(frame.payload).some((k) => /wait|backoff/i.test(k))).toBe(false);

    if (typeof teardown === "function") await teardown();
    expect(f.calls.drained).toBe(1);
    expect(f.calls.dispose).toBe(1);
  });

  test("onSignal routes a raw turn to engine.enqueue; ignores other signals", async () => {
    const f = fakeEngine();
    const { ctx } = fakeCtx();
    const cap = hasCapture({ makeEngine: f.makeEngine });
    await cap.onEa!(ctx);

    expect(cap.onSignal!("wiki:place-verb", {}, ctx)).toBe(false); // not ours
    expect(cap.onSignal!("telemetry:place-verb", { turnText: "the verb leads", sourceFile: "s://1" }, ctx)).toBe(true);
    expect(cap.onSignal!("telemetry:place-verb", { args: { turnText: "nested", sourceFile: "s://2" } }, ctx)).toBe(true);
    expect(f.calls.enqueue).toEqual([
      ["the verb leads", "s://1"],
      ["nested", "s://2"],
    ]);
  });

  test("onSignal threads the fork-frontier to enqueue as a BranchContext; absent ⇒ undefined", async () => {
    const f = fakeEngine();
    const { ctx } = fakeCtx();
    const cap = hasCapture({ makeEngine: f.makeEngine });
    await cap.onEa!(ctx);

    expect(cap.onSignal!("telemetry:place-verb", { turnText: "a", sourceFile: "s://1", frontier: ["turnA"] }, ctx)).toBe(true);
    expect(cap.onSignal!("telemetry:place-verb", { args: { turnText: "b", sourceFile: "s://2", frontier: ["u1", "u2"] } }, ctx)).toBe(true);
    expect(cap.onSignal!("telemetry:place-verb", { turnText: "c", sourceFile: "s://3" }, ctx)).toBe(true); // no fork
    expect(cap.onSignal!("telemetry:place-verb", { turnText: "d", sourceFile: "s://4", frontier: [] }, ctx)).toBe(true); // empty ⇒ none

    expect(f.calls.branches).toEqual([
      { frontier: ["turnA"] },
      { frontier: ["u1", "u2"] },
      undefined,
      undefined,
    ]);
  });
});
