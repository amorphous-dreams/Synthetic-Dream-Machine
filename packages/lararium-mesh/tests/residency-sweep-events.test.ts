/**
 * residency-sweep-events — the stowage sweeps on causal edges, never on a tick.
 *
 * A thirty-second interval once re-read the idle count. Now an edge asks for the sweep (`requestSweep`): a realm roll the
 * vessel heard, a touch where the stowage counts its own touches, a hold or lit life ending, a sync finishing. Sweeps run
 * one at a time, and an edge that lands mid-sweep owes exactly one more.
 */
import { describe, expect, test, vi } from "vitest";
import { BagStowage } from "../src/bag-residency.js";

const A = "automerge:aaaa", B = "automerge:bbbb", C = "automerge:cccc";

describe("BagStowage — sweeps ride causal edges", () => {
  test("RED: the stowage stands no interval and holds no sweeper to start; quiet wall time cools nothing", async () => {
    const intervals = vi.spyOn(globalThis, "setInterval");
    let roll = 0;
    const m = new BagStowage({ idle: 2, clock: () => roll });
    await m.touch(A);
    expect("startSweeper" in m).toBe(false);
    expect("stopSweeper" in m).toBe(false);
    await new Promise<void>((res) => setTimeout(res, 30));
    await m.sweepsSettled();
    expect(intervals).not.toHaveBeenCalled();
    intervals.mockRestore();
    expect(m.tier(A)).toBe("wela");
  });

  test("RED: a qualifying roll, heard as an edge, cools the unpinned resident; the pinned and the lit stay", async () => {
    let roll = 0;
    const m = new BagStowage({ idle: 2, clock: () => roll });
    await m.touch(A);
    await m.pin(B, "face:keep");
    await m.holdLit("face-g1", [C]);
    roll = 2;
    m.requestSweep();
    await m.sweepsSettled();
    expect(m.tier(A), "two rolls do not pass the idle of two").toBe("wela");
    roll = 3;
    m.requestSweep();
    await m.sweepsSettled();
    expect(m.tier(A)).toBe("anu");
    expect(m.tier(B)).toBe("wela");
    expect(m.tier(C)).toBe("wela");
  });

  test("RED: a hold ending and a lit life ending each ask for the sweep that cools the idle grain", async () => {
    let roll = 0;
    const m = new BagStowage({ idle: 2, clock: () => roll });
    await m.pin(A, "face:keep");
    await m.holdLit("face-g1", [B]);
    roll = 10;
    m.unpin(A);
    await m.sweepsSettled();
    expect(m.tier(A)).toBe("anu");
    expect(m.tier(B)).toBe("wela");
    m.dropLit("face-g1");
    await m.sweepsSettled();
    expect(m.tier(B)).toBe("anu");
  });

  test("RED: where the stowage counts its own touches, enough touches elsewhere cool a grain nobody touched", async () => {
    const m = new BagStowage({ idle: 3 });
    await m.touch(A);
    for (let i = 0; i < 6; i++) await m.touch(B);
    await m.sweepsSettled();
    expect(m.tier(A)).toBe("anu");
    expect(m.tier(B)).toBe("wela");
  });

  test("a touch that lands mid-sweep survives, and an edge mid-sweep owes exactly one more sweep", async () => {
    let roll = 0;
    let release: () => void = () => {};
    let evictions = 0;
    const m = new BagStowage({
      idle: 2, clock: () => roll,
      onEvict: async () => { evictions++; await new Promise<void>((res) => { release = res; }); },
    });
    const sweeps = vi.spyOn(m, "sweepOnce");
    await m.touch(A);
    roll = 5;
    m.requestSweep();
    await new Promise<void>((res) => setImmediate(res));
    expect(evictions).toBe(1);
    // Mid-sweep: the grain gets touched (the cool aborts), and three edges land.
    const touched = m.touch(A);
    m.requestSweep(); m.requestSweep(); m.requestSweep();
    release();
    await touched;
    await m.sweepsSettled();
    expect(m.tier(A)).toBe("wela");
    expect(sweeps.mock.calls.length).toBe(2);
  });
});
