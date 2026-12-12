/**
 * lar-event-bus-impl — the ONE concrete LarEventBus, standing in @lararium/node.
 *
 * The LarEventBus interface it implements stays platform-blind in @lararium/mesh;
 * every vessel this runtime opens inherits the SAME bus (equal vessels: capability
 * differs by grant, never by hull).
 *
 * Architecture:
 *   Layer 1: ingress rings, one per source (crdt, vm, session, tool)
 *   Layer 2: the drain — an arrival on any ring owes ONE drain on the host's next task: drain → dispatch, rings in
 *            priority order, each ring in arrival order
 *   Layer 3: observers registered via subscribe() / listenOnce()
 *
 * NO CLOCK PULSES THE BUS. An arrival schedules the drain, arrivals inside one host task drain together, and an arrival
 * during a drain owes the next one. A quiet bus arms nothing and emits nothing.
 *
 * CRDT constraint: merges are always-commit. race() cancels further delivery
 * of losing streams but does NOT roll back any Automerge ops already applied.
 *
 * Runtime lifecycle:
 *   1. Construct
 *   2. Call start() — opens the drain (arrivals before it wait in their rings)
 *   3. Adapters call enqueueToRing() / emit() to feed events
 *   4. stop() closes the drain and cancels all branch tasks
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/lar-event-bus-impl
 */

import type { Cancelable, LarEventStream, IngressRingDescriptor, LarEventBus } from "@lararium/mesh/lar-event-bus";

// ---------------------------------------------------------------------------
// Internal types
// ---------------------------------------------------------------------------

type Handler<T = unknown> = (event: T) => void;

interface IngressRing {
  descriptor: IngressRingDescriptor;
  queue:      Array<{ eventType: string; event: unknown }>;
}

// ---------------------------------------------------------------------------
// LarEventBusImpl
// ---------------------------------------------------------------------------

export class LarEventBusImpl implements LarEventBus {
  private readonly subscriptions = new Map<string, Set<Handler>>();
  private readonly rings         = new Map<string, IngressRing>();
  private readonly branchTasks   = new Set<Cancelable>();
  private running                = false;
  /** An arrival or a `nextTick` ask owes a drain that the host has not yet run. */
  private drainOwed              = false;
  private tickResolvers:         Array<() => void> = [];

  // -------------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------------

  start(): void {
    if (this.running) return;
    this.running = true;
    if ([...this.rings.values()].some((ring) => ring.queue.length > 0) || this.tickResolvers.length > 0) this._oweDrain();
  }

  stop(): void {
    this.running = false;
    for (const task of this.branchTasks) task.cancel();
    this.branchTasks.clear();
  }

  // -------------------------------------------------------------------------
  // LarEventBus interface
  // -------------------------------------------------------------------------

  subscribe<T>(eventType: string, handler: (event: T) => void): Cancelable {
    let handlers = this.subscriptions.get(eventType);
    if (!handlers) {
      handlers = new Set();
      this.subscriptions.set(eventType, handlers);
    }
    const h = handler as Handler;
    handlers.add(h);
    return {
      cancel: () => {
        this.subscriptions.get(eventType)?.delete(h);
      },
    };
  }

  listenOnce<T>(eventType: string): Promise<T> {
    return new Promise<T>((resolve) => {
      let sub: Cancelable;
      sub = this.subscribe<T>(eventType, (event) => {
        sub.cancel();
        resolve(event);
      });
    });
  }

  async race<T>(...streams: LarEventStream<T>[]): Promise<T> {
    return new Promise<T>((resolve) => {
      let settled = false;
      const subs: Cancelable[] = [];

      for (const stream of streams) {
        const sub = this.subscribe<T>(stream.eventType, (event) => {
          if (settled) return;
          settled = true;
          for (const s of subs) s.cancel();
          resolve(event);
        });
        subs.push(sub);
      }
    });
  }

  branch(task: () => Promise<void>): Cancelable {
    let cancelled = false;
    const cancelable: Cancelable = {
      cancel: () => {
        cancelled = true;
        this.branchTasks.delete(cancelable);
      },
    };
    this.branchTasks.add(cancelable);

    task().then(() => {
      this.branchTasks.delete(cancelable);
    }).catch((err) => {
      if (!cancelled) console.error("[LarEventBus] branch task error:", err);
      this.branchTasks.delete(cancelable);
    });

    return cancelable;
  }

  nextTick(): Promise<void> {
    return new Promise<void>((resolve) => {
      this.tickResolvers.push(resolve);
      this._oweDrain();
    });
  }

  emit<T>(eventType: string, event: T): void {
    const handlers = this.subscriptions.get(eventType);
    if (!handlers) return;
    for (const handler of handlers) {
      try { handler(event); }
      catch (err) { console.error(`[LarEventBus] handler error (${eventType}):`, err); }
    }
  }

  registerRing(descriptor: IngressRingDescriptor): void {
    if (!this.rings.has(descriptor.name)) {
      this.rings.set(descriptor.name, { descriptor, queue: [] });
    }
  }

  /**
   * Enqueue an event onto a named ingress ring.
   * Called by adapters (CrdtIngressAdapter, SessionAdapter, etc.).
   * If the ring is at capacity, the oldest event is shed (backpressure).
   */
  enqueueToRing(ringName: string, eventType: string, event: unknown): void {
    const ring = this.rings.get(ringName);
    if (!ring) return;
    if (ring.queue.length >= ring.descriptor.depth) {
      ring.queue.shift(); // shed oldest under backpressure
    }
    ring.queue.push({ eventType, event });
    this._oweDrain();
  }

  // -------------------------------------------------------------------------
  // The drain
  // -------------------------------------------------------------------------

  /** Owe one drain on the host's next task; a drain already owed covers this arrival too. */
  private _oweDrain(): void {
    if (!this.running || this.drainOwed) return;
    this.drainOwed = true;
    setImmediate(() => {
      this.drainOwed = false;
      if (this.running) this._drain();
    });
  }

  private _drain(): void {
    // Drain all rings in priority order (lower number = drained first). An arrival a handler raises lands in its ring
    // after this drain took its events, and owes the next drain.
    const sorted = Array.from(this.rings.values())
      .sort((a, b) => a.descriptor.priority - b.descriptor.priority);
    const taken = sorted.map((ring) => ring.queue.splice(0));
    for (const events of taken) {
      for (const { eventType, event } of events) {
        this.emit(eventType, event);
      }
    }

    // Resolve nextTick() awaiters
    const resolvers = this.tickResolvers.splice(0);
    for (const resolve of resolvers) resolve();
  }
}

// ---------------------------------------------------------------------------
// Default ingress ring descriptors
// ---------------------------------------------------------------------------

/** Standard ring descriptors. Import and pass to registerRing() on bus init. */
export const DEFAULT_RINGS: IngressRingDescriptor[] = [
  { name: "session-ring", priority: 1, depth: 256  },
  { name: "crdt-ring",    priority: 2, depth: 512  },
  { name: "vm-ring",      priority: 3, depth: 256  },
  { name: "tool-ring",    priority: 4, depth: 128  },
];
