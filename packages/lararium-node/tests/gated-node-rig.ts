/**
 * gated-node-rig — a node's sovereign gate on a live socket, stood the way a boot stands it: `faceGateServer` over a gate,
 * each seated session handed to `gateSyncServer`, which links the node's home to the caller. A suite names no frame of any
 * handshake: it holds a node, a verdict and what its links hear.
 *
 * Test support. No source file imports it.
 */
import { createServer } from "node:http";
import type { GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import type { GateSessionTable } from "@lararium/mesh/face-gate-door";
import { wireKey, type WireKey } from "@lararium/mesh/proven-wire";
import { world } from "../../lararium-mesh/tests/face-gate-fixture.js";
import { heardBackend, type HeardBackend } from "./gate-dial-fixture.js";
import { faceGateServer, gateSessionRegistry, type GateSessionRegistry, type StandableGate } from "../src/face-gate-server.js";
import { gateSyncServer, type GateSyncServer } from "../src/gate-sync-server.js";

export interface GatedNode {
  readonly url:      string;
  readonly pin:      GateBundlePin;
  /** The one home this node answers from, and what its links heard. */
  readonly key:      WireKey;
  readonly backend:  HeardBackend;
  readonly gateSync: GateSyncServer;
  readonly registry: GateSessionRegistry;
  close(): Promise<void>;
}

/** Stand a node's gate. `compose` names the gate and its pin over the node's session table. */
export async function standGatedNode(compose: (sessions: GateSessionTable) => Promise<{ gate: StandableGate; pin: GateBundlePin }> | { gate: StandableGate; pin: GateBundlePin }): Promise<GatedNode> {
  const key = wireKey(new Uint8Array(32).fill(61)), backend = heardBackend();
  const gateSync = gateSyncServer({ homes: () => [{ key, backend }] });
  const registry = gateSessionRegistry((channel, session) => gateSync.onOpen(channel, session));
  const { gate, pin } = await compose(registry.table);
  const server = faceGateServer();
  server.stand({ gate, pin });
  const http = createServer();
  http.on("upgrade", (req, socket, head) => { if (!server.handleUpgrade(req, socket, head)) socket.destroy(); });
  await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
  return {
    url: `ws://127.0.0.1:${(http.address() as { port: number }).port}/ws`, pin, key, backend, gateSync, registry,
    async close() {
      gateSync.close(); registry.close(); server.close();
      await new Promise<void>((resolve) => http.close(() => resolve()));
    },
  };
}

/** A node over a fresh fixture world, with the world it gates. */
export async function standWorldNode(): Promise<GatedNode & { readonly world: Awaited<ReturnType<typeof world>> }> {
  let held!: Awaited<ReturnType<typeof world>>;
  const node = await standGatedNode(async (sessions) => { held = await world({ sessions }); return { gate: held.gate, pin: held.pin }; });
  return { ...node, world: held };
}
