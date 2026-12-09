/**
 * The ACCUMULATE seat: every item conserved. `enqueue` is bounded and never blocks; `tick` crests on depth or on a fired
 * max-wait cap and hands the hot pool to the flush as one wave. The first arrival arms the cap on the `pace` port and no later
 * arrival resets it; the cap only marks the pool due, and the host's next beat takes it.
 *
 * A refusal takes one of two roads, named at construction:
 *   - by CAUSE (`retry.cause`): the item rests held under the key it reads at refusal and rejoins, ahead of new arrivals, on
 *     the first tick where that key reads different. No timer re-arms it.
 *   - by BACKOFF (`retry.rng`), only where no cause can be observed: the items requeue ahead and the seat waits an
 *     exponential full-jitter span.
 * Past `maxRetries` an item dead-letters.
 */

import type { NaluFamily, Pace } from "./ports.js";
import type { WaveTap } from "./wave.js";

export interface FlushGate {
  /** crest when the hot pool holds at least this many items */
  readonly depth: number;
  /** OR once this long has passed since the first arrival armed the cap */
  readonly maxWaitMs: number;
  /** ceiling of the hot pool; past it items spill to the reserve */
  readonly maxDepth: number;
  /** refusals a held item survives (cause), or consecutive failed flushes a wave survives (backoff) */
  readonly maxRetries: number;
  readonly backoffBaseMs: number;
  readonly backoffMaxMs: number;
}

/** Batch up to 32, wait at most 2 s, and keep 8x depth of surge headroom. */
export const PONO_FLUSH_GATE: FlushGate = {
  depth: 32,
  maxWaitMs: 2000,
  maxDepth: 256,
  maxRetries: 5,
  backoffBaseMs: 100,
  backoffMaxMs: 5000,
};

/** A flush that filed part of its wave throws this, naming the rest; a plain throw refuses the whole wave. */
export class FlushRefusal<T> extends Error {
  constructor(readonly items: readonly T[], message = `flush refused ${items.length} item(s)`) {
    super(message);
    this.name = "FlushRefusal";
  }
}

export type RetryRoad<T> =
  | { readonly cause: (item: T) => string }
  | { readonly rng: () => number };

export interface AccumulateSinks<T> {
  /** file a wave and answer the count filed; throw to refuse it.
   *  A short count files the whole wave; name a remainder through FlushRefusal. */
  readonly flush: (wave: readonly T[]) => Promise<number>;
  readonly retry: RetryRoad<T>;
  /** the clock port the max-wait cap arms on */
  readonly pace: Pace;
  /** the durable reserve for overflow. Absent: the drop counts in `spilled`. */
  readonly onOverflow?: (items: readonly T[]) => void;
  /** the durable quarantine. Absent: the drop counts in `deadLettered`. */
  readonly onDeadLetter?: (items: readonly T[]) => void;
  /** pull up to `room` items back from the reserve after a drain */
  readonly refill?: (room: number) => readonly T[];
  /** Publishes this seat's wave at each arrival, after each crest and at each spill. */
  readonly wave?: WaveTap;
}

export interface AccumulateStats {
  readonly depth: number;
  readonly failures: number;
  readonly spilled: number;
  readonly deadLettered: number;
  /** items resting under their cause */
  readonly held: number;
  /** items filed since the seat stood */
  readonly drained: number;
}

interface Entry<T> {
  readonly item: T;
  refusals: number;
  /** the cause as it read at refusal */
  cause?: string;
}

export class AccumulateSeat<T> {
  readonly family: NaluFamily = "accumulate";
  private pool: Entry<T>[] = [];
  private held: Entry<T>[] = [];
  private cap: { readonly handle: unknown } | null = null;
  /** the armed cap fired and no wave has taken the pool since */
  private due = false;
  private flushing = false;
  /** items the running flush holds: the wave still counts them as owed */
  private inFlight = 0;
  private failures = 0;
  private backoffUntilMs = 0;
  private spilled = 0;
  private deadLettered = 0;
  private drained = 0;

  constructor(
    private readonly sinks: AccumulateSinks<T>,
    private gate: FlushGate = PONO_FLUSH_GATE,
  ) {}

  /** The servo's efferent step. */
  setGate(gate: FlushGate): void {
    this.gate = gate;
  }

  enqueue(item: T): void {
    if (this.pool.length >= this.gate.maxDepth) this.spill([item]);
    else {
      this.pool.push({ item, refusals: 0 });
      this.publish();
    }
    this.arm();
  }

  /** Clear an armed cap (teardown). The pool keeps its items. */
  disarm(): void {
    if (this.cap) this.sinks.pace.clear(this.cap.handle);
    this.cap = null;
    this.due = false;
  }

  depth(): number {
    return this.pool.length;
  }

  stats(): AccumulateStats {
    const { failures, spilled, deadLettered, drained } = this;
    return { depth: this.pool.length, failures, spilled, deadLettered, held: this.held.length, drained };
  }

