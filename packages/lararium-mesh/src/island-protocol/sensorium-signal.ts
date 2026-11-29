/**
 * island-protocol/sensorium-signal — the cap-owned sensorium read signal.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-sensorium-signal
 */

/**
 * Vessel → wiki island: one sensorium read-signal ridden over the worker wire. The message
 * TYPE carries the cap-owned signal name (`sensorium:<cap-verb>`), so the kernel's dispatch delivers it
 * STRAIGHT to the island cap that claims it. The wire admits the namespace without enumerating a vessel's
 * possible sensory acts; each cap owns its own verbs. The island answers on its `sensorium:frame` event
 * (IslandMsg_Event), correlated by `requestId`; the vessel routes that frame back through onWorkerEvent.
 * Read-only end to end — no field of this message writes.
 */
export interface WikiMsg_SensoriumSignal {
  type: SensoriumSignalType;
  requestId: string;
  /** verb fields (recall's text/sigilHead/likeTitle/limit) — the cap reads them off `args`. */
  args?: Record<string, unknown>;
}

/** One cap-owned sensorium signal. The open suffix prevents central protocol edits for new vessel caps. */
export type SensoriumSignalType = `sensorium:${string}`;

/** Accept one non-empty lower-kebab cap verb; the cap, not the wire, owns its semantics. */
export function isSensoriumSignalType(value: unknown): value is SensoriumSignalType {
  return typeof value === "string" && /^sensorium:[a-z][a-z0-9-]*$/.test(value);
}

export function mkSensoriumSignal(opts: {
  signal: SensoriumSignalType;
  requestId: string;
  args?: Record<string, unknown>;
}): WikiMsg_SensoriumSignal {
  return {
    type: opts.signal,
    requestId: opts.requestId,
    // the S2 cap reads its fields off `args` when present — carry the requestId inside it too.
    args: { requestId: opts.requestId, ...(opts.args ?? {}) },
  };
}
