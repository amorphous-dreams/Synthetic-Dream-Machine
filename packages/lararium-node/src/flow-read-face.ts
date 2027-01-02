/**
 * flow-read-face — the node-side wiring of the Two-Faced Substrate.
 *
 * Serves a doc's signed causal pointer and the content-addressed snapshot it names (Automerge.save)
 * to PEERS WHO PROVED FIRST, over the FLOOR gate this vessel stands for each Nexus it is handed, on the flow
 * route behind each gate's own knock (`face-gate-server`):
 *   ws <FLOW_SOCKET_ROUTE>/<knock> → Noise IK first flight · presentation · verdict → "session" pointer frame ·
 *   "sync" snapshot bytes → close
 *
 * The gates arm with the vessel's ONE sorter over each Nexus's posture, so under PRIVATE a presenter with no arm
 * reads nothing at all — no verdict, no message — exactly like a failed proof. No auth verb rides the channel: the
 * gate's proof is the auth.
 *
 * The face is NOT an HTTP face. It claims no request path, so every HTTP request for it draws the
 * vessel's closed door, exactly as a path nobody claims (pronaos#/the-rung-ladder: the flow rung answers proven
 * peers alone). It serves the herm's flow map. The FLOOR of house canon rides no pointer: the Nexus's release names
 * it by CID (`floor-release`), served at the porch (`floor-answer-face`).
 *
 * THE PUBLISHER'S KEY IS NOT THE GATE'S. The floor bundle derives from the floor key; the pointer is signed by the
 * scoped place signer, and a reader names that publisher key out of band (`pullAndVerifyFlow` `verifyingKey`).
 *
 * Write-refusal is by construction: the face only sends, the bytes are named by their own hash, and there is
 * no sync session. On each flow-doc change the face re-exports the snapshot and publishes a fresh causal
 * pointer. The local causal frontier persists to disk so a reboot can continue the same lineage. A served
 * session closes when its reader closes, so the bytes it sent flush before the cut.
 *
 * Canon: lar:///ha.ka.ba/lares/api/pono/lararium-identity#/the-oracle-plane
 * (the content-addressed floor; Hypercore live-streaming rides above it as the
 * deferred end-goal). The pure core (export/build/verify) lives in @lararium/mesh.
 */