  /** `force` crests any non-empty pool that no flush or backoff holds. */
  shouldFlush(nowMs: number, force = false): boolean {
    if (this.flushing || nowMs < this.backoffUntilMs || this.pool.length === 0) return false;
    return force || this.due || this.pool.length >= this.gate.depth;
  }

  /** Held items the predicate picks rejoin now, their refusal counts kept. Answers how many. */
  release(pick: (item: T) => boolean): number {
    return this.rejoin((entry) => pick(entry.item));
  }

  /** Items the predicate picks leave the pool and the held set. Answers what left. */
  drop(pick: (item: T) => boolean): T[] {
    const gone = [...this.pool, ...this.held].filter((entry) => pick(entry.item)).map((entry) => entry.item);
    this.pool = this.pool.filter((entry) => !pick(entry.item));
    this.held = this.held.filter((entry) => !pick(entry.item));
    if (this.pool.length === 0) this.disarm();
    return gone;
  }

  /**
   * The crest. The pool is taken before the await, so mid-flight arrivals ride the next wave. Answers the count filed (0 when
   * no flush ran) and re-throws a refusal after seating the refused items.
   */
  async tick(nowMs: number, force = false): Promise<number> {
    const { retry } = this.sinks;
    if ("cause" in retry) this.rejoin((entry) => retry.cause(entry.item) !== entry.cause);
    if (!this.shouldFlush(nowMs, force)) return 0;
    const wave = this.pool;
    this.pool = [];
    const wasDue = this.due;
    this.disarm();
    this.flushing = true;
    this.inFlight = wave.length;
    try {
      const filed = await this.sinks.flush(wave.map((entry) => entry.item));
      this.settle(wave.length);
      return filed;
    } catch (error) {
      const named = error instanceof FlushRefusal ? new Set(error.items as readonly T[]) : null;
      const refused = named ? wave.filter((entry) => named.has(entry.item)) : wave;
      if (refused.length < wave.length) this.settle(wave.length - refused.length);
      if ("cause" in retry) this.hold(refused, retry.cause);
      else {
        this.backOff(refused, nowMs, retry.rng);
        // a requeued wave that had waited out its cap stays due: the backoff alone holds it
        if (wasDue && this.pool.length > 0) {
          this.disarm();
          this.due = true;
        }
      }
      throw error;
    } finally {
      this.flushing = false;
      this.inFlight = 0;
      this.publish();
    }
  }

  private publish(): void {
    const tap = this.sinks.wave;
    tap?.port.moved(tap.road, () => {
      const { depth, held, spilled, deadLettered, drained } = this.stats();
      return { road: tap.road, family: this.family, depth: depth + this.inFlight, reserve: held, drops: spilled + deadLettered, drained };
    });
  }

  private arm(): void {
    if (this.cap || this.due || this.pool.length === 0) return;
    const handle = this.sinks.pace.set(() => {
      this.cap = null;
      this.due = true;
    }, this.gate.maxWaitMs);
    this.cap = { handle };
  }

  private settle(filed: number): void {
    this.drained += filed;
    this.failures = 0;
    const room = this.gate.maxDepth - this.pool.length;
    if (!this.sinks.refill || room <= 0) return;
    for (const item of this.sinks.refill(room)) this.pool.push({ item, refusals: 0 });
    this.arm();
  }

  private hold(refused: readonly Entry<T>[], cause: (item: T) => string): void {
    const dead: T[] = [];
    for (const entry of refused) {
      if (++entry.refusals > this.gate.maxRetries) {
        dead.push(entry.item);
        continue;
      }
      entry.cause = cause(entry.item);
      this.held.push(entry);
    }
    if (dead.length) this.deadLetter(dead);
  }

  private backOff(refused: Entry<T>[], nowMs: number, rng: () => number): void {
    if (++this.failures > this.gate.maxRetries) {
      this.deadLetter(refused.map((entry) => entry.item));
      this.failures = 0;
      return;
    }
    this.requeue(refused);
    const cap = Math.min(this.gate.backoffBaseMs * 2 ** (this.failures - 1), this.gate.backoffMaxMs);
    this.backoffUntilMs = nowMs + rng() * cap;
  }

  private rejoin(pick: (entry: Entry<T>) => boolean): number {
    const back: Entry<T>[] = [];
    const still: Entry<T>[] = [];
    for (const entry of this.held) (pick(entry) ? back : still).push(entry);
    if (back.length === 0) return 0;
    this.held = still;
    this.requeue(back);
    return back.length;
  }

  /** Back in ahead of new arrivals; what overflows the bound spills. */
  private requeue(entries: Entry<T>[]): void {
    this.pool = entries.concat(this.pool);
    this.arm();
    if (this.pool.length <= this.gate.maxDepth) return;
    this.spill(this.pool.splice(this.gate.maxDepth).map((entry) => entry.item));
  }

  private deadLetter(items: readonly T[]): void {
    if (this.sinks.onDeadLetter) this.sinks.onDeadLetter(items);
    else this.deadLettered += items.length;
  }

  private spill(items: readonly T[]): void {
    if (this.sinks.onOverflow) this.sinks.onOverflow(items);
    else this.spilled += items.length;
    this.publish();
  }
}
