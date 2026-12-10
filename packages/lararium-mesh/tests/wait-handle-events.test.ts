import { expect, test, vi } from "vitest";
import { waitHandle } from "../src/wait-handle.js";
import { resolveBootDoc, isStillJoining } from "../src/boot-resolver.js";
test("a quiet shared document keeps its identity across clock jumps and a late ready event", async () => {
  let ready!: (h: any) => void;
  let observe = (_state: any) => {};
  const arrived = new Promise<any>(r => { ready = r; });
  const q = { whenReady: () => arrived, subscribe: (f: typeof observe) => { observe = f; return () => {}; }, peek: () => ({ state: "loading" }) };
  const repo = { findWithProgress: () => q } as any;
  let mints = 0, done = false;
  vi.useFakeTimers();
  try {
    const read = waitHandle(repo, "automerge:real", "bag", { absent: new Promise<void>(() => {}), mint: () => { mints++; return { documentId: "ghost", merge() {} } as any; } }).then(h => { done = true; return h; });
    await vi.advanceTimersByTimeAsync(1e9);
    expect(mints).toBe(0); expect(done).toBe(false);
    const real = { documentId: "real" };
    observe({ state: "ready", handle: real }); ready(real);
    expect(await read).toBe(real);
  } finally { vi.useRealTimers(); }
});
test("a shared unavailable observation returns typed pending with a live later-ready subscription", async () => {
  let see = (_state: any) => {};
  const q = { subscribe: (f: typeof see) => { see = f; return () => {}; }, peek: () => ({ state: "loading" }), whenReady: () => new Promise<any>(() => {}) };
  const read = resolveBootDoc({ findWithProgress: () => q } as any, "automerge:real" as any, { tideline: "mesh-shared", label: "canon" });
  see({ state: "unavailable" });
  const pending = await read;
  expect(isStillJoining(pending)).toBe(true);
  expect("waitedMs" in pending).toBe(false);
});
