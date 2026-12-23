/**
 * engine-pool-events — an engine closes on its lifecycle, never on a clock.
 *
 * The pool once armed a cold timer per ask (`idleMs`) and closed an engine no ask touched for that span. Now `drop`,
 * `dropAll` and a replaced source alone close one; owed saves drain inside `close()` before the pool forgets it.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { enginePool } from "../src/face-engine.js";

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

const engineOf = (log: string[], name: string, owed: Promise<void> = Promise.resolve()) => ({
  name,
  close: async (): Promise<void> => { log.push(`${name}: drains`); await owed; log.push(`${name}: closed`); },
});

describe("enginePool — lifecycle closes engines", () => {
  test("RED: the pool arms no timer on any ask, and a jump of the clock closes nothing", async () => {
    vi.useFakeTimers();
    const timeouts = vi.spyOn(globalThis, "setTimeout");
    const log: string[] = [];
    let composed = 0;
    const pool = enginePool<string, ReturnType<typeof engineOf>>(async (key) => { composed++; return engineOf(log, key); });
    const first = await pool.of("lararium");
    await pool.of("lararium");
    expect(timeouts).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(24 * 60 * 60_000);
    expect(await pool.of("lararium"), "a day of quiet leaves the same engine standing").toBe(first);
    expect(composed).toBe(1);
    expect(log).toEqual([]);
  });

  test("RED: dropAll closes every engine after its owed saves drain, and the next ask composes afresh", async () => {
    const log: string[] = [];
    let release: () => void = () => {};
    const owed = new Promise<void>((res) => { release = res; });
    let composed = 0;
    const pool = enginePool<string, ReturnType<typeof engineOf>>(async (key) => { composed++; return engineOf(log, key, key === "lararium" ? owed : undefined); });
    const first = await pool.of("lararium");
    await pool.of("herm");
    let down = false;
    const closing = pool.dropAll().then(() => { down = true; });
    await new Promise<void>((res) => setImmediate(res));
    expect(down, "the close waits on the owed saves").toBe(false);
    expect(log).toContain("lararium: drains");
    expect(log).not.toContain("lararium: closed");
    release();
    await closing;
    expect(log).toEqual(expect.arrayContaining(["lararium: closed", "herm: closed"]));
    expect(await pool.of("lararium")).not.toBe(first);
    expect(composed).toBe(3);
  });

  test("drop closes one key and leaves the rest; a key with no source leaves no entry", async () => {
    const log: string[] = [];
    let source = false;
    const pool = enginePool<string, ReturnType<typeof engineOf>>(async (key) => (key === "late" && !source ? null : engineOf(log, key)));
    const herm = await pool.of("herm");
    expect(await pool.of("late")).toBeNull();
    source = true;
    expect((await pool.of("late"))?.name, "a null composition left no entry, so the next ask reads afresh").toBe("late");
    await pool.drop("late");
    expect(log).toEqual(["late: drains", "late: closed"]);
    expect(await pool.of("herm")).toBe(herm);
  });
});
