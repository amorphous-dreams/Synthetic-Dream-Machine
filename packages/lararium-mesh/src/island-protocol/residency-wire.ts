/**
 * island-protocol/residency-wire — the pool's eviction, the residency op and the wear-actor ask, each with its answer.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-residency-wire
 */

// ── Eviction command (sovereign-worker: policy in worker, mechanism at the pool) ──
// The daemon WORKER owns residency POLICY (who/what to evict, gated by keyhive). The
// pool MECHANISM (mount/teardown of main-thread lanes) stays main-side. So the worker
// INITIATES an eviction by sending this command; the main pool obeys + acks. The worker
// holds a CAPABILITY (this channel) to the pool, never the pool itself.

/** Island → vessel: the worker commands the main pool to evict (unmount) a bag's lane. */
export interface DaemonMsg_EvictRequest {
  type: "daemon:evict-request";
  requestId: string;
  /** The bag (lar: URI) whose live lane the pool should tear down. */
  bagId: string;
}

/** Vessel → island: the pool's ack for an evict-request. */
export interface DaemonMsg_EvictResult {
  type: "daemon:evict-result";
  requestId: string;
  ok: boolean;
  error?: string;
}

/**
 * Island → vessel: the worker commands a residency-state op on the main-resident
 * BagStowage (sovereign-worker: the worker holds the keyhive-gated POLICY,
 * the manager + its LRU/reachability MECHANISM stays at the resource/main). The
 * worker's residency verb (register-cold) posts this fire-and-forget — the
 * grant records as policy; main executes. (`residency` stats — a read — stays main
 * pending the askMain research.)
 */
export interface DaemonMsg_ResidencyOp {
  type: "daemon:residency-op";
  requestId: string;
  op: "register-cold";
  bagId: string;
}

/**
 * Island → vessel: the actor a face derives for one document, for the island's own Repo (`WireIdentity.actor` under the
 * island's `replica`, minted at its boot). The derivation's secrets stay with the vessel; the actor alone crosses.
 */
export interface DaemonMsg_WearActorRequest {
  type: "daemon:wear-actor-request";
  requestId: string;
  face: string | null;
  documentId: string;
  replica: string;
}

/** Vessel → island: the derived actor, or the refusal that stands in its place (`worn-face-unwritable`). */
export interface DaemonMsg_WearActorResult {
  type: "daemon:wear-actor-result";
  requestId: string;
  actor?: string;
  refusal?: string;
}

/** Vessel → island: ack for a residency-op. */
export interface DaemonMsg_ResidencyOpResult {
  type: "daemon:residency-op-result";
  requestId: string;
  ok: boolean;
  error?: string;
}

export function mkDaemonEvictResult(opts: { requestId: string; ok: boolean; error?: string }): DaemonMsg_EvictResult {
  const msg: DaemonMsg_EvictResult = {
    type: "daemon:evict-result",
    requestId: opts.requestId,
    ok:        opts.ok,
  };
  if (opts.error !== undefined) msg.error = opts.error;
  return msg;
}

export function mkDaemonResidencyOp(opts: {
  requestId: string;
  op: "register-cold";
  bagId: string;
}): DaemonMsg_ResidencyOp {
  const msg: DaemonMsg_ResidencyOp = {
    type: "daemon:residency-op",
    requestId: opts.requestId,
    op:        opts.op,
    bagId:     opts.bagId,
  };
  return msg;
}

export function mkDaemonResidencyOpResult(opts: { requestId: string; ok: boolean; error?: string }): DaemonMsg_ResidencyOpResult {
  const msg: DaemonMsg_ResidencyOpResult = {
    type: "daemon:residency-op-result",
    requestId: opts.requestId,
    ok:        opts.ok,
  };
  if (opts.error !== undefined) msg.error = opts.error;
  return msg;
}
