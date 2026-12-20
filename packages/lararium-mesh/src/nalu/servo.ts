/**
 * The ONE SERVO: pure math that packs a gate from counts a road kept of itself. The caller hands in every count, in whatever
 * unit it counts (stream hearing counts entries); nothing here reads a clock, and no export takes a duration: an attacker
 * owns every clock, so no latency set-point and no derivation over measured milliseconds tunes a gate.
 */

import type { FlushGate } from "./accumulate.js";

/** The deadband every banded threshold shares, as a fraction of its set-point: noise inside it never steers. */
export const DEADBAND = 0.25;

/**
 * A Schmitt band on a level against a ceiling: an idle band engages at the ceiling; an engaged one releases only below
 * ceiling·(1 − deadband).
 */
export function bandHolds(level: number, ceiling: number, engaged: boolean, deadband = DEADBAND): boolean {
  return level >= (engaged ? ceiling * (1 - deadband) : ceiling);
}

/** What a road counted of itself: S, the mean span one run took, and λ, arrivals per unit since it woke, in one unit. */
export interface GateMeasure {
  readonly flushCost: number;
  readonly arrivalRate: number;
}

/** A road's own meter, in its caller's unit. It answers null until one run ran and the count moved, so it never claims a cost it never saw. */
export class GateMeter {
  private runs = 0;
  private runSpan = 0;
  private arrivals = 0;

  constructor(private readonly born: number) {}

  arrived(count: number): void {
    if (Number.isFinite(count) && count > 0) this.arrivals += count;
  }

  ran(span: number): void {
    if (!Number.isFinite(span) || span < 0) return;
    this.runs++;
    this.runSpan += span;
  }

  measured(at: number): GateMeasure | null {
    const span = at - this.born;
    if (this.runs === 0 || this.arrivals === 0 || !(span > 0)) return null;
    return { flushCost: this.runSpan / this.runs, arrivalRate: this.arrivals / span };
  }
}

/** A gate that also packs: the pool's bounds, and the depth one wave takes. */
export interface BreathingGate extends FlushGate { readonly depth: number }

/**
 * THE BREATHING GATE, packed whole from what the road counted, for a road whose reserve lives outside its hot pool and whose
 * retry waits on a cause:
 *   depth      = √(2·λ·S)  holding cost read in the run's own unit
 *   maxDepth   = ∞         the outside reserve holds the overflow
 *   maxRetries = ∞         each retry waits on its owner's own act, so no count bounds it
 * Unmeasured (null): depth 1, and that first run starts the count.
 */
export function breathingGate(m: GateMeasure | null): BreathingGate {
  const outside = { maxDepth: Number.POSITIVE_INFINITY, maxRetries: Number.POSITIVE_INFINITY };
  if (!m) return { depth: 1, ...outside };
  return { depth: Math.max(1, Math.round(Math.sqrt(2 * m.arrivalRate * m.flushCost))), ...outside };
}
