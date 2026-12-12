import { expect, test, vi } from "vitest";
import { resolveBootDoc } from "../src/boot-resolver.js";
test("a private own-write read waits for its flush through jumps, then resolves its exact handle", async () => {
 let flush!: () => void, first = true;
 const settled = new Promise<void>(r => { flush = r; });
 const real = { documentId: "real" };
 const repo = { findWithProgress: () => {
  const state = first ? { state: "unavailable" } : { state: "ready", handle: real }; first = false;
  return { subscribe: () => () => {}, peek: () => state, whenReady: () => state.state === "ready" ? Promise.resolve(real) : Promise.reject(new Error("unavailable")) };
 } } as any;
 vi.useFakeTimers();
 try {
  let done = false;
  const read = resolveBootDoc(repo, "automerge:real" as any, { tideline: "hearth-private", label: "control", settled }).then(h => { done = true; return h; });
  await vi.advanceTimersByTimeAsync(1e9); expect(done).toBe(false);
  flush(); expect(await read).toBe(real);
 } finally { vi.useRealTimers(); }
});
