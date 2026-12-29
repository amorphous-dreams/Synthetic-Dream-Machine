/**
 * gate-sync-server — the answering end of this vessel's gates: each session a gate opened (`face-gate-server`) links one
 * of this vessel's homes to the caller (`linkOverGate`, "answerer").
 *
 *   · one opened session is one link, stood only after the gate's signed verdict left;
 *   · `homes` names every home this vessel answers from, the place's first; the caller's seek picks one, and the link
 *     proves that home's key alone. The composer fills the port; this module keeps no home of its own;
 *   · a sealed "session" message that the link does not read itself goes to `onSession`;
 *   · THE FLOOR PIN SET (house ruling "Floor pins", carrier (a)): a SOVEREIGN session hears, once at open, one sealed
 *     "session" message of kind `hearth/floor-pins` whose body is the floor pins this hearth stands at the Nexus that
 *     seated it (`floorPins`), with the place's floor pin claims and KEL entries beside them where it stands a KEL (`floorProof`). The
 *     verified crossing is the authenticated relation the dialer files them under. A floor
 *     session, a session naming no Nexus, an empty set or a provider that fails sends nothing; the session stands.
 *   · A SESSION SETTLES BEFORE IT LINKS (`settle`): the composer readies what the session needs. A session that cannot
 *     settle closes, and no link stands.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/gate-sync-server
 */
import { HEARTH_FLOOR_PINS_SESSION_KIND, hearthFloorPinsBody, type HearthFloorProof } from "@lararium/mesh/hearth-floor-pins";
import type { LarSessionMsg } from "@lararium/mesh/leaf-presentation";
import { type GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import { type GateSession } from "@lararium/mesh/face-gate-door";
import { type GateSessionChannel } from "@lararium/mesh/gate-session-channel";
import { linkOverGate, type GateLink, type LinkHome } from "@lararium/mesh/gate-link";

export interface GateSyncServer {
  /** The registry's `onOpen`: link one opened session to the home its caller seeks. */
  onOpen(channel: GateSessionChannel, session: GateSession): void;
  /** What the gate proved for the session behind `link`, or null for a link this server never stood. */
  sessionOf(link: GateLink): GateSession | null;
  /** The links that stand. */
  links(): readonly GateLink[];
  /** Close every channel, linked or still settling. */
  close(): void;
}

export interface GateSyncServerOptions {
  /** Every home this vessel answers this session from, the place's first; read at each caller's seek. */
  readonly homes: (session: GateSession) => readonly LinkHome[];
  /** A lar:session message a caller sent. */
  readonly onSession?: (link: GateLink, message: LarSessionMsg) => void;
  /** The other end of `link` proved `peer`. */
  readonly stood?: (link: GateLink, peer: string) => void;
  /** The floor pins this hearth stands at `nexus` (the AID text), sent to each sovereign session at open. */
  readonly floorPins?: (nexus: string) => readonly GateBundlePin[] | Promise<readonly GateBundlePin[]>;
  /** Runs once for each opened session, before it links; a rejection closes the session's channel. */
  readonly settle?: (session: GateSession) => Promise<void>;
  /** The floor pin CLAIMS for those pins and the place KEL entries that fold to their head, sent beside the set (null sends the set bare). */
  readonly floorProof?: (pins: readonly GateBundlePin[]) => Promise<HearthFloorProof | null>;
  readonly fault?: (where: string, error: unknown) => void;
}

export function gateSyncServer(opts: GateSyncServerOptions): GateSyncServer {
  const standing = new Map<GateLink, GateSession>();
  const settling = new Set<GateSessionChannel>();
  let closed = false;

  /** THE FLOOR PIN SET: one message to a sovereign session, at open, of the floor pins at the Nexus that seated it. */
  const sendFloorPins = async (channel: GateSessionChannel, link: GateLink, session: GateSession): Promise<void> => {
    const provider = opts.floorPins;
    const nexus = session.scope?.nexus ?? session.standing?.aid ?? null;
    if (!provider || session.tier !== "sovereign" || typeof nexus !== "string" || nexus.length === 0) return;
    let pins: readonly GateBundlePin[];
    try { pins = await provider(nexus); } catch { return; }
    if (!Array.isArray(pins) || pins.length === 0 || channel.state !== "open") return;
    let proof: HearthFloorProof | null = null;
    try { proof = opts.floorProof ? await opts.floorProof(pins) : null; } catch { proof = null; }
    if (channel.state !== "open") return;
    link.say(HEARTH_FLOOR_PINS_SESSION_KIND, hearthFloorPinsBody(pins, proof ?? undefined));
  };

  const handOff = async (channel: GateSessionChannel, session: GateSession): Promise<void> => {
    if (opts.settle) {
      settling.add(channel);
      try { await opts.settle(session); } catch { settling.delete(channel); channel.close(); return; }
      settling.delete(channel);
    }
    if (closed || channel.state !== "open") { channel.close(); return; }
    const link: GateLink = linkOverGate(channel, "answerer", {
      homes: () => opts.homes(session),
      stood: (peer) => { opts.stood?.(link, peer); },
      onSession: (message) => { try { opts.onSession?.(link, message); } catch { /* a listener never decides the channel */ } },
      fault: (where, error) => { (opts.fault ?? ((at, cause) => { console.warn(`[gate-sync-server] ${at}: ${String(cause)}`); }))(where, error); },
    });
    standing.set(link, session);
    void link.ended.finally(() => { standing.delete(link); });
    await sendFloorPins(channel, link, session);
  };

  return {
    onOpen(channel, session) {
      if (closed) { channel.close(); return; }
      void handOff(channel, session);
    },
    sessionOf: (link) => standing.get(link) ?? null,
    links: () => [...standing.keys()],
    close() {
      closed = true;
      for (const channel of settling) channel.close();
      settling.clear();
      for (const link of standing.keys()) link.close();
    },
  };
}
