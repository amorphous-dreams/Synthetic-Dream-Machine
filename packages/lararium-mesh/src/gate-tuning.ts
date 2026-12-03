/**
 * gate-tuning — derive and adapt the nalu flush gate, instead of guessing it. From the
 * four-domain survey (capture keel #nalu-flush-hardening): lean/queueing says 32/2000 are
 * an EBQ batch-size and a Little's-Law wait-bound in disguise; neurophysiology says every
 * collect-then-fire system SERVOS its threshold to a set-point. These pure helpers enact
 * both — the daemon measures S/H/λ and the observed latency and calls them; the gate stops
 * being a guess. (Tick-jitter — the third upgrade — rides the daemon's tick subscription.)
 */

import { PONO_FLUSH_GATE } from "./capture-nalu.js";
import type { FlushGate } from "./capture-nalu.js";
import { adaptDepth } from "./wave-crest.js";

/** Measured inputs for the Economic-Batch-Quantity derivation. */
export interface GateInputs {
  /** flush fixed cost S (ms) — the lock + spawn + write a single flush pays regardless of size */
  readonly flushCostMs: number;
  /** holding cost H — the recall-latency penalty weight, per record per ms it waits */
  readonly holdingCostPerMs: number;
  /** arrival rate λ — records per ms across all producers */
  readonly arrivalPerMs: number;
  /** the recall-latency SLO (ms) — the Little's-Law wait bound that guards low-λ. Default 2000. */
  readonly maxLatencyMs?: number;
  /** surge-headroom multiple over depth (hydrology surge-tank — size for the burst). Default 8. */
  readonly burstFactor?: number;
}

/**
 * Derive the gate from measured cost/rate (EBQ + Little's Law):
 *   depth     = √(2·λ·S / H)  — the high-λ amortizer (balances per-flush S against holding H)
 *   maxWaitMs = the SLO        — the low-λ Little's-Law wait bound (flush even when depth never crests)
 *   maxDepth  = depth·burst    — surge-tank headroom
 * Everything else (retries, backoff) inherits the pono default.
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

/**
 * One homeostatic servo step (neuro): nudge `depth` toward a latency set-point by negative
 * feedback, clamped to `maxStep`. Too slow (observed > target) → smaller batches, flush
 * sooner; fast → larger batches, amortize more. The daemon calls this periodically with the
 * recently-observed flush latency; the gate tracks the load instead of holding fixed.
 */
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

/**
 * THE DEADBAND every servo here shares, as a fraction of its set-point: an error inside it holds, so noise never steers. One
 * number for the window servo and for every threshold banded by {@link bandHolds}.
 */
export const DEADBAND = 0.25;

/**
 * A Schmitt band on a level against a ceiling: a band not yet engaged engages (holds) at the ceiling; an engaged one releases
 * only below ceiling·(1 − deadband). So a level that trails the work it measures (a load average) never flips a waiter between
 * admit and wait on noise.
 */
export function bandHolds(level: number, ceiling: number, engaged: boolean, deadband = DEADBAND): boolean {
  return level >= (engaged ? ceiling * (1 - deadband) : ceiling);
}

/** Self-regulation config for the COALESCE family — the window servo (see {@link adaptWindow}). */
export interface WindowServo {
  /** the flush/reconcile-latency set-point (ms) the window servos toward. */
  readonly targetMs: number;
  /** floor — the min coalesce window (responsiveness bound). */
  readonly minMs: number;
  /** ceiling — the max staleness budget (beyond it, window buys latency with no throughput). */
  readonly maxMs: number;
  /** deadband half-width (fraction of target): |error| within this HOLDS the window. Default {@link DEADBAND}. */
  readonly hysteresis?: number;
  /** multiplicative GROW factor applied on overload (AIMD: back off fast). Default 1.5. */
  readonly growFactor?: number;
  /** additive shrink step (ms) applied on headroom (AIMD: recover slow). Default = minMs. */
  readonly shrinkStepMs?: number;
}

