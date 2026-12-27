/**
 * gate-dial: one vessel's call to another's gate, and the link that rides it. Node and browser run this one class.
 *
 * It dials the pinned gate through `dialFaceGate` (a Noise IK flight, a sealed presentation of the face's chain, a signed finish and
 * the gate's signed verdict), or through `dialPlaceGate` where the caller presents a place: its own key and the carriage contract it
 * holds. On `verified` it opens the gate's channel and links this vessel's backend over it (`gate-link`).
 *
 * THE PIN. A dial reaches only the gate it pinned. The caller injects the pair index (`pins`, a `hearthPinIndex`) and the hearth and
 * Nexus the dial stands at; the dial reads the pin at each call and keeps no global. A pin the index does not hold dials nothing.
 *
 * WHAT A DIAL ANSWERS. Silence reads as a wire that carried nothing: a gate that refuses says nothing, so a dial never learns why.
 * A signed answer the gate named (`unconfirmed`, `withdrawn`, `incomplete`, `forked`) and a refusal on this side ANERGIZE the dial
 * under that name, and `answer` holds the gate's unread events for the caller to fold. An anergized dial stays down until
 * the next edge.
 *
 * EDGES CALL AT ONCE: `connect`, a new presentation (`represent`), and `wake`, which a host calls on network-up or resume.
 * An edge that comes mid-call makes one more call after it.
 *
 * A FALLEN LINK CALLS AGAIN BY ITSELF. A link that stood and ended, with nobody asking, calls again at once. Where that call
 * meets silence, the dial paces its next try (`REDIAL_PACE`: a growing pause with jitter, under a cap) and keeps trying until
 * a link stands, a gate refuses, or `disconnect`. The pause only paces; no clock gives a call up or names a far end dead.
 *
 * EVERY TURN SAYS ITSELF. `onState` hears each state once: `connecting`, `connected`, `disconnected`, `refused`.
 *
 * Called by the node's Nexus dial (`nexus-client-dial`) and the browser vessel's relay dial.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/gate-dial
 */
import { SOVEREIGN_SYNC_ROUTE, type DialPinKey } from "./admit-gate-pin.js";
import type { LarSessionMsg } from "./leaf-presentation.js";
import { HEARTH_FLOOR_PINS_SESSION_KIND, type ClaimDoor, fileSessionClaims, readHearthFloorPinsBody, readHearthFloorProofBody } from "./hearth-floor-pins.js";
import { hex } from "./crypto.js";
import type { WithdrawalMemory } from "./face-authority.js";
import { dialFaceGate, dialPlaceGate, type DialSocket, type FaceDialOutcome, type PlaceDialOutcome } from "./face-dial.js";
import type { PlaceFlowPresentation } from "./flow-read-client.js";
import type { FaceWithdrawal, VesselFaceCertificate } from "./face-proof-subjects.js";
import type { PresentationArm } from "./gate-exchange.js";
import type { GateBundlePin, GateTier } from "./gate-bundle.js";
import { linkOverGate, type GateLink, type LinkBackend } from "./gate-link.js";
import { dialedChannel, type ChannelCloseReason } from "./gate-session-channel.js";
import type { WireKey } from "./proven-wire.js";
import type { SessionSigner } from "./session-signer.js";
import { wsDialSocket } from "./ws-dial-socket.js";

/** The authenticated session a verified crossing holds: this exchange's handshake hash and the pinned gate's signing key. */
export interface LarLeafSession {
  readonly handshakeHash: string;
  readonly gatePubKey:    string;
}

/** What the leaf presents at a dial: its chain's certificate, its session's signer, at most one arm, and its withdrawal history. */
export interface FacePresentation {
  readonly certificate: VesselFaceCertificate;
  readonly signer:      SessionSigner;
  readonly arm:         PresentationArm | null;
  readonly history:     WithdrawalMemory;
  readonly carry?:      readonly FaceWithdrawal[];
}

/** What one dial presents: a face, or a faceless place under its own key. */
export type DialPresentation = FacePresentation | PlaceFlowPresentation;

/** The one pacing of a redial: the first pause's ceiling, doubled for each silent try, never above the cap. */
export const REDIAL_PACE = { firstMs: 500, capMs: 30_000 } as const;

/** Settles once `ms` have passed; an aborted pause may stay unsettled. */
export type RedialPause = (ms: number, signal: AbortSignal) => Promise<void>;

