/**
 * capture-nalu — the hardened collect-then-flush mechanism: the gate (depth OR max-wait),
 * the ceiling + spill-to-reserve, exponential backoff, retry-cap → dead-letter, and the
 * RRP<-reserve refill. Grounded by the four-domain survey (capture keel #nalu-flush-hardening).
 */

import { describe, expect, test } from "vitest";

import { CaptureNalu, FlushRefusal } from "../src/index.js";
import type { CaptureRecord, CaptureSinks, FlushGate } from "../src/index.js";

const GATE: FlushGate = {
  depth: 3,
  maxWaitMs: 2000,
  maxDepth: 5,
  maxRetries: 2,
  backoffBaseMs: 100,
  backoffMaxMs: 1000,
};

const rec = (i: number): CaptureRecord => ({ content: `r${i}`, source_file: `nalu://x/${i}` });

function harness(opts: { failTimes?: number; gate?: FlushGate; now?: number } = {}) {
  let runCalls = 0;
  const drained: CaptureRecord[][] = [];
  const overflow: CaptureRecord[] = [];
  const deadLettered: CaptureRecord[] = [];
  const reserve: CaptureRecord[] = [];
  const sinks: CaptureSinks = {
    flush: async (batch) => {
      runCalls++;
      if (opts.failTimes && runCalls <= opts.failTimes) throw new Error("flush failed");
      drained.push([...batch]);
      return batch.length;
    },
    onOverflow: (recs) => {
      overflow.push(...recs);
      reserve.push(...recs);
    },
    onDeadLetter: (recs) => deadLettered.push(...recs),
    refill: (room) => reserve.splice(0, room), // mutate in place — keep the array ref live
    rng: () => 1, // deterministic full backoff
  };
  const nalu = new CaptureNalu(sinks, opts.gate ?? GATE, opts.now ?? 0);
  return {
    nalu,
    drained,
    overflow,
    deadLettered,
    get reserve() {
      return reserve;
    },
  };
}

describe("the gate — flush when depth OR max-wait crests", () => {
  test("below depth and within max-wait → no flush", async () => {
    const { nalu, drained } = harness();
    nalu.enqueue(rec(1));
    nalu.enqueue(rec(2));
    expect(await nalu.tick(1000)).toBe(0);
    expect(drained).toEqual([]);
  });

  test("depth crest flushes; a shallow queue crests on max-wait; empty never crests", async () => {
    const a = harness();
    for (let i = 0; i < 3; i++) a.nalu.enqueue(rec(i));
    expect(await a.nalu.tick(50)).toBe(3);
    expect(a.nalu.depth()).toBe(0);

    const b = harness();
    b.nalu.enqueue(rec(1));
    expect(await b.nalu.tick(1999)).toBe(0);
    expect(await b.nalu.tick(2000)).toBe(1);

    const c = harness();
    expect(await c.nalu.tick(9999)).toBe(0);
  });
});

describe("the ceiling — bounded hot pool + spill-to-reserve (4-domain)", () => {
  test("enqueue past maxDepth spills the overflow, never grows the pool", () => {
    const { nalu, overflow } = harness();
    for (let i = 0; i < 7; i++) nalu.enqueue(rec(i)); // maxDepth 5
    expect(nalu.depth()).toBe(5);
    expect(overflow).toHaveLength(2);
    expect(nalu.stats().spilled).toBe(0); // routed to onOverflow, not dropped
  });
});