/**
 * One homeostatic servo step for a COALESCE window — the DUAL of {@link adaptGate}. adaptGate
 * SHRINKS a lossless batch's depth when flush latency runs high (bound per-flush cost); this GROWS
 * a lossy/newest-wins window when flush/reconcile latency runs high — rendering while the prior
 * flush still drains is pure waste, so spacing flushes wider makes each carry a fresher state for
 * less work. Direction confirmed by Linux Net DIM (flood → longer coalesce interval) and AIMD
 * (multiplicative back-off / additive recovery is what converges where MIMD/AIAD oscillate). The
 * caller feeds the recently-observed (ideally EWMA-smoothed) flush cost; a deadband holds the window
 * inside the band so noise isn't chased; the result clamps to [minMs, maxMs].
 *
 * Verdict: apply ONLY to the variable-cost reconcile gate
 * (disk). A DISPLAY-BOUND newest-wins gate stays FIXED, pinned to the frame clock — tuning its
 * window adds instability for no gain (the optimal upper bound is structurally the refresh interval).
 */
export function adaptWindow(currentMs: number, observedLatencyMs: number, servo: WindowServo): number {
  if (servo.targetMs <= 0) return currentMs;
  const h = servo.hysteresis ?? DEADBAND;
  const grow = servo.growFactor ?? 1.5;
  const shrink = servo.shrinkStepMs ?? servo.minMs;
  const error = (observedLatencyMs - servo.targetMs) / servo.targetMs; // >0 = too slow
  let next = currentMs;
  if (error > h) next = currentMs * grow; // overload → multiplicative GROW (coalesce more)
  else if (error < -h) next = currentMs - shrink; // headroom → additive shrink (probe responsiveness)
  return Math.max(servo.minMs, Math.min(servo.maxMs, Math.round(next)));
}

/** What a nalu measured of itself: S, the mean span one flush ran, and λ, arrivals per ms since it woke. */
export interface GateMeasure {
  readonly flushCostMs: number;
  readonly arrivalPerMs: number;
}

/**
 * The nalu's own meter. The caller hands in spans and counts; the meter reads no clock. S averages every flush span it saw;
 * λ divides the arrivals by the span since the meter woke. It answers null until one flush ran and time passed, so an
 * unmeasured gate never claims a cost it never saw.
 */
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
 * THE BREATHING GATE: derived whole from what the nalu measured, for an instance whose reserve lives outside its hot pool and
 * whose retry waits on a causal key (the git wave: the inbox holds every head no verdict answered; a held head waits on its
 * owner's push).
 *   depth      = √(2·λ·S)  EBQ with the holding cost read in the flush's own unit: a waiting head costs its ms as a flush costs its ms
 *   maxWaitMs  = S         the ski-rental break-even: hold a head no longer than one flush costs, then flush
 *   maxDepth   = ∞         the reserve outside holds the overflow, so the hot pool spills nowhere
 *   maxRetries = ∞         each retry waits on its owner's own act (a moved key), so no count bounds it
 * The backoff fields read 0: the clock path never runs under a causal retry key.
 * Unmeasured (null): depth 1 and no wait. A nalu that knows nothing of its cost flushes what it holds, and that flush measures S.
 */
export function breathingGate(m: GateMeasure | null): FlushGate {
  const outside = { maxDepth: Number.POSITIVE_INFINITY, maxRetries: Number.POSITIVE_INFINITY, backoffBaseMs: 0, backoffMaxMs: 0 };
  if (!m) return { depth: 1, maxWaitMs: 0, ...outside };
  const { depth } = deriveGate({ flushCostMs: m.flushCostMs, holdingCostPerMs: 1, arrivalPerMs: m.arrivalPerMs });
  return { depth, maxWaitMs: m.flushCostMs, ...outside };
}
