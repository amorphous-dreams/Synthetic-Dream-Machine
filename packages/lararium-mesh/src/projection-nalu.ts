/**
 * projection-nalu — the pattern integrity behind the four nalus.
 *
 * A sovereign SOURCE's state, carried by a gated wave, FLUSHED to a substrate SINK:
 *   `SOURCE → forward-pass → NALU gate → SINK`
 * `role = capability ≠ platform` — the engine is fixed; the SINK is the injected capability.
 * Four live instances: node lararium → disk · browser lararium → DOM · chat → mempalace ·
 * node lararium → git (git-nalu.ts: waves accumulate, crests coalesce, raises reconcile per repo).
 *
 * TWO GATE-FAMILIES — CONSERVED, not arbitrary. A three-domain rhyme (
 * physiology · earth-systems · human-systems) shows both families running TOGETHER in one
 * substrate everywhere: a neuron is graded(coalesce) on its dendrites + spiking(accumulate) on its
 * axon; a hydrograph is baseflow(coalesce) + stormflow(accumulate); a ledger zeroes its temporary
 * accounts(coalesce) while rolling permanent ones forward(accumulate). KEEP THEM DISTINCT:
 *
 *   • ACCUMULATE (durable) — heterogeneous, every item conserved, buffer → batch-flush, durable
 *     RESERVE under load, a refractory lockout buying ordering + no-backflow. Biology's name:
 *     "integrate-and-fire". Engine: {@link CaptureNalu} (capture-nalu.ts) — ceiling + spill-to-
 *     reserve + backoff + dead-letter + RRP←reserve refill (latched, demand-mobilized — the
 *     synaptic vesicle-pool rhyme). LAW: whoever holds the reserve holds the backpressure risk.
 *   • COALESCE (transient) — homogeneous frames, NEWEST supersedes, the unflushed FADES (the
 *     decay-envelope — the bell), no reserve (a dropped intermediate is the correct dual of
 *     accumulate's every-one-delivered, NOT a weakness). The refractory lockout must NOT apply
 *     here — it would stall the freshest frame. Engine: {@link CoalesceGate} (below).
 *
 * FACETS the survey named — held as shared vocabulary, NOT all built (YIN; grow on demand):
 *   - flush-REDUCER: deliver | fold/net (settlement netting) | zero (the accounting close) |
 *     supersede-decay (the bell).
 *   - flush-TRIGGER: threshold/pressure | periodic | nested-periodic (= the Aperture ladder, a
 *     colotomic hierarchy of flush-clocks) | incremental/min-viable-chunk | event | deferred-low-load
 *     (sleep consolidation = off-peak compaction).
 *   - fill-adaptive batch (Frank–Starling) · deferral-is-a-priced-trade · negotiated-schedule-
 *     under-contention (subak water-temple — local-first, no global valve).
 * Guards the rhymes named: SUPERCOOLING (full buffer, no nucleation trigger → metastable, work
 * undrained — a gate needs an explicit trigger, never just a full buffer) · HIATUS (the sink is a
 * lossy projection — dropped writes are intrinsic, surface them).
 *
 * Spine vocabulary (biogeochem): pool · flux · reservoir · residence-time (τ = X/I fixes latency).
 *
 * Canon: lar:///ha.ka.ba/lararium/api/lararium/projection-nalu
 */

// The accumulate-family engine + its gate live in capture-nalu.ts (the accumulate sibling of
// CoalesceGate below); both are exported from the mesh barrel alongside this module.
import { adaptWindow } from "./gate-tuning.js";
import type { WindowServo } from "./gate-tuning.js";
import { yieldToHost } from "./host-task.js";

/** Which family a projection's gate belongs to — the conserved dichotomy. */
export type GateFamily = "accumulate" | "coalesce";

