/**
 * hat-wake — a lit hat's own island wakes once the daemon island answers verbs, and a hat that rested first stays dark.
 *
 *   W1  RED: the wake places no ask while the daemon island has not answered, and asks once it does.
 *   W2  RED: a hat that rests while the wake waits never wakes.
 *   W3  an island that never answers hands its reason on, with no ask placed.
 *   W4  RED: a face the open composed with wakes on its own lit word: the daemon's ea alone places no ask.
 *   W5  a refused light, and an island that opens again first, each hand the reason on with no ask placed.
 *   W6  a face the open never carried, and one lit by its own ask since, wake once the island answers.
 */
import { describe, expect, test, vi } from "vitest";
import { composedWords, faceStandsAfter, wakeHat } from "../src/hat-wake.js";

describe("a lit hat's island wakes once the daemon island answers", () => {
  test("W1 RED: no ask leaves before the island answers, and no clock ends the wait", async () => {
    vi.useFakeTimers();
    try {
      let answers!: () => void;
      const answering = new Promise<void>((resolve) => { answers = resolve; });
      let asked = 0;
      const woke = wakeHat({ faceStands: () => answering, stillLit: () => true, light: async () => { asked++; } });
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
    const woke = wakeHat({ faceStands: () => answering, stillLit: () => lit, light: async () => { asked++; } });
    lit = false;
    answers();
    expect(await woke).toBe(false);
    expect(asked, "a rested hat woke").toBe(0);
  });

  test("W3: an island that never answers hands its reason on", async () => {
    let asked = 0;
    await expect(wakeHat({ faceStands: async () => { throw new Error("the daemon island faulted before its ea"); }, stillLit: () => true, light: async () => { asked++; } }))
      .rejects.toThrow(/faulted before its ea/);
    expect(asked).toBe(0);
  });
  const turn = () => new Promise((resolve) => setImmediate(resolve));
  const KEY = "0xAB12";

  test("W4 RED: a composed face wakes on its own lit word, never on the daemon's ea", async () => {
    const words = composedWords();
    words.open([KEY]);
    let asked = 0;
    const woke = wakeHat({ faceStands: faceStandsAfter(async () => {}, words, "ab12"), stillLit: () => true, light: async () => { asked++; } });
    await turn(); await turn();
    expect(asked, "the hat woke on the daemon's ea, before the island lit its face").toBe(0);
    words.heard("ab12", true);
    expect(await woke).toBe(true);
    expect(asked).toBe(1);
  });

  test("W5: a refused light and a re-opened island each hand the reason on", async () => {
    const words = composedWords();
    words.open([KEY]);
    let asked = 0;
    const refused = wakeHat({ faceStands: faceStandsAfter(async () => {}, words, KEY), stillLit: () => true, light: async () => { asked++; } });
    words.heard(KEY, false, "archive-unrouted");
    await expect(refused).rejects.toThrow(/refused the face's light: archive-unrouted/);

    words.open([KEY]);
    const stale = wakeHat({ faceStands: faceStandsAfter(async () => {}, words, KEY), stillLit: () => true, light: async () => { asked++; } });
    await turn();
    words.open([]);
    await expect(stale).rejects.toThrow(/opened again before face/);
    expect(asked).toBe(0);
  });

  test("W6: a face the open never carried, and one lit by its own ask since, wake once the island answers", async () => {
    const words = composedWords();
    words.open([KEY]);
    let asked = 0;
    expect(await wakeHat({ faceStands: faceStandsAfter(async () => {}, words, "0xother"), stillLit: () => true, light: async () => { asked++; } })).toBe(true);
    words.heard(KEY, false, "refused at the open");
    words.forget(KEY);
    expect(await wakeHat({ faceStands: faceStandsAfter(async () => {}, words, KEY), stillLit: () => true, light: async () => { asked++; } })).toBe(true);
    expect(asked).toBe(2);
  });
});
