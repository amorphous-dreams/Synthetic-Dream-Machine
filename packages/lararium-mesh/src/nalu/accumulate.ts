/**
 * The ACCUMULATE seat: every item conserved. `enqueue` is bounded and never blocks; the first arrival owes one drain, which
 * waits one host task (`yieldPort`) so every arrival of that task folds in, then takes at most `depth` items as one wave,
 * flushes it, and yields before it takes the next. Arrivals during a flight ride the wave after it lands. No clock and no
 * depth threshold decides: a lone item drains as surely as a full pool.
 *
 * A refusal rests the refused items HELD:
 *   - with a CAUSE (`retry.cause`), under the key each reads at refusal; an item rejoins, ahead of new arrivals, once that key
 *     reads different when a drain starts or the owner calls `wake()` on a named change.
 *   - with no cause to read, until the person's `retry()` (or `release`).
 * No host turn retries a held item on its own. Past `maxRetries` an item dead-letters.
 */

import type { NaluFamily, ReportPort, YieldPort } from "./ports.js";
import type { WaveTap } from "./wave.js";

export interface FlushGate {
  /** the most items one wave takes */
  readonly depth: number;
  /** ceiling of the hot pool; past it items spill to the reserve */
  readonly maxDepth: number;
  /** refusals a held item survives */
  readonly maxRetries: number;
}

/** Waves of up to 32, and 8x depth of surge headroom. */
export const PONO_FLUSH_GATE: FlushGate = {
  depth: 32,
  maxDepth: 256,
  maxRetries: 5,
};

/** A flush that filed part of its wave throws this, naming the rest; a plain throw refuses the whole wave. */
export class FlushRefusal<T> extends Error {
  constructor(readonly items: readonly T[], message = `flush refused ${items.length} item(s)`) {
    super(message);
    this.name = "FlushRefusal";
  }
}

export interface RetryRoad<T> {
  readonly cause: (item: T) => string;
}

export interface AccumulateSinks<T> {
  /** file a wave and answer the count filed; throw to refuse it.
   *  A short count files the whole wave; name a remainder through FlushRefusal. */
  readonly flush: (wave: readonly T[]) => Promise<number>;
  /** the cause a refused item holds on; absent, a refusal holds until `retry()` */
  readonly retry?: RetryRoad<T>;
  /** hands the host its next slice before each wave */
  readonly yieldPort: YieldPort;
  /** where a refused wave's fault lands */
  readonly report: ReportPort;
  /** the durable reserve for overflow. Absent: the drop counts in `spilled`. */
  readonly onOverflow?: (items: readonly T[]) => void;
  /** the durable quarantine. Absent: the drop counts in `deadLettered`. */
  readonly onDeadLetter?: (items: readonly T[]) => void;
  /** pull up to `room` items back from the reserve after a landing */
  readonly refill?: (room: number) => readonly T[];
  /** Publishes this seat's wave at each arrival, after each wave and at each spill. */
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
  /** a drain stands owed or runs */
  private draining = false;
  private closed = false;
  /** items the running flush holds: the wave still counts them as owed */
  private inFlight = 0;
  private failures = 0;
  private spilled = 0;
  private deadLettered = 0;
  private drained_ = 0;
  private waiters: Array<() => void> = [];

  constructor(
    private readonly sinks: AccumulateSinks<T>,
    private gate: FlushGate = PONO_FLUSH_GATE,
  ) {}

  /** The owner's new bound; the next wave takes by it. */
  setGate(gate: FlushGate): void {
    this.gate = gate;
  }

  enqueue(item: T): void {
    if (this.pool.length >= this.gate.maxDepth) this.spill([item]);
    else {
      this.pool.push({ item, refusals: 0 });
      this.publish();
    }
    this.owe();
  }

  /** A named cause moved: held items whose cause reads different rejoin, and a drain runs for them. */
  wake(): void {
    this.owe();
  }

  /** The person's retry: every held item rejoins, its refusal count kept. Answers how many. */
  retry(): number {
    return this.rejoin(() => true);
  }

  /** Admit no further wave (teardown). The pool and the held set keep their items; a running flush ends on its own. */
  close(): void {
    this.closed = true;
  }

  depth(): number {
    return this.pool.length;
  }

  stats(): AccumulateStats {
    const { failures, spilled, deadLettered } = this;
    return { depth: this.pool.length, failures, spilled, deadLettered, held: this.held.length, drained: this.drained_ };
  }

  /** Resolve once no drain stands owed or runs: the pool reads empty, or the seat closed. Held items do not hold this. */
  drained(): Promise<void> {
    if (!this.draining) return Promise.resolve();
    return new Promise((resolve) => this.waiters.push(resolve));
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
    return gone;
  }

  /** One drain stands owed per arrival road; a drain already owed or running takes the new items in its own loop. */
  private owe(): void {
    if (this.draining || this.closed) return;
    this.draining = true;
    void this.drain();
  }

  /**
   * THE DRAIN: one host yield, then waves of at most `depth` until the pool reads empty. Each wave is taken before the await,
   * so arrivals during its flight ride the next. A refused wave seats its refused items held and the drain moves on.
   */
  private async drain(): Promise<void> {
    try {
      await this.sinks.yieldPort();
      for (;;) {
        if (this.closed) return;
        const { retry } = this.sinks;
        if (retry) this.rejoin((entry) => retry.cause(entry.item) !== entry.cause);
        if (this.pool.length === 0) return;
        await this.wave(this.pool.splice(0, Math.max(1, this.gate.depth)));
        if (this.pool.length > 0) await this.sinks.yieldPort();
      }
    } finally {
      this.draining = false;
      const waiters = this.waiters;
      this.waiters = [];
      for (const resolve of waiters) resolve();
    }
  }

  private async wave(wave: Entry<T>[]): Promise<void> {
    this.inFlight = wave.length;
    try {
      await this.sinks.flush(wave.map((entry) => entry.item));
      this.settle(wave.length);
    } catch (error) {
      const named = error instanceof FlushRefusal ? new Set(error.items as readonly T[]) : null;
      const refused = named ? wave.filter((entry) => named.has(entry.item)) : wave;
      if (refused.length < wave.length) this.settle(wave.length - refused.length);
      this.failures++;
      this.hold(refused);
      this.sinks.report(error, refused.map((entry) => entry.item));
    } finally {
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

  private settle(filed: number): void {
    this.drained_ += filed;
    this.failures = 0;
    const room = this.gate.maxDepth - this.pool.length;
    if (!this.sinks.refill || room <= 0) return;
    for (const item of this.sinks.refill(room)) this.pool.push({ item, refusals: 0 });
  }

  private hold(refused: readonly Entry<T>[]): void {
    const cause = this.sinks.retry?.cause;
    const dead: T[] = [];
    for (const entry of refused) {
      if (++entry.refusals > this.gate.maxRetries) {
        dead.push(entry.item);
        continue;
      }
      entry.cause = cause ? cause(entry.item) : "";
      this.held.push(entry);
    }
    if (dead.length) this.deadLetter(dead);
  }

  private rejoin(pick: (entry: Entry<T>) => boolean): number {
    const back: Entry<T>[] = [];
    const still: Entry<T>[] = [];
    for (const entry of this.held) (pick(entry) ? back : still).push(entry);
    if (back.length === 0) return 0;
    this.held = still;
    this.requeue(back);
    this.owe();
    return back.length;
  }

  /** Back in ahead of new arrivals; what overflows the bound spills. */
  private requeue(entries: Entry<T>[]): void {
    this.pool = entries.concat(this.pool);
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
