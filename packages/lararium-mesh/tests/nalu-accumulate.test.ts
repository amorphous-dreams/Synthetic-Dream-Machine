/** The accumulate seat's laws: the crest, the ceiling and reserve, the two retry roads, and the peers' hands. */

import { describe, expect, test } from "vitest";

import { AccumulateSeat, CoalesceSeat, FlushRefusal, type FlushGate, type Pace } from "../src/nalu/index.js";

const GATE: FlushGate = { depth: 3, maxWaitMs: 2000, maxDepth: 5, maxRetries: 2, backoffBaseMs: 100, backoffMaxMs: 1000 };

/** A clock port the test fires by hand: `armed` holds the waits of the caps still standing, `set` counts every arming. */
function handPace() {
  const caps = new Map<number, { fn: () => void; ms: number }>();
  let n = 0;
  const pace: Pace = {
    set: (fn, ms) => { caps.set(++n, { fn, ms }); return n; },
    clear: (handle) => { caps.delete(handle as number); },
  };
  const armed = (): number[] => [...caps.values()].map((c) => c.ms);
  const fire = (): void => { for (const [k, c] of [...caps]) { caps.delete(k); c.fn(); } };
  return { pace, armed, fire, set: () => n };
}

function clocked(fail = 0) {
  const drained: number[][] = [];
  const dead: number[] = [];
  const reserve: number[] = [];
  const timer = handPace();
  let calls = 0;
  const seat = new AccumulateSeat<number>({
    flush: async (wave) => {
      if (++calls <= fail) throw new Error("red");
      drained.push([...wave]);
      return wave.length;
    },
    retry: { rng: () => 1 },
    pace: timer.pace,
    onOverflow: (items) => reserve.push(...items),
    onDeadLetter: (items) => dead.push(...items),
    refill: (room) => reserve.splice(0, room),
  }, GATE);
  const fill = (n: number): void => { for (let i = 0; i < n; i++) seat.enqueue(i); };
  return { seat, drained, dead, reserve, fill, timer };
}

describe("the crest and the ceiling", () => {
  test("depth, a fired cap or force crests; an empty pool never does, and elapsed time alone decides nothing", async () => {
    const a = clocked();
    expect(await a.seat.tick(9999, true)).toBe(0);
    expect(a.timer.armed()).toEqual([]);
    a.fill(2);
    expect(await a.seat.tick(1e9)).toBe(0);
    a.timer.fire();
    expect(await a.seat.tick(0)).toBe(2);
    a.fill(3);
    expect(await a.seat.tick(0)).toBe(3);
    a.fill(1);
    expect(await a.seat.tick(0, true)).toBe(1);
    expect(a.seat.stats().drained).toBe(6);
    expect(a.timer.armed()).toEqual([]);
  });

  test("the first arrival arms one cap and no later arrival resets it; an emptied pool disarms", () => {
    const a = clocked();
    a.fill(2);
    expect(a.timer.armed()).toEqual([2000]);
    expect(a.timer.set()).toBe(1);
    a.seat.drop(() => true);
    expect(a.timer.armed()).toEqual([]);
  });

  test("a wave that waited out its cap and was refused stays due once the backoff ends", async () => {
    const a = clocked(1);
    a.fill(1);
    a.timer.fire();
    await expect(a.seat.tick(0)).rejects.toThrow("red");
    expect(await a.seat.tick(99)).toBe(0);
    expect(await a.seat.tick(100)).toBe(1);
  });

  test("past maxDepth items spill to the reserve and refill after a drain", async () => {
    const a = clocked();
    a.fill(7);
    expect(a.seat.depth()).toBe(5);
    expect(a.reserve).toEqual([5, 6]);
    expect(await a.seat.tick(0)).toBe(5);
    expect(a.seat.depth()).toBe(2);
    expect(a.reserve).toEqual([]);
  });
});

