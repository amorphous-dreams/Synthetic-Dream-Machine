/**
 * wire-legs — the node vessel's wire legs, each seated for the (face, Nexus) it serves (`@lararium/mesh`
 * `wire-identity`, `leg`).
 *
 * A node's Repo reaches the wire by two legs. The SYNC GATE's leg (the engine's server adapter over gated sessions,
 * `gate-sync-server`) seats many sessions on one adapter; the CLIENT DIAL's leg (`nexus-client-dial`) presents one face
 * at one hearth. An unseated leg presents the composition's one peer id and one store id, so a peer seated under one
 * face reads the ids every other face of the vessel shows; a seated leg presents its own pair alone.
 *
 *   · A GATE SESSION FACES ONE LOCAL FACE AT ITS NEXUS (`gateLegAt`). A same-operator session proved a PersonaGroup of
 *     this vessel (a device of that face, lit here or worn): it faces THAT face. Every other session (a contracted
 *     peer, a guest, a place's seat) faces the hat worn as it opened, or the floor. The Nexus reads off the session's own
 *     scope, or off the standing a place's seat holds.
 *   · A SESSION KEEPS THE HAT IT OPENED TO (`gateLegs`). Its pair reads once and rides that session to its end, so a wear never
 *     moves a standing session under another hat's alias; the wear cuts it, and the peer's next session meets the new hat.
 *   · THE ALIAS SETTLES BEFORE THE SESSION'S FIRST WORD (`gateSessionSettles`). The gate sync server holds an opened
 *     session until its pair's alias settled, so the adapter's answer to a join already leaves under it. A session
 *     whose alias cannot settle (the store refused) closes, and no word leaves for it.
 *   · THE SEAT READS THE SESSION BEHIND A PEER'S SOCKET (`seatGateLeg`). The adapter announces a joining peer before
 *     it files that peer's socket, so an arrival reads the socket whose message the adapter holds right then
 *     (`ListeningWSServerAdapter.arriving`), and every later word reads the socket the adapter filed for the peer.
 *
 * WHAT THIS LEAVES SHOWN, by name: one gate stands for each Nexus, never for each face, so two faces of this vessel
 * that stand in ONE Nexus answer a contracted peer there as one hearth, under the daemon mount's alias; and the vessel's
 * one store, address and actors still serve every face (road entries `C11`, `C12`, `C13`).
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/residency-follows-the-contract#/faces-sit-flat
 */
import type { PeerId } from "@automerge/automerge-repo";
import type { GateSession } from "@lararium/mesh/face-gate-door";
import type { WireIdentity, WireLegAt, WireLegRefusal } from "@lararium/mesh/wire-identity-door";

/** The (face, Nexus) a gate session faces on this vessel wearing `worn` (null at the veil floor). */
export function gateLegAt(session: GateSession, worn: string | null): WireLegAt {
  return {
    face: session.class === "same-operator" && session.face ? session.face.personaGroup : worn,
    nexus: session.scope?.nexus ?? session.standing?.aid ?? null,
  };
}

/** The pair each gate session faces: read once, with the hat worn then, and kept for that session's life. */
export type GateLegs = (session: GateSession) => WireLegAt;

export function gateLegs(worn: () => string | null): GateLegs {
  const kept = new WeakMap<GateSession, WireLegAt>();
  return (session) => {
    const held = kept.get(session);
    if (held !== undefined) return held;
    const at = Object.freeze(gateLegAt(session, worn()));
    kept.set(session, at);
    return at;
  };
}

/** The gate sync server's `settle`: the session's pair settles its alias before the adapter hears the session. */
export function gateSessionSettles(wire: Pick<WireIdentity, "alias">, legs: GateLegs): (session: GateSession) => Promise<void> {
  return async (session) => { await wire.alias(legs(session)); };
}

/** What the seat reads of the server adapter: the socket filed for each peer, and the socket whose message it holds now. */
interface GateLegAdapter {
  readonly sockets: Readonly<Record<string, unknown>>;
  readonly arriving: unknown;
}

/**
 * SEAT THE SYNC GATE'S LEG before it joins the Repo: each peer reads the alias of the pair its session faces. A peer
 * behind no gated session reads nothing.
 */
export function seatGateLeg<T extends GateLegAdapter>(
  wire: Pick<WireIdentity, "leg">, adapter: T, gateSync: { sessionOf(socket: unknown): GateSession | null }, legs: GateLegs,
  onRefusal?: (refusal: WireLegRefusal, peerId: string) => void,
): T {
  return wire.leg(adapter, (remote: PeerId, arriving: boolean) => {
    const socket = arriving ? adapter.arriving : adapter.sockets[remote];
    const session = socket !== null && typeof socket === "object" ? gateSync.sessionOf(socket) : null;
    return session === null ? null : legs(session);
  }, onRefusal);
}
