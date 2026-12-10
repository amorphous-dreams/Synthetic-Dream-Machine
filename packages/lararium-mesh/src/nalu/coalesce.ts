/**
 * The COALESCE seat: the newest state per key wins and intermediates drop. A mark carries the key alone; the run reads the
 * live source when it starts.
 *
 * Per key: a mark on a clean key owes one run; a mark on an armed or queued key changes nothing; a mark on a running key owes
 * exactly one more. The `lanes` port says how keys share the host: "one" drain runs keys one at a time in the order they came
 * due and yields between them; "per-key" lets each key fly on its own, where the sink allows concurrent keys.
 *
 * With no `pacing` the seat is level-triggered and timer-free: the first run starts in a microtask, or, under
 * `start: "host-task"`, the key stays armed for one yield to the host (`yieldPort`), so every mark that lands before the host
 * comes back folds into that one run and no timer holds the key; `flush()` brings it due at once. With `pacing`, a timer at
 * the edge holds the key first: `windowMs` runs from the first mark and never resets, so a storm cannot starve a key;
 * `quietMs`, where named, lets the key fire sooner once its marks stop. A paced run that comes due on an idle seat starts
 * inside the timer's own turn.
 */

import type { NaluFamily, Pace, ReportPort, YieldPort } from "./ports.js";
import type { WaveTap } from "./wave.js";

export interface Pacing {
  readonly pace: Pace;
  readonly windowMs: number;
  readonly quietMs?: number;
}

export interface CoalesceOptions<K> {
  readonly run: (key: K, signal: AbortSignal) => unknown;
  readonly yieldPort: YieldPort;
  readonly report: ReportPort;
  readonly pacing?: Pacing;
  /** Where an unpaced run starts: in a microtask (default), or after one host yield, which folds a whole host task's marks. */
  readonly start?: "microtask" | "host-task";
  /** Default "one". */
  readonly lanes?: "one" | "per-key";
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
  window?: unknown;
  quiet?: unknown;
}

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null | undefined)?.then === "function";

export class CoalesceSeat<K> {
  readonly family: NaluFamily = "coalesce";
  private readonly keys = new Map<K, KeyState>();
  private readonly queue: K[] = [];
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

  mark(key: K): void {
    if (this.cancel.signal.aborted) return;
    const state = this.keys.get(key);
    if (state) {
      this.folded++;
      if (state.phase === "running") state.dirty = true;
      else if (state.phase === "armed") this.rearmQuiet(key, state);
      return;
    }
    this.admit(key);
    this.publish();
  }

  /** Counters for the wave: keys owed, runs ended, marks folded into a run already owed. */
  stats(): { readonly depth: number; readonly drained: number; readonly dropped: number } {
    return { depth: this.keys.size, drained: this.runs, dropped: this.folded };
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
    for (const [key, state] of this.keys) {
      if (state.phase === "running") continue;
      this.disarm(state);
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
    return this.draining || this.flights > 0;
  }

  private wake(waiters: Array<() => void>): void {
    for (const resolve of waiters.splice(0)) resolve();
  }

  private admit(key: K): void {
    const state: KeyState = { phase: "armed", dirty: false };
    this.keys.set(key, state);
    const { pacing } = this.options;
    if (!pacing) {
      if (this.options.start === "host-task") {
        // The key stays armed until the host comes back; `flush` brings it due sooner. A yield that faults still brings
        // it due: the host's refusal to yield never strands a key.
        void this.options.yieldPort().catch((error: unknown) => this.report(error, key)).then(() => this.due(key, state));
        return;
      }
      state.phase = "queued";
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
      return;
    }
    state.window = pacing.pace.set(() => this.due(key, state), pacing.windowMs);
    this.rearmQuiet(key, state);
  }

  private rearmQuiet(key: K, state: KeyState): void {
    const { pacing } = this.options;
    if (pacing?.quietMs === undefined) return;
    if (state.quiet !== undefined) pacing.pace.clear(state.quiet);
    state.quiet = pacing.pace.set(() => this.due(key, state), pacing.quietMs);
  }

  private disarm(state: KeyState): void {
    const pace = this.options.pacing?.pace;
    if (state.window !== undefined) pace?.clear(state.window);
    if (state.quiet !== undefined) pace?.clear(state.quiet);
    delete state.window;
    delete state.quiet;
  }

  private due(key: K, state: KeyState): void {
    if (state.phase !== "armed" || this.keys.get(key) !== state) return;
    this.disarm(state);
    state.phase = "queued";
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

  private async fly(key: K, state: KeyState): Promise<void> {
    try {
      if (this.keys.get(key) !== state) return; // settled before it started
      const run = this.runKey(key, state);
      if (run) await run;
    } finally {
      this.flights--;
      if (!this.busy()) this.wake(this.idleWaiters);
    }
  }

  /** One run of one key. A synchronous run ends in the caller's turn; a thenable one answers the promise of its end. */
  private runKey(key: K, state: KeyState): Promise<void> | undefined {
    state.phase = "running";
    const began = this.options.now?.();
    const end = (): void => {
      this.runs++;
      if (began !== undefined) this.longest = Math.max(this.longest ?? 0, this.options.now!() - began);
      this.keys.delete(key);
      this.wake(this.endWaiters);
      if (state.dirty && !this.cancel.signal.aborted) this.admit(key);
      this.publish();
    };
    const fail = (error: unknown): void => {
      this.report(error, key);
      end();
    };
    try {
      const run = this.options.run(key, this.cancel.signal);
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
        if (run) await run;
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
