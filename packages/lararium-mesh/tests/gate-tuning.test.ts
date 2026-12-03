/**
 * gate-tuning — deriveGate (EBQ + Little's Law) and adaptGate (the homeostatic servo step):
 * the nalu gate constants derived/adapted, not guessed (capture keel #nalu-flush-hardening).
 */

import { describe, expect, test } from "vitest";

import { adaptGate, adaptWindow, bandHolds, breathingGate, DEADBAND, deriveGate, GateMeter, PONO_FLUSH_GATE } from "../src/index.js";
import type { WindowServo } from "../src/index.js";

describe("deriveGate — EBQ + Little's Law", () => {
  test("depth = √(2·λ·S/H); maxWaitMs = the SLO; maxDepth = surge headroom", () => {
    // 2·0.01·500 / 0.001 = 10000 → √ = 100
    const g = deriveGate({
      flushCostMs: 500,
      holdingCostPerMs: 0.001,
      arrivalPerMs: 0.01,
      maxLatencyMs: 2000,
      burstFactor: 8,
    });
    expect(g.depth).toBe(100);
    expect(g.maxWaitMs).toBe(2000);
    expect(g.maxDepth).toBe(800);
    expect(g.maxRetries).toBe(PONO_FLUSH_GATE.maxRetries); // rest inherits the pono default
  });

  test("a tiny corpus floors depth at 1", () => {
    expect(deriveGate({ flushCostMs: 1, holdingCostPerMs: 1, arrivalPerMs: 0.0001 }).depth).toBe(1);
  });
});

describe("adaptGate — homeostatic servo toward a latency set-point", () => {
  test("too slow lowers depth; fast raises it; on-target holds", () => {
    const base = PONO_FLUSH_GATE; // depth 32
    expect(adaptGate(base, 4000, 2000).depth).toBe(24); // error +1 → clamp -0.25 → 32·0.75
    expect(adaptGate(base, 1000, 2000).depth).toBe(40); // error -0.5 → +0.25 (clamped) → 32·1.25
    expect(adaptGate(base, 2000, 2000).depth).toBe(32); // on target → unchanged
  });

  test("depth never drops below 1; a zero/neg target is a no-op", () => {
    expect(adaptGate({ ...PONO_FLUSH_GATE, depth: 1 }, 9999, 2000).depth).toBe(1);
    expect(adaptGate(PONO_FLUSH_GATE, 9999, 0)).toEqual(PONO_FLUSH_GATE);
  });
});

describe("adaptWindow — the COALESCE servo (the dual: GROW under load)", () => {
  const servo: WindowServo = { targetMs: 1000, minMs: 200, maxMs: 4000 };

  test("overload GROWS the window (multiplicative); headroom shrinks it (additive); deadband holds", () => {
    expect(adaptWindow(1000, 2000, servo)).toBe(1500); // error +1 > 0.25 → ×1.5 grow
    expect(adaptWindow(1000, 300, servo)).toBe(800); // error -0.7 < -0.25 → −minMs(200) additive shrink
    expect(adaptWindow(1000, 1100, servo)).toBe(1000); // error +0.1 within ±0.25 deadband → hold
  });

  test("clamps to [minMs, maxMs] — the responsiveness floor and the staleness ceiling", () => {
    expect(adaptWindow(3500, 9999, servo)).toBe(4000); // grow clamps at maxMs
    expect(adaptWindow(250, 0, servo)).toBe(200); // shrink clamps at minMs
  });

  test("direction is OPPOSITE adaptGate — slow GROWS the coalesce window (vs shrinks the batch)", () => {
    expect(adaptWindow(1000, 5000, servo)).toBeGreaterThan(1000); // coalesce: slow → wider
    expect(adaptGate(PONO_FLUSH_GATE, 5000, 1000).depth).toBeLessThan(PONO_FLUSH_GATE.depth); // accumulate: slow → smaller
  });
});

describe("GateMeter + breathingGate — the gate a nalu derives from its own measurements", () => {
  test("the meter answers null until one flush ran and time passed; then S = the mean flush span, λ = arrivals over the span since it woke", () => {
    const m = new GateMeter(0);
    expect(m.measured(0)).toBeNull();
    m.arrived(4);
    expect(m.measured(500)).toBeNull(); // no flush ran: S stays unknown
    m.ran(1000);
    m.ran(500);
    expect(m.measured(0)).toBeNull(); // no span since waking
    expect(m.measured(1000)).toEqual({ flushCostMs: 750, arrivalPerMs: 4 / 1000 });
  });

  test("unmeasured: depth 1 and no wait, so the first flush runs at once and measures S", () => {
    expect(breathingGate(null)).toMatchObject({ depth: 1, maxWaitMs: 0 });
  });

  test("measured: depth = √(2·λ·S) with the holding cost in the flush's own unit; the wait = S (the ski-rental break-even)", () => {
    // 2 · 0.004 · 1000 = 8 → √8 ≈ 2.83 → 3
    expect(breathingGate({ flushCostMs: 1000, arrivalPerMs: 0.004 })).toMatchObject({ depth: 3, maxWaitMs: 1000 });
    // a quiet lane: one arrival per ten gates rides alone
    expect(breathingGate({ flushCostMs: 1000, arrivalPerMs: 0.0001 }).depth).toBe(1);
  });

  test("no hand-typed ceiling or retry count: the reserve lives outside the hot pool, and each retry waits on a causal key", () => {
    for (const g of [breathingGate(null), breathingGate({ flushCostMs: 10, arrivalPerMs: 1 })]) {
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

  test("adaptWindow's deadband reads the same constant", () => {
    const servo: WindowServo = { targetMs: 1000, minMs: 200, maxMs: 4000 };
    expect(adaptWindow(1000, 1000 * (1 + DEADBAND), servo)).toBe(1000);
  });
});
