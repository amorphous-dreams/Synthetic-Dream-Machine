/**
 * gate-link: what rides a gate's channel once the gate has proven its caller. Both ends run this one function.
 *
 * TWO PROOFS, EACH FOR ITS OWN QUESTION. The gate settles whether a face may stand here at all. The proven wire inside its channel
 * settles which vessel key speaks, and the store's own seats read that key alone. A gate never lends its word to a seat.
 *
 * WHO CALLS WHOM. The caller says whom it seeks (`hive/seek`): a fresh nonce and, for each peer key it hopes to meet, a digest
 * of that nonce and key. The answering end keeps a key for each home, place first. It takes the first home a digest matches, and
 * the place where none does, and says that one key in one session message (`hive/key`). It never says whether a digest matched,
 * and it never lists its keys. The gate's channel vouches for the said key, since the caller holds that gate's pin. The caller
 * then dials the proven wire against exactly that key. From there neither end differs.
 *
 * SESSION MESSAGES pass beside the wire on the same channel. `onSession` hears each one except the seek and the key this module
 * says and reads.
 *
 * PACE. Each end lets out one window of frames and waits until the far end says it took some (`link-window`, `hive/took`). The
 * channel gets read without waiting on the work, so that word always comes through while both ends give at once.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/gate-link
 */
import { hex, hexToBytes, sha256HexBytesSync, utf8Bytes } from "./crypto.js";
import { HIVE_SEEK_DOMAIN } from "./domains.js";
import type { ChannelCloseReason, GateSessionChannel } from "./gate-session-channel.js";
import { isLarSessionMsg, mkLarSessionMsg, type LarSessionMsg } from "./leaf-presentation.js";
import { LinkFlooded, LinkWindow } from "./link-window.js";
import type { PieceLink } from "./piece-trade.js";
import { ProvenWire, type WireKey } from "./proven-wire.js";

/** The kind of the session message in which the answering end says its key. */
export const HIVE_KEY_SESSION_KIND = "hive/key";

/** The kind of the session message in which the caller says whom it seeks. */
export const HIVE_SEEK_SESSION_KIND = "hive/seek";

/** The kind of the session message in which either end says how much weight it took. */
export const HIVE_TOOK_SESSION_KIND = "hive/took";

/** The part of a vessel's one backend a link feeds. */
export interface LinkBackend {
  link(link: PieceLink): Promise<void>;
  unlink(link: PieceLink): Promise<void>;
  readonly trade: { hear(link: PieceLink, message: Uint8Array): Promise<void> };
}

/** One home a vessel may link from: its wire key and the backend that key's link feeds. */
export interface LinkHome {
  readonly key: WireKey;
  readonly backend: LinkBackend;
}

interface LinkPorts {
  /** The other end proved its key and the backend holds the link. */
  readonly stood?: (peer: string) => void;
  readonly onSession?: (message: LarSessionMsg) => void;
  /** A hearer or the backend threw; the link stands on. */
  readonly fault: (where: string, error: unknown) => void;
}

/** The caller links from one home, and names the peer keys it hopes to meet. */
export interface CallerLinkPorts extends LinkPorts, LinkHome {
  readonly seeks?: () => readonly string[];
}

/** The answering end offers every home it keeps, the place's first. */
export interface AnswererLinkPorts extends LinkPorts {
  readonly homes: () => readonly LinkHome[];
}

export interface GateLink {
  /** The vessel key the other end proved, or null while none has. */
  readonly peer: string | null;
  /** Say one session message. False where the channel stands closed. */
  say(kind: string, body: unknown): boolean;
  close(): void;
  /** Settles once the channel has ended and the backend has let the link go, and answers why the channel closed. */
  readonly ended: Promise<ChannelCloseReason>;
}

const isHex32 = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
const keyIn = (body: unknown): string | null => {
  const key = (body as { key?: unknown } | null | undefined)?.key;
  return isHex32(key) ? key : null;
};

/** The digest under which a seek names one key: the domain, the nonce, the key. */
function seekDigest(nonce: string, key: string): string {
  const domain = utf8Bytes(HIVE_SEEK_DOMAIN), out = new Uint8Array(domain.length + 64);
  out.set(domain); out.set(hexToBytes(nonce), domain.length); out.set(hexToBytes(key), domain.length + 32);
  return sha256HexBytesSync(out);
}

/** The body of a seek for `keys`, under a fresh nonce. A string that reads as no key names nobody and drops out. */
function seekFor(keys: readonly string[]): { readonly nonce: string; readonly seeks: readonly string[] } {
  const nonce = hex(crypto.getRandomValues(new Uint8Array(32)));
  return { nonce, seeks: keys.map((key) => key.toLowerCase()).filter(isHex32).map((key) => seekDigest(nonce, key)) };
}

