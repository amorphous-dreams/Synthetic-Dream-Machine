/**
 * The COALESCE seat: the newest state per key wins and intermediates drop. A mark carries the key alone; the run reads the
 * live source when it starts.
 *
 * Per key: a mark on a clean key owes one run; a mark on an armed or queued key changes nothing; a mark on a running key owes
 * exactly one more. The `lanes` port says how keys share the host: "one" drain runs keys one at a time in the order they came
 * due and yields between them; "per-key" lets each key fly on its own, where the sink allows concurrent keys; a count N lets
 * at most N keys fly at once, a due key waiting in arrival order and starting as any flight ends — each slot frees on its own
 * run's completion, so one run that never ends holds one slot and never the others.
 *
 * `withdraw(key)` ends one key's ask: a waiting key leaves, a running key's signal aborts and its slot frees at once. A run
 * that never observes its signal stays named in `leftBehind()` until it ends; its late end lands unheard.
 *
 * The seat runs level-triggered and timer-free: the first run starts in a microtask, or, under `start: "host-task"`, the
 * key stays armed for one yield to the host (`yieldPort`), so every mark that lands before the host comes back folds into
 * that one run; `flush()` brings it due at once. A mark during a run owes exactly one more, so a storm folds and a slow sink
 * spaces its own runs: no clock holds a key.
 */

import type { NaluFamily, ReportPort, YieldPort } from "./ports.js";
import type { WaveTap } from "./wave.js";

export interface CoalesceOptions<K> {
  readonly run: (key: K, signal: AbortSignal) => unknown;
  readonly yieldPort: YieldPort;
  readonly report: ReportPort;
  /** Where an unpaced run starts: in a microtask (default), or after one host yield, which folds a whole host task's marks. */
  readonly start?: "microtask" | "host-task";
  /** Default "one". A count bounds how many keys fly at once. */
  readonly lanes?: "one" | "per-key" | number;
  /** Measures each run's span for {@link CoalesceSeat.breath}; it decides nothing. */
  readonly now?: () => number;
  /** Publishes this seat's wave as a key is admitted and after each run ends. */
  readonly wave?: WaveTap;
}

/** Runs ended since the seat stood, and the longest span one ran (null until measured). */
export interface Breath {
  readonly ended: number;
  readonly longestMs: number | null;
}

interface KeyState {
  phase: "armed" | "queued" | "running";
  dirty: boolean;
  /** every ask on this key said it repeats: whoever stands next asks it again, so {@link CoalesceSeat.shed} may let it go */
  repeats?: boolean;
  /** the running run's own signal: the seat's settle or this key's withdrawal aborts it */
  ctl?: AbortController;
  /** frees the run's slot ahead of its end, on withdrawal */
  release?: () => void;
  withdrawn?: boolean;
}

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null | undefined)?.then === "function";

export class CoalesceSeat<K> {
  readonly family: NaluFamily = "coalesce";
  private readonly keys = new Map<K, KeyState>();
  private readonly queue: K[] = [];
  /** due keys waiting a counted lane, in arrival order */
  private readonly waiting: Array<[K, KeyState]> = [];
  /** withdrawn runs that have not ended */
  private readonly left = new Map<K, KeyState>();
  private readonly cancel = new AbortController();
  private draining = false;
  /** runs flying on their own lanes ("per-key") */
  private flights = 0;
  private runs = 0;
  private folded = 0;
  private longest: number | null = null;
  private idleWaiters: Array<() => void> = [];
  private endWaiters: Array<() => void> = [];

  constructor(private readonly options: CoalesceOptions<K>) {}

  /** `repeats` names an ask the next stand makes again by itself. One plain ask on the key makes it owed whatever else asked. */
  mark(key: K, how: { readonly repeats?: boolean } = {}): void {
    if (this.cancel.signal.aborted) return;
    const state = this.keys.get(key);
    if (state) {
      if (how.repeats !== true) state.repeats = false;
      this.folded++;
      if (state.phase === "running") state.dirty = true;
      return;
    }
    this.admit(key, how.repeats === true);
    this.publish();
  }

  /** Let go of every waiting key whose asks all repeat, for a seat about to leave. Answers how many left; a running key stays. */
  shed(): number {
    let left = 0;
    for (const [key, state] of [...this.keys]) if (state.repeats === true && state.phase !== "running" && this.withdraw(key)) left++;
    return left;
  }

