/** The accumulate seat's laws: the drain that follows arrival, the ceiling and reserve, the held refusal, and the peers' hands. */

import { describe, expect, test } from "vitest";

import { AccumulateSeat, CoalesceSeat, FlushRefusal, type FlushGate } from "../src/nalu/index.js";

const GATE: FlushGate = { maxDepth: 5, maxRetries: 2 };

/** A host yield the test hands back by hand: each drain waits here before it takes the pool. */
function handYield() {
  const owed: Array<() => void> = [];
  const yieldPort = (): Promise<void> => new Promise((resolve) => owed.push(resolve));
  const give = async (): Promise<void> => {
    while (owed.length) owed.shift()!();
    for (let i = 0; i < 8; i++) await Promise.resolve();
  };
  return { yieldPort, give, owed: () => owed.length };
}

const microYield = async (): Promise<void> => {};

function seated(opts: { refuse?: (wave: readonly number[]) => boolean; pick?: (waiting: readonly number[]) => readonly number[]; gate?: FlushGate; yieldPort?: () => Promise<void> } = {}) {
  const drained: number[][] = [];
  const dead: number[] = [];
  const reserve: number[] = [];
  const reports: unknown[] = [];
  const seat = new AccumulateSeat<number>({
    flush: async (wave) => {
      if (opts.refuse?.(wave)) throw new Error("red");
      drained.push([...wave]);
      return wave.length;
    },
    yieldPort: opts.yieldPort ?? microYield,
    report: (error) => reports.push(error),
    onOverflow: (items) => reserve.push(...items),
    onDeadLetter: (items) => dead.push(...items),
    refill: (room) => reserve.splice(0, room),
    ...(opts.pick ? { pick: opts.pick } : {}),
  }, opts.gate ?? GATE);
  const fill = (n: number, from = 0): void => { for (let i = from; i < from + n; i++) seat.enqueue(i); };
  return { seat, drained, dead, reserve, reports, fill };
}

describe("the drain follows arrival", () => {
  test("one low-volume item lands with no tick, no depth crest and no clock", async () => {
    const a = seated();
    a.seat.enqueue(7);
    await a.seat.rested();
    expect(a.drained).toEqual([[7]]);
    expect(a.seat.stats()).toMatchObject({ depth: 0, drained: 1 });
  });

  test("arrivals inside one host task fold into one wave; arrivals during a flight ride the next wave after it lands", async () => {
    const host = handYield();
    let open: (() => void) | null = null;
    const waves: number[][] = [];
    const seat = new AccumulateSeat<number>({
      flush: (wave) => { waves.push([...wave]); return new Promise<number>((resolve) => { open = () => resolve(wave.length); }); },
      yieldPort: host.yieldPort,
      report: () => {},
    }, { maxDepth: 10, maxRetries: 0 });
    seat.enqueue(1);
    seat.enqueue(2);
    expect(waves).toEqual([]);
    await host.give();
    expect(waves).toEqual([[1, 2]]);
    seat.enqueue(3);
    seat.enqueue(4);
    await host.give();
    expect(waves).toEqual([[1, 2]]);
    open!();
    await host.give();
    await host.give();
    expect(waves).toEqual([[1, 2], [3, 4]]);
    open!();
    await seat.rested();
    expect(seat.stats().drained).toBe(4);
  });

  test("everyone waiting rides; past maxDepth items spill to the reserve and refill after a landing", async () => {
    const a = seated();
    a.fill(7);
    expect(a.seat.depth()).toBe(5);
    expect(a.reserve).toEqual([5, 6]);
    await a.seat.rested();
    expect(a.drained).toEqual([[0, 1, 2, 3, 4], [5, 6]]);
    expect(a.reserve).toEqual([]);
  });

  test("close admits the pool to no further wave; drained answers at once", async () => {
    const host = handYield();
    const a = seated({ yieldPort: host.yieldPort });
    a.fill(2);
    a.seat.close();
    await host.give();
    await a.seat.rested();
    expect(a.drained).toEqual([]);
    expect(a.seat.depth()).toBe(2);
  });
});

const WIDE: FlushGate = { maxDepth: 100, maxRetries: 9 };