/** The first home a seek names, and the place where it names none or reads as malformed. */
function soughtHome(body: unknown, homes: readonly LinkHome[]): LinkHome | undefined {
  const { nonce, seeks } = (body ?? {}) as { nonce?: unknown; seeks?: unknown };
  if (!isHex32(nonce) || !Array.isArray(seeks) || !seeks.every(isHex32)) return homes[0];
  const sought = new Set<string>(seeks);
  return homes.find((home) => isHex32(home.key.id) && sought.has(seekDigest(nonce, home.key.id))) ?? homes[0];
}

/** Link this vessel to whoever stands at the far end of `channel`. `end` names which side of the gate this vessel took. */
export function linkOverGate(channel: GateSessionChannel, end: "caller", ports: CallerLinkPorts): GateLink;
export function linkOverGate(channel: GateSessionChannel, end: "answerer", ports: AnswererLinkPorts): GateLink;
export function linkOverGate(channel: GateSessionChannel, end: "caller" | "answerer", ports: CallerLinkPorts | AnswererLinkPorts): GateLink {
  let link = null as PieceLink | null, wire = null as ProvenWire | null, turn: Promise<unknown> = Promise.resolve();
  /** The home this link belongs to: the caller's own, or the one the answering end picks off the seek. */
  let home: LinkHome | null = end === "caller" ? ports as CallerLinkPorts : null;
  const say = (kind: string, body: unknown): boolean => {
    try { channel.send("session", utf8Bytes(JSON.stringify(mkLarSessionMsg(kind, body)))); return true; } catch { return false; }
  };
  const window = new LinkWindow({
    put: (bytes) => { try { channel.send("sync", bytes); } catch (error) {
      // A channel that ended takes nothing, and its reader ends the link. A message past the link's bound gets named.
      if (error instanceof RangeError) ports.fault("gate-link", error);
    } },
    took: (weight) => { say(HIVE_TOOK_SESSION_KIND, { weight }); },
  });
  const wirePorts = {
    frame: (bytes: Uint8Array): void => { window.send(bytes); },
    stood: (peer: string): void => {
      const made: PieceLink = { peer, send: (message) => { wire?.send(message); }, room: () => window.room() };
      link = made;
      turn = home!.backend.link(made).then(() => { ports.stood?.(peer); });
    },
    heard: (message: Uint8Array): void => { if (link !== null) turn = home!.backend.trade.hear(link, message); },
    fell: (): void => { channel.close(); },
  };
  if (end === "caller") say(HIVE_SEEK_SESSION_KIND, seekFor((ports as CallerLinkPorts).seeks?.() ?? []));

  /** The answering end takes one seek: it stands the wire under the chosen home's key, then says that key alone. */
  const answer = (body: unknown): void => {
    if (end !== "answerer" || wire !== null) return;
    const chosen = soughtHome(body, (ports as AnswererLinkPorts).homes());
    if (chosen === undefined) { ports.fault("gate-link", new Error("the answering end keeps no home")); channel.close(); return; }
    home = chosen;
    wire = ProvenWire.answer(chosen.key, wirePorts);
    say(HIVE_KEY_SESSION_KIND, { key: chosen.key.id });
  };
  const dial = (body: unknown): void => {
    if (end !== "caller" || wire !== null) return;
    const called = keyIn(body);
    // A far end that says no usable key can prove none, so the call ends here.
    try {
      if (called === null) throw new Error("the answering end says no key");
      wire = ProvenWire.dial(home!.key, called, wirePorts);
    } catch (error) { ports.fault("gate-link", error); channel.close(); }
  };
  const session = (bytes: Uint8Array): void => {
    let said: unknown;
    try { said = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); } catch { return; }
    if (!isLarSessionMsg(said)) return;
    if (said.kind === HIVE_SEEK_SESSION_KIND) answer(said.body);
    else if (said.kind === HIVE_KEY_SESSION_KIND) dial(said.body);
    else if (said.kind === HIVE_TOOK_SESSION_KIND) window.taken((said.body as { weight?: unknown } | null)?.weight);
    else ports.onSession?.(said);
  };
  const ended = (async (): Promise<ChannelCloseReason> => {
    for (;;) {
      const message = await channel.recv();
      if (message === null) break;
      try {
        if (message.kind === "session") session(message.bytes);
        else if (message.kind === "sync") {
          const done = window.came(message.bytes);
          wire?.hear(message.bytes);
          void turn.catch((error: unknown) => { ports.fault("gate-link", error); }).then(done);
        }
      } catch (error) { ports.fault("gate-link", error); if (error instanceof LinkFlooded) channel.close(); }
    }
    wire?.shut(); window.shut();
    await turn.catch(() => { /* named where its frame came */ });
    if (link !== null) await home!.backend.unlink(link);
    return channel.closedBy ?? "peer-gone";
  })();
  return { get peer() { return link?.peer ?? null; }, say, close: () => { channel.close(); }, ended };
}
