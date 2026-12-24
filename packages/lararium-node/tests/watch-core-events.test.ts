/**
 * watch-core-events — the watch rides events: no settle window paces a wave and no span of silence names a backend dead.
 *
 * The drain seat once armed a trailing timer per hint (`settleMs`) and the cookie test answered false after two seconds of
 * silence. Now a hint owes one wave after one host task, and the cookie answers only what an event names.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import type { FSWatcher } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { armFacePoolWatch, cookieSelfTest, drainSeat, COOKIE_NAME, COOKIE_PREFIX } from "../src/watch-core.js";

let pool: string;
beforeEach(() => { pool = join(mkdtempSync(join(tmpdir(), "lar-watch-events-")), "Heron"); mkdirSync(pool, { recursive: true }); });
afterEach(() => { rmSync(dirname(pool), { recursive: true, force: true }); vi.useRealTimers(); vi.restoreAllMocks(); });

const hostTask = (): Promise<void> => new Promise((r) => setImmediate(r));
const cookiesIn = (dir: string): string[] => readdirSync(dir).filter((n) => n.startsWith(COOKIE_PREFIX));
const fakeWatcher = () => Object.assign(new EventEmitter(), { closed: false, close(this: EventEmitter & { closed: boolean }) { this.closed = true; this.emit("close"); } });

describe("the drain seat owes waves to hints, never to a quiet span", () => {
  test("RED: a burst of hints arms no timer and drains as one wave once the host comes back", async () => {
    const timeouts = vi.spyOn(globalThis, "setTimeout");
    const waves: string[][] = [];
    const seat = drainSeat({ wave: async (files) => { waves.push([...files].sort()); } });
    seat.hint("/p/a"); seat.hint("/p/b"); seat.hint("/p/a");
    expect(waves, "nothing drains inside the hinting task").toEqual([]);
    expect(timeouts).not.toHaveBeenCalled();
    await hostTask(); await hostTask();
    expect(waves).toEqual([["/p/a", "/p/b"]]);
  });

  test("RED: hints landing while a wave runs owe exactly one more wave, carrying all of them", async () => {
    let release: () => void = () => {};
    const held = new Promise<void>((r) => { release = r; });
    const waves: string[][] = [];
    const seat = drainSeat({ wave: async (files) => { waves.push([...files].sort()); if (waves.length === 1) await held; } });
    seat.hint("/p/a");
    await hostTask(); await hostTask();
    seat.hint("/p/b"); await hostTask();
    seat.hint("/p/c"); await hostTask();
    seat.hint("/p/b"); await hostTask();
    expect(waves).toEqual([["/p/a"]]);
    release();
    await seat.flush();
    expect(waves).toEqual([["/p/a"], ["/p/b", "/p/c"]]);
  });

  test("flush drains what a closed seat still holds; a hint after close owes nothing until a flush", async () => {
    const waves: string[][] = [];
    const seat = drainSeat({ wave: async (files) => { waves.push([...files]); } });
    seat.close();
    seat.hint("/p/late");
    await hostTask(); await hostTask();
    expect(waves).toEqual([]);
    await seat.flush();
    expect(waves).toEqual([["/p/late"]]);
  });
});

describe("the cookie answers what an event names", () => {
  test("RED: silence gives no verdict under any leap of the clock, and an echo after it still confirms", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "Date"] });
    const watcher = fakeWatcher();
    let verdict: boolean | "unanswered" = "unanswered";
    const listener = fakeWatcher();
    void cookieSelfTest(pool, watcher as unknown as FSWatcher, undefined, () => listener as unknown as FSWatcher).then((live) => { verdict = live; });
    await vi.advanceTimersByTimeAsync(24 * 60 * 60_000);
    expect(verdict, "a day of silence names nothing dead").toBe("unanswered");
    expect(cookiesIn(pool), "the folder left in the breath that made it").toEqual([]);
    listener.emit("change", "rename", COOKIE_NAME);
    await Promise.resolve(); await Promise.resolve();
    expect(verdict).toBe(true);
    expect(listener.closed, "the listener closes as the test answers").toBe(true);
  });

  test("the watcher's error, its close and the caller's stop each answer false and close the listener", async () => {
    for (const end of ["error", "close", "stop"] as const) {
      const watcher = fakeWatcher();
      watcher.on("error", () => {});
      const stop = new AbortController();
      const listener = fakeWatcher();
      const probe = cookieSelfTest(pool, watcher as unknown as FSWatcher, stop.signal, () => listener as unknown as FSWatcher);
      if (end === "error") watcher.emit("error", new Error("ENOSPC")); else if (end === "close") watcher.close(); else stop.abort();
      expect(await probe, end).toBe(false);
      expect(listener.closed, end).toBe(true);
    }
  });
});

describe("the arm never waits on the cookie", () => {
  const rig = () => {
    const order: string[] = [];
    const lines: string[] = [];
    const watchers: Array<ReturnType<typeof fakeWatcher>> = [];
    const watch = ((_dir: string, _opts: unknown, cb: (event: string, filename: string | null) => void) => {
      const w = fakeWatcher(); w.on("change", cb); w.on("error", () => {}); watchers.push(w); return w;
    }) as unknown as NonNullable<Parameters<typeof armFacePoolWatch>[0]["watch"]>;
    const ports = { catchUp: async () => { order.push("catch-up"); }, wave: async () => { order.push("wave"); }, commit: async () => { order.push("seam"); return { committed: false as const, why: "nothing-moved" as const }; } };
    return { order, lines, watchers, watch, ports };
  };

  test("RED: a backend that echoes nothing stands `unechoed` with its catch-up run, and its close reads the whole pool once", async () => {
    const r = rig();
    const host = armFacePoolWatch({ pool, watch: r.watch, log: (l) => r.lines.push(l), ports: r.ports });
    expect(await host.armed).toBe("unechoed");
    expect(r.order).toEqual(["catch-up"]);
    expect(r.lines.some((l) => /inotify-dead/.test(l)), "silence names nothing dead").toBe(false);
    expect(r.lines.some((l) => /no event has echoed its cookie yet/.test(l))).toBe(true);
    await host.down("down");
    expect(r.order).toEqual(["catch-up", "catch-up", "seam"]);
    expect(r.watchers.every((w) => w.closed), "the stand-down closes the unanswered listener with the watch").toBe(true);
  });

  test("a late echo moves the watch to live, and its close then reads no whole pool", async () => {
    const r = rig();
    const host = armFacePoolWatch({ pool, watch: r.watch, log: (l) => r.lines.push(l), ports: r.ports });
    expect(await host.armed).toBe("unechoed");
    r.watchers[1]!.emit("change", "rename", COOKIE_NAME);
    await Promise.resolve(); await Promise.resolve();
    expect(host.state()).toBe("live");
    await host.down("down");
    expect(r.order).toEqual(["catch-up", "seam"]);
  });

  test("the watcher's own error names the backend dead: an event, never a wait", async () => {
    const r = rig();
    const host = armFacePoolWatch({ pool, watch: r.watch, log: (l) => r.lines.push(l), ports: r.ports });
    await host.armed;
    r.watchers[0]!.emit("error", new Error("EMFILE"));
    await Promise.resolve(); await Promise.resolve();
    expect(host.state()).toBe("inotify-dead");
    expect(existsSync(pool)).toBe(true);
    await host.down("down");
    expect(r.order).toEqual(["catch-up", "catch-up", "seam"]);
  });
});
