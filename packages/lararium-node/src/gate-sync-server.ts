/**
 * gate-sync-server — the Repo's server adapter over GATED sessions. Automerge's `NodeWSServerAdapter` reads a
 * server that emits `connection` and `close` and holds `clients`, and sockets that emit `message`, `close` and
 * `pong`; this module stands both over the sealed channels a vessel's gates open (`face-gate-server`):
 *
 *   · one opened session is one socket: the adapter sees it once, at open, and never before the gate's verdict left;
 *   · a sealed "sync" message reads as one Automerge frame, and the adapter's every send leaves as one "sync"
 *     message on the same channel;
 *   · a sealed "session" message (lar:session JSON, UTF-8) never reaches the adapter: it goes to `onSession`;
 *   · the channel's liveness is the gate socket's own: the gate's server pings the real WebSocket beneath it and cuts
 *     one that answers no ping (`face-gate-server`'s heartbeat), and a cut ends the channel; so the adapter's keepalive
 *     ping answers its pong while the channel stands, and the socket closes, once, when the channel ends;
 *   · closing the socket closes the channel; a send to a closed socket drops, as a ws send to a closed peer does;
 *   · THE FLOOR PIN SET (house ruling "Floor pins", carrier (a)): a SOVEREIGN session hears, once at open, one sealed
 *     "session" message of kind `hearth/floor-pins` whose body is the floor pins this hearth stands at the Nexus that
 *     seated it (`floorPins`), with the place's floor pin claims and KEL entries beside them where it stands a KEL (`floorProof`). The
 *     verified crossing is the authenticated relation the dialer files them under. A floor
 *     session, a session naming no Nexus, an empty set or a provider that fails sends nothing; the session stands.
 *   · A SESSION SETTLES BEFORE THE ADAPTER HEARS IT (`settle`): the composer readies what the adapter's first answer to
 *     the session needs (the wire alias of the pair the session faces, `wire-legs`). A session that cannot settle
 *     closes, and the adapter never sees it.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/gate-sync-server
 */
