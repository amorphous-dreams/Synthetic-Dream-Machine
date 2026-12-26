/**
 * gate-link: what rides a gate's channel once the gate has proven its caller. Both ends run this one function.
 *
 * TWO PROOFS, EACH FOR ITS OWN QUESTION. The gate settles whether a face may stand here at all. The proven wire inside its channel
 * settles which vessel key speaks, and the store's own seats read that key alone. A gate never lends its word to a seat.
 *
 * WHO CALLS WHOM. The answering end says its key in one session message; the gate's channel vouches for it, since the caller
 * holds that gate's pin. The caller then dials the proven wire against exactly that key. From there neither end differs.
 *
 * SESSION MESSAGES pass beside the wire on the same channel. `onSession` hears each one except the key this module says and reads.
 *
 * PACE. One message finishes before the next comes off the channel, so a peer that outruns this vessel waits on the socket.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/gate-link
 */
import { utf8Bytes } from "./crypto.js";
import type { GateSessionChannel } from "./gate-session-channel.js";
import { isLarSessionMsg, mkLarSessionMsg, type LarSessionMsg } from "./leaf-presentation.js";
import type { PieceLink } from "./piece-trade.js";
import { ProvenWire, type WireKey } from "./proven-wire.js";

/** The kind of the session message in which the answering end says its key. */
export const HIVE_KEY_SESSION_KIND = "hive/key";

/** The part of a vessel's one backend a link feeds. */
export interface LinkBackend {
  link(link: PieceLink): Promise<void>;
  unlink(link: PieceLink): Promise<void>;
  readonly trade: { hear(link: PieceLink, message: Uint8Array): Promise<void> };
}

export interface GateLinkPorts {
  readonly key: WireKey;
  readonly backend: LinkBackend;
  /** The other end proved its key and the backend holds the link. */
  readonly stood?: (peer: string) => void;
  readonly onSession?: (message: LarSessionMsg) => void;
  /** A hearer or the backend threw; the link stands on. */
  readonly fault: (where: string, error: unknown) => void;
}

export interface GateLink {
  /** The vessel key the other end proved, or null while none has. */
  readonly peer: string | null;
  /** Say one session message. False where the channel stands closed. */
  say(kind: string, body: unknown): boolean;
  close(): void;
  /** Settles once the channel has ended and the backend has let the link go. */
  readonly ended: Promise<void>;
}

const keyIn = (body: unknown): string | null =>
  typeof body === "object" && body !== null && typeof (body as { key?: unknown }).key === "string" && /^[0-9a-f]{64}$/.test((body as { key: string }).key)
    ? (body as { key: string }).key : null;

/** Link this vessel to whoever stands at the far end of `channel`. `end` names which side of the gate this vessel took. */
export function linkOverGate(channel: GateSessionChannel, end: "caller" | "answerer", ports: GateLinkPorts): GateLink {
  let link: PieceLink | null = null, wire: ProvenWire | null = null, turn: Promise<unknown> = Promise.resolve();
  const say = (kind: string, body: unknown): boolean => {
    try { channel.send("session", utf8Bytes(JSON.stringify(mkLarSessionMsg(kind, body)))); return true; } catch { return false; }
  };
  const wirePorts = {
    frame: (bytes: Uint8Array): void => { try { channel.send("sync", bytes); } catch { /* a channel that ended takes nothing; its reader ends the link */ } },
    stood: (peer: string): void => {
      const made: PieceLink = { peer, send: (message) => { wire?.send(message); } };
      link = made;
      turn = ports.backend.link(made).then(() => { ports.stood?.(peer); });
    },
    heard: (message: Uint8Array): void => { if (link !== null) turn = ports.backend.trade.hear(link, message); },
    fell: (): void => { channel.close(); },
  };
  if (end === "answerer") { wire = ProvenWire.answer(ports.key, wirePorts); say(HIVE_KEY_SESSION_KIND, { key: ports.key.id }); }

  const session = (bytes: Uint8Array): void => {
    let said: unknown;
    try { said = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); } catch { return; }
    if (!isLarSessionMsg(said)) return;
    if (said.kind !== HIVE_KEY_SESSION_KIND) { ports.onSession?.(said); return; }
    const called = keyIn(said.body);
    if (end !== "caller" || wire !== null) return;
    // A far end that says no usable key can prove none, so the call ends here.
    try {
      if (called === null) throw new Error("the answering end says no key");
      wire = ProvenWire.dial(ports.key, called, wirePorts);
    } catch (error) { ports.fault("gate-link", error); channel.close(); }
  };
  const ended = (async (): Promise<void> => {
    for (;;) {
      const message = await channel.recv();
      if (message === null) break;
      try {
        if (message.kind === "session") session(message.bytes);
        else if (message.kind === "sync") { wire?.hear(message.bytes); await turn; }
      } catch (error) { ports.fault("gate-link", error); }
    }
    wire?.shut();
    if (link !== null) await ports.backend.unlink(link);
  })();
  return { get peer() { return link?.peer ?? null; }, say, close: () => { channel.close(); }, ended };
}
