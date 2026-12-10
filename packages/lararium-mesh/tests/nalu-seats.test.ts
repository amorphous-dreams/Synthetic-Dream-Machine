/** The Nalu core's coalesce seat, serial lane and wave board, driven wholly through injected ports. */
import { describe, expect, test, vi } from "vitest";
import { AccumulateSeat, PONO_FLUSH_GATE } from "../src/nalu/accumulate.js";
import { CoalesceSeat, type Pacing } from "../src/nalu/coalesce.js";
import { serialLane } from "../src/nalu/lane.js";
import { waveBoard, type Wave } from "../src/nalu/wave.js";

const ports = { yieldPort: async () => {}, report: (error: unknown) => { throw error; } };

function fakePace() {
  let now = 0;
  let next = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  return {
    pace: {
      set: (fn: () => void, ms: number) => { timers.set(++next, { at: now + ms, fn }); return next; },
      clear: (handle: unknown) => { timers.delete(handle as number); },
    },
    advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].fn();
      }
      now = end;
    },
    armed: () => timers.size,
  };
}

const gate = () => {
  let open!: () => void;
  const held = new Promise<void>((resolve) => { open = resolve; });
  return { held, open };
};

describe("CoalesceSeat, level-triggered", () => {
  test("marks in one turn fold into one run per key, started after the turn", async () => {
    const ran: string[] = [];
    const seat = new CoalesceSeat<string>({ ...ports, run: (key) => { ran.push(key); } });
    seat.mark("a"); seat.mark("a"); seat.mark("b");
    expect(ran).toEqual([]);
    await seat.idle();
    expect(ran).toEqual(["a", "b"]);
    expect(seat.stats()).toEqual({ depth: 0, drained: 2, dropped: 1 });
  });

  test("marks during a run owe exactly one more", async () => {
    const first = gate();
    let runs = 0;
    const seat = new CoalesceSeat<string>({ ...ports, run: () => (++runs === 1 ? first.held : undefined) });
    seat.mark("a");
    await Promise.resolve();
    seat.mark("a"); seat.mark("a"); seat.mark("a");
    first.open();
    await seat.idle();
    expect(runs).toBe(2);
  });

  test("a throwing run is reported with its key and the drain goes on", async () => {
    const faults: unknown[] = [];
    const ran: string[] = [];
    const seat = new CoalesceSeat<string>({
      yieldPort: ports.yieldPort,
      report: (_error, at) => faults.push(at),
      run: (key) => { if (key === "a") throw new Error("no"); ran.push(key); },
    });
    seat.mark("a"); seat.mark("b");
    await seat.idle();
    expect(faults).toEqual(["a"]);
    expect(ran).toEqual(["b"]);
  });

  test("settle drops what waits, aborts the signal and names a run left behind", async () => {
    const never = gate();
    let aborted = false;
    const ran: string[] = [];
    const seat = new CoalesceSeat<string>({
      ...ports,
      run: (key, signal) => { ran.push(key); signal.addEventListener("abort", () => { aborted = true; }); return never.held; },
    });
    seat.mark("a"); seat.mark("b");
    await Promise.resolve();
    expect(await seat.settle()).toEqual(["a"]);
    seat.mark("c");
    expect({ ran, aborted }).toEqual({ ran: ["a"], aborted: true });
  });
});

describe("CoalesceSeat, started after one host yield", () => {
  test("RED: marks across microtasks fold into one run that starts when the host comes back, and no timer arms", async () => {
    const timeouts = vi.spyOn(globalThis, "setTimeout");
    let back: () => void = () => {};
    const host = new Promise<void>((res) => { back = res; });
    const ran: string[] = [];
    const seat = new CoalesceSeat<string>({ yieldPort: () => host, report: () => {}, start: "host-task", run: (key) => { ran.push(key); } });
    seat.mark("a");
    await Promise.resolve(); await Promise.resolve();
    seat.mark("a"); seat.mark("b");
    await Promise.resolve(); await Promise.resolve();
    expect(ran, "a microtask starts nothing").toEqual([]);
    expect(seat.stats().dropped).toBe(1);
    back();
    await host; await Promise.resolve(); await Promise.resolve();
    await seat.idle();
    expect(ran).toEqual(["a", "b"]);
    expect(timeouts).not.toHaveBeenCalled();
    timeouts.mockRestore();
  });

  test("flush runs an armed key inside the caller's turn; a mark during a run owes exactly one more; settle before the host returns runs nothing", async () => {
    const never = new Promise<void>(() => {});
    const ran: string[] = [];
    const barrier = new CoalesceSeat<string>({ yieldPort: () => never, report: () => {}, start: "host-task", lanes: "per-key", run: (key) => { ran.push(key); } });
    barrier.mark("a"); barrier.mark("b");
    void barrier.flush();
    expect(ran, "the barrier never waits on the host").toEqual(["a", "b"]);

    const hold = gate();
    let runs = 0;
    const seat = new CoalesceSeat<string>({ ...ports, start: "host-task", run: () => { runs++; return runs === 1 ? hold.held : undefined; } });
    seat.mark("a");
    void seat.flush();
    expect(runs).toBe(1);
    seat.mark("a"); seat.mark("a");
    hold.open();
    await seat.idle();
    await seat.flush();
    expect(runs).toBe(2);

    const late = new CoalesceSeat<string>({ ...ports, start: "host-task", lanes: "per-key", run: () => { runs++; } });
    late.mark("z");
    expect(await late.settle()).toEqual([]);
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
    expect(runs).toBe(2);
  });
});

