import type { SlotAsk, SlotAnswer } from "./slot-wire.js";
/**
 * island-protocol/unions — the two message unions and the door guards that read them.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-unions
 */

import { LAR_CONTROL_EVENT, LAR_CONTROL_RESULT, LAR_FRAME, LAR_RESEND, LAR_SERVICE, readLarControlEvent, readLarControlResult, readLarFrame, readLarResend, readLarService, type LarMsg_ControlEvent, type LarMsg_ControlResult, type LarMsg_Frame, type LarMsg_Resend, type LarMsg_Service } from "../lar-camera.js";
import { isPortKind, readPortIslandMsg, readPortVesselMsg, type PortIslandToVesselMsg, type PortVesselToIslandMsg } from "../record-port.js";
import type { DocStoreMsg_Answering, DocStoreMsg_Live, DocStoreMsg_Opened, DocStoreMsg_Sealed, DocStoreMsg_Silent, DocStoreMsg_Slot } from "../sealed-rest.js";
import { readShoreLogPlacement } from "../shore-log.js";
import type { IslandMsg_CasBlock, IslandMsg_CasWant, IslandMsg_PluginsAsk, IslandMsg_PluginsRead, IslandMsg_ReceiptIssued, IslandMsg_ReceiptRequest, IslandMsg_RestAnswer, IslandMsg_RestAsk } from "./cas-wire.js";
import type { IslandMsg_DyadAsk, IslandMsg_DyadRead, IslandMsg_SessionSign, IslandMsg_SessionSigned } from "./custody-wire.js";
import { FACE_SETTLED_OPS, type DaemonMsg_FaceBags, type DaemonMsg_FaceDrop, type DaemonMsg_FaceLit, type DaemonMsg_FaceSettled, type DaemonMsg_ShoreLog } from "./face-wire.js";
import type { DaemonMsg_FloorAnswer, DaemonMsg_WikiAlert } from "./floor-answer.js";
import type { DaemonMsg_GateVerbRequest, DaemonMsg_GateVerbResult, DaemonMsg_ResolveBindingRequest, DaemonMsg_ResolveBindingResult, DaemonMsg_WikiSeatsMoved, IslandMsg_GateClear, IslandMsg_GateRefused } from "./gate-binding.js";
import type { IslandMsg_Breath, IslandMsg_Ea, IslandMsg_Event, IslandMsg_Fault, IslandMsg_HooAnu, IslandMsg_Ready, IslandMsg_Teardown, IslandMsg_TeardownAck } from "./lifecycle.js";
import type { IslandMsg_Manifest } from "./manifest.js";
import type { DaemonMsg_PlaceVerb, DaemonMsg_StructurepalaceKapae, DaemonMsg_TelemetryPlaceVerb, DaemonMsg_WithdrawVerb } from "./place-verbs.js";
import type { DaemonMsg_EvictRequest, DaemonMsg_EvictResult, DaemonMsg_ResidencyOp, DaemonMsg_ResidencyOpResult, DaemonMsg_WearActorRequest, DaemonMsg_WearActorResult } from "./residency-wire.js";
import { isSensoriumSignalType, type SensoriumSignalType, type WikiMsg_SensoriumSignal } from "./sensorium-signal.js";
import type { DaemonMsg_DelegateVerb, DaemonMsg_ReachStands, DaemonMsg_VerbResult, WikiMsg_GrantAnswer, WikiMsg_GrantAsk, WikiMsg_PackAnswer, WikiMsg_PackAsk, WikiMsg_LayersJoin, WikiMsg_PlaceVerb, WikiMsg_VerbResult } from "./verb-relay.js";
import type { IslandMsg_ViewCatalog, IslandMsg_ViewCatalogResult, IslandMsg_ViewContent, IslandMsg_ViewContentResult, IslandMsg_ViewSettle, IslandMsg_ViewSettled } from "./view-wire.js";
import type { DaemonMsg_WorldlineCompareRequest, DaemonMsg_WorldlineCompareResult, DaemonMsg_WorldlineTrajectoryRequest, DaemonMsg_WorldlineTrajectoryResult } from "./worldline.js";