describe("failure — backoff, FIFO re-queue, retry-cap → dead-letter", () => {
  test("a transient failure re-queues with backoff, then recovers", async () => {
    const { nalu, drained } = harness({ failTimes: 1 });
    for (let i = 0; i < 3; i++) nalu.enqueue(rec(i));
    await expect(nalu.tick(0)).rejects.toThrow("flush failed");
    expect(nalu.depth()).toBe(3); // re-queued, nothing lost
    expect(await nalu.tick(50)).toBe(0); // in backoff (until 100)
    expect(await nalu.tick(100)).toBe(3); // backoff elapsed → recovers
    expect(drained).toHaveLength(1);
  });

  test("a batch failing past maxRetries is dead-lettered (durable), unblocking the writer", async () => {
    const { nalu, deadLettered } = harness({ failTimes: 99 });
    for (let i = 0; i < 3; i++) nalu.enqueue(rec(i));
    await expect(nalu.tick(0)).rejects.toThrow(); // failures 1
    await expect(nalu.tick(100)).rejects.toThrow(); // failures 2
    await expect(nalu.tick(300)).rejects.toThrow(); // failures 3 > maxRetries 2 → dead-letter
    expect(deadLettered).toHaveLength(3);
    expect(nalu.depth()).toBe(0); // poison batch out of the hot path
  });
});

describe("two-tier RRP <- reserve refill", () => {
  test("after a drain, the hot pool refills from the reserve", async () => {
    const { nalu, reserve } = harness();
    for (let i = 0; i < 6; i++) nalu.enqueue(rec(i)); // 5 in pool, 1 spilled to reserve
    expect(reserve).toHaveLength(1);
    expect(await nalu.tick(50)).toBe(5); // drain the 5
    expect(nalu.depth()).toBe(1); // the reserved record refilled the pool
    expect(reserve).toHaveLength(0);
  });
});

describe("setGate — the servo's efferent step (the breathing threshold)", () => {
  test("a lowered depth makes a sub-threshold pool crest on the next tick", async () => {
    const { nalu, drained } = harness(); // GATE.depth = 3
    nalu.enqueue(rec(1));
    nalu.enqueue(rec(2));
    expect(await nalu.tick(50)).toBe(0); // 2 < depth 3, within max-wait → no flush
    nalu.setGate({ ...GATE, depth: 2 }); // the servo lowers the threshold
    expect(await nalu.tick(60)).toBe(2); // 2 >= depth 2 → crests now
    expect(drained[0]).toHaveLength(2);
  });
});

/** The git instance's shape: a head keyed by its branch, retried when the branch's ref moves. */
interface Head { readonly branch: string }

function refHarness(opts: { refuse: (batch: readonly Head[]) => readonly Head[] | "all" | null; maxRetries?: number }) {
  const refs = new Map<string, string>();
  const filed: Head[][] = [];
  const bounced: Head[] = [];
  const nalu = new CaptureNalu<Head>(
    {
      flush: async (batch) => {
        const refused = opts.refuse(batch);
        if (refused === "all") throw new Error("red wave");
        if (refused && refused.length) {
          filed.push(batch.filter((h) => !refused.includes(h)));
          throw new FlushRefusal(refused);
        }
        filed.push([...batch]);
        return batch.length;
      },
      onDeadLetter: (heads) => bounced.push(...heads),
      retryKey: (head) => refs.get(head.branch) ?? "",
    },
    { ...GATE, depth: 1, maxDepth: 8, maxRetries: opts.maxRetries ?? 2 },
  );
  return { nalu, refs, filed, bounced };
}

