/**
 * the Nalu servo — a gate tuned by counts alone: the meter counts runs and arrivals in whatever unit its caller counts, and
 * the breathing gate packs by that count. No export takes a duration (lar:///ha.ka.ba/lares/api/pono/servo).
 */

import { describe, expect, test } from "vitest";

import * as mesh from "../src/index.js";
import { bandHolds, breathingGate, DEADBAND, GateMeter } from "../src/index.js";

describe("no clock tunes a gate", () => {
  test("no latency servo or EBQ derivation stands exported, and no gate names a wait or a backoff", () => {
    expect((mesh as Record<string, unknown>)["adaptGate"]).toBeUndefined();
    expect((mesh as Record<string, unknown>)["deriveGate"]).toBeUndefined();
    expect((mesh as Record<string, unknown>)["adaptDepth"]).toBeUndefined();
    expect(Object.keys(mesh.PONO_FLUSH_GATE).sort()).toEqual(["depth", "maxDepth", "maxRetries"]);
    expect(Object.keys(breathingGate(null)).sort()).toEqual(["depth", "maxDepth", "maxRetries"]);
  });
});

describe("GateMeter + breathingGate — the gate a nalu packs from its own counts", () => {
  test("the meter answers null until one run ran and the count moved; then S = the mean run span, λ = arrivals over the span since it woke", () => {
    const m = new GateMeter(0);
    expect(m.measured(0)).toBeNull();
    m.arrived(4);
    expect(m.measured(5)).toBeNull(); // no run ran: S stays unknown
    m.ran(10);
    m.ran(5);
    expect(m.measured(0)).toBeNull(); // no span since waking
    expect(m.measured(10)).toEqual({ flushCost: 7.5, arrivalRate: 4 / 10 });
  });

  test("unmeasured: depth 1, so the first wave rides alone", () => {
    expect(breathingGate(null).depth).toBe(1);
  });

  test("measured: depth = √(2·λ·S), the holding cost read in the run's own unit", () => {
    // 2 · 0.4 · 10 = 8 → √8 ≈ 2.83 → 3
    expect(breathingGate({ flushCost: 10, arrivalRate: 0.4 }).depth).toBe(3);
    // a quiet lane: one arrival per ten runs rides alone
    expect(breathingGate({ flushCost: 10, arrivalRate: 0.001 }).depth).toBe(1);
  });

  test("no hand-typed ceiling or retry count: the reserve lives outside the hot pool, and each retry waits on a causal key", () => {
    for (const g of [breathingGate(null), breathingGate({ flushCost: 10, arrivalRate: 1 })]) {
      expect(g.maxDepth).toBe(Number.POSITIVE_INFINITY);
      expect(g.maxRetries).toBe(Number.POSITIVE_INFINITY);
    }
  });
});

describe("bandHolds — the Schmitt band a threshold rides, from the servos' own deadband", () => {
  test("disengaged, the band engages at the ceiling; engaged, it releases only below ceiling·(1 − DEADBAND)", () => {
    expect(DEADBAND).toBe(0.25);
    expect(bandHolds(9.9, 10, false)).toBe(false);
    expect(bandHolds(10, 10, false)).toBe(true);
    expect(bandHolds(9, 10, true)).toBe(true); // noise just under the ceiling holds a waiter: no flip
    expect(bandHolds(7.5, 10, true)).toBe(true);
    expect(bandHolds(7.4, 10, true)).toBe(false);
  });
});