import { EventEmitter } from "node:events";
import { HEARTH_FLOOR_PINS_SESSION_KIND, hearthFloorPinsBody, type HearthFloorProof } from "@lararium/mesh/hearth-floor-pins";
import { mkLarSessionMsg } from "@lararium/mesh/leaf-presentation";
import { type GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import { type GateSession } from "@lararium/mesh/face-gate-door";
import { type GateSessionChannel } from "@lararium/mesh/gate-session-channel";

const OPEN = 1;
const CLOSED = 3;

/** One gated session, as the adapter reads a socket. */
export interface GateSyncSocket extends EventEmitter {
  readonly readyState: number;
  send(data: ArrayBuffer | Uint8Array): void;
  close(): void;
  terminate(): void;
  ping(): void;
}

/** The server face the adapter reads. */
export interface GateSyncWss extends EventEmitter {
  readonly clients: Set<GateSyncSocket>;
}

export interface GateSyncServer {
  readonly wss: GateSyncWss;
  /** The registry's `onOpen`: hand one opened session to the adapter. */
  onOpen(channel: GateSessionChannel, session: GateSession): void;
  /** What the gate proved for the session behind `socket`, or null for a socket this server never stood. */
  sessionOf(socket: unknown): GateSession | null;
  /** Close every socket and tell the adapter the server closed. */
  close(): void;
}

export interface GateSyncServerOptions {
  /** Hold opened channels until this settles, and close them where it rejects: the Repo's server adapter stood, or failed to.
   *  Absent, a channel waits until something listens for `connection`: a caller names itself once per line, so an unheard word leaves both sides silent. */
  readonly adapterConnected?: Promise<void>;
  /** A lar:session message a session sent, parsed. A body that reads as no JSON goes nowhere. */
  readonly onSession?: (socket: GateSyncSocket, body: unknown) => void;
  /** The floor pins this hearth stands at `nexus` (the AID text), sent to each sovereign session at open. */
  readonly floorPins?: (nexus: string) => readonly GateBundlePin[] | Promise<readonly GateBundlePin[]>;
  /** Runs once for each opened session, before the adapter sees it; a rejection closes the session's channel. */
  readonly settle?: (session: GateSession) => Promise<void>;
  /** The floor pin CLAIMS for those pins and the place KEL entries that fold to their head, sent beside the set (null sends the set bare). */
  readonly floorProof?: (pins: readonly GateBundlePin[]) => Promise<HearthFloorProof | null>;
}

function toBytes(data: ArrayBuffer | Uint8Array): Uint8Array {
  return data instanceof Uint8Array ? Uint8Array.from(data) : new Uint8Array(data.slice(0));
}

export function gateSyncServer(opts: GateSyncServerOptions = {}): GateSyncServer {
  const clients = new Set<GateSyncSocket>();
  const sessions = new WeakMap<object, GateSession>();
  const wss = Object.assign(new EventEmitter(), { clients }) as GateSyncWss;
  const pending = new Set<GateSessionChannel>();
  let closed = false;

  const socketOver = (channel: GateSessionChannel): GateSyncSocket => {
    let closed = false;
    const socket = new EventEmitter() as EventEmitter & GateSyncSocket;
    const end = (): void => {
      if (closed) return;
      closed = true;
      clients.delete(socket);
      try { channel.close(); } catch { /* already gone */ }
      socket.emit("close");
    };
    Object.defineProperty(socket, "readyState", { get: () => (closed || channel.state !== "open" ? CLOSED : OPEN) });
    Object.assign(socket, {
      send(data: ArrayBuffer | Uint8Array): void {
        if (closed || channel.state !== "open") return;
        try { channel.send("sync", toBytes(data)); } catch { end(); }
      },
      close: end,
      terminate: end,
      ping(): void { if (!closed) queueMicrotask(() => { if (!closed) socket.emit("pong"); }); },
    });
    const pump = async (): Promise<void> => {
      for (;;) {
        let next;
        try { next = await channel.recv(); } catch { next = null; }
        if (next === null || closed) break;
        if (next.kind === "sync") socket.emit("message", Buffer.from(next.bytes));
        else if (next.kind === "session") {
          let body: unknown;
          try { body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(next.bytes)); } catch { continue; }
          try { opts.onSession?.(socket, body); } catch { /* a listener never decides the channel */ }
        }
      }
      end();
    };
    queueMicrotask(() => { void pump(); });
    return socket;
  };

  /** THE FLOOR PIN SET: one message to a sovereign session, at open, of the floor pins at the Nexus that seated it. */
  const sendFloorPins = async (channel: GateSessionChannel, session: GateSession): Promise<void> => {
    const provider = opts.floorPins;
    const nexus = session.scope?.nexus ?? session.standing?.aid ?? null;
    if (!provider || session.tier !== "sovereign" || typeof nexus !== "string" || nexus.length === 0) return;
    let pins: readonly GateBundlePin[];
    try { pins = await provider(nexus); } catch { return; }
    if (!Array.isArray(pins) || pins.length === 0 || channel.state !== "open") return;
    let proof: HearthFloorProof | null = null;
    try { proof = opts.floorProof ? await opts.floorProof(pins) : null; } catch { proof = null; }
    if (channel.state !== "open") return;
    const bytes = new TextEncoder().encode(JSON.stringify(mkLarSessionMsg(HEARTH_FLOOR_PINS_SESSION_KIND, hearthFloorPinsBody(pins, proof ?? undefined))));
    try { channel.send("session", bytes); } catch { /* a channel that ended takes nothing */ }
  };

  return {
    wss,
    onOpen(channel, session) {
      const handOff = async (): Promise<void> => {
        if (opts.settle && !closed && channel.state === "open") {
          pending.add(channel);
          try { await opts.settle(session); } catch { pending.delete(channel); channel.close(); return; }
        }
        pending.delete(channel);
        if (closed || channel.state !== "open") return;
        const socket = socketOver(channel);
        sessions.set(socket, session);
        clients.add(socket);
        wss.emit("connection", socket);
        void sendFloorPins(channel, session);
      };
      if (opts.adapterConnected) {
        pending.add(channel);
        void opts.adapterConnected.then(handOff, () => { pending.delete(channel); channel.close(); });
      } else if (wss.listenerCount("connection") > 0) void handOff();
      else {
        pending.add(channel);
        const heard = (event: string | symbol): void => {
          if (event !== "connection") return;
          wss.off("newListener", heard);
          queueMicrotask(() => { void handOff(); });   // `newListener` fires before the listener stands
        };
        wss.on("newListener", heard);
      }
    },
    sessionOf: (socket) => (socket !== null && typeof socket === "object" ? sessions.get(socket) ?? null : null),
    close() {
      closed = true;
      for (const channel of pending) channel.close();
      pending.clear();
      for (const socket of [...clients]) socket.close();
      wss.emit("close");
    },
  };
}