describe("retryKey — the causal retry (the Drain law: a refusal never re-arms itself)", () => {
  test("a refused head rests held, new heads flow past it, and its ref moving re-admits it ahead", async () => {
    const a = { branch: "a" }, b = { branch: "b" };
    let red = true;
    const h = refHarness({ refuse: (batch) => (red && batch.includes(a) ? "all" : null) });
    h.refs.set("a", "a1");
    h.nalu.enqueue(a);
    await expect(h.nalu.tick(0)).rejects.toThrow("red wave");
    expect(h.nalu.stats().held).toBe(1);
    expect(h.nalu.depth()).toBe(0);
    // no clock re-arms it: ticks far past any backoff find nothing to flush
    expect(await h.nalu.tick(1e9)).toBe(0);
    // a new head flows past the held one
    h.nalu.enqueue(b);
    expect(await h.nalu.tick(1e9 + 1)).toBe(1);
    expect(h.filed).toEqual([[b]]);
    // the owner pushes a fix: the ref moves and the held head rides the next wave
    red = false;
    h.refs.set("a", "a2");
    expect(await h.nalu.tick(1e9 + 2)).toBe(1);
    expect(h.filed).toEqual([[b], [a]]);
    expect(h.nalu.stats().held).toBe(0);
  });

  test("refusals count per item; past maxRetries the head dead-letters (a bounce)", async () => {
    const a = { branch: "a" };
    const h = refHarness({ refuse: () => "all", maxRetries: 1 });
    h.refs.set("a", "a1");
    h.nalu.enqueue(a);
    await expect(h.nalu.tick(0)).rejects.toThrow();
    h.refs.set("a", "a2");
    await expect(h.nalu.tick(1)).rejects.toThrow();
    expect(h.bounced).toEqual([a]);
    expect(h.nalu.stats().held).toBe(0);
    expect(h.nalu.depth()).toBe(0);
  });

  test("a FlushRefusal settles the rest as filed and holds only the refused heads", async () => {
    const a = { branch: "a" }, b = { branch: "b" }, c = { branch: "c" };
    const h = refHarness({ refuse: (batch) => (batch.includes(b) ? [b] : null) });
    for (const x of [a, b, c]) { h.refs.set(x.branch, "1"); h.nalu.enqueue(x); }
    await expect(h.nalu.tick(0)).rejects.toBeInstanceOf(FlushRefusal);
    expect(h.filed).toEqual([[a, c]]);
    expect(h.nalu.stats().held).toBe(1);
    expect(h.nalu.depth()).toBe(0);
  });
});

describe("FlushRefusal on the clock path (no retryKey)", () => {
  test("only the refused records re-queue with backoff; the rest count as filed", async () => {
    const drained: CaptureRecord[][] = [];
    let first = true;
    const nalu = new CaptureNalu({
      flush: async (batch) => {
        if (first) { first = false; drained.push(batch.slice(1)); throw new FlushRefusal([batch[0]!]); }
        drained.push([...batch]);
        return batch.length;
      },
      rng: () => 1,
    }, GATE);
    for (let i = 0; i < 3; i++) nalu.enqueue(rec(i));
    await expect(nalu.tick(0)).rejects.toBeInstanceOf(FlushRefusal);
    expect(nalu.depth()).toBe(1);
    expect(await nalu.tick(50)).toBe(0); // in backoff (until 100)
    expect(await nalu.tick(2100)).toBe(1); // max-wait since the partial settle (at 0) crests the lone record
    expect(drained).toEqual([[rec(1), rec(2)], [rec(0)]]);
  });
});

describe("release and drop — the peers' hands on held and queued items", () => {
  test("release re-admits a held item ahead with its count kept; drop removes it from pool and held alike", async () => {
    const a = { branch: "a" }, b = { branch: "b" };
    const h = refHarness({ refuse: () => "all", maxRetries: 1 });
    h.refs.set("a", "1"); h.refs.set("b", "1");
    h.nalu.enqueue(a);
    await expect(h.nalu.tick(0)).rejects.toThrow();
    expect(h.nalu.release((x) => x.branch === "a")).toBe(1);
    expect(h.nalu.depth()).toBe(1);
    await expect(h.nalu.tick(1)).rejects.toThrow(); // the second refusal passes maxRetries: the count rode the release
    expect(h.bounced).toEqual([a]);
    h.nalu.enqueue(b);
    expect(h.nalu.drop((x) => x.branch === "b")).toEqual([b]);
    expect(h.nalu.depth()).toBe(0);
    expect(h.nalu.release(() => true)).toBe(0);
  });

  test("force crests a shallow pool before depth or max-wait", async () => {
    const { nalu, drained } = harness();
    nalu.enqueue(rec(1));
    expect(await nalu.tick(1)).toBe(0);
    expect(await nalu.tick(2, true)).toBe(1);
    expect(drained).toHaveLength(1);
  });
});
