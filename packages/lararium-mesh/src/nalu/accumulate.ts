/**
 * The ACCUMULATE seat: every item conserved. `enqueue` is bounded and never blocks; the first arrival owes one drain, which
 * waits one host task (`yieldPort`) so every arrival of that task folds in, then takes one wave, flushes it, and yields before
 * it takes the next. Arrivals during a flight ride the wave after it lands. No clock and no depth threshold decides: a lone
 * item drains as surely as a full pool.
 *
 * WHO RIDES: the owner's `pick` where one stands (which waiting items ride together); else everyone waiting, up to the seat's
 * REACH. No number sets the reach: it starts unbounded, a wave the sink refused whole (a plain throw, nobody named) halves it,
 * and a wave that landed at the reach doubles it. Whoever does not ride keeps their place ahead of every later arrival.
 *
 * A refusal rests the refused items HELD:
 *   - with a CAUSE (`retry.cause`), under the key each reads at refusal; an item rejoins, ahead of new arrivals, once that key
 *     reads different when a drain starts or the owner calls `wake()` on a named change.
 *   - with no cause to read, until the person's `retry()` (or `release`).
 * No host turn retries a held item on its own. Past `maxRetries` an item dead-letters.
 *
 * EVERY ACCEPTED ASK STAYS ACCOUNTED. An overflowed or dead-lettered item goes to the owner's durable sink where one stands;
 * where none stands, the seat KEEPS its payload in a named sink of its own (`kept()`, `takeKept()`), never a bare count.
 * Three waits name three different quiets: `rested()` — no drain owed or running (held items may remain); `drained()` — the
 * pool, the flight and HELD all read empty, the seat owes nothing in hand; `durable()` — drained, and nothing rests in the
 * seat's own kept sink, so every accepted item was filed or handed to a durable sink.
 */

import type { NaluFamily, ReportPort, YieldPort } from "./ports.js";
import type { WaveTap } from "./wave.js";

export interface FlushGate {
  /** ceiling of the hot pool; past it items spill to the reserve */
  readonly maxDepth: number;
  /** refusals a held item survives */
  readonly maxRetries: number;
}

/** The pool one seat holds in memory before it spills, and the refusals an item survives. */
export const PONO_FLUSH_GATE: FlushGate = {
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
  /** the waiting items that ride together in the next wave, read off everyone waiting; whoever it leaves out waits in place.
   *  An empty answer, or a throw (reported), sends the first item alone, so the queue always advances. */
  readonly pick?: (waiting: readonly T[]) => readonly T[];
  /** the cause a refused item holds on; absent, a refusal holds until `retry()` */
  readonly retry?: RetryRoad<T>;
  /** hands the host its next slice before each wave */
  readonly yieldPort: YieldPort;
  /** where a refused wave's fault lands */
  readonly report: ReportPort;
  /** the durable reserve for overflow. Absent: the seat keeps the payload in `kept().overflow`. */
  readonly onOverflow?: (items: readonly T[]) => void;
  /** the durable quarantine. Absent: the seat keeps the payload in `kept().deadLetter`. */
  readonly onDeadLetter?: (items: readonly T[]) => void;
  /** pull up to `room` items back from the reserve after a landing */
  readonly refill?: (room: number) => readonly T[];
  /** Publishes this seat's wave at each arrival, after each wave and at each spill. */
  readonly wave?: WaveTap;
}

/** What the seat keeps in hand for want of a durable sink: every overflowed and dead-lettered payload. */
export interface AccumulateKept<T> {
  readonly overflow: readonly T[];
  readonly deadLetter: readonly T[];
}

export interface AccumulateStats {
  readonly depth: number;
  readonly failures: number;
  /** items overflowed into the seat's own kept sink (no durable reserve stood) */
  readonly spilled: number;
  /** items dead-lettered into the seat's own kept sink (no durable quarantine stood) */
  readonly deadLettered: number;
  /** items resting under their cause */
  readonly held: number;
  /** items filed since the seat stood */
  readonly drained: number;
  /** the most items the next unpicked wave takes, as landings and whole-wave refusals taught it; null while nothing bounds it */
  readonly reach: number | null;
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
  private reach = Number.POSITIVE_INFINITY;
  private failures = 0;
  private spilled = 0;
  private deadLettered = 0;
  private drained_ = 0;
  private waiters: Array<() => void> = [];
  /** waiters on an empty hand (`drained`) and on an empty hand plus an empty kept sink (`durable`) */
  private handWaiters: Array<{ readonly durable: boolean; readonly resolve: () => void }> = [];
  private keptOverflow: T[] = [];
  private keptDeadLetter: T[] = [];

  constructor(
    private readonly sinks: AccumulateSinks<T>,
    private gate: FlushGate = PONO_FLUSH_GATE,
  ) {}

