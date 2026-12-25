/** The Nalu core's coalesce seat, serial lane and wave board, driven wholly through injected ports. */
import { describe, expect, test, vi } from "vitest";
import { AccumulateSeat, PONO_FLUSH_GATE } from "../src/nalu/accumulate.js";
import { CoalesceSeat } from "../src/nalu/coalesce.js";
import { serialLane, serialLanes } from "../src/nalu/lane.js";
import { waveBoard, type Wave } from "../src/nalu/wave.js";

const ports = { yieldPort: async () => {}, report: (error: unknown) => { throw error; } };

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

  test("a wait on one key runs it next and ends with it, while the rest still wait", async () => {
    const first = gate(), rest = gate();
    const ran: string[] = [];
    const seat = new CoalesceSeat<string>({ ...ports, run: (key) => { ran.push(key); return key === "a" ? first.held : key === "b" ? rest.held : undefined; } });
    for (const key of ["a", "b", "c", "d"]) seat.mark(key);
    await Promise.resolve();
    const reached = seat.reached("d");
    first.open();
    await reached;
    expect(ran.slice(0, 2)).toEqual(["a", "d"]);
    expect(seat.pending()).toEqual(["b", "c"]);
    await seat.reached("never-marked");
    seat.withdraw("c");
    rest.open();
    await seat.idle();
    expect(ran).toEqual(["a", "d", "b"]);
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

describe("CoalesceSeat, counted lanes: each slot frees on its own completion", () => {
  test("★ one silent fetch among 32 never stalls the other 31; its withdrawal frees the slot ★", async () => {
    const silent = gate();
    const landed: number[] = [];
    let flying = 0, deepest = 0;
    const signals = new Map<number, AbortSignal>();
    const seat = new CoalesceSeat<number>({
      ...ports, lanes: 8,
      run: async (key, signal) => {
        signals.set(key, signal);
        flying++; deepest = Math.max(deepest, flying);
        try { if (key === 0) await silent.held; else await Promise.resolve(); landed.push(key); }
        finally { flying--; }
      },
    });
    for (let i = 0; i < 32; i++) seat.mark(i);
    await vi.waitFor(() => expect(landed).toHaveLength(31));
    expect(landed).not.toContain(0);
    expect(deepest).toBe(8);
    expect(seat.pending()).toEqual([0]);
    let idle = false;
    void seat.idle().then(() => { idle = true; });
    await Promise.resolve();
    expect(idle).toBe(false);                            // the silent run still holds its one slot
    expect(seat.withdraw(0)).toBe(true);
    expect(signals.get(0)!.aborted).toBe(true);
    await seat.idle();
    expect(seat.pending()).toEqual([]);
    expect(seat.leftBehind()).toEqual([0]);              // it ignored its signal: named until it ends
    silent.open();
    await vi.waitFor(() => expect(seat.leftBehind()).toEqual([]));
    expect(seat.stats().drained).toBe(31);               // its late end lands unheard
  });

  test("a seat about to leave sheds the asks that repeat; one plain ask on a key keeps it", async () => {
    const ran: string[] = [];
    const seat = new CoalesceSeat<string>({ yieldPort: async () => {}, report: () => {}, run: (key) => { ran.push(key); } });
    for (const key of ["look", "changed-after", "changed-before"]) { if (key === "changed-before") seat.mark(key); seat.mark(key, { repeats: true }); }
    seat.mark("changed-after");
    expect(seat.shed()).toBe(1);
    await seat.idle();
    expect(ran).toEqual(["changed-after", "changed-before"]);
  });

  test("a due key waits in arrival order and starts as a flight ends; a waiting key withdraws without a run", async () => {
    const opened = [gate(), gate()];
    const started: string[] = [];
    const seat = new CoalesceSeat<string>({
      ...ports, lanes: 2,
      run: async (key) => { started.push(key); if (key === "a") await opened[0]!.held; if (key === "b") await opened[1]!.held; },
    });
    for (const k of ["a", "b", "c", "d"]) seat.mark(k);
    await vi.waitFor(() => expect(started).toEqual(["a", "b"]));
    expect(seat.withdraw("c")).toBe(true);
    opened[1]!.open();
    await vi.waitFor(() => expect(started).toEqual(["a", "b", "d"]));
    opened[0]!.open();
    await seat.idle();
    expect(started).toEqual(["a", "b", "d"]);
    expect(seat.withdraw("z")).toBe(false);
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

describe("no seat arms a timer", () => {
  test("a storm of marks on every start arms no timer, and folds into one run per key", async () => {
    vi.useFakeTimers();
    try {
      const ran: string[] = [];
      for (const start of ["microtask", "host-task"] as const) {
        const seat = new CoalesceSeat<string>({ ...ports, start, run: (key) => { ran.push(`${start}:${key}`); } });
        for (let i = 0; i < 20; i++) seat.mark("a");
        expect(vi.getTimerCount()).toBe(0);
        await seat.idle();
        await seat.flush();
      }
      expect(ran).toEqual(["microtask:a", "host-task:a"]);
    } finally {
      vi.useRealTimers();
    }
  });

  test("flush brings a host-task key due now, inside the barrier's turn", async () => {
    const ran: string[] = [];
    const seat = new CoalesceSeat<string>({ ...ports, yieldPort: () => new Promise<void>(() => {}), start: "host-task", run: (key) => { ran.push(key); } });
    seat.mark("a");
    await seat.flush();
    expect(ran).toEqual(["a"]);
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

describe("serialLanes", () => {
  test("one key keeps its order past a rejection, another never waits, and settled hears the keys it names", async () => {
    const lanes = serialLanes<string>(), first = gate(), order: string[] = [];
    const a = lanes.run("a", async () => { await first.held; order.push("a1"); throw new Error("a1"); });
    const next = lanes.run("a", () => { order.push("a2"); });
    await lanes.run("b", () => { order.push("b1"); });
    await lanes.settled(["b"]);
    expect(order).toEqual(["b1"]);
    first.open();
    await expect(a).rejects.toThrow("a1");
    await lanes.settled();
    await next;
    expect(order).toEqual(["b1", "a1", "a2"]);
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
    await seat.rested();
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