describe("backoff, where no cause can be observed", () => {
  test("a refused wave requeues, waits, then files", async () => {
    const a = clocked(1);
    a.fill(3);
    await expect(a.seat.tick(0)).rejects.toThrow("red");
    expect(await a.seat.tick(99)).toBe(0);
    expect(await a.seat.tick(100)).toBe(3);
  });

  test("past maxRetries the wave dead-letters", async () => {
    const a = clocked(99);
    a.fill(3);
    for (const at of [0, 100, 300]) await expect(a.seat.tick(at)).rejects.toThrow();
    expect(a.dead).toEqual([0, 1, 2]);
    expect(a.seat.depth()).toBe(0);
  });
});

describe("retry by cause", () => {
  function caused(refuse: (wave: readonly string[]) => readonly string[], maxRetries = 2) {
    const causes = new Map<string, number>();
    const filed: string[][] = [];
    const dead: string[] = [];
    const seat = new AccumulateSeat<string>({
      flush: async (wave) => {
        const refused = refuse(wave);
        filed.push(wave.filter((x) => !refused.includes(x)));
        if (refused.length) throw new FlushRefusal(refused);
        return wave.length;
      },
      retry: { cause: (x) => String(causes.get(x) ?? 0) },
      pace: handPace().pace,
      onDeadLetter: (items) => dead.push(...items),
    }, { ...GATE, depth: 1, maxRetries });
    return { seat, causes, filed, dead };
  }

  test("a refused item rests held while the rest file, and no clock re-arms it", async () => {
    let red = true;
    const h = caused((wave) => (red ? wave.filter((x) => x === "a") : []));
    h.seat.enqueue("a");
    h.seat.enqueue("b");
    await expect(h.seat.tick(0)).rejects.toBeInstanceOf(FlushRefusal);
    expect(h.filed).toEqual([["b"]]);
    expect(h.seat.stats()).toMatchObject({ held: 1, depth: 0, drained: 1 });
    expect(await h.seat.tick(1e9)).toBe(0);
    red = false;
    h.causes.set("a", 1);
    h.seat.enqueue("c");
    expect(await h.seat.tick(1e9 + 1)).toBe(2);
    expect(h.filed.at(-1)).toEqual(["a", "c"]);
  });

  test("release keeps the refusal count, so the item dead-letters past maxRetries; drop empties pool and held", async () => {
    const h = caused((wave) => wave, 1);
    h.seat.enqueue("a");
    await expect(h.seat.tick(0)).rejects.toThrow();
    expect(h.seat.release((x) => x === "a")).toBe(1);
    await expect(h.seat.tick(1)).rejects.toThrow();
    expect(h.dead).toEqual(["a"]);
    h.seat.enqueue("b");
    expect(h.seat.drop((x) => x === "b")).toEqual(["b"]);
    expect(h.seat.stats()).toMatchObject({ depth: 0, held: 0 });
  });
});

describe("the coalesce seat's lanes and breath", () => {
  const yieldPort = async (): Promise<void> => {};

  test("per-key lanes fly keys together; one drain flies them in turn", async () => {
    for (const [lanes, together] of [["per-key", 2], ["one", 1]] as const) {
      const open: Array<() => void> = [];
      const seat = new CoalesceSeat<string>({
        lanes, yieldPort, report: () => {},
        run: () => new Promise<void>((resolve) => open.push(resolve)),
      });
      seat.mark("a");
      seat.mark("b");
      await Promise.resolve();
      await Promise.resolve();
      expect(open).toHaveLength(together);
      while (seat.pending().length) {
        open.shift()?.();
        await new Promise((resolve) => setImmediate(resolve));
      }
      await seat.idle();
      expect(seat.breath().ended).toBe(2);
      expect(seat.nextEnded()).toBeNull();
    }
  });

  test("breath measures the longest span, and settle frees the waiters of a hung run", async () => {
    let at = 0;
    const seat = new CoalesceSeat<string>({
      yieldPort, report: () => {}, now: () => (at += 5),
      run: (key) => (key === "hang" ? new Promise(() => {}) : undefined),
    });
    seat.mark("a");
    await seat.idle();
    expect(seat.breath()).toEqual({ ended: 1, longestMs: 5 });
    seat.mark("hang");
    await Promise.resolve();
    const ended = seat.nextEnded();
    const idle = seat.idle();
    expect(await seat.settle()).toEqual(["hang"]);
    await Promise.all([ended, idle]);
  });
});