import type { Server, IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import type { HttpFaceDispatcher } from "./http-face-dispatcher.js";
import { GATE_STRANGER_CHANNEL_BOUNDS, faceGateServer, gatePath, gateSessionRegistry } from "./face-gate-server.js";
import { readFileSync, mkdirSync } from "node:fs";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { join } from "node:path";
import type { DocHandle } from "@automerge/automerge-repo";
import { CARRIAGE_HEADS_SESSION_KIND, FLOW_POINTER_FRAME, type FlowPointerFrame } from "@lararium/mesh/flow-read-client";
import { type FaceGate, type GateSessionTable } from "@lararium/mesh/face-gate-door";
import { type GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import { type GateSessionChannel } from "@lararium/mesh/gate-session-channel";
import { buildFlowPointer, flowPointerId, verifyFlowPointer, type FlowSnapshot, type FlowPointer } from "@lararium/mesh/flow-substrate";
import { snapshotPublicFlowMap } from "@lararium/mesh/mesh-palace";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type PlaceSigner } from "@lararium/mesh/place-signer";

/** Persists the local causal head and exact publication so restart preserves the causal closure. */
const STATE_FILE = "flow-pointer-state.json";

interface PersistedPointerState {
  readonly headIds:        readonly string[];
  readonly cid:           string | null;  // the last published content hash (detect a real change vs a reboot)
  readonly pointer?:       FlowPointer; // exact durable publication for unchanged restart
}

export interface FlowReadFace {
  /** Tear down the change-subscription, every floor gate and its upgrade, and every open session. */
  readonly dispose: () => void;
}

/** The flow face on its floor gates: the upgrade pathnames they stand on, one per Nexus. */
export interface FlowFloorFace extends FlowReadFace {
  readonly paths: () => readonly string[];
}

/** One floor gate on the flow route for one Nexus, and the pin it answers under. */
export interface FlowReadGate {
  readonly gate: FaceGate;
  readonly pin:  GateBundlePin;
}

/**
 * The floor gate source: one floor gate per Nexus on `floorRoute(FLOW_SOCKET_ROUTE)`, each seating through `sessions`.
 * A source whose Nexus set moves (a carry taken or dropped on a running vessel) names it on `onMoved`: the face then
 * asks it again, stands each gate on a path it did not stand, and stands down each path the source leaves out.
 */
export interface FlowGateSource {
  (sessions: GateSessionTable): Promise<readonly FlowReadGate[]> | readonly FlowReadGate[];
  /** Follow the source's moves; answers the unfollow. */
  readonly onMoved?: (listener: () => void) => () => void;
}

/** The face's serving shape: its gates, built over the session table the face hands, and where they answer. */
export interface FlowGateArgs {
  /** Build one floor gate per Nexus on `floorRoute(FLOW_SOCKET_ROUTE)`, each seating through `sessions`; a source
   *  that moves names it on its `onMoved`, and the face re-sweeps. */
  readonly gates:       FlowGateSource;
  readonly httpServer:  Server;
  /** The vessel's dispatcher: each gate's path registers on it. Absent, one upgrade listener on `httpServer`. */
  readonly dispatcher?: HttpFaceDispatcher;
}

/**
 * Mount the read-face on a running HTTP server's upgrade path, exporting from the oracle handle and
 * signing pointers with the scoped place signer. Idempotent in effect — re-exports only when the served doc's
 * content hash actually changes.
 */
export async function mountFlowReadFace(args: FlowGateArgs & {
  readonly floorHandle: DocHandle<unknown>;
  /** The scoped place signer; its key is the publisher's, never the floor gate's. */
  readonly signer:       PlaceSigner;
  readonly storageDir:   string;
  readonly onLog?:       (line: string) => void;
  /** The export shore — REQUIRED, so no caller serves a raw document by omission. The FLOW-map serve passes
   *  `snapshotPublicFlowMap`, so ONLY the public projection ever crosses the wire. */
  readonly exportSnapshot: (doc: unknown) => Promise<FlowSnapshot>;
}): Promise<FlowFloorFace> {
  const { httpServer, floorHandle, signer, storageDir, onLog } = args;
  const exportSnapshot = args.exportSnapshot;
  if (typeof exportSnapshot !== "function") throw new Error("flow read-face: exportSnapshot is required; no raw document serves by omission");
  const statePath = join(storageDir, STATE_FILE);

  const followers = new Set<GateSessionChannel>();
  let snapshot: FlowSnapshot | null = null;
  let pointer:  FlowPointer  | null = null;

  // Load the persisted local causal frontier. Old scalar state is intentionally
  // ignored: early alpha has no compatibility bridge between pointer models.
  let persisted: PersistedPointerState = { headIds: [], cid: null };
  try {
    const raw = JSON.parse(readFileSync(statePath, "utf8")) as PersistedPointerState;
    if (Array.isArray(raw.headIds) && raw.headIds.every((id) => typeof id === "string")) persisted = raw;
  } catch { /* first boot — no prior causal frontier */ }

  // Publish the pointer. A content change advances the local causal frontier.
  // An initial re-publish after reboot reconstructs the same causal pointer;
  // there is no heartbeat and no wall-clock validity branch.
  async function reissue(initial = false): Promise<void> {
    const doc = floorHandle.doc();
    if (!doc) return;
    const snap = await exportSnapshot(doc);
    const changed = snap.cid !== persisted.cid;
    if (!changed && !initial) return;
    if (!changed && initial && persisted.pointer) {
      const durable = await verifyFlowPointer(persisted.pointer);
      if (durable.ok && persisted.pointer.cid === snap.cid && persisted.headIds.length === 1 && persisted.headIds[0] === persisted.pointer.actCid) {
        snapshot = snap;
        pointer = persisted.pointer;
        return;
      }
    }
    const parents = persisted.headIds;
    const ptr = await buildFlowPointer({ snapshot: snap, parents, signer });
    snapshot = snap;
    pointer  = ptr;
    for (const channel of followers) {
      try { channel.send("session", new TextEncoder().encode(JSON.stringify({
        type: "lar:session", kind: CARRIAGE_HEADS_SESSION_KIND, pointer: ptr,
      }))); } catch { followers.delete(channel); channel.close(); }
    }
    if (changed) {
      const id = await flowPointerId(ptr);
      persisted = { headIds: [id], cid: snap.cid, pointer: ptr };
      try {
        mkdirSync(storageDir, { recursive: true });
        atomicWriteFileSync(statePath, JSON.stringify(persisted));
      } catch { /* quota — the in-memory pointer still serves this run */ }
      onLog?.(`flow read-face: act=${id.slice(0, 12)}… cid=${snap.cid.slice(0, 12)}… (${snap.bytes.byteLength}B)`);
    }
  }

  await reissue(true);
  let publishing = Promise.resolve();
  const onChange = (): void => {
    publishing = publishing.then(() => reissue(false)).catch(error => onLog?.(`flow read-face: publish failed: ${String(error)}`));
  };
  floorHandle.on("change", onChange);

  // THE FLOOR GATES — one per Nexus, each seating through this face's own table. Only a session whose verdict left
  // reaches `serve`; every other socket met silence before a byte of the map was sent.
  const serve = (channel: GateSessionChannel): void => {
    // Read the pair once, so the pointer and the bytes it names always leave together.
    const p = pointer, snap = snapshot;
    if (!p || !snap) { channel.close(); return; }
    const frame: FlowPointerFrame = { type: FLOW_POINTER_FRAME, pointer: p };
    channel.send("session", new TextEncoder().encode(JSON.stringify(frame)));
    channel.send("sync", Uint8Array.from(snap.bytes));
    followers.add(channel);
    // The reader closes once it holds both, and anything it sends ends it; a reader that stays silent holds its seat until
    // its socket closes (an event), and no timer cuts it.
    void channel.recv().catch(() => null).then(() => { followers.delete(channel); channel.close(); });
  };
  // A reader of the floor sends nothing but its close, so every seat here holds to a stranger's bounds.
  const registry = gateSessionRegistry((channel) => serve(channel), { bounds: () => GATE_STRANGER_CHANNEL_BOUNDS });
  const server = faceGateServer();
  // Each path stood: its gate's stand-down and its upgrade's unregister.
  const stood = new Map<string, { readonly down: () => void }>();
  const standDownAll = (): void => { for (const held of stood.values()) held.down(); stood.clear(); };
  let disposed = false;
  /** Stand each gate on a path not yet stood; with `prune`, stand down each path the source leaves out. */
  const sweep = async (prune: boolean): Promise<void> => {
    const entries = await args.gates(registry.table);
    if (disposed) return;
    const named = new Set<string>();
    for (const entry of entries) {
      const path = gatePath(entry.pin);
      named.add(path);
      if (stood.has(path)) continue;                    // the gate already standing stays the same gate
      const at = server.stand(entry);
      const unregister = args.dispatcher?.registerUpgrade({
        name: `flow:${at.path}`, path: at.path,
        handle: (req, socket, head) => { if (!server.handleUpgrade(req, socket, head)) socket.destroy(); },
      });
      stood.set(at.path, { down: () => { unregister?.(); at.unstand(); } });
    }
    if (prune) for (const [path, held] of stood) if (!named.has(path)) { held.down(); stood.delete(path); }
  };
  try {
    await sweep(false);
  } catch (error) {
    standDownAll();
    server.close();
    floorHandle.off("change", onChange);
    throw error;
  }
  // THE RE-SWEEP. A source that moves (a carry taken or dropped on a running vessel) asks the face again; sweeps run one
  // at a time, and one that fails leaves the gates as they stood and says so.
  let sweeping: Promise<void> = Promise.resolve();
  const unfollow = args.gates.onMoved?.(() => {
    sweeping = sweeping.then(() => sweep(true)).catch((err: unknown) => onLog?.(`flow read-face: the gates did not sweep: ${err instanceof Error ? err.message : String(err)}`))
      // A reader these gates met with silence asks again under what just moved.
      .then(() => server.recordsMoved());
  });
  // A bare server (no dispatcher) carries one listener that answers the stood knocks alone and leaves every other.
  const onUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer): void => { server.handleUpgrade(req, socket, head); };
  if (!args.dispatcher) httpServer.on("upgrade", onUpgrade);

  return {
    paths: () => server.paths(),
    dispose: () => {
      disposed = true;
      unfollow?.();
      floorHandle.off("change", onChange);
      standDownAll();
      if (!args.dispatcher) httpServer.off("upgrade", onUpgrade);
      registry.close();
      server.close();
    },
  };
}

/**
 * Mount a vessel's FLOW-map (the mesh-palace projection) as a read-face. The disclosure shore applies
 * BEFORE the snapshot (snapshotPublicFlowMap), so only coarse public FLOW crosses the wire — the private
 * territory never leaves. A Herm serves this as its sole substrate, on the same floor gates; a proven peer pulls
 * it with the same `pullAndVerifyFlow`. The Lares Viales floor on the wire.
 */
export function mountFlowMapReadFace(args: FlowGateArgs & {
  readonly meshPalaceHandle: DocHandle<unknown>;
  readonly signer:           PlaceSigner;
  readonly storageDir:       string;
  readonly onLog?:           (line: string) => void;
}): Promise<FlowFloorFace> {
  return mountFlowReadFace({
    httpServer:     args.httpServer,
    floorHandle:   args.meshPalaceHandle,
    signer:         args.signer,
    storageDir:     args.storageDir,
    gates:          args.gates,
    ...(args.dispatcher ? { dispatcher: args.dispatcher } : {}),
    ...(args.onLog ? { onLog: args.onLog } : {}),
    exportSnapshot: (doc: unknown) => snapshotPublicFlowMap(doc as LarDoc),
  });
}