describe("the reach tunes itself", () => {
  test("a wave refused whole halves the next; a wave landing at the reach doubles it; order holds and no clock speaks", async () => {
    const carries = 4;
    const a = seated({ gate: WIDE, refuse: (wave) => wave.length > carries });
    a.fill(8);
    await a.seat.rested();
    expect(a.seat.stats()).toMatchObject({ held: 8, reach: 4 });
    a.seat.retry();
    await a.seat.rested();
    expect(a.drained).toEqual([[0, 1, 2, 3], [4, 5, 6, 7]]);
    expect(a.seat.stats()).toMatchObject({ held: 0, reach: 8 });
  });

  test("a refusal naming its culprits teaches nothing about weight, and a lone refused item keeps the reach at one", async () => {
    let named = true;
    const seat = new AccumulateSeat<number>({
      flush: async (wave) => { if (named) throw new FlushRefusal([wave[0]!]); throw new Error("down"); },
      yieldPort: microYield, report: () => {},
    }, WIDE);
    seat.enqueue(1); seat.enqueue(2);
    await seat.rested();
    expect(seat.stats()).toMatchObject({ held: 1, reach: null });
    named = false;
    seat.enqueue(3);
    await seat.rested();
    expect(seat.stats()).toMatchObject({ held: 2, reach: 1 });
  });
});

describe("the owner's pick", () => {
  test("whoever it leaves out waits in place, and an arrival in flight stands before the very next pick", async () => {
    const host = handYield();
    const asked: number[][] = [];
    const a = seated({ gate: WIDE, yieldPort: host.yieldPort, pick: (waiting) => { asked.push([...waiting]); return waiting.filter((n) => n % 2 === waiting[0]! % 2); } });
    a.fill(5);
    const landed = host.give();
    await landed;
    a.seat.enqueue(7);
    await host.give();
    await a.seat.rested();
    expect(asked).toEqual([[0, 1, 2, 3, 4], [1, 3, 7]]);
    expect(a.drained).toEqual([[0, 2, 4], [1, 3, 7]]);
  });

  test("an empty pick and a throwing pick each send the first item alone; the throw reaches the report port", async () => {
    const empty = seated({ gate: WIDE, pick: () => [] });
    empty.fill(2);
    await empty.seat.rested();
    expect(empty.drained).toEqual([[0], [1]]);
    const broken = seated({ gate: WIDE, pick: () => { throw new Error("pick"); } });
    broken.fill(2);
    await broken.seat.rested();
    expect(broken.drained).toEqual([[0], [1]]);
    expect(broken.reports).toHaveLength(2);
  });

  test("restored items ride ahead of everyone waiting, with no refusal counted", async () => {
    const waves: number[][] = [];
    let once = true;
    const seat: AccumulateSeat<number> = new AccumulateSeat<number>({
      flush: async (wave) => { waves.push([...wave]); if (once) { once = false; seat.enqueue(9); seat.restore(wave); } return wave.length; },
      yieldPort: microYield, report: () => {},
    }, { maxDepth: 10, maxRetries: 0 });
    seat.enqueue(1); seat.enqueue(2);
    await seat.rested();
    expect(waves).toEqual([[1, 2], [1, 2, 9]]);
  });
});

