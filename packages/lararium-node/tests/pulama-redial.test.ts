import { expect, test, vi } from "vitest";
import type { PulamaHolder } from "../src/pulama-holder.js";
import { pulamaStandBy } from "../src/pulama-seat.js";
test("a drop composes the floor but dials nothing until a socket edge; goodbye unsubscribes", async () => {
  let open = false, close = () => {}, edge = () => {}, dials = 0;
  const holder = {
    onClosed: (l: () => void) => { close = l; return () => { close = () => {}; }; },
    isUnlocked: () => open, unlock: async () => { dials++; open = true; },
    lock: async () => { open = false; }, goodbye: async () => true,
    litSet: () => [0], pending: () => null, onPending: () => () => {}, worn: () => undefined, waiting: () => [], waits: () => null,
    landRite: async () => { throw Object.assign(new Error("rite-not-begun"), { reading: "rite-not-begun" }); },
  } as unknown as PulamaHolder;
  let unsubscribed = false;
  const composed: boolean[] = [];
  const by = pulamaStandBy({ holder, onLog: () => {}, recompose: async (sovereign: boolean) => { composed.push(sovereign); return { standing: "x" }; }, onEdge: (l: () => void) => { edge = l; return () => { unsubscribed = true; }; } } as any);
  await by.dial();
  vi.useFakeTimers();
  try {
    open = false; close(); await vi.advanceTimersByTimeAsync(1e9);
    expect(dials).toBe(1); expect(composed).toEqual([true, false]);
    edge(); edge(); await vi.advanceTimersByTimeAsync(0);
    expect(dials).toBe(2); expect(open).toBe(true);
    await by.goodbye(); expect(unsubscribed).toBe(true);
  } finally { vi.useRealTimers(); }
});