  /** The owner's new bounds on the pool and on retries. */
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
    return { depth: this.pool.length, failures, spilled, deadLettered, held: this.held.length, drained: this.drained_, reach: Number.isFinite(this.reach) ? this.reach : null };
  }

  /** Resolve once no drain stands owed or runs: the pool reads empty, or the seat closed. Held items do not hold this. */
  rested(): Promise<void> {
    if (!this.draining) return Promise.resolve();
    return new Promise((resolve) => this.waiters.push(resolve));
  }

  /** Resolve once the seat holds nothing in hand: the pool, the flight and HELD read empty. A held item holds this until it
   *  files, dead-letters, or the owner drops it; closing the seat never answers it. */
  drained(): Promise<void> {
    return this.handQuiet(false);
  }

  /** Resolve once drained and the seat's own kept sink reads empty: every accepted item filed or reached a durable sink. */
  durable(): Promise<void> {
    return this.handQuiet(true);
  }

  /** The payloads the seat keeps for want of a durable sink. */
  kept(): AccumulateKept<T> {
    return { overflow: [...this.keptOverflow], deadLetter: [...this.keptDeadLetter] };
  }

  /** Take the kept payloads out of the seat (the owner files them elsewhere); the kept sink reads empty after. */
  takeKept(): AccumulateKept<T> {
    const taken = { overflow: this.keptOverflow, deadLetter: this.keptDeadLetter };
    this.keptOverflow = [];
    this.keptDeadLetter = [];
    this.checkHand();
    return taken;
  }

  private handEmpty(): boolean {
    return !this.draining && this.pool.length === 0 && this.inFlight === 0 && this.held.length === 0;
  }

  private handQuiet(durable: boolean): Promise<void> {
    if (this.handEmpty() && (!durable || (this.keptOverflow.length === 0 && this.keptDeadLetter.length === 0))) return Promise.resolve();
    return new Promise((resolve) => this.handWaiters.push({ durable, resolve }));
  }

  private checkHand(): void {
    if (!this.handEmpty() || this.handWaiters.length === 0) return;
    const keptEmpty = this.keptOverflow.length === 0 && this.keptDeadLetter.length === 0;
    const still: typeof this.handWaiters = [];
    for (const waiter of this.handWaiters) {
      if (waiter.durable && !keptEmpty) still.push(waiter);
      else waiter.resolve();
    }
    this.handWaiters = still;
  }

  /** Held items the predicate picks rejoin now, their refusal counts kept. Answers how many. */
  release(pick: (item: T) => boolean): number {
    return this.rejoin((entry) => pick(entry.item));
  }

  /** Items a flight carried and nobody judged go back ahead of every waiting one; no refusal counts against them. */
  restore(items: readonly T[]): void {
    if (items.length === 0) return;
    this.requeue(items.map((item) => ({ item, refusals: 0 })));
    this.owe();
  }

  /** Items the predicate picks leave the pool and the held set. Answers what left. */
  drop(pick: (item: T) => boolean): T[] {
    const gone = [...this.pool, ...this.held].filter((entry) => pick(entry.item)).map((entry) => entry.item);
    this.pool = this.pool.filter((entry) => !pick(entry.item));
    this.held = this.held.filter((entry) => !pick(entry.item));
    this.checkHand();
    return gone;
  }

  /** One drain stands owed per arrival road; a drain already owed or running takes the new items in its own loop. */
  private owe(): void {
    if (this.draining || this.closed) return;
    this.draining = true;
    void this.drain();
  }

  /**
   * THE DRAIN: one host yield, then one wave at a time until the pool reads empty. Each wave is taken before the await,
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
        await this.wave(this.take());
        if (this.pool.length > 0) await this.sinks.yieldPort();
      }
    } finally {
      this.draining = false;
      const waiters = this.waiters;
      this.waiters = [];
      for (const resolve of waiters) resolve();
      this.checkHand();
    }
  }

  /** The next wave's riders leave the pool; the rest keep their order. */
  private take(): Entry<T>[] {
    const { pick } = this.sinks;
    if (!pick) return this.pool.splice(0, this.reach);
    let chosen: ReadonlySet<T> = new Set();
    try {
      chosen = new Set(pick(this.pool.map((entry) => entry.item)));
    } catch (error) {
      this.sinks.report(error, this.pool.slice(0, 1).map((entry) => entry.item));
    }
    const riders = this.pool.filter((entry) => chosen.has(entry.item));
    if (riders.length === 0) return this.pool.splice(0, 1);
    this.pool = this.pool.filter((entry) => !chosen.has(entry.item));
    return riders;
  }

  private async wave(wave: Entry<T>[]): Promise<void> {
    this.inFlight = wave.length;
    try {
      await this.sinks.flush(wave.map((entry) => entry.item));
      if (wave.length >= this.reach) this.reach *= 2;
      this.settle(wave.length);
    } catch (error) {
      const named = error instanceof FlushRefusal ? new Set(error.items as readonly T[]) : null;
      if (!named) this.reach = Math.max(1, Math.floor(wave.length / 2));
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
    else { this.keptDeadLetter.push(...items); this.deadLettered += items.length; }
  }

  private spill(items: readonly T[]): void {
    if (this.sinks.onOverflow) this.sinks.onOverflow(items);
    else { this.keptOverflow.push(...items); this.spilled += items.length; }
    this.publish();
  }
}