const timerPause: RedialPause = (ms, signal) => new Promise((resolve) => {
  // clockless: P — the pause spaces the redials; the gate's own answer ends them.
  const timer = setTimeout(resolve, ms);
  signal.addEventListener("abort", () => { clearTimeout(timer); }, { once: true });
});

export interface GateDialOptions {
  /** ws:// or wss:// URL of the gate's route (`…/ws`). The knock the pin derives is appended as the last path segment. */
  url:        string;
  /**
   * The pair index, injected: the dial reads the pin for (hearth, nexus, route, tier) from it at each connect. Where it
   * takes `put`, the hearth's floor pin set that arrives over the verified crossing files into it (`hearth/floor-pins`).
   */
  pins:       { get(key: DialPinKey): GateBundlePin | null; put?(hearth: string, pin: unknown): boolean } & Partial<ClaimDoor>;
  /** The hearth the dial reaches, by its true name (the index's first key part). */
  hearth:     string;
  /** The Nexus the dial stands at, as the pin carries it (hex of the AID's bytes). */
  nexus:      string;
  /** The route and tier; the sovereign sync route and tier where none is named. */
  route?:     string;
  tier?:      GateTier;
  /** What the leaf presents. */
  presentation: DialPresentation;
  /** The target the dial names (the presentation's audience). */
  audience:   string;
  /** A fresh dial socket per connect. A WebSocket to `url` with the knock and flight in its upgrade where none is named. */
  dialSocket?: () => DialSocket;
  /** The wait between paced tries; a timer where none is named. */
  pause?:     RedialPause;
  /** This vessel's own wire key, and the one backend its links feed (`gate-link`). */
  key:        WireKey;
  backend:    LinkBackend;
  /** The hive keys of the peers this vessel hopes to meet at the far end; read anew at each call, before the dial opens its socket.
   *  None named, or a reading that fails, seeks none. */
  seeks?:     () => readonly string[] | Promise<readonly string[]>;
  /** Where the leaf says a silence; `console.warn` where none is named. A hearer that throws changes nothing. */
  onLog?: (line: string) => void;
  /** A hearer or the backend threw; the dial stands on. */
  fault?: (where: string, error: unknown) => void;
}

/** The floor's word, said beside a silence: why a hearth's gate may stand nowhere. */
const FLOOR_REST = "a gate answers nothing on a knock it does not stand; a hearth rests at its floor, standing no sync gate, until a person unlocks it (`lares wear`)";

/** What the gate named, unread. */
export type GateDialAnswer = Extract<FaceDialOutcome, { state: "unconfirmed" | "withdrawn" | "incomplete" | "forked" }> | null;

/** Where the dial stands. `connected` names the vessel key the far end proved; a link that stood and fell names why its channel closed. */
export type GateDialState =
  | { readonly state: "idle" | "connecting" }
  | { readonly state: "disconnected"; readonly why?: ChannelCloseReason }
  | { readonly state: "connected"; readonly peer: string; readonly gatePubKey: string }
  | { readonly state: "refused"; readonly reason: string };

/** One call: its socket, then the link over it. `stood` marks a link whose far end proved its key. */
interface Call { cut(): void; live: boolean; stood: boolean; link: GateLink | null; done: Promise<void> }

export class GateDial {
  readonly #opts: GateDialOptions;
  #presentation: DialPresentation;
  #state: GateDialState = { state: "idle" };
  #answer: GateDialAnswer = null;
  #session: LarLeafSession | null = null;
  #call: Call | null = null;
  /** An edge came mid-call. */
  #again = false;
  #stopped = true;
  /** A link stood and ended, and none has stood since: silence now earns a paced try. */
  #fallen = false;
  #tries = 0;
  #pausing: AbortController | null = null;
  readonly #stateHearers = new Set<(state: GateDialState) => void>();
  readonly #sessionHearers = new Set<(msg: LarSessionMsg) => void>();