/**
 * The one thing every projection-nalu gate shares — its family discriminant. A MARKER only: no
 * base class, no shared behavior (the engines stay distinct — accumulate's `enqueue(value)` + WAL
 * reserve vs coalesce's valueless `mark()` + decay are the correct duals, never to be force-merged).
 * The tag lets a holder reason about the dichotomy in types rather than only in canon prose.
 */
export interface ProjectionGate {
  readonly family: GateFamily;
}

type TimerHandle = ReturnType<typeof setTimeout>;

/**
 * The COALESCE-family gate. A burst of `mark()`s within a small window collapses to ONE flush;
 * the newest SOURCE state wins and intermediates fade. The flush reads the live source lazily
 * (snapshot at crest), so `mark()` carries no value — it only says "the source moved". No reserve,
 * no backoff, no dead-letter: a dropped intermediate frame is correct, not a loss. `rev` is a
 * monotone frame counter so a SINK can drop a stale frame that overtakes a newer one.
 *
 * The DOM projection's gate, extracted from its open-coded timer/dirty/rev. The trigger here runs
 * `periodic` (a coalesce window); the trigger taxonomy's other shapes grow on demand.
 *
 * SELF-CLOCK (opt-in by return type): an `onFlush` that returns a promise holds the crest in flight
 * until it settles (the git instance's crest awaits its votum answer). Marks during the flight set
 * dirty and arm nothing; the settle arms one window for them, so one crest flies at a time and the
 * next reads the newest source. A rejection reaches `onError`. A `void` flush keeps the timer-only
 * behavior unchanged.
 */
export interface CoalesceGateOptions {
  /** the coalesce window (ms): a burst of marks within it collapses to one flush. */
  readonly windowMs: number;
  /** the crest — snapshot the live SOURCE and deliver it to the SINK. `rev` runs monotone. A
   *  returned promise holds the crest in flight until it settles (the self-clock above). */
  readonly onFlush: (rev: number) => void | PromiseLike<unknown>;
  /** a held crest that rejected, with its rev. Default: `console.error`. */
  readonly onError?: (error: unknown, rev: number) => void;
  /** timer shore (deterministic tests); defaults to setTimeout / clearTimeout. */
  readonly setTimer?: (fn: () => void, ms: number) => TimerHandle;
  readonly clearTimer?: (h: TimerHandle) => void;
}

export class CoalesceGate implements ProjectionGate {
  readonly family: GateFamily = "coalesce";
  private dirty = false;
  private rev = 0;
  private timer: TimerHandle | null = null;
  /** a crest whose promise has yet to settle: marks wait for it. */
  private inflight = false;
  private readonly windowMs: number;
  private readonly onFlush: (rev: number) => void | PromiseLike<unknown>;
  private readonly onError: (error: unknown, rev: number) => void;
  private readonly setTimer: (fn: () => void, ms: number) => TimerHandle;
  private readonly clearTimer: (h: TimerHandle) => void;

  constructor(opts: CoalesceGateOptions) {
    this.windowMs = opts.windowMs;
    this.onFlush = opts.onFlush;
    this.onError = opts.onError ?? ((error, rev) => console.error("[CoalesceGate] crest failed", rev, error));
    // PACING: the coalescing window groups marks into a projection flush.
    this.setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = opts.clearTimer ?? ((h) => clearTimeout(h));
  }

  /** The SOURCE moved — coalesce: a burst of marks arms a single deferred flush. */
  mark(): void {
    this.dirty = true;
    if (this.inflight) return; // the flight's settle arms the window for this mark
    if (this.timer === null) this.timer = this.setTimer(() => this.fire(), this.windowMs);
  }

  /** Current frame counter (last delivered rev). */
  revision(): number {
    return this.rev;
  }

  private fire(): void {
    this.timer = null;
    if (!this.dirty) return;
    this.dirty = false;
    const rev = ++this.rev;
    const crest = this.onFlush(rev);
    if (crest === undefined || typeof (crest as PromiseLike<unknown>).then !== "function") return;
    this.inflight = true;
    void Promise.resolve(crest)
      .catch((error: unknown) => this.onError(error, rev))
      .finally(() => {
        this.inflight = false;
        if (this.dirty && this.timer === null) this.timer = this.setTimer(() => this.fire(), this.windowMs);
      });
  }