describe("a refusal holds on its cause", () => {
  function caused(refuse: (wave: readonly string[]) => readonly string[], maxRetries = 2) {
    const causes = new Map<string, number>();
    const filed: string[][] = [];
    const dead: string[] = [];
    let flushes = 0;
    const seat = new AccumulateSeat<string>({
      flush: async (wave) => {
        flushes++;
        const refused = refuse(wave);
        filed.push(wave.filter((x) => !refused.includes(x)));
        if (refused.length) throw new FlushRefusal(refused);
        return wave.length;
      },
      retry: { cause: (x) => String(causes.get(x) ?? 0) },
      yieldPort: microYield,
      report: () => {},
      onDeadLetter: (items) => dead.push(...items),
    }, { ...GATE, maxRetries });
    return { seat, causes, filed, dead, flushes: () => flushes };
  }

  test("a refused item rests held while the rest file; no host turn retries it until its cause reads different", async () => {
    let red = true;
    const h = caused((wave) => (red ? wave.filter((x) => x === "a") : []));
    h.seat.enqueue("a");
    h.seat.enqueue("b");
    await h.seat.rested();
    expect(h.filed).toEqual([["b"]]);
    expect(h.seat.stats()).toMatchObject({ held: 1, depth: 0, drained: 1 });
    const before = h.flushes();
    h.seat.wake();
    await h.seat.rested();
    expect(h.flushes()).toBe(before);
    red = false;
    h.causes.set("a", 1);
    h.seat.wake();
    await h.seat.rested();
    expect(h.filed.at(-1)).toEqual(["a"]);
    expect(h.seat.stats()).toMatchObject({ held: 0, drained: 2 });
  });

  test("release keeps the refusal count, so the item dead-letters past maxRetries; drop empties pool and held", async () => {
    const h = caused((wave) => wave, 1);
    h.seat.enqueue("a");
    await h.seat.rested();
    expect(h.seat.release((x) => x === "a")).toBe(1);
    await h.seat.rested();
    expect(h.dead).toEqual(["a"]);
    h.seat.close();
    h.seat.enqueue("b");
    expect(h.seat.drop((x) => x === "b")).toEqual(["b"]);
    expect(h.seat.stats()).toMatchObject({ depth: 0, held: 0 });
  });

  test("with no cause to read, a refused wave rests held until the person's retry, and the fault reaches the report port", async () => {
    let red = true;
    const a = seated({ refuse: () => red });
    a.fill(2);
    await a.seat.rested();
    expect(a.seat.stats()).toMatchObject({ held: 2, depth: 0, drained: 0 });
    expect(a.reports).toHaveLength(1);
    red = false;
    expect(a.seat.retry()).toBe(2);
    await a.seat.rested();
    expect(a.drained, "a pair refused whole rides again by halves").toEqual([[0], [1]]);
    expect(a.seat.stats()).toMatchObject({ held: 0, drained: 2 });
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

describe("every accepted ask stays accounted", () => {
  const bare = (refuse: (wave: readonly number[]) => boolean = () => false) => {
    const filed: number[] = [];
    const seat = new AccumulateSeat<number>({
      flush: async (wave) => { if (refuse(wave)) throw new Error("red"); filed.push(...wave); return wave.length; },
      yieldPort: microYield,
      report: () => {},
    }, GATE);
    return { seat, filed };
  };

  test("★ overflow with no durable reserve keeps every payload in the seat's named sink ★", async () => {
    const { seat, filed } = bare();
    for (let i = 0; i < 8; i++) seat.enqueue(i);       // maxDepth 5: three overflow
    await seat.drained();
    expect(filed).toEqual([0, 1, 2, 3, 4]);
    expect(seat.kept()).toEqual({ overflow: [5, 6, 7], deadLetter: [] });
    expect(seat.stats().spilled).toBe(3);
    expect([...filed, ...seat.kept().overflow].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  test("dead letters with no durable quarantine keep their payload", async () => {
    const { seat } = bare(() => true);
    seat.enqueue(9);
    for (let i = 0; i <= GATE.maxRetries; i++) { await seat.rested(); seat.retry(); }
    await seat.drained();
    expect(seat.kept().deadLetter).toEqual([9]);
  });

  test("★ drained waits on HELD; rested does not; durable waits on the kept sink too ★", async () => {
    let red = true;
    const { seat, filed } = bare(() => red);
    seat.enqueue(1);
    await seat.rested();
    expect(seat.stats().held).toBe(1);
    let drained = false, durable = false;
    void seat.drained().then(() => { drained = true; });
    void seat.durable().then(() => { durable = true; });
    for (let i = 0; i < 8; i++) await Promise.resolve();
    expect(drained).toBe(false);                      // a held ask still stands in hand
    red = false;
    seat.retry();
    await seat.drained();
    expect(filed).toEqual([1]);
    for (let i = 0; i < 8; i++) await Promise.resolve();
    expect(durable).toBe(true);

    for (let i = 0; i < 6; i++) seat.enqueue(10 + i);  // one overflows into the kept sink
    await seat.drained();
    let durableAgain = false;
    void seat.durable().then(() => { durableAgain = true; });
    for (let i = 0; i < 8; i++) await Promise.resolve();
    expect(durableAgain).toBe(false);                 // the kept payload has reached no durable sink yet
    expect(seat.takeKept().overflow).toEqual([15]);
    for (let i = 0; i < 8; i++) await Promise.resolve();
    expect(durableAgain).toBe(true);
  });

  test("a dropped held item frees drained", async () => {
    const { seat } = bare(() => true);
    seat.enqueue(4);
    await seat.rested();
    const quiet = seat.drained();
    expect(seat.drop((n) => n === 4)).toEqual([4]);
    await quiet;
  });
});
