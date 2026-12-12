import { expect, test, vi } from "vitest";
import { waitForSlotDocument } from "../src/slot-wait.js";
test("no peer keeps pending across jumps, stale ask IDs do not settle, close releases the held listener", async () => {
  let answer = (_m: any) => {};
  let listeners = 0;
  const abort = new AbortController();
  const q = { subscribe: () => () => {}, peek: () => ({ state: "loading" }), whenReady: () => new Promise<any>(() => {}) };
  vi.useFakeTimers();
  try {
    let done = false;
    const read = waitForSlotDocument({ askId: "new", slot: "canon", docUrl: "automerge:real", query: () => q, post: () => {}, subscribe: (l: any) => { listeners++; answer = l; return () => { listeners--; }; }, signal: abort.signal } as any).then(r => { done = true; return r; });
    answer({ type: "slot:answer", askId: "old", docUrl: "automerge:real", verdict: "absent" });
    await vi.advanceTimersByTimeAsync(1e9); expect(done).toBe(false);
    answer({ type: "slot:answer", askId: "new", docUrl: "automerge:real", verdict: "pending" });
    expect(done).toBe(false); abort.abort();
    expect((await read).outcome).toBe("refused"); expect(listeners).toBe(0);
  } finally { vi.useRealTimers(); }
});