/** All messages the vessel may send to a causal island. */
export type VesselToIslandMsg =
  | SlotAnswer
  | IslandMsg_Manifest
  | { type: "wiki:request-drain" }
  | IslandMsg_HooAnu
  | IslandMsg_Teardown
  | DaemonMsg_PlaceVerb
  | DaemonMsg_WithdrawVerb
  | DaemonMsg_TelemetryPlaceVerb
  | DaemonMsg_StructurepalaceKapae
  | DaemonMsg_WorldlineCompareRequest
  | DaemonMsg_WorldlineTrajectoryRequest
  | DaemonMsg_VerbResult
  | DaemonMsg_FaceLit
  | DaemonMsg_FaceDrop
  | DaemonMsg_FaceBags
  | DaemonMsg_ShoreLog
  | DaemonMsg_ResolveBindingRequest
  | DaemonMsg_GateVerbRequest
  | DaemonMsg_EvictResult
  | DaemonMsg_ResidencyOpResult
  | DaemonMsg_WearActorResult
  | WikiMsg_PlaceVerb
  | WikiMsg_GrantAnswer
  | WikiMsg_PackAnswer
  | WikiMsg_LayersJoin
  | LarMsg_ControlEvent
  | LarMsg_Resend
  | PortVesselToIslandMsg
  | WikiMsg_SensoriumSignal
  | IslandMsg_CasBlock
  | IslandMsg_DyadRead
  | IslandMsg_ReceiptIssued
  | { type: "receipt:close" }
  | IslandMsg_RestAnswer
  | IslandMsg_PluginsRead
  | IslandMsg_SessionSigned
  | IslandMsg_ViewCatalogResult
  | IslandMsg_ViewContentResult
  | IslandMsg_ViewSettled;

/**
 * Island → vessel: the camera's traffic down (lar:///ha.ka.ba/lararium/mesh/lar-camera). The keyed frame rides
 * its own kind, never an `event` envelope; the answer to a control event rides `lar:control-result`; a host door
 * the engine asks the surface to open rides `lar:service`. The pool hands each to the vessel's handler the way it
 * hands an `event`: an island outside any session reaches `onWorkerEvent`, a session's island its own door.
 */
export type LarIslandToVesselMsg = LarMsg_Frame | LarMsg_ControlResult | LarMsg_Service;

/** All messages a causal island may send to the vessel. */
export type IslandToVesselMsg =
  | SlotAsk
  | IslandMsg_Event
  | IslandMsg_TeardownAck
  | IslandMsg_Ea
  | IslandMsg_Breath
  | IslandMsg_Fault
  | IslandMsg_Ready
  | IslandMsg_GateClear
  | IslandMsg_GateRefused
  | WikiMsg_VerbResult
  | WikiMsg_GrantAsk
  | WikiMsg_PackAsk
  | DaemonMsg_ReachStands
  | DaemonMsg_FaceSettled
  | DaemonMsg_DelegateVerb
  | DaemonMsg_WorldlineCompareResult
  | DaemonMsg_WorldlineTrajectoryResult
  | DaemonMsg_ResolveBindingResult
  | DaemonMsg_GateVerbResult
  | DaemonMsg_EvictRequest
  | DaemonMsg_ResidencyOp
  | DaemonMsg_WearActorRequest
  | DaemonMsg_WikiAlert
  | DaemonMsg_WikiSeatsMoved
  | DaemonMsg_FloorAnswer
  | IslandMsg_CasWant
  | IslandMsg_DyadAsk
  | IslandMsg_ReceiptRequest
  | { type: "receipt:asks-done" }
  | IslandMsg_RestAsk
  | IslandMsg_PluginsAsk
  | IslandMsg_SessionSign
  | IslandMsg_ViewCatalog
  | IslandMsg_ViewContent
  | IslandMsg_ViewSettle
  | LarIslandToVesselMsg
  | PortIslandToVesselMsg
  // The document store's door (sealed-rest): the island's answers to a seal and an open, and its ask for a live document.
  | DocStoreMsg_Sealed
  | DocStoreMsg_Opened
  | DocStoreMsg_Live
  | DocStoreMsg_Slot
  | DocStoreMsg_Answering
  | DocStoreMsg_Silent;

// ── Type guards ────────────────────────────────────────────────────────────

/** A message names its type, and the type names its shape; no counter rides beside it. */
function _hasType(v: unknown): v is { type: string } {
  return typeof v === "object" && v !== null && typeof (v as Record<string, unknown>).type === "string";
}

