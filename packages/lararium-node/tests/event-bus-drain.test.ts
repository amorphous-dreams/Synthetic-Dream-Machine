/**
 * event-bus-drain — the event bus drains its ingress rings when an event arrives, never on a clock pulse.
 *
 * A twenty-hertz interval once drained the rings and emitted `tick.loop`. Now an arrival on a ring (or a `nextTick` ask)
 * owes ONE drain on the host's next task: rings drain in priority order, arrivals during a drain owe the next one, and a
 * quiet bus arms nothing.
 */
import { describe, expect, test, vi } from "vitest";
import { DEFAULT_RINGS, LarEventBusImpl } from "../src/lar-event-bus-impl.js";

const hostTask = (): Promise<void> => new Promise((res) => setImmediate(res));

describe("LarEventBusImpl — arrivals schedule ordered drains", () => {
  test("RED: a started bus arms no interval, and a quiet bus drains nothing and emits no pulse", async () => {
    const intervals = vi.spyOn(globalThis, "setInterval");
    const bus = new LarEventBusImpl();
    for (const ring of DEFAULT_RINGS) bus.registerRing(ring);
    const pulses: unknown[] = [];
    bus.subscribe("tick.loop", (e) => pulses.push(e));
    bus.start();
    for (let i = 0; i < 5; i++) await hostTask();
    expect(intervals).not.toHaveBeenCalled();
    intervals.mockRestore();
    expect(pulses).toEqual([]);
    bus.stop();
  });

  test("RED: arrivals in one host task drain together on the next, rings in priority order, each ring in arrival order", async () => {
    const bus = new LarEventBusImpl();
    for (const ring of DEFAULT_RINGS) bus.registerRing(ring);
    const heard: string[] = [];
    bus.subscribe<string>("e", (w) => heard.push(w));
    bus.start();
    bus.enqueueToRing("tool-ring", "e", "tool-1");
    bus.enqueueToRing("vm-ring", "e", "vm-1");
    bus.enqueueToRing("session-ring", "e", "session-1");
    bus.enqueueToRing("vm-ring", "e", "vm-2");
    expect(heard, "an arrival never dispatches inside its own enqueue").toEqual([]);
    await hostTask();
    expect(heard).toEqual(["session-1", "vm-1", "vm-2", "tool-1"]);
    bus.stop();
  });

  test("an arrival during a drain owes the next drain; nextTick resolves after one drain", async () => {
    const bus = new LarEventBusImpl();
    for (const ring of DEFAULT_RINGS) bus.registerRing(ring);
    const heard: string[] = [];
    bus.subscribe<string>("e", (w) => { heard.push(w); if (w === "first") bus.enqueueToRing("session-ring", "e", "raised-mid-drain"); });
    bus.start();
    bus.enqueueToRing("vm-ring", "e", "first");
    let ticked = false;
    void bus.nextTick().then(() => { ticked = true; });
    await hostTask();
    expect(heard).toEqual(["first"]);
    await Promise.resolve();
    expect(ticked).toBe(true);
    await hostTask();
    expect(heard).toEqual(["first", "raised-mid-drain"]);
    bus.stop();
  });

  test("a full ring sheds its oldest; arrivals before start wait for it; stop drains nothing more", async () => {
    const bus = new LarEventBusImpl();
    bus.registerRing({ name: "small", priority: 1, depth: 2 });
    const heard: string[] = [];
    bus.subscribe<string>("e", (w) => heard.push(w));
    bus.enqueueToRing("small", "e", "a");
    bus.enqueueToRing("small", "e", "b");
    bus.enqueueToRing("small", "e", "c");
    await hostTask();
    expect(heard, "no drain runs before start").toEqual([]);
    bus.start();
    await hostTask();
    expect(heard).toEqual(["b", "c"]);
    bus.stop();
    bus.enqueueToRing("small", "e", "late");
    await hostTask();
    expect(heard).toEqual(["b", "c"]);
  });
});
