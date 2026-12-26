/**
 * vessel-host — shared vessel↔island transport primitives.
 *
 * The pool-collapse foundation (pair 4): the request/reply handshake logic —
 * register listener, await a matching message, clean up — lived twice
 * (node pool `_sendAndAwait`, browser pool `_awaitMsg`). It lives once here. The
 * platform supplies only the `subscribe`/`send` closures; the correlation logic
 * stays platform-blind.
 *
 * Home: this is pure island-protocol transport (no TW5), so it lives in mesh —
 * the package that owns the protocol — not tw5. Both pools already import mesh.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/vessel-host
 */

import { isIslandToVesselMsg } from "./island-protocol.js";
import type { IslandToVesselMsg } from "./island-protocol.js";

// ── VesselWorkerHandle — platform-blind handle over a spawned island worker ───
//
// One abstraction over `worker_threads.Worker` (node) and `Worker` (browser).
// `listen`/`onError` return an unsubscribe so one-shot handshakes (awaitIslandMsg)
// clean up without leaking listeners. The canonical home is mesh (transport,
// no TW5) — daemon VM + pool both compose it.

export interface VesselWorkerHandle {
  post(msg: unknown, transfer?: unknown[]): void;
  listen(onMessage: (raw: unknown) => void): () => void;
  /** The worker's fault. A handle whose worker already ended by one tells a later listener too, so no wait begins past the end. */
  onError(cb: (err: Error) => void): () => void;
  /**
   * The worker's EXIT, named: a worker that exits answers nothing further, so every ask waiting on it ends at once by
   * name, never at a clock. A node worker names its exit code; a browser Worker gives no exit event, so its handle names
   * the exit its own `terminate` makes. Returns an unsubscribe. A handle that declares none says nothing of an exit.
   */
  onExit?(cb: (why: string) => void): () => void;
  terminate(): void;
  /**
   * What the island's BOUND RECORD grants, read at ask time (a lift may stand a member late and drop it at teardown).
   * The pool answers a `receipt:request` from its main Repo only where this reads `receipt: true`; a handle that
   * declares none grants none. Where the record lacks `receipt` the pool stays silent and the island's own worker
   * answers with its named refusal: exactly one party answers each requestId.
   */
  readonly grants?: () => { readonly receipt: boolean };
}

// ── VesselIslandHost — the pool's platform shore ──────────────────────────────
//
// Everything platform-specific the pool needs, as composition: worker spawn,
// sync-channel creation. No island the pool spawns keeps a store: the vessel's Repo
// rests every document once. `awaitReady` flags the browser ES-
// module worker's WASM-load handshake (node omits it). Held capabilities
// (mainRepo, diskMirrorGrant, hotCap) ride pool config, not this shore.

export interface VesselIslandHost {
  /**
   * Spawn a fresh island worker (closes over the platform worker URL). `session: true` names a SESSION's
   * island: the host hands that worker NONE of the vessel's own doors (the fetch door, the receipt capability, the
   * custody write door). A session island reaches the vessel through its scoped view alone. `name` names the thread after
   * the wiki it runs, so the platform's own thread list tells one island from another.
   */
  spawnWorker(opts?: { readonly session?: boolean; readonly name?: string }): VesselWorkerHandle;
  /** Create a sync channel; the pool keeps mainPort, transfers syncPort. */
  newSyncChannel(): { mainPort: MessagePort; syncPort: MessagePort };
  /** Browser ES-module workers signal "ready" before manifest; node omits. */
  awaitReady?: boolean;
}

export interface AwaitIslandMsgOpts<T extends IslandToVesselMsg> {
  /** The island→vessel message type to wait for (e.g. "ea", "teardown:ack"). */
  expectedType: T["type"];
  /**
   * Message types that settle the wait by REJECTION (e.g. "fault") — the
   * island named its own failure; the wait surfaces it immediately.
   */
  rejectOnTypes?: readonly IslandToVesselMsg["type"][];
  /** A narrower rejection: the message this predicate names settles the wait by rejection (a teardown's own fault, never any fault). */
  rejectOn?: (msg: IslandToVesselMsg) => boolean;
  /** Register a message handler; return its unsubscribe. */
  subscribe: (handler: (raw: unknown) => void) => () => void;
  /** Optionally register an error handler; return its unsubscribe. */
  subscribeError?: (handler: (err: Error) => void) => () => void;
  /** Optionally fire the outbound message AFTER the listener registers (no race). */
  send?: () => void;
  /**
   * THE SUPERVISOR'S END (clockless pattern P; sol-deep A11): a worker wedged alive (a tight wasm loop) gives no message,
   * fault, error or exit, so the host outside it holds this signal; its abort ends the wait by the signal's reason, and a
   * message the island sends afterward finds no listener.
   */
  signal?: AbortSignal;
}

/**
 * Await the first island→vessel message whose `type` matches `expectedType`.
 * Registers the listener BEFORE sending (when `send` provided) so a fast reply
 * cannot slip the gap. Cleans up every listener on settle. NO CLOCK DECIDES ABSENCE (causal-island law): the wait ends
 * on the expected message, a rejecting one, the worker's error or exit (`subscribeError`), or the supervisor's `signal`;
 * a mounting island still loading (a 22 MB working doc after a cold boot) keeps it open.
 */
export function awaitIslandMsg<T extends IslandToVesselMsg>(opts: AwaitIslandMsgOpts<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const offs: Array<() => void> = [];
    const cleanup = (): void => { for (const off of offs) off(); };

    offs.push(opts.subscribe((raw) => {
      if (!isIslandToVesselMsg(raw)) return;
      if (opts.rejectOnTypes?.includes(raw.type) || opts.rejectOn?.(raw) === true) {
        cleanup();
        const detail = (raw as { error?: string }).error;
        reject(new Error(
          `[vessel-host] ${raw.type} while waiting for ${opts.expectedType}${detail ? `: ${detail}` : ""}`,
        ));
        return;
      }
      if (raw.type !== opts.expectedType) return;
      cleanup();
      resolve(raw as T);
    }));
    if (opts.subscribeError) {
      offs.push(opts.subscribeError((err) => { cleanup(); reject(err); }));
    }
    if (opts.signal) {
      const signal = opts.signal;
      const ended = (): void => {
        cleanup();
        reject(signal.reason instanceof Error ? signal.reason : new Error(`[vessel-host] the wait for ${opts.expectedType} ended: ${String(signal.reason ?? "aborted")}`));
      };
      if (signal.aborted) { ended(); return; }
      signal.addEventListener("abort", ended, { once: true });
      offs.push(() => signal.removeEventListener("abort", ended));
    }

    opts.send?.();
  });
}
