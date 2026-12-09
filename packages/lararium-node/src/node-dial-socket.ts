/**
 * node-dial-socket — the node vessel's dial socket: the `ws` client beneath the mesh's dial door (`wsDialSocket`).
 *
 * The door hands its factory the payload cap (a Noise message, `NOISE_MAX_MESSAGE_BYTES`) as `maxPayload`, and `ws`
 * holds it on the wire: a frame whose header names more is refused as that header lands, before its body is buffered,
 * so a hostile gate cannot push one huge frame into a dialer's memory. No compression rides a dial socket, as none
 * rides the gate's own (`face-gate-server`).
 *
 * Called by the Nexus sync dial (`nexus-client-dial`) and the carriage pull the vessel stands (`open-node-vessel`).
 */
import { WebSocket } from "ws";
import { wsDialSocket, type WsFactory, type WsLike } from "@lararium/mesh/ws-dial-socket-door";
import { type DialSocket } from "@lararium/mesh/face-dial";

/**
 * The kernel's TCP keepalive probe interval. The OS reports a dead half-open peer as an `error`/`close` event on the socket;
 * the interval sits in the transport and decides nothing in house code, which waits on that event alone. A unix-domain
 * socket needs none (the peer's death closes it); a browser WebSocket cannot set one (a gap, named, with no timer added).
 */
export const TCP_KEEPALIVE_MS = 30_000;

/** Arm the kernel keepalive on a TCP socket (a no-op where the stream holds none). */
export function armKeepAlive(socket: unknown): void {
  try { (socket as { setKeepAlive?: (enable: boolean, initialDelay?: number) => unknown } | null | undefined)?.setKeepAlive?.(true, TCP_KEEPALIVE_MS); } catch { /* the socket already went */ }
}

/** The `ws` client as the door's factory: the door's payload cap rides the client itself; the connection's kernel keepalive arms at the upgrade. */
export const nodeWsFactory: WsFactory = (url, protocols, { maxPayload }) => {
  const ws = new WebSocket(url, protocols, { maxPayload, perMessageDeflate: false });
  ws.once("upgrade", (res) => armKeepAlive(res.socket));
  return ws as unknown as WsLike;
};

/** A fresh dial socket to `url` over the `ws` client. One socket per dial. */
export function nodeDialSocket(url: string): DialSocket {
  return wsDialSocket(url, nodeWsFactory);
}
