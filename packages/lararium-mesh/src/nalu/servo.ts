/**
 * The ONE SERVO: pure math that derives and adapts a flush gate from what a road measured. The caller hands in every span and
 * count; nothing here reads a clock.
 */

import { adaptDepth } from "../wave-crest.js";
import { PONO_FLUSH_GATE, type FlushGate } from "./accumulate.js";

/** Measured inputs for the Economic-Batch-Quantity derivation. */
export interface GateInputs {
  /** flush fixed cost S (ms): what one flush pays whatever its size */
  readonly flushCostMs: number;
  /** holding cost H, per item per ms it waits */
  readonly holdingCostPerMs: number;
  /** arrival rate λ, items per ms across all producers */
  readonly arrivalPerMs: number;
  /** the latency bound (ms) that guards a low λ. Default 2000. */
  readonly maxLatencyMs?: number;
  /** surge headroom over depth. Default 8. */
  readonly burstFactor?: number;
}

/**
 * depth = √(2·λ·S / H) amortizes a high λ; maxWaitMs = the latency bound (flush even when depth never crests);
 * maxDepth = depth·burst. Retries and backoff inherit the pono default.
 */
export function deriveGate(m: GateInputs): FlushGate {
  const depth = Math.max(
    1,
    Math.round(Math.sqrt((2 * m.arrivalPerMs * m.flushCostMs) / m.holdingCostPerMs)),
  );
  return {
    ...PONO_FLUSH_GATE,
    depth,
    maxWaitMs: m.maxLatencyMs ?? PONO_FLUSH_GATE.maxWaitMs,
    maxDepth: depth * (m.burstFactor ?? 8),
  };
}

/** One step of `depth` toward a latency set-point, clamped to `maxStep`: too slow shrinks the batch, fast grows it. */
export function adaptGate(
  current: FlushGate,
  observedLatencyMs: number,
  targetLatencyMs: number,
  maxStep = 0.25,
): FlushGate {
  if (targetLatencyMs <= 0) return current;
  // ONE SHRINK RULE, TWO ENGINES: the INGEST settle servos its wave depth through the same step (`wave-crest`).
  const depth = adaptDepth(current.depth, observedLatencyMs, targetLatencyMs, maxStep);
  return { ...current, depth, maxDepth: Math.max(current.maxDepth, depth * 2) };
}

/** The deadband every banded threshold shares, as a fraction of its set-point: noise inside it never steers. */
export const DEADBAND = 0.25;

/**
 * A Schmitt band on a level against a ceiling: an idle band engages at the ceiling; an engaged one releases only below
 * ceiling·(1 − deadband).
 */
export function bandHolds(level: number, ceiling: number, engaged: boolean, deadband = DEADBAND): boolean {
  return level >= (engaged ? ceiling * (1 - deadband) : ceiling);
}

/** What a road measured of itself: S, the mean span one flush ran, and λ, arrivals per ms since it woke. */
export interface GateMeasure {
  readonly flushCostMs: number;
  readonly arrivalPerMs: number;
}

/** A road's own meter. It answers null until one flush ran and time passed, so it never claims a cost it never saw. */
export class GateMeter {
  private runs = 0;
  private runMs = 0;
  private arrivals = 0;

  constructor(private readonly bornMs: number) {}

  arrived(count: number): void {
    if (Number.isFinite(count) && count > 0) this.arrivals += count;
  }

  ran(spanMs: number): void {
    if (!Number.isFinite(spanMs) || spanMs < 0) return;
    this.runs++;
    this.runMs += spanMs;
  }

  measured(nowMs: number): GateMeasure | null {
    const span = nowMs - this.bornMs;
    if (this.runs === 0 || this.arrivals === 0 || !(span > 0)) return null;
    return { flushCostMs: this.runMs / this.runs, arrivalPerMs: this.arrivals / span };
  }
}

/**
 * THE BREATHING GATE, derived whole from what the road measured, for a road whose reserve lives outside its hot pool and
 * whose retry waits on a cause:
 *   depth      = √(2·λ·S)  holding cost read in the flush's own unit
 *   maxWaitMs  = S         hold an item for at most one flush cost
 *   maxDepth   = ∞         the outside reserve holds the overflow
 *   maxRetries = ∞         each retry waits on its owner's own act, so no count bounds it
 * Unmeasured (null): depth 1 and no wait, and that first flush measures S.
 */
export function breathingGate(m: GateMeasure | null): FlushGate {
  const outside = { maxDepth: Number.POSITIVE_INFINITY, maxRetries: Number.POSITIVE_INFINITY, backoffBaseMs: 0, backoffMaxMs: 0 };
  if (!m) return { depth: 1, maxWaitMs: 0, ...outside };
  const { depth } = deriveGate({ flushCostMs: m.flushCostMs, holdingCostPerMs: 1, arrivalPerMs: m.arrivalPerMs });
  return { depth, maxWaitMs: m.flushCostMs, ...outside };
}