  /** Stop the gate — clears any armed flush; no final frame (teardown). */
  dispose(): void {
    if (this.timer !== null) this.clearTimer(this.timer);
    this.timer = null;
    this.dirty = false;
  }
}

/**
 * The COALESCE-family gate, KEYED + DEBOUNCE — the disk projection's gate. Where {@link
 * CoalesceGate} runs one window-from-first-mark over a single source, this runs a DEBOUNCE timer
 * PER KEY: each `mark(key)` resets that key's timer, so a burst of changes to one carrier root
 * settles into ONE flush after the changes stop (the trailing-debounce trigger — it lets a MOVE's
 * source-tombstone and destination-add coalesce into one reconcile that sees the final owner). The
 * flush reconciles the live source for that key lazily, so `mark(key)` carries no value. Same
 * coalesce family: newest-state-per-key wins, intermediates drop, no reserve.
 */
export interface KeyedCoalesceGateOptions<K> {
  /** debounce delay (ms): a key's flush fires this long after its LAST mark (settle, not window).
   *  With a `servo`, this is the STARTING window — the servo then tracks it to load. */
  readonly debounceMs: number;
  /** OPT-IN progress-guarantee (ms): the `auditTime` cap. Pure debounce STARVES under an unbroken
   *  storm (the timer resets forever, the flush never fires — Mogul–Ramakrishnan receive-livelock).
   *  When set, a key fires at the EARLIER of (settle = `debounceMs` of quiet) or (`maxWaitMs` since
   *  its FIRST mark) — so under continuous load it fires AT LEAST every `maxWaitMs`, always at the
   *  latest state. Absent → pure debounce (settle-only), unchanged. */
  readonly maxWaitMs?: number;
  /** the crest for one key — reconcile/snapshot the live source for `key` against the sink. With a
   *  `servo`, return the reconcile PROMISE so the gate can self-clock + measure its true cost. */
  readonly onFlush: (key: K) => void | Promise<void>;
  /** timer shore (deterministic tests); defaults to setTimeout / clearTimeout. */
  readonly setTimer?: (fn: () => void, ms: number) => TimerHandle;
  readonly clearTimer?: (h: TimerHandle) => void;
  /** OPT-IN self-regulation (the reconcile gate only — NOT a display gate). When present, the gate
   *  self-clocks on the prior flush's completion (Nagle/triple-buffer: never reconcile a key while
   *  its prior reconcile drains) and servos `debounceMs` via {@link adaptWindow} on the EWMA'd
   *  reconcile cost. Absent → fixed-debounce behavior, unchanged. */
  readonly servo?: WindowServo;
  /** clock for cost measurement (servo only); default performance.now. */
  readonly now?: () => number;
  /** EWMA smoothing factor for the cost signal (servo only); default 0.2. */
  readonly ewmaAlpha?: number;
}

export class KeyedCoalesceGate<K> implements ProjectionGate {
  readonly family: GateFamily = "coalesce";
  private readonly timers = new Map<K, TimerHandle>();
  private debounceMs: number;
  private readonly maxWaitMs: number | undefined;
  private readonly maxTimers = new Map<K, TimerHandle>();
  private readonly onFlush: (key: K) => void | Promise<void>;
  private readonly setTimer: (fn: () => void, ms: number) => TimerHandle;
  private readonly clearTimer: (h: TimerHandle) => void;
  // Servo state (inert when no servo configured).
  private readonly servo: WindowServo | undefined;
  private readonly now: () => number;
  private readonly ewmaAlpha: number;
  private readonly inflight = new Set<K>();
  private readonly dirty = new Set<K>();
  private ewmaCostMs: number;
  private disposed = false;