  /** Counters for the wave: keys owed, runs ended, marks folded into a run already owed. */
  stats(): { readonly depth: number; readonly drained: number; readonly dropped: number } {
    return { depth: this.keys.size, drained: this.runs, dropped: this.folded };
  }

  /** Withdrawn runs that have not ended yet: each ignored its signal so far. */
  leftBehind(): K[] {
    return [...this.left.keys()];
  }

  /**
   * End one key's ask. A key armed or waiting leaves without a run; a running key's signal aborts and its lane frees now, and
   * its run, until it ends, reads in `leftBehind()`. Answers whether the key stood owed.
   */
  withdraw(key: K): boolean {
    const state = this.keys.get(key);
    if (!state) return false;
    this.keys.delete(key);
    state.withdrawn = true;
    state.dirty = false;
    const at = this.waiting.findIndex(([, waiting]) => waiting === state);
    if (at >= 0) this.waiting.splice(at, 1);
    if (state.phase === "running") {
      this.left.set(key, state);
      state.ctl?.abort();
      state.release?.();
    }
    this.wake(this.endWaiters);
    this.publish();
    return true;
  }

  /** The keys armed, queued or running now. */
  pending(): K[] {
    return [...this.keys.keys()];
  }

  /** Bring every armed key due now: a barrier calls this before it declares sync. */
  flush(): Promise<void> {
    for (const [key, state] of [...this.keys]) if (state.phase === "armed") this.due(key, state);
    return this.idle();
  }

  /** Resolve when no key is queued or running. A key still armed behind its pace does not hold this. */
  idle(): Promise<void> {
    if (!this.busy()) return Promise.resolve();
    return new Promise((resolve) => this.idleWaiters.push(resolve));
  }

  /**
   * WAIT ON ONE KEY ALONE: a key waiting its turn runs next, and the wait ends once that key stands owed no run, however many
   * others still wait. A key owed nothing answers at once.
   */
  async reached(key: K): Promise<void> {
    while (this.keys.has(key) && !this.cancel.signal.aborted) {
      const at = this.queue.indexOf(key);
      if (at > 0) { this.queue.splice(at, 1); this.queue.unshift(key); }
      await new Promise<void>((resolve) => this.endWaiters.push(resolve));
    }
  }

  breath(): Breath {
    return { ended: this.runs, longestMs: this.longest };
  }

  /** Resolve when the next run ends. Null while nothing is queued or running: a waiter looping on an at-once answer spins. */
  nextEnded(): Promise<void> | null {
    if (!this.busy()) return null;
    return new Promise((resolve) => this.endWaiters.push(resolve));
  }

  /**
   * Stop admission, drop what waits and abort the running run's signal. Resolves once the drain ends or the host has had one
   * slice to end it; a run that never observes the signal is left behind and named in the answer.
   */
  async settle(): Promise<K[]> {
    this.cancel.abort();
    this.queue.length = 0;
    this.waiting.length = 0;
    for (const [key, state] of this.keys) {
      if (state.phase === "running") { state.ctl?.abort(); continue; }
      this.keys.delete(key);
    }
    if (this.busy()) await Promise.race([this.idle(), this.options.yieldPort()]);
    const left = [...this.keys.keys()];
    // a run left behind must not strand the waiters
    this.wake(this.endWaiters);
    this.wake(this.idleWaiters);
    return left;
  }

  private busy(): boolean {
    return this.draining || this.flights > 0 || this.waiting.length > 0;
  }

  private wake(waiters: Array<() => void>): void {
    for (const resolve of waiters.splice(0)) resolve();
  }

  private admit(key: K, repeats = false): void {
    const state: KeyState = { phase: "armed", dirty: false, repeats };
    this.keys.set(key, state);
    if (this.options.start === "host-task") {
      // The key stays armed until the host comes back; `flush` brings it due sooner. A yield that faults still brings
      // it due: the host's refusal to yield never strands a key.
      void this.options.yieldPort().catch((error: unknown) => this.report(error, key)).then(() => this.due(key, state));
      return;
    }
    state.phase = "queued";
    if (typeof this.options.lanes === "number") {
      this.waiting.push([key, state]);
      void Promise.resolve().then(() => this.launch());
      return;
    }
    if (this.options.lanes === "per-key") {
      this.flights++;
      void Promise.resolve().then(() => this.fly(key, state));
      return;
    }
    this.queue.push(key);
    if (!this.draining) {
      this.draining = true;
      void Promise.resolve().then(() => this.drain());
    }
  }

