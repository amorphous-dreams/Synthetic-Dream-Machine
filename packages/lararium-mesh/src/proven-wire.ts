/**
 * proven-wire: two vessels prove their keys to each other on one ordered wire, and everything after rides sealed.
 *
 * A vessel goes by the public half of its Ed25519 key. The Noise IK handshake (`noise-ik`) takes X25519 keys, so each side
 * reads the other's from that same name: the name a vessel seats and the key it proves never part, and no list joins them.
 *
 * THE DIALER NAMES WHOM IT CALLS. It holds the answerer's name beforehand, off a card or a contact, and message one opens for that
 * key alone. Anyone else who picks up reads nothing and answers with silence.
 *
 * THE ANSWERER WAITS FOR A LIVING VOICE. Message one may come from a recording. So the answerer calls the wire standing only at
 * the first sealed frame, which a holder of this exchange's own fresh key alone can write; the dialer sends an empty one at once.
 *
 * NOTHING HERE READS A CLOCK. A handshake that never finishes holds one pending exchange until its wire falls.
 *
 * A long message leaves in several frames, each under Noise's own bound, and arrives whole or not at all: the ciphers count, so a
 * lost, doubled or reordered frame ends the wire.
 */
import { ed25519 } from "@noble/curves/ed25519.js";
import { noiseInitiate, noiseKeyPair, noiseRespond, NOISE_MAX_MESSAGE_BYTES, NoiseHandshakeError, type NoiseInitiatorPending, type NoiseKeyPair, type NoiseTransport } from "./noise-ik.js";
import { hex, hexToBytes, utf8Bytes } from "./crypto.js";

const PROLOGUE = utf8Bytes("lararium/proven-wire/1");
const PART = NOISE_MAX_MESSAGE_BYTES - 16 - 1, MORE = 0, LAST = 1;

/** A vessel's own key, ready for a wire. */
export interface WireKey { readonly id: string; readonly pair: NoiseKeyPair }
/** Read a wire key out of the vessel's 32-byte seed. The caller keeps and wipes its own seed. */
export function wireKey(seed: Uint8Array): WireKey {
  const secret = ed25519.utils.toMontgomerySecret(seed);
  try { return { id: hex(ed25519.getPublicKey(seed)), pair: noiseKeyPair(secret) }; } finally { secret.fill(0); }
}

export interface WirePorts {
  /** Put one frame on the wire. The wire keeps frames whole and in order. */
  frame(bytes: Uint8Array): void;
  /** The peer proved its key; `send` works from here on. */
  stood(peer: string): void;
  heard(message: Uint8Array): void;
  /** The wire ended on a frame that failed. The caller closes the socket. */
  fell(): void;
}

export class ProvenWire {
  #dialing: NoiseInitiatorPending | null = null;
  #transport: NoiseTransport | null = null;
  #standing = false;
  #ended = false;
  #parts: Uint8Array[] = [];
  private constructor(private readonly key: WireKey, private readonly ports: WirePorts, private peer: string) {}

  /** Call the vessel `peer` names. */
  static dial(key: WireKey, peer: string, ports: WirePorts): ProvenWire {
    const wire = new ProvenWire(key, ports, peer);
    wire.#dialing = noiseInitiate({ prologue: PROLOGUE, s: key.pair, rs: ed25519.utils.toMontgomery(hexToBytes(peer)), payload: hexToBytes(key.id) });
    ports.frame(wire.#dialing.message1);
    return wire;
  }
  /** Wait for whoever calls. */
  static answer(key: WireKey, ports: WirePorts): ProvenWire { return new ProvenWire(key, ports, ""); }

  /** A frame came. */
  hear(frame: Uint8Array): void {
    if (this.#ended) return;
    try { this.#read(frame); } catch (error) {
      if (!(error instanceof NoiseHandshakeError)) throw error;
      this.shut(); this.ports.fell();
    }
  }

  send(message: Uint8Array): void {
    if (this.#ended || !this.#standing) return;
    for (let at = 0; ; at += PART) {
      const last = at + PART >= message.length;
      this.#frame(last ? LAST : MORE, message.subarray(at, at + PART));
      if (last) return;
    }
  }

  shut(): void { this.#ended = true; this.#transport = null; this.#dialing = null; this.#parts = []; }

  #read(frame: Uint8Array): void {
    if (this.#dialing) {
      this.#transport = this.#dialing.readMessage2(frame).transport; this.#dialing = null; this.#standing = true;
      this.#frame(LAST, new Uint8Array(0));
      this.ports.stood(this.peer);
      return;
    }
    if (this.#transport === null) { this.#answer(frame); return; }
    const plain = this.#transport.receive.open(frame);
    if (!this.#standing) { this.#standing = true; this.ports.stood(this.peer); return; }
    this.#parts.push(plain.subarray(1));
    if (plain[0] === MORE) return;
    const parts = this.#parts, whole = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    this.#parts = [];
    let at = 0;
    for (const part of parts) { whole.set(part, at); at += part.length; }
    this.ports.heard(whole);
  }

  #answer(message1: Uint8Array): void {
    const pending = noiseRespond({ prologue: PROLOGUE, s: this.key.pair, message1 }), name = pending.payload;
    // The name it gives must hold the very key it proved.
    if (name.length !== 32 || hex(montgomeryOf(name)) !== hex(pending.initiatorStatic)) throw new NoiseHandshakeError();
    this.peer = hex(name);
    const { message2, transport } = pending.writeMessage2();
    this.#transport = transport;
    this.ports.frame(message2);
  }

  #frame(kind: number, part: Uint8Array): void {
    const plain = new Uint8Array(1 + part.length); plain[0] = kind; plain.set(part, 1);
    this.ports.frame(this.#transport!.send.seal(plain));
  }
}

/** The X25519 form of a name; a name that reads as no key fails like any other bad proof. */
function montgomeryOf(name: Uint8Array): Uint8Array { try { return ed25519.utils.toMontgomery(name); } catch { throw new NoiseHandshakeError(); } }