  constructor(opts: KeyedCoalesceGateOptions<K>) {
    this.debounceMs = opts.debounceMs;
    this.maxWaitMs = opts.maxWaitMs;
    this.onFlush = opts.onFlush;
    // PACING: debounce and max-wait timers schedule projection flushes, not refusal.
    this.setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = opts.clearTimer ?? ((h) => clearTimeout(h));
    this.servo = opts.servo;
    // This flush's own local cost measurement (the servo's adaptive window) — never a
    // cross-vessel or persisted comparison — so the default clock reads monotonic: a wall-clock
    // jump must not distort the EWMA the servo steers by.
    this.now = opts.now ?? (() => performance.now());
    this.ewmaAlpha = opts.ewmaAlpha ?? 0.2;
    this.ewmaCostMs = opts.servo ? opts.servo.targetMs : 0; // seed at target → no adapt before data
  }

  /** The source moved at `key` — DEBOUNCE: reset the key's timer so a burst settles into one flush.
   *  With a servo, a change arriving while this key's flush DRAINS rides the next wave (self-clock). */
  mark(key: K): void {
    if (this.servo && this.inflight.has(key)) {
      this.dirty.add(key);
      return;
    }
    const existing = this.timers.get(key);
    if (existing !== undefined) this.clearTimer(existing);
    this.timers.set(key, this.setTimer(() => this.fire(key), this.debounceMs));
    // auditTime progress-guarantee: a NON-resetting cap armed on the FIRST mark, so an unbroken
    // storm fires at least every `maxWaitMs` instead of starving the flush forever (livelock).
    if (this.maxWaitMs !== undefined && !this.maxTimers.has(key)) {
      this.maxTimers.set(key, this.setTimer(() => this.fire(key), this.maxWaitMs));
    }
  }

  /** Timer expiry for one key. No servo → fire-and-forget (fixed behavior). Servo → self-clock the
   *  flush, EWMA its cost, grow/shrink the window via adaptWindow, then re-arm if changes arrived. */
  private fire(key: K): void {
    const dt = this.timers.get(key);
    if (dt !== undefined) { this.clearTimer(dt); this.timers.delete(key); }
    const mt = this.maxTimers.get(key);
    if (mt !== undefined) { this.clearTimer(mt); this.maxTimers.delete(key); }
    if (!this.servo) {
      void this.onFlush(key);
      return;
    }
    this.inflight.add(key);
    const t0 = this.now();
    // `Promise.resolve().then(...)` (not `Promise.resolve(onFlush(...))`) so a SYNCHRONOUS throw
    // from onFlush rides the promise chain into `.finally` — else `inflight` would leak the key
    // forever and every future mark(key) would route to `dirty` and never fire.
    void Promise.resolve().then(() => this.onFlush(key)).finally(() => {
      this.inflight.delete(key);
      const cost = this.now() - t0;
      this.ewmaCostMs = this.ewmaAlpha * cost + (1 - this.ewmaAlpha) * this.ewmaCostMs;
      this.debounceMs = adaptWindow(this.debounceMs, this.ewmaCostMs, this.servo!);
      if (!this.disposed && this.dirty.delete(key)) this.mark(key);
    });
  }

  /** Count of keys with a flush still armed (debouncing). */
  pending(): number {
    return this.timers.size;
  }

  /** The current (servo-tracked) debounce window in ms — observability of the breathing threshold. */
  windowMs(): number {
    return this.debounceMs;
  }

  /** Stop the gate — clears every armed flush; pending coalesced flushes lawfully drop (teardown). */
  dispose(): void {
    this.disposed = true;
    for (const t of this.timers.values()) this.clearTimer(t);
    for (const t of this.maxTimers.values()) this.clearTimer(t);
    this.timers.clear();
    this.maxTimers.clear();
    this.dirty.clear();
  }
}