  private due(key: K, state: KeyState): void {
    if (state.phase !== "armed" || this.keys.get(key) !== state) return;
    state.phase = "queued";
    if (typeof this.options.lanes === "number") {
      this.waiting.push([key, state]);
      this.launch();
      return;
    }
    if (this.options.lanes === "per-key") {
      this.flights++;
      void this.fly(key, state);
      return;
    }
    this.queue.push(key);
    if (this.draining) return;
    this.draining = true;
    void this.drain();
  }

  /** Start waiting keys while a counted lane stands free. A key withdrawn or settled while it waited starts nothing. */
  private launch(): void {
    const width = Math.max(1, Math.floor(this.options.lanes as number));
    while (this.flights < width && this.waiting.length > 0) {
      const [key, state] = this.waiting.shift()!;
      if (this.keys.get(key) !== state) continue;
      this.flights++;
      void this.fly(key, state);
    }
  }

  private async fly(key: K, state: KeyState): Promise<void> {
    try {
      if (this.keys.get(key) !== state) return; // settled or withdrawn before it started
      const run = this.runKey(key, state);
      if (run) await this.held(run, state);
    } finally {
      this.flights--;
      if (typeof this.options.lanes === "number") this.launch();
      if (!this.busy()) this.wake(this.idleWaiters);
    }
  }

  /** A run's hold on its lane: its end, or its withdrawal, whichever comes first. */
  private held(run: Promise<void>, state: KeyState): Promise<void> {
    if (state.withdrawn) return Promise.resolve();
    return Promise.race([run, new Promise<void>((resolve) => { state.release = resolve; })]);
  }

  /** One run of one key. A synchronous run ends in the caller's turn; a thenable one answers the promise of its end. */
  private runKey(key: K, state: KeyState): Promise<void> | undefined {
    state.phase = "running";
    const ctl = new AbortController();
    state.ctl = ctl;
    if (this.cancel.signal.aborted) ctl.abort();
    const began = this.options.now?.();
    const end = (): void => {
      if (state.withdrawn) {                   // a withdrawn run's late end lands unheard
        if (this.left.get(key) === state) this.left.delete(key);
        return;
      }
      this.runs++;
      if (began !== undefined) this.longest = Math.max(this.longest ?? 0, this.options.now!() - began);
      this.keys.delete(key);
      this.wake(this.endWaiters);
      if (state.dirty && !this.cancel.signal.aborted) this.admit(key);
      this.publish();
    };
    const fail = (error: unknown): void => {
      if (!state.withdrawn) this.report(error, key);   // a withdrawn run's refusal answers its own abort
      end();
    };
    try {
      const run = this.options.run(key, ctl.signal);
      if (isThenable(run)) return Promise.resolve(run).then(end, fail);
      end();
    } catch (error) {
      fail(error);
    }
    return undefined;
  }

  private publish(): void {
    const tap = this.options.wave;
    tap?.port.moved(tap.road, () => {
      const { depth, drained, dropped } = this.stats();
      return { road: tap.road, family: this.family, depth, reserve: 0, drops: dropped, drained };
    });
  }

  private report(error: unknown, at: unknown): void {
    // A reporter that throws must not end the drain; its own fault surfaces on the host's unhandled path.
    try { this.options.report(error, at); }
    catch (fault) { void Promise.reject(fault); }
  }

  private async drain(): Promise<void> {
    try {
      while (this.queue.length > 0) {
        const key = this.queue.shift()!;
        const state = this.keys.get(key);
        if (!state) continue;
        const run = this.runKey(key, state);
        if (run) await this.held(run, state);
        if (this.queue.length > 0) {
          try { await this.options.yieldPort(); }
          catch (error) { this.report(error, undefined); }
        }
      }
    } finally {
      this.draining = false;
      if (!this.busy()) this.wake(this.idleWaiters);
    }
  }
}
