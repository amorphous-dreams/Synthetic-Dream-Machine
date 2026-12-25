/**
 * floor-core — the floor's admission judgment folds in the wiki VM (lar:///ha.ka.ba/memory/work/floor-in-the-wiki
 * #/design §4): the headroom rule ported word for word from tools/bench-run.mjs, the ancestry read (`insideOf`), the gone sweep
 * and the arrival order. The host hands facts in; the core hands the verdict out and reads no disk, no clock, no process.
 * RED-FIRST: written by floor-in-the-wiki.
 */
import { describe, expect, test } from "vitest";
import {
  admitOrder, admits, coresOf, FLOOR_DEFAULTS, floorConfigOf, gb, goneOf, headroom, insideOf, judge, remainingOf, stopVerdict, verdictOf,
} from "../src/floor-core.js";

const G = 1024 ** 3;

describe("the headroom rule (moved from bench-run.mjs)", () => {
  test("a lone run always admits; beside another it admits only where C: less both budgets holds the floor", () => {
    const b = { floorBytes: 35 * G, budgetBytes: 4 * G };
    expect(admits({ freeNow: 36 * G, ...b, others: [] })).toBe(true);
    expect(admits({ freeNow: 44 * G, ...b, others: [{ free0: 44 * G, budgetBytes: 4 * G }] })).toBe(true);
    expect(admits({ freeNow: 42 * G, ...b, others: [{ free0: 42 * G, budgetBytes: 4 * G }] })).toBe(false);
    expect(admits({ freeNow: null, ...b, others: [{ free0: 44 * G, budgetBytes: 4 * G }] })).toBe(true);
  });

  test("another run counts only its unspent budget", () => {
    const other = { free0: 50 * G, budgetBytes: 4 * G };
    expect(remainingOf(other, 48 * G)).toBe(2 * G);
    expect(remainingOf(other, 40 * G)).toBe(0);
  });

  test("no count decides; the bytes and the cores do", () => {
    const others = Array.from({ length: 5 }, () => ({ free0: 100 * G, budgetBytes: 1 * G }));
    expect(headroom({ freeNow: 100 * G, floorBytes: 35 * G, budgetBytes: 1 * G, others, load: 2, cores: 16 })).toBeNull();
    const fresh = Array.from({ length: 5 }, () => ({ free0: 40 * G, budgetBytes: 1 * G }));
    expect(headroom({ freeNow: 40 * G, floorBytes: 35 * G, budgetBytes: 1 * G, others: fresh, load: 2, cores: 16 })).toMatch(/past the 35\.00G floor/);
  });

  test("the load reads against the cores, each live run counting at least one", () => {
    const one = [{ free0: 100 * G, budgetBytes: 1 * G }];
    const b = { freeNow: 100 * G, floorBytes: 35 * G, budgetBytes: 1 * G };
    expect(headroom({ ...b, others: one, load: 3.5, cores: 4 })).toBeNull();
    expect(headroom({ ...b, others: one, load: 4.2, cores: 4 })).toMatch(/the load reads 4\.20 against 4 cores/);
    expect(headroom({ ...b, others: [...one, ...one, ...one], load: 0.1, cores: 3 })).toMatch(/the load reads 3\.00 against 3 cores/);
    expect(headroom({ ...b, others: [], load: 99, cores: 1 })).toBeNull();
    expect(coresOf(8, 1)).toBe(8);
    expect(coresOf(8, 1.5)).toBe(12);
    expect(() => coresOf(8, Number.NaN)).toThrow(/non-negative/);
  });

  test("the load rides a band (gate-tuning's deadband): an engaged floor re-admits only below the lower edge, so noise never flips it", () => {
    const one = [{ free0: 100 * G, budgetBytes: 1 * G }];
    const b = { freeNow: 100 * G, floorBytes: 35 * G, budgetBytes: 1 * G, others: one, cores: 10 };
    expect(headroom({ ...b, load: 9.5 })).toBeNull();
    expect(headroom({ ...b, load: 9.5, engaged: true })).toMatch(/the load reads 9\.50 against 10 cores; a waiter re-admits below 7\.50/);
    expect(headroom({ ...b, load: 7.4, engaged: true })).toBeNull();
  });

  test("memory refuses a run beside others and names itself: MemAvailable under its floor, PSI some avg10 at its ceiling; unread, it never refuses", () => {
    const one = [{ free0: 100 * G, budgetBytes: 1 * G }];
    const b = { freeNow: 100 * G, floorBytes: 35 * G, budgetBytes: 1 * G, others: one, load: 0, cores: 8, memFloorBytes: 3 * G, memPressureMax: 10 };
    expect(headroom({ ...b, memAvailable: 8 * G, memPressure: 2 })).toBeNull();
    expect(headroom({ ...b, memAvailable: 2 * G, memPressure: 2 })).toMatch(/MemAvailable reads 2\.00G, under the 3\.00G memory floor/);
    expect(headroom({ ...b, memAvailable: 8 * G, memPressure: 12.5 })).toMatch(/memory pressure \(PSI some avg10\) reads 12\.50%/);
    expect(headroom({ ...b, memAvailable: null, memPressure: null })).toBeNull();
    expect(headroom({ ...b, others: [], memAvailable: 1 * G })).toBeNull();
    const ask = { key: "1-1", ancestry: [], cFree: 100 * G, load: 0, cores: 8, budgetBytes: G };
    const hold = [{ key: "2-2", free0: 100 * G, budgetBytes: G }];
    expect(judge({ ...ask, memAvailable: 1 * G }, hold, FLOOR_DEFAULTS)).toMatchObject({ status: "waiting", on: "memory" });
    expect(floorConfigOf({ "mem-min-gb": "5" }).memMinGb).toBe(5);
  });

  test("only C: below the floor stops a run; verdicts read GREEN, RED, STOPPED", () => {
    expect(stopVerdict({ freeNow: 36 * G, floorBytes: 35 * G })).toBeNull();
    expect(stopVerdict({ freeNow: 34.9 * G, floorBytes: 35 * G })).toBe("floor");
    // memory stops a run too (the third WSL crash, 2026-12-06); an absent fact stops nothing.
    expect(stopVerdict({ freeNow: 36 * G, floorBytes: 35 * G, memAvailable: 2 * G, memFloorBytes: 3 * G })).toBe("memory");
    expect(stopVerdict({ freeNow: 36 * G, floorBytes: 35 * G, memPressure: 12, memPressureMax: 10 })).toBe("memory");
    expect(stopVerdict({ freeNow: 36 * G, floorBytes: 35 * G, memAvailable: null, memPressure: null, memFloorBytes: 3 * G, memPressureMax: 10 })).toBeNull();
    expect(stopVerdict({ freeNow: null, floorBytes: 0, memAvailable: 4 * G, memFloorBytes: 3 * G, memPressure: 2, memPressureMax: 10 })).toBeNull();
    expect(stopVerdict({ freeNow: null, floorBytes: 35 * G })).toBeNull();
    expect(verdictOf({ code: 0, stopped: null })).toBe("GREEN");
    expect(verdictOf({ code: 3, stopped: null })).toBe("RED");
    expect(verdictOf({ code: 143, stopped: "floor" })).toBe("STOPPED");
    expect(gb(1.5 * G)).toBe("1.50");
    expect(gb(Number.NaN)).toBe("?");
  });
});