export interface KeyedReconcileGateOptions<K> {
  /** Reconcile the live source for `key` against the sink, reading the state that stands when it runs. */
  readonly reconcile: (key: K, signal: AbortSignal) => void | Promise<void>;
  /** The host-task yield between reconciles; defaults to `yieldToHost`. */
  readonly yieldFn?: () => Promise<void>;
  /** A reconcile that threw (with its key), or a host yield that rejected (no key). Default: `console.error`. */
  readonly onError?: (error: unknown, key: K | undefined) => void;
  /** The clock the drain measures each reconcile's span with (ms); defaults to `performance.now`. It measures, never decides. */
  readonly now?: () => number;
}

/**
 * THE DRAIN'S BREATH: how many reconciles ended since the gate stood, and the longest span one ran (null until one ended). A
 * wait on the drain reads progress off `ended` and derives any stall window from `longestMs`, so no caller guesses a window.
 */
export interface ReconcileBreath { readonly ended: number; readonly longestMs: number | null }

interface ReconcileRecord {
  queued: boolean;
  running: boolean;
  dirty: boolean;
}

/**
 * A level-triggered reconcile queue with no timer. Per key, two states: RUNNING and DIRTY.
 *   - a mark on a clean key queues one reconcile;
 *   - a mark on a queued key changes nothing (the reconcile it waits for reads the latest state);
 *   - a mark on a running key sets it dirty, and a dirty key runs exactly once more on completion.
 * So M marks to one key cost at most M + 1 reconciles and no storm of marks can starve one.
 *
 * ONE DRAIN owns the queue from its first key until the queue empties: keys reconcile one at a time in
 * first-marked order, and the drain yields to the host between reconciles, so a vessel message or an
 * operator's invocation takes the next slice. A mark that arrives while the drain yields joins the
 * queue the drain already owns; it never starts a second one.
 *
 * The first reconcile after an idle gate starts in a microtask: a caller that marks many keys in one
 * synchronous turn (a mount scan) finishes its turn before any reconcile runs.
 *
 * A reconcile that throws, and a host yield that rejects, are reported through `onError` and the drain
 * continues. `settle()` stops admission, drops what waits, and resolves when the running reconcile
 * completes; the records hold truth, so a dropped observation costs one later reconcile.
 */
export class KeyedReconcileGate<K> {
  private readonly records = new Map<K, ReconcileRecord>();
  private readonly queue: K[] = [];
  private readonly reconcile: (key: K, signal: AbortSignal) => void | Promise<void>;
  private readonly yieldFn: () => Promise<void>;
  private readonly onError: (error: unknown, key: K | undefined) => void;
  /** True from the moment a drain is scheduled until it finds the queue empty. */
  private draining = false;
  /** True while one reconcile call is in flight. */
  private reconciling = false;
  private stopped = false;
  private idleWaiters: Array<() => void> = [];
  private settleWaiters: Array<() => void> = [];
  /** Told at `settle()`: each running reconcile receives its signal, and the drain stops awaiting one that never ends by it. */
  private readonly cancel = new AbortController();
  private readonly cancelled = new Promise<void>((resolve) => this.cancel.signal.addEventListener("abort", () => resolve(), { once: true }));
  /** Keys whose running reconcile the cancellation told and the drain left behind (it had not ended by the signal). */
  private abandoned: K[] = [];
  private readonly now: () => number;
  private endedCount = 0;
  private longest: number | null = null;
  private endWaiters: Array<() => void> = [];

  constructor(options: KeyedReconcileGateOptions<K>) {
    this.now = options.now ?? (() => performance.now());
    this.reconcile = options.reconcile;
    this.yieldFn = options.yieldFn ?? yieldToHost;
    this.onError = options.onError ?? ((error, key) => console.error("[KeyedReconcileGate] reconcile failed", key, error));
  }