export function isVesselToIslandMsg(v: unknown): v is VesselToIslandMsg {
  if (!_hasType(v)) return false;
  if (v.type === "receipt:close") return Object.keys(v).length === 1;
  if (v.type === "wiki:request-drain") return Object.keys(v).length === 1;
  // THE CAMERA'S KINDS READ WHOLE AT THE ISLAND DOOR, the one gate every island message passes (the sovereign
  // kernel's listen). A control event reads through the contract's own reader: two targets, an unknown
  // crossing or a whole value past its bound vanish here exactly as a malformed message does, so no behavior,
  // no cap and no TW5 handler ever sees one, and the island keeps running.
  if (v.type === LAR_CONTROL_EVENT) return readLarControlEvent(v) !== null;
  if (v.type === LAR_RESEND) return readLarResend(v) !== null;
  if (isPortKind(v.type)) return readPortVesselMsg(v) !== null;   // the record port reads whole at the door too
  // The log batch reads whole at the door: every placement a title under the shore-log prefix with string fields.
  if (v.type === "daemon:shore-log") { const records = (v as { records?: unknown }).records; return Array.isArray(records) && records.length <= 4096 && records.every((r) => readShoreLogPlacement(r) !== null); }
  // A withdrawal reads whole at the door: one request id, and the mark of a wiki that moves.
  if (v.type === "daemon:withdraw-verb") { const id = (v as { requestId?: unknown }).requestId; return typeof id === "string" && id.length > 0 && id.length <= 512 && Object.keys(v).length === ("moves" in v && v.moves === true ? 3 : 2); }
  return (["slot:answer", "manifest", "hooanu", "teardown", "daemon:place-verb", "telemetry:place-verb", "structurepalace:kapae", "daemon:worldline-compare-request", "daemon:worldline-trajectory-request", "daemon:verb-result", "daemon:face-lit", "daemon:face-drop", "daemon:face-bags", "daemon:shore-log", "daemon:verify-request", "daemon:resolve-binding-request", "daemon:gate-verb-request", "daemon:evict-result", "daemon:residency-op-result", "daemon:wear-actor-result", "wiki:place-verb", "wiki:grant-answer", "wiki:pack-answer", "wiki:layers-join", "cas:block", "dyad:read", "receipt:issued", "rest:answer", "plugins:read", "session:signed", "view:catalog-result", "view:content-result", "view:settled"] as const)
    .includes(v.type as Exclude<VesselToIslandMsg["type"], "receipt:close" | "wiki:request-drain" | "daemon:withdraw-verb" | SensoriumSignalType | typeof LAR_CONTROL_EVENT | typeof LAR_RESEND | PortVesselToIslandMsg["type"]>) || isSensoriumSignalType(v.type);
}

export function isIslandToVesselMsg(v: unknown): v is IslandToVesselMsg {
  if (!_hasType(v)) return false;
  if (v.type === "receipt:asks-done") return Object.keys(v).length === 1;
  // The camera's answers read whole at the vessel's door too: a frame whose key paints from two payloads, a
  // refusal that names no reason, a host door the house never named, each vanishes before any handler.
  if (v.type === "daemon:face-settled") {
    const msg = v as Record<string, unknown>;
    return typeof msg.atomKey === "string" && (FACE_SETTLED_OPS as readonly unknown[]).includes(msg.op) && typeof msg.ok === "boolean" && (msg.reason === undefined || typeof msg.reason === "string");
  }
  if (v.type === LAR_FRAME) return readLarFrame(v) !== null;
  if (v.type === LAR_CONTROL_RESULT) return readLarControlResult(v) !== null;
  if (v.type === LAR_SERVICE) return readLarService(v) !== null;
  if (isPortKind(v.type)) return readPortIslandMsg(v) !== null;
  if (v.type === "daemon:floor-answer") {
    const record = (v as Record<string, unknown>).record as Record<string, unknown> | undefined;
    const tiddler = record?.tiddler as Record<string, unknown> | undefined;
    const whole = (v as Record<string, unknown>).answer;
    return typeof record === "object" && record !== null && typeof tiddler === "object" && tiddler !== null && typeof tiddler.title === "string" && (whole === undefined || whole === true);
  }
  return (["slot:ask", "event", "teardown:ack", "ea", "breath", "fault", "ready", "gate:clear", "gate:refused", "wiki:verb-result", "daemon:face-settled", "daemon:delegate-verb", "daemon:worldline-compare-result", "daemon:worldline-trajectory-result", "daemon:verify-result", "daemon:resolve-binding-result", "daemon:gate-verb-result", "daemon:evict-request", "daemon:residency-op", "daemon:wear-actor-request", "daemon:reach-stands", "wiki:grant-ask", "wiki:pack-ask", "daemon:wiki-alert", "daemon:wiki-seats-moved", "cas:want", "dyad:ask", "receipt:request", "rest:ask", "plugins:ask", "session:sign", "view:catalog", "view:content", "view:settle", "docstore:sealed", "docstore:opened", "docstore:live", "docstore:slot", "docstore:answering", "docstore:silent"] as const).includes(
    v.type as Exclude<IslandToVesselMsg["type"], "receipt:asks-done" | "daemon:floor-answer" | LarIslandToVesselMsg["type"] | PortIslandToVesselMsg["type"]>,
  );
}
