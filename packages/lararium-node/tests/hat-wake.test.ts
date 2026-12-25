/**
 * hat-wake — a lit hat's own island wakes once the daemon island answers verbs, and a hat that rested first stays dark.
 *
 *   W1  RED: the wake places no ask while the daemon island has not answered, and asks once it does.
 *   W2  RED: a hat that rests while the wake waits never wakes.
 *   W3  an island that never answers hands its reason on, with no ask placed.
 */
import { describe, expect, test, vi } from "vitest";
import { wakeHat } from "../src/hat-wake.js";

describe("a lit hat's island wakes once the daemon island answers", () => {
  test("W1 RED: no ask leaves before the island answers, and no clock ends the wait", async () => {
    vi.useFakeTimers();
    try {
      let answers!: () => void;
      const answering = new Promise<void>((resolve) => { answers = resolve; });
      let asked = 0;
      const woke = wakeHat({ islandAnswers: () => answering, stillLit: () => true, light: async () => { asked++; } });
      await vi.advanceTimersByTimeAsync(3_600_000);
      expect(vi.getTimerCount(), "the wait armed a clock").toBe(0);
      expect(asked, "the wake asked an island that had not answered").toBe(0);
      answers();
      expect(await woke).toBe(true);
      expect(asked).toBe(1);
    } finally { vi.useRealTimers(); }
  });

  test("W2 RED: a hat that rests while the wake waits stays dark", async () => {
    let answers!: () => void;
    const answering = new Promise<void>((resolve) => { answers = resolve; });
    let lit = true, asked = 0;
    const woke = wakeHat({ islandAnswers: () => answering, stillLit: () => lit, light: async () => { asked++; } });
    lit = false;
    answers();
    expect(await woke).toBe(false);
    expect(asked, "a rested hat woke").toBe(0);
  });

  test("W3: an island that never answers hands its reason on", async () => {
    let asked = 0;
    await expect(wakeHat({ islandAnswers: async () => { throw new Error("the daemon island faulted before its ea"); }, stillLit: () => true, light: async () => { asked++; } }))
      .rejects.toThrow(/faulted before its ea/);
    expect(asked).toBe(0);
  });
});
