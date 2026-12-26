/**
 * gate-dial-fixture — THE ONE HELPER a test dials a sealed gate through.
 *
 * A suite that needs a socket admitted, a gate stood or a dialer driven asks for it here and names no frame of the
 * handshake itself. The socket speaks one handshake (the Noise IK flight, a sealed presentation, a signed verdict), and
 * no double of a dialer or a gate stands beside it. This file holds the real dialer (`dialGate`), a real gate over a world in this process
 * (`gateOver`, `dialSocketTo`) and the rig that seats channels for the dial (`faceGateRig`).
 *
 * What a suite holds after it comes through here: a verdict, a channel, a peer. What it never holds: a frame's `type`,
 * a nonce's place in a message, or the bytes a proof signs.
 *
 * Test support. No source file imports it.
 */
import { GateDial, type GateDialOptions } from "../src/gate-dial.js";
import { linkOverGate, type AnswererLinkPorts, type GateLink, type LinkBackend } from "../src/gate-link.js";
import type { PieceLink } from "../src/piece-trade.js";
import { wireKey, type WireKey } from "../src/proven-wire.js";
import { hearthPinIndex, type HearthPinIndex } from "../src/admit-gate-pin.js";
import type { DialSocket } from "../src/face-dial.js";
import { makeFaceGate, presentedAdmitReader, type FaceGate } from "../src/face-gate.js";
import { classifySocket } from "../src/federation-gate.js";
import type { PeerClass } from "../src/island-protocol.js";
import { channelSessionTable, type GateSessionChannel } from "../src/gate-session-channel.js";
import { AUDIENCE, presenter, wire, world, type Presenter, type World } from "./face-gate-fixture.js";

// ── The real dialer ─────────────────────────────────────────────────────────────────────────────

/** Dial a gate as every vessel does: the one dial, with the face it presents and the gate pin it holds. */
export function dialGate(options: GateDialOptions): GateDial {
  return new GateDial(options);
}

// ── The face dial: a dialer and a real gate, meeting in this process ─────────────────────────────

/** A real gate over a world's collaborators, seating `sessions` (the world's own table records and seats no channel). */
export function gateOver(w: World, sessions: Parameters<typeof makeFaceGate>[0]["sessions"]): FaceGate {
  const admits = presentedAdmitReader(() => w.held);
  return makeFaceGate({
    bundle: w.bundle, nexus: w.nexus, audience: AUDIENCE,  withdrawals: w.withdrawals,
    admits: { read: (arm) => admits.read(arm), readPlace: (arm) => admits.readPlace(arm) },
    shadows: { consult: () => ({ aside: false, fleetAside: false }), consultPlace: () => ({ aside: false }) },
    grants: { grantFor: () => null },
    sorter: {
      async sort(input) {
        const cls: PeerClass | null = classifySocket({
          sameOperator: input.sameGroup !== null && !input.fleetAside,
          contracted: input.admit !== null || input.place !== null,
          walker: input.arm?.kind === "grant" || input.arm?.kind === "claim",
          answersStrangers: false,
        });
        return cls === null ? null : { class: cls, ...(input.admit ? { standing: { nym: input.scope!.faceKey, aid: w.nexus } } : {}) };
      },
    },
    sessions,
  });
}

/** A dial socket whose far end is `gate`'s accept: the in-process wire, with the log an observer reads. */
export function dialSocketTo(gate: FaceGate): { readonly socket: DialSocket; readonly log: ReturnType<typeof wire>["log"] } {
  const { dial, accepted, log } = wire();
  void accepted.then((gateSocket) => gate.accept(gateSocket));
  return { socket: dial, log };
}

/** A backend that keeps what its links hear, and answers nothing. */
export interface HeardBackend extends LinkBackend { readonly links: PieceLink[]; readonly heard: string[]; readonly let: string[] }
export function heardBackend(): HeardBackend {
  const links: PieceLink[] = [], heard: string[] = [], gone: string[] = [];
  return {
    links, heard, let: gone,
    link: async (link) => { links.push(link); },
    unlink: async (link) => { gone.push(link.peer); },
    trade: { hear: async (_link, message) => { heard.push(new TextDecoder().decode(message)); } },
  };
}

export interface FaceGateRig {
  readonly w: World;
  readonly p: Presenter;
  readonly gate: FaceGate;
  readonly pins: HearthPinIndex;
  readonly hearth: string;
  /** Every channel the gate opened, in order; `nextChannel()` waits for the one after those taken. */
  readonly opened: GateSessionChannel[];
  nextChannel(): Promise<GateSessionChannel>;
  /** The gate's own vessel key, and its end of a link over `channel`. */
  readonly gateKey: WireKey;
  readonly gateBackend: HeardBackend;
  answer(channel: GateSessionChannel, over?: Partial<AnswererLinkPorts>): GateLink;
  /** The calling vessel's own key and backend, as `dialOptions` names them. */
  readonly callerKey: WireKey;
  readonly callerBackend: HeardBackend;
  /** Every dial socket the dial drew, with its wire log. */
  readonly sockets: Array<ReturnType<typeof dialSocketTo>>;
  /** The options a `GateDial` needs to dial this gate from `presented`. */
  dialOptions(over?: Partial<GateDialOptions>): GateDialOptions;
}

/** One world, one face, one real gate seating channels, and the pair index holding the gate's sovereign pin. */
export async function faceGateRig(): Promise<FaceGateRig> {
  const w = await world();
  const p = await presenter(w, "dialing face");
  const opened: GateSessionChannel[] = [];
  const waiting: Array<(channel: GateSessionChannel) => void> = [];
  let taken = 0;
  const gate = gateOver(w, channelSessionTable((channel) => { opened.push(channel); waiting.shift()?.(channel); }));
  const pins = hearthPinIndex();
  const hearth = "hearth-under-test";
  pins.put(hearth, w.pin);
  const gateKey = wireKey(new Uint8Array(32).fill(61)), callerKey = wireKey(new Uint8Array(32).fill(62));
  const gateBackend = heardBackend(), callerBackend = heardBackend();
  const sockets: Array<ReturnType<typeof dialSocketTo>> = [];
  return {
    w, p, gate, pins, hearth, opened, sockets, gateKey, gateBackend, callerKey, callerBackend,
    answer: (channel, over = {}) => linkOverGate(channel, "answerer", { homes: () => [{ key: gateKey, backend: gateBackend }], fault: (where, error) => { throw new Error(where, { cause: error }); }, ...over }),
    nextChannel() {
      if (taken < opened.length) return Promise.resolve(opened[taken++]!);
      return new Promise((resolve) => waiting.push((channel) => { taken++; resolve(channel); }));
    },
    dialOptions(over = {}) {
      return {
        url: "ws://gate.test/ws", pins, hearth, nexus: w.pin.nexus, audience: AUDIENCE,
        key: callerKey, backend: callerBackend, onLog: () => {},
        presentation: { certificate: p.certificate, signer: p.signer, arm: p.arm, history: p.history },
        dialSocket: () => { const met = dialSocketTo(gate); sockets.push(met); return met.socket; },
        ...over,
      };
    },
  };
}