  constructor(opts: GateDialOptions) { this.#opts = opts; this.#presentation = opts.presentation; }

  get state(): GateDialState { return this.#state; }
  /** The authenticated session the open crossing holds, or null. */
  get session(): LarLeafSession | null { return this.#session; }
  /** Why the dial stays down until something changes, or null. */
  get anergized(): string | null { return this.#state.state === "refused" ? this.#state.reason : null; }
  /** What the gate named, unread; the caller folds each event before it believes one. */
  get answer(): GateDialAnswer { return this.#answer; }
  /** What the next call presents. */
  get presentation(): DialPresentation { return this.#presentation; }

  /** Hear each state from here on. Returns the way to stop. */
  onState(hearer: (state: GateDialState) => void): () => void { this.#stateHearers.add(hearer); return () => { this.#stateHearers.delete(hearer); }; }
  /** Hear session messages the gate's side sends. Returns the way to stop. */
  onSession(hearer: (msg: LarSessionMsg) => void): () => void { this.#sessionHearers.add(hearer); return () => { this.#sessionHearers.delete(hearer); }; }
  /** Send one session message. False, and nothing sent, while no channel stands. */
  sendSession(kind: string, body: unknown): boolean { return this.#call?.link?.say(kind, body) ?? false; }

  /** Call the gate, unless a call stands or runs. An edge: it ends a standing pause and clears a refusal. */
  connect(): void {
    this.#stopped = false;
    this.#edge();
    if (this.#call === null) this.#place();
  }

  /** Present anew: the caller's answer to a change in what it holds. A dial the caller stopped keeps its rest. */
  represent(presentation: DialPresentation): void {
    this.#presentation = presentation;
    if (this.#stopped) return;
    this.#edge();
    if (this.#call !== null) { this.#recall(this.#call); return; }
    this.#place();
  }

  /**
   * The host's network came up, or the host resumed. A linked dial keeps its link unless `relink` says the wire beneath it
   * changed; any other dial calls at once. A dial the caller stopped keeps its rest.
   */
  wake(options: { readonly relink?: boolean } = {}): void {
    if (this.#stopped) return;
    if (this.#state.state === "connected" && !options.relink) return;
    this.#edge();
    if (this.#call !== null) { this.#recall(this.#call); return; }
    this.#place();
  }

  /** Stop calling and cut what stands, for good. Settles once the standing call has ended and the backend has let its link go. */
  disconnect(): Promise<void> {
    this.#stopped = true;
    this.#again = false;
    this.#fallen = false;
    this.#edge();
    const call = this.#call;
    if (call === null) return Promise.resolve();
    this.#drop(call);
    return call.done;
  }

  /** A fresh start for the pacing: any standing pause ends unheard. */
  #edge(): void { this.#tries = 0; this.#pausing?.abort(); this.#pausing = null; }
  /** Drop the call and make one more after it. A link the edge cut still counts as fallen until the next one stands. */
  #recall(call: Call): void { if (call.stood) this.#fallen = true; this.#again = true; this.#drop(call); }
  #place(): void {
    this.#answer = null;
    const call: Call = { cut: () => {}, live: true, stood: false, link: null, done: Promise.resolve() };
    this.#call = call;
    this.#turn({ state: "connecting" });
    call.done = this.#run(call).catch((): GateDialState => { call.cut(); return this.#silent(); }).then((ended) => { this.#end(call, ended); });
  }
  #pace(): void {
    const ceiling = Math.min(REDIAL_PACE.capMs, REDIAL_PACE.firstMs * 2 ** this.#tries++);
    const pausing = new AbortController();
    this.#pausing = pausing;
    void (this.#opts.pause ?? timerPause)(Math.round(ceiling * (0.5 + Math.random() / 2)), pausing.signal).then(() => {
      if (this.#pausing !== pausing) return;
      this.#pausing = null;
      this.#place();
    }, (error: unknown) => { this.#tell(() => { this.#opts.fault?.("gate-dial pause", error); }); });
  }
  #drop(call: Call): void { call.live = false; if (call.link) call.link.close(); else call.cut(); }
  #end(call: Call, ended: GateDialState): void {
    if (this.#call !== call) return;
    this.#call = null; this.#session = null;
    const fell = call.live && ended.state !== "refused";
    if (call.live && ended.state === "refused") this.#fallen = false;
    else if (fell && call.stood) { this.#fallen = true; this.#tries = 0; }
    this.#turn(call.live ? ended : { state: "disconnected" });
    // A hearer of that state may have stopped the dial, or called already.
    if (this.#stopped || this.#call !== null || this.#pausing !== null) return;
    if (this.#again) { this.#again = false; this.#place(); }
    else if (fell && this.#fallen) { if (call.stood) this.#place(); else this.#pace(); }
  }
  #turn(state: GateDialState): void {
    this.#state = state;
    for (const hearer of [...this.#stateHearers]) this.#tell(() => { hearer(state); });
  }
  /** One hearer never silences another, nor moves the dial. */
  #tell(run: () => void): void { try { run(); } catch (error) { this.#opts.fault?.("gate-dial", error); } }

  #silent(): GateDialState {
    this.#tell(() => { (this.#opts.onLog ?? console.warn)(`[gate-dial] disconnected · no signed answer — ${this.#opts.url}; ${FLOOR_REST}`); });
    return { state: "disconnected" };
  }

  /** One call, from the pin to the end of its link. Answers the state it leaves. */
  async #run(call: Call): Promise<GateDialState> {
    const { pins, hearth, nexus } = this.#opts, tier = this.#opts.tier ?? "sovereign", route = this.#opts.route ?? SOVEREIGN_SYNC_ROUTE;
    let pin: GateBundlePin | null;
    try { pin = pins.get({ hearth, nexus, route, tier }); } catch { return { state: "refused", reason: "pin-unreadable" }; }
    if (pin === null) return { state: "refused", reason: "pin-absent" };
    const shown = this.#presentation;
    let sought: readonly string[] = [];
    if (this.#opts.seeks) {
      try { sought = await this.#opts.seeks(); } catch (error) { this.#tell(() => { this.#opts.fault?.("gate-dial seeks", error); }); }
      if (!call.live) return { state: "disconnected" };
    }
    const socket = this.#opts.dialSocket?.() ?? wsDialSocket(this.#opts.url);
    call.cut = () => { try { socket.close(); } catch { /* already gone */ } };
    const audience = this.#opts.audience;
    const outcome: FaceDialOutcome | PlaceDialOutcome = "kind" in shown
      ? await dialPlaceGate({ pin, tier, socket, audience, placeKey: shown.placeKey, sign: shown.sign, arm: shown.arm })
      : await dialFaceGate({ pin, tier, socket, audience, certificate: shown.certificate, signer: shown.signer, arm: shown.arm, history: shown.history, ...(shown.carry ? { carry: shown.carry } : {}) });
    if (!call.live) { call.cut(); return { state: "disconnected" }; }
    switch (outcome.state) {
      case "closed": call.cut(); return this.#silent();
      case "refused": return { state: "refused", reason: `refused:${outcome.refusal}` };
      case "unconfirmed": case "withdrawn": case "incomplete": case "forked": this.#answer = outcome; return { state: "refused", reason: outcome.state };
      case "verified": break;
    }
    const gatePubKey = pin.signingKey.toLowerCase();
    this.#session = { handshakeHash: hex(outcome.transport.handshakeHash), gatePubKey };
    const channel = dialedChannel({ transport: outcome.transport, socket: { send: (f) => { socket.send(f); }, recv: () => socket.recv(), cut: call.cut } });
    call.link = linkOverGate(channel, "caller", {
      key: this.#opts.key, backend: this.#opts.backend, seeks: () => sought,
      stood: (peer) => { if (!call.live) return; call.stood = true; this.#fallen = false; this.#turn({ state: "connected", peer, gatePubKey }); },
      onSession: (msg) => {
        if (!call.live) return;
        if (msg.kind === HEARTH_FLOOR_PINS_SESSION_KIND) this.#fileFloorPins(msg.body);
        for (const hearer of [...this.#sessionHearers]) this.#tell(() => { hearer(msg); });
      },
      fault: (where, error) => { this.#opts.fault?.(where, error); },
    });
    const why = await call.link.ended;
    return call.stood ? { state: "disconnected", why } : this.#silent();
  }

  /**
   * THE FLOOR PIN SET (house ruling "The admit's gate pin": a floor route takes its pin through an authenticated relation
   * or a carried signed pin set): the verified sovereign crossing is the authenticated
   * relation, so a set at the dialed Nexus files under the dialed hearth, at floor tier, one per route. A set that reads
   * as none files nothing; an index that takes no `put` files nothing.
   */
  #fileFloorPins(body: unknown): void {
    const { pins, hearth, nexus } = this.#opts;
    if ((this.#opts.tier ?? "sovereign") !== "sovereign" || typeof pins.put !== "function") return;
    const set = readHearthFloorPinsBody(body, nexus);
    if (set === null) return;
    // THE CLAIMS FIRST: a rotated hearth's pin moves by its claim's descent, so a pin that rides a claim files through the
    // index's claim door and the bare put that follows only matches what the claims serve.
    const proof = readHearthFloorProofBody(body);
    if (proof !== null && typeof pins.fileClaim === "function" && typeof pins.noteKelFork === "function" && typeof pins.standingOf === "function") {
      try { fileSessionClaims(pins as ClaimDoor, hearth, nexus, proof); } catch { /* an index that refuses keeps what it held */ }
    }
    for (const pin of set) { try { pins.put(hearth, pin); } catch { /* an index that refuses keeps what it held */ } }
  }
}