  mark(key: K): void {
    if (this.stopped) return;
    const record = this.records.get(key);
    if (record?.running) {
      record.dirty = true;
      return;
    }
    if (record?.queued) return;
    this.records.set(key, { queued: true, running: false, dirty: false });
    this.queue.push(key);
    if (this.draining) return;
    this.draining = true;
    void Promise.resolve().then(() => this.drain());
  }

  /** Resolve when no reconcile runs and no key waits in the queue. */
  idle(): Promise<void> {
    if (!this.draining) return Promise.resolve();
    return new Promise((resolve) => this.idleWaiters.push(resolve));
  }

  /** The drain's breath: reconciles ended, and the longest span one ran. */
  breath(): ReconcileBreath {
    return { ended: this.endedCount, longestMs: this.longest };
  }

  /**
   * Resolve when the next reconcile ends (or the drain goes idle or settles), with no timer: a wait's breath. Null while no
   * drain runs, since no reconcile will end until a mark arrives; a waiter that looped on an at-once answer would spin.
   */
  nextEnded(): Promise<void> | null {
    if (!this.draining) return null;
    return new Promise((resolve) => this.endWaiters.push(resolve));
  }

  /** The keys queued or running now, in no promised order: what a drain still owes. */
  pending(): K[] {
    return [...this.records.keys()];
  }

  /**
   * Stop admission, drop queued observations, and tell the running reconcile to end (its `signal` aborts). The wait rests on
   * that telling and on no timer: a reconcile that ends by the signal ends the wait; one that never observes it (the joint:
   * it sits at an await the signal cannot reach) is left behind and named in the answer, its work still unwinding unobserved.
   * Answers the keys left behind (empty where every reconcile ended itself).
   */
  settle(): Promise<K[]> {
    this.stopped = true;
    this.cancel.abort();
    this.queue.length = 0;
    for (const [key, record] of this.records) {
      if (record.running) record.dirty = false;
      else this.records.delete(key);
    }
    if (!this.reconciling) return Promise.resolve([]);
    return new Promise((resolve) => this.settleWaiters.push(() => resolve(this.abandoned)));
  }

  private report(error: unknown, key: K | undefined): void {
    try { this.onError(error, key); }
    catch (reportError) { console.error("[KeyedReconcileGate] error reporter failed", reportError); }
  }

  private async drain(): Promise<void> {
    try {
      while (!this.stopped && this.queue.length > 0) {
        const key = this.queue.shift()!;
        const record = this.records.get(key);
        if (!record) continue;
        record.queued = false;
        record.running = true;
        this.reconciling = true;
        const began = this.now();
        try {
          const run = Promise.resolve().then(() => this.reconcile(key, this.cancel.signal));
          let ended = false;
          run.then(() => { ended = true; }, () => { ended = true; });
          await Promise.race([run, this.cancelled]);
          // Told: a reconcile that observes the signal gets one host turn to end by it; a clock decides nothing here.
          if (!ended) await Promise.race([run.catch(() => undefined), yieldToHost()]);
          if (!ended) {
            this.abandoned.push(key);
            run.catch((error) => this.report(error, key));
          }
        } catch (error) {
          this.report(error, key);
        }
        record.running = false;
        this.reconciling = false;
        const span = this.now() - began;
        this.endedCount++;
        if (Number.isFinite(span) && span >= 0 && (this.longest === null || span > this.longest)) this.longest = span;
        for (const resolve of this.endWaiters.splice(0)) resolve();
        if (!this.stopped && record.dirty) {
          record.dirty = false;
          record.queued = true;
          this.queue.push(key);
        } else {
          this.records.delete(key);
        }
        if (this.stopped) break;
        if (this.queue.length > 0) {
          try { await this.yieldFn(); }
          catch (error) { this.report(error, undefined); }
        }
      }
    } finally {
      this.draining = false;
      for (const resolve of this.settleWaiters.splice(0)) resolve();
      for (const resolve of this.idleWaiters.splice(0)) resolve();
      for (const resolve of this.endWaiters.splice(0)) resolve();
    }
  }
}