describe("CoalesceSeat, paced", () => {
  const paced = (pacing: Omit<Pacing, "pace">) => {
    const timer = fakePace();
    const ran: string[] = [];
    const seat = new CoalesceSeat<string>({ ...ports, pacing: { pace: timer.pace, ...pacing }, run: (key) => { ran.push(key); } });
    return { timer, ran, seat };
  };

  test("a window runs from the first mark and fires inside the timer's turn", () => {
    const { timer, ran, seat } = paced({ windowMs: 50 });
    seat.mark("a");
    timer.advance(40);
    seat.mark("a");
    timer.advance(10);
    expect(ran).toEqual(["a"]);
  });

  test("quiet fires early; an unbroken storm still fires at the window", () => {
    const { timer, ran, seat } = paced({ windowMs: 100, quietMs: 20 });
    seat.mark("a");
    timer.advance(20);
    expect(ran).toEqual(["a"]);
    for (let i = 0; i < 10; i++) { seat.mark("b"); timer.advance(10); }
    expect(ran).toEqual(["a", "b"]);
    expect(timer.armed()).toBe(0);
  });

  test("flush brings armed keys due now", async () => {
    const { timer, ran, seat } = paced({ windowMs: 1000 });
    seat.mark("a");
    await seat.flush();
    expect(ran).toEqual(["a"]);
    expect(timer.armed()).toBe(0);
  });
});

describe("serialLane", () => {
  test("keeps call order and outlives a rejection", async () => {
    const lane = serialLane();
    const first = gate();
    const order: number[] = [];
    const a = lane(async () => { await first.held; order.push(1); });
    const b = lane(() => { throw new Error("b"); });
    const c = lane(() => { order.push(3); return 3; });
    first.open();
    await a;
    await expect(b).rejects.toThrow("b");
    expect(await c).toBe(3);
    expect(order).toEqual([1, 3]);
  });
});

describe("a seat's wave tap", () => {
  test("publishes at admission, so a hung first run shows its depth", async () => {
    const depths: Record<string, () => Wave> = {};
    const port = { moved: (road: string, read: () => Wave) => { depths[road] = read; } };
    const hung = () => new Promise<never>(() => {});
    const keyed = new CoalesceSeat<string>({ ...ports, run: hung, wave: { road: "c", port } });
    keyed.mark("a");
    expect(depths["c"]?.().depth).toBe(1);
    const pooled = new AccumulateSeat<number>({
      flush: hung, retry: { cause: () => "same" }, yieldPort: async () => {}, report: () => {}, wave: { road: "g", port },
    });
    pooled.enqueue(1);
    expect(depths["g"]?.().depth).toBe(1);
    await Promise.resolve();
    await Promise.resolve();
    pooled.enqueue(2);
    expect(depths["g"]?.().depth).toBe(2);
  });

  test("publishes a coalesce seat's counts at admission and after each run", async () => {
    const read: Wave[] = [];
    const seat = new CoalesceSeat<string>({
      ...ports,
      run: () => {},
      wave: { road: "r", port: { moved: (_road, now) => { read.push(now()); } } },
    });
    seat.mark("a");
    seat.mark("a");
    await seat.idle();
    expect(read).toEqual([
      { road: "r", family: "coalesce", depth: 1, reserve: 0, drops: 0, drained: 0 },
      { road: "r", family: "coalesce", depth: 0, reserve: 0, drops: 1, drained: 1 },
    ]);
  });

  test("publishes an accumulate seat's held items and spills", async () => {
    let now: (() => Wave) | undefined;
    const seat = new AccumulateSeat<number>(
      {
        flush: async () => { throw new Error("no"); },
        retry: { cause: () => "same" },
        yieldPort: async () => {},
        report: () => {},
        wave: { road: "g", port: { moved: (_road, read) => { now = read; } } },
      },
      { ...PONO_FLUSH_GATE, maxDepth: 1 },
    );
    seat.enqueue(1);
    seat.enqueue(2);
    expect(now!()).toMatchObject({ family: "accumulate", depth: 1, drops: 1 });
    await seat.drained();
    expect(now!()).toMatchObject({ depth: 0, reserve: 1, drops: 1 });
  });
});

describe("waveBoard", () => {
  test("writes the newest state once, and an unchanged state writes nothing", async () => {
    const written: Wave[] = [];
    const board = waveBoard({ ...ports, sink: (wave) => written.push(wave) });
    let depth = 0;
    const read = (): Wave => ({ road: "disk", family: "coalesce", depth, reserve: 0, drops: 0, drained: 0 });
    depth = 1; board.moved("disk", read);
    depth = 2; board.moved("disk", read);
    await board.idle();
    board.moved("disk", read);
    await board.idle();
    expect(written.map((w) => w.depth)).toEqual([2]);
  });
});
