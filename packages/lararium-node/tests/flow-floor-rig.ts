/**
 * flow-floor-rig — the two ends of "peers prove first" for suites that stand a real flow face on its floor
 * gates: the gates the face is handed (one world per Nexus, a session table of the face's own) and a reader that
 * dials one of them through the house's one dialer (`pullAndVerifyFlow`).
 *
 * It names no frame of any handshake. A suite holds a world (its pin and its posture), a presenter (a face's
 * certificate, signer and arm) and a verdict.
 *
 * Test support. No source file imports it.
 */
import WsSocket from "ws";
import { pullAndVerifyFlow, FLOW_SOCKET_ROUTE } from "@lararium/mesh/flow-read-client";
import { ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { type FederationPosture } from "@lararium/mesh/federation-gate";
import { type GateSessionTable } from "@lararium/mesh/face-gate-door";
import { type FaceGate } from "@lararium/mesh/face-gate";
import { wsDialSocket, type WsLike } from "../../lararium-mesh/src/ws-dial-socket.js";
import { world, presenter, place, AUDIENCE, type World, type Presenter, type Place } from "../../lararium-mesh/tests/face-gate-fixture.js";

export { presenter, place, AUDIENCE, type World, type Presenter, type Place };

/**
 * A gate whose silence the dialer ends. A gate holds its silence open (no clock cuts it, the clockless gate law),
 * so a stranger's dial ends only by the stranger's own withdrawal. A suite reading a stranger's verdict stands in for
 * that hand here: once the gate has settled on silence, and never on a timer, the socket is cut, which reads at the
 * dialer exactly as a withdrawal from either end reads (`closed`, "the gate said nothing"). A repeated accept on a seated
 * socket keeps its seat.
 */
export function withdrawOnSilence<G extends FaceGate>(gate: G): G {
  const accept = gate.accept.bind(gate);
  (gate as { accept: FaceGate["accept"] }).accept = async (socket) => {
    const outcome = await accept(socket);
    if (outcome.outcome === "silence" && outcome.reason !== "socket-reused") socket.cut();
    return outcome;
  };
  return gate;
}

/** The `gates` argument a face is mounted with: one floor gate per Nexus, each seating through the face's table. */
export function floorGates(nexuses: readonly string[], opts: { posture?: FederationPosture } = {}): {
  readonly worlds: World[];
  readonly gates: (sessions: GateSessionTable) => Promise<ReadonlyArray<{ gate: World["gate"]; pin: World["pin"] }>>;
} {
  const worlds: World[] = [];
  return {
    worlds,
    gates: async (sessions) => {
      const stood: World[] = [];
      for (const nexus of nexuses) {
        stood.push(await world({ nexus, tier: "floor", route: FLOW_SOCKET_ROUTE, sessions, ...(opts.posture ? { posture: opts.posture } : {}) }));
      }
      worlds.push(...stood);
      return stood.map((w) => ({ gate: withdrawOnSilence(w.gate), pin: w.pin }));
    },
  };
}

/** The reader's dial socket: a real `ws` client under the mesh's bounded dial wrapper. */
export const dialer = (url: string) => wsDialSocket(url, (u, protocols) => new WsSocket(u, protocols, { perMessageDeflate: false }) as unknown as WsLike);

/** Pull the flow from `base` as presenter `p` at world `w`, naming the publisher's key out of band. */
export async function pullFloor<T = unknown>(
  base: string, w: World, p: Presenter,
  over: { arm?: Presenter["arm"] | null; publisherSeed: Uint8Array },
) {
  return pullAndVerifyFlow<T>(base, {
    pins: { get: (key) => (key.route === FLOW_SOCKET_ROUTE && key.tier === "floor" && key.nexus === w.pin.nexus ? w.pin : null) },
    hearth: "hearth-one", nexus: w.pin.nexus,
    presentation: { certificate: p.certificate, signer: p.signer, arm: over.arm === undefined ? p.arm : over.arm, history: p.history },
    audience: AUDIENCE,  verifyingKey: await ed25519VerifyingKeyFromSeed(over.publisherSeed), dialSocket: dialer,
  });
}

/** A gate-native pull of a peer's flow, in the shape a carriage is handed (`pullFlow`): the peer's endpoint and
 *  its publisher key in, the verified pull out. Every peer is dialed at `w`'s floor pin as presenter `p`. */
export function flowPuller<T = unknown>(w: World, p: Presenter, over: { arm?: Presenter["arm"] | null } = {}) {
  return (peer: string, publisherKey: string) => pullAndVerifyFlow<T>(peer, {
    pins: { get: (key) => (key.route === FLOW_SOCKET_ROUTE && key.tier === "floor" && key.nexus === w.pin.nexus ? w.pin : null) },
    hearth: "hearth-one", nexus: w.pin.nexus,
    presentation: { certificate: p.certificate, signer: p.signer, arm: over.arm === undefined ? p.arm : over.arm, history: p.history },
    audience: AUDIENCE,  verifyingKey: publisherKey, dialSocket: dialer,
  });
}

/** Pull the flow from `base` as a faceless PLACE `pl` at world `w`: its own key and, unless `arm: null`, the quorum's
 *  `carry` act over it (the place arm, lar:///ha.ka.ba/lararium/mesh/place-floor-pin#/the-place-arm). */
export async function pullFloorAsPlace<T = unknown>(
  base: string, w: World, pl: Place,
  over: { arm?: Place["arm"] | null; publisherSeed: Uint8Array },
) {
  return pullAndVerifyFlow<T>(base, {
    pins: { get: (key) => (key.route === FLOW_SOCKET_ROUTE && key.tier === "floor" && key.nexus === w.pin.nexus ? w.pin : null) },
    hearth: "hearth-one", nexus: w.pin.nexus,
    presentation: { kind: "place", placeKey: pl.key, sign: pl.sign, arm: over.arm === undefined ? pl.arm : over.arm },
    audience: AUDIENCE,  verifyingKey: await ed25519VerifyingKeyFromSeed(over.publisherSeed), dialSocket: dialer,
  });
}
