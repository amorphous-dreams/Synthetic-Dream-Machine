/**
 * island-protocol/face-wire — the lit-face settle, light, drop, bag and shore-log messages.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-face-wire
 */

import type { ShoreLogPlacement } from "../shore-log.js";
import type { JoinedFaceAuth } from "./manifest.js";
import type { IslandToVesselMsg, VesselToIslandMsg } from "./unions.js";

/**
 * The ops a face's settled answer names: the type and the door's runtime check both read this one tuple. `lit`, `dropped` and
 * `bags` each answer an ask of the vessel's; `composed` answers none: the island's open lights each face its manifest carried,
 * and a face it refused there says so under this op, with its reason, so a vessel that adopted the face lit reads it dark.
 */
export const FACE_SETTLED_OPS = ["lit", "dropped", "bags", "composed"] as const;
export interface DaemonMsg_FaceSettled { type: "daemon:face-settled"; atomKey: string; op: (typeof FACE_SETTLED_OPS)[number]; ok: boolean; reason?: string; }
export const mkDaemonFaceSettled = (atomKey: string, op: DaemonMsg_FaceSettled["op"], ok: boolean, reason?: string): DaemonMsg_FaceSettled => ({ type: "daemon:face-settled", atomKey, op, ok, ...(reason === undefined ? {} : { reason }) });
export const isDaemonFaceSettled = (v: IslandToVesselMsg): v is DaemonMsg_FaceSettled => v.type === "daemon:face-settled";

export interface DaemonMsg_FaceLit { type: "daemon:face-lit"; entry: JoinedFaceAuth; }
export interface DaemonMsg_FaceDrop { type: "daemon:face-drop"; atomKey: string; }
export const mkDaemonFaceLit = (entry: JoinedFaceAuth): DaemonMsg_FaceLit => ({ type: "daemon:face-lit", entry });
export const mkDaemonFaceDrop = (atomKey: string): DaemonMsg_FaceDrop => ({ type: "daemon:face-drop", atomKey });
export const isDaemonFaceLit = (v: VesselToIslandMsg): v is DaemonMsg_FaceLit => v.type === "daemon:face-lit";
export const isDaemonFaceDrop = (v: VesselToIslandMsg): v is DaemonMsg_FaceDrop => v.type === "daemon:face-drop";
/**
 * THE LIFT'S RE-REGISTRATION (sealed-store#/owed, U1 · T2): the face's own catalog opens only once the daemon island's
 * holder stands, so the bags it names reach the island's register set after the island booted. The island registers each
 * on the mounted face's hive (durably, as the boot's own) and answers `daemon:face-settled` with op `bags` under the
 * mounted atom's key. A bag already registered registers once.
 */
export interface DaemonMsg_FaceBags { type: "daemon:face-bags"; atomKey: string; bags: readonly string[]; /** The wikis whose layers the vessel bound under that face. */ laid?: readonly string[]; }
export const mkDaemonFaceBags = (atomKey: string, bags: readonly string[], laid: readonly string[] = []): DaemonMsg_FaceBags => ({ type: "daemon:face-bags", atomKey, bags: [...bags], ...(laid.length > 0 ? { laid: [...laid] } : {}) });
export const isDaemonFaceBags = (v: VesselToIslandMsg): v is DaemonMsg_FaceBags => v.type === "daemon:face-bags";

/**
 * THE VESSEL'S LOG AS RECORDS (`shore-log`): the host's sink folds its console into one record per distinct event and hands
 * each changed record here in one batch; the daemon island writes each into the worn face's daemon temp layer
 * (`wikis/daemon/temp`), keeping the record's `ack` where a hand set one. Fire-and-forget: nothing answers it, and a batch
 * whose placement reads malformed is dropped at the island door.
 */
export interface DaemonMsg_ShoreLog { type: "daemon:shore-log"; records: readonly ShoreLogPlacement[]; }
export const mkDaemonShoreLog = (records: readonly ShoreLogPlacement[]): DaemonMsg_ShoreLog => ({ type: "daemon:shore-log", records: records.map((r) => ({ title: r.title, fields: { ...r.fields } })) });
export const isDaemonShoreLog = (v: VesselToIslandMsg): v is DaemonMsg_ShoreLog => v.type === "daemon:shore-log";