describe("the config record", () => {
  test("fields read as numbers over the defaults; a malformed field throws naming itself", () => {
    expect(floorConfigOf({})).toEqual(FLOOR_DEFAULTS);
    expect(FLOOR_DEFAULTS).toEqual({ diskMinCGb: 35, stillLooks: 150, loadPerCore: 1, budgetGb: 4, benchGb: 2, meterStepGb: 1, memMinGb: 3, memPressureMax: 10 });
    expect(floorConfigOf({ "still-looks": "7" }).stillLooks).toBe(7);
    expect(() => floorConfigOf({ "still-looks": "0" })).toThrow(/positive integer/);
    expect(() => floorConfigOf({ "still-looks": "2.5" })).toThrow(/positive integer/);
    expect(floorConfigOf({ "disk-min-c-gb": "20", "load-per-core": "1.5" })).toMatchObject({ diskMinCGb: 20, loadPerCore: 1.5 });
    expect(() => floorConfigOf({ "budget-gb": "many" })).toThrow(/budget-gb/);
  });
});

describe("ancestry, the gone sweep and the arrival order", () => {
  test("insideOf names the nearest held ancestor, else null", () => {
    expect(insideOf(["10-1", "20-2", "1-0"], ["20-2", "99-9"])).toBe("20-2");
    expect(insideOf(["10-1"], ["99-9"])).toBeNull();
    expect(insideOf([], ["99-9"])).toBeNull();
  });

  test("goneOf names the holds whose gate the facts name gone", () => {
    expect(goneOf([{ key: "a" }, { key: "b" }], ["b", "z"])).toEqual(["b"]);
  });

  test("admitOrder takes waiting asks oldest first by arrival", () => {
    const asks = [{ key: "c", arrival: 3, status: "waiting" }, { key: "a", arrival: 1, status: "waiting" }, { key: "b", arrival: 2, status: "admitted" }];
    expect(admitOrder(asks).map((a) => a.key)).toEqual(["a", "c"]);
  });
});

describe("judge: one ask against the live holds", () => {
  const config = FLOOR_DEFAULTS;
  test("an ask whose ancestry holds answers inside", () => {
    const v = judge({ key: "k2", ancestry: ["k1"], cFree: 100 * G, load: 0, cores: 8, budgetBytes: 4 * G }, [{ key: "k1", free0: 100 * G, budgetBytes: 4 * G }], config);
    expect(v).toEqual({ status: "inside", insideOf: "k1" });
  });
  test("a waiting verdict names what it waits on: the disk or the load", () => {
    const o = [{ key: "o", free0: 100 * G, budgetBytes: 4 * G }];
    expect(judge({ key: "k", ancestry: [], cFree: 100 * G, load: 9, cores: 8, budgetBytes: 4 * G }, o, FLOOR_DEFAULTS)).toMatchObject({ status: "waiting", on: "load" });
    expect(judge({ key: "k", ancestry: [], cFree: 100 * G, load: 7, cores: 8, budgetBytes: 4 * G, saturated: true }, o, FLOOR_DEFAULTS)).toMatchObject({ status: "waiting", on: "load" });
    expect(judge({ key: "k", ancestry: [], cFree: 42 * G, load: 0, cores: 8, budgetBytes: 4 * G }, [{ key: "o", free0: 42 * G, budgetBytes: 4 * G }], FLOOR_DEFAULTS)).toMatchObject({ status: "waiting", on: "disk" });
  });

  test("a lone ask admits; a crowded one waits naming the reason", () => {
    expect(judge({ key: "k", ancestry: [], cFree: 36 * G, load: 0, cores: 8, budgetBytes: 4 * G }, [], config)).toEqual({ status: "admitted" });
    const v = judge({ key: "k", ancestry: [], cFree: 42 * G, load: 0, cores: 8, budgetBytes: 4 * G }, [{ key: "o", free0: 42 * G, budgetBytes: 4 * G }], config);
    expect(v.status).toBe("waiting");
    expect(v).toMatchObject({ reason: expect.stringMatching(/past the 35\.00G floor/) });
  });
});
