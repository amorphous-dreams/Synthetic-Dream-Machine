/**
 * sibling-channel — leaves of one PersonaGroup sync through a herm, with no listening vessel among them.
 *
 * THE THRESHOLD AND ITS TWO FACES. A herm's relay stands between the leaves, and each side of it keeps its own
 * face (`api/pono/system-pattern-integrities#/threshold-pattern-integrities`):
 *   · OUTWARD — the herm's face: CARRIAGE of sealed frames. A leaf dials EVERY herm it pins, each through the
 *     knock that herm's pinned gate key derives, proves its device key there (the one gate, the one wire), and
 *     joins the ONE channel its KEL head's secret keys at THAT herm (`siblingChannelTag`); a later join replaces
 *     it. The herm routes
 *     frames between the keys it proved on a shared channel and reads none of them: proof frames carry sealed
 *     boxes, session frames carry ciphertext. A non-member — one holding the group's id and no secret — computes
 *     no tag and finds no channel, and a leaf the head revoked holds an older secret only, so its channel holds no
 *     sibling that stands under the head.
 *   · INWARD — the siblings' face: the PROVEN SESSION. Two siblings run `leaf-peer-proof` end to end through the
 *     herm, and the proof binds a session (`LeafPeerSession`) that seals every later frame. Nothing the herm knows
 *     enters it: the herm's stamp of a sender key only has to AGREE with the proven edge, never stand in for it.
 * Nothing of the inward face rides the outward one: the herm holds no session key, no secret, no edge in the
 * clear — even when it acts, since a hello it forges draws no box — no PersonaGroup id, and no document byte.
 *
 * WHO STARTS AN EXCHANGE. A leaf that joins says `here` to its channel at a herm. A leaf that hears `here` from
 * a key it holds no standing session with over that herm re-proves: the lower device key initiates, the higher
 * answers `here` back to it, so each pair runs one exchange per herm. A hello whose hint names no secret this leaf
 * stands under draws no box and surfaces as a refusal.
 *
 * ONE PEER, MANY PATHS. Each herm carries its own exchange and its own session, so a herm that drops or hangs
 * closes only the sessions it carried. A sibling stands as ONE repo peer while any of its sessions stands, and a
 * message to it rides one standing session — the one over the lowest-indexed herm.
 *
 * CATCH-UP RIDES THE DROPS, NEVER A SIBLING (`persona-kel-drop`). Siblings meet only under one head, so no
 * sibling ever hands another a KEL. Every leaf pulls the successors of its head from its pinned herms before it
 * joins, on every dial and whenever a sibling closes a session because the head rolled, and re-deposits its own
 * head chain on every dial. A leaf whose KEL moves deposits the new chain BEFORE it closes a session, so the
 * sibling that hears the close finds the rotation waiting. Every pull and deposit asks every herm at once;
 * each answering herm carries the move while a hanging request retains only its own pending entry. The pull lands on the
 * leaf's own board; a stale leaf opens the enrolment the rotation sealed to it and joins the new channel, and a
 * leaf the rotation left out stands revoked, says so, leaves its channel and keeps pulling.
 *
 * ONE READER. The leaf reads its KEL through `foldPersonaContests` over every event it holds and every event it is
 * handed: an event that does not verify moves nothing, and a handed chain never rolls the leaf back.
 *
 * AUTOMERGE RIDES ONLY THE SESSION. `SiblingNetworkAdapter` takes the automerge-repo `NetworkAdapter` shape. A
 * sibling becomes a peer (`peer-candidate`) only once its proof passed AND it named, inside the sealed session, the
 * repo peer id its proven device key derives under this face (`siblingPeerIdOf`); any other id refuses. Its messages ride under that
 * derived id both ways, so a sibling never stands under an id another adapter carries and never inherits that
 * peer's verdict, and one id never names two carriers (`bindRepo`: a collision either way surfaces as `route`).
 * THE METADATA A SIBLING READS SCOPES TO THE FACE (`seatSiblingLeg`). The peer metadata a leaf names inside the session
 * carries a store id, and a vessel that lights two faces stands one Repo behind both channels. Each channel seats as a
 * wire leg for its (face, Nexus) (`wire-identity`, `leg`): it names that pair's alias store id, never the Repo's own, and
 * hands the Repo a sibling's store id under the pair's local scope, so a party that proves under two faces reads two
 * unrelated store ids and each face keeps its own sync state with that party.
 * Every sync message is CBOR sealed under the session. `provenKeyOf(peerId)` names the device key a peer proved —
 * the sibling source a PersonaGroup ring reads. A proven sibling holds STANDING, never the vessel: the ring admits
 * it to its face's own planes and the public boards, and to nothing else.
 *
 * DIVERGENCE SURFACES, AND NAMES ITS SUSPECT. Every refusal reaches `onRefusal` (and every `onRefused` listener):
 *   · `peer` — the sibling's own proof failed: an impostor's edge, an edge the KEL head rolled past or the lease
 *     lapsed, a signature that does not hold, a hello under a secret this leaf does not stand under;
 *   · `relay` — the herm's carriage disturbed a session: a frame that fails the session's key or chain, a `here`
 *     or hello arriving for a standing session, a frame stamped with this leaf's own key, a proof frame for no
 *     exchange; or a herm's drop served a successor that does not verify, or a herm ended its drop transport without an answer (`session` null). It names the session the relay disturbed, never the sibling as its author,
 *     and the leaf tells that sibling to re-prove, so both halves close and none stands half-open;
 *   · `self` — this leaf's own standing, by cause: `revoked` (the KEL verifies and the leaf holds no enrolment its
 *     head op-key sealed), `unreadable` (the KEL as handed holds events that do not verify; they move nothing and
 *     revoke nothing), `unsealed` (the leaf holds no secret at all), `fork` (two events that verify compete for one
 *     seat; the leaf keeps the standing it last read and lets no order settle it). A leaf stands while it holds
 *     the secret its head op-key sealed, whatever newer provisional rotation it also holds, so a withheld veto never
 *     reads as a revocation. A revoked leaf says goodbye inside every session it held, so no sibling syncs on into
 *     a leaf that proves to no one;
 *   · `route` — the repo routes a sibling's derived peer id through another adapter, so the sibling gets no route;
 *   · `pins` — the herms this leaf pins fall short of what tolerance takes. ONE herm stands the channel DEGRADED:
 *     it dials and syncs, and says on every dial that withholding cannot be tolerated through one herm, since what
 *     that herm withholds no other herm answers. NO herm, or an address that pins no gate key, and the channel
 *     refuses to stand and says so on every dial. Either way the vessel around it stands.
 * A lawful KEL move closes a session too, without blame: a sibling whose edge the head rolled past hears why inside
 * the session and the pair proves again under the head.
 *
 * NO CLOCK in any decision: freshness is a nonce, licensing is KEL event order and the held lease epoch, frame
 * order is a hash chain. Transport closes and real edges drive reconnects; no timer moves the KEL.
 *
 * Platform-blind: the dial uses the global `WebSocket` (every browser, Node 22+).
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/identity-slot-policy#/the-leaf-taxonomy
 */

import { NetworkAdapter, cbor, type Message, type PeerId, type PeerMetadata, type Repo } from "@automerge/automerge-repo";
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { canonicalJsonBytes, hex } from "./crypto.js";
import { SIBLING_CHANNEL_INFO, SIBLING_PEER_ID_INFO } from "./domains.js";
import {
  startLeafPeerProof, answerLeafPeerProof, finishLeafPeerProof, acceptLeafPeerProof, isLeafSessionFrame,
  type LeafPeerSelf, type LeafPeerState, type LeafPeerFrame, type LeafPeerSession, type LeafSessionFrame,
} from "./leaf-peer-proof.js";
import { foldPersonaContests, personaKelFoldSaid, type PersonaKelEvent, type PersonaKelFork } from "./persona-kel.js";
import { personaKelEventsFromBoard, writePersonaKelEvent } from "./persona-kel-board.js";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "./deterministic-doc.js";
import {
  enrolmentUnderHead, leafStandingUnder, type GroupSecretOpener, type LeafStanding, type PersonaGroupEnrolment,
} from "./persona-group-secret.js";
import {
  depositPersonaKelChain, httpPersonaKelDropHerm, pullPersonaKelSuccessors, type PersonaKelDropHerm, type PersonaKelPull,
} from "./persona-kel-drop.js";
import { shoreInbound } from "./prototype-key-shore.js";
import type { WireIdentity, WireLegAt, WireLegRefusal } from "./wire-identity.js";


/** The session kind a leaf joins its channel under. Body: `{ channels }` — a later join REPLACES the set. */
export const SIBLING_JOIN_KIND = "sibling/join";
/** The session kind a sibling frame rides. Leaf → herm: `{ to, frame }` (`to` null for every channel it joined).
 *  Herm → leaf: `{ from, frame }`, `from` STAMPED with the key the herm proved for the sender. */
export const SIBLING_FRAME_KIND = "sibling/frame";

/**
 * The channel one PersonaGroup secret keys at one herm: HMAC-SHA256 under the secret over `SIBLING_CHANNEL_INFO`
 * and the herm's gate key. Only a member computes it; two herms see two tags; the herm reads no group out of it.
 */
export function siblingChannelTag(secret: Uint8Array, gatePubKey: string): string {
  return hex(hmac(sha256, secret, canonicalJsonBytes({ domain: SIBLING_CHANNEL_INFO, gate: gatePubKey.toLowerCase() })));
}

/** What a sibling frame carries, inside the herm's `{ frame }`. Only `here` and the proof's outer fields read
 *  in the clear; everything a sibling says after the proof rides `seal`. */
export type SiblingWireFrame =
  | { readonly t: "here" }
  | { readonly t: "proof"; readonly p: LeafPeerFrame }
  | { readonly t: "seal";  readonly s: LeafSessionFrame };

/** The herm-facing half: channel joins, frames out to a proven key (or every joined channel), frames in stamped
 *  with the sender's proven key. The herm's relay stands behind it; a test may stand any relay it likes. */
export interface SiblingTransport {
  /** Join the channel each secret keys at this herm, leaving every channel joined before: the set REPLACES. An
   *  empty list leaves them all. */
  join(secrets: readonly Uint8Array[]): void;
  send(to: string | null, frame: SiblingWireFrame): void;
  onFrame(listener: (from: string, frame: unknown) => void): () => void;
  /** Fires once when the transport drops. */
  onClose(listener: () => void): () => void;
  close(): void;
}

/** Why a leaf stands with no standing of its own to prove under. */
export type SiblingSelfCause =
  /** The KEL verifies, and this device holds no enrolment its head op-key sealed. */
  | "revoked"
  /** The KEL as the board holds it does not verify — a torn, padded, stripped or unattested event. The leaf keeps
   *  the standing it last read off a KEL that verified, and revokes nothing on the board's word. */
  | "unreadable"
  /** The leaf holds no PersonaGroup secret sealed to it under any op-key the KEL seats: its seal is missing. */
  | "unsealed"
  /** Two events that each verify compete for one seat of the KEL — a quorum that signed twice, or two recoveries
   *  that raced. The leaf settles no fork by order: it keeps the standing it last read, or stands under the lineage
   *  before the fork. */
  | "fork";

/** A refusal the adapter surfaces, and whom it suspects. */
export type SiblingRefusal =
  /** The sibling's own proof failed, or it closed its session and said why. */
  | { readonly suspect: "peer";  readonly peerKey: string; readonly reason: string }
  /** The herm's carriage disturbed the session held with `session` (null when it named none). Never an accusation
   *  of that sibling. */
  | { readonly suspect: "relay"; readonly session: string | null; readonly reason: string }
  /** This leaf's own standing under the KEL it carries: revoked, unreadable, unsealed or forked (`cause`). */
  | { readonly suspect: "self";  readonly cause: SiblingSelfCause; readonly reason: string }
  /** The herms this leaf pins fall short of tolerance, said on every dial. `stands` true: ONE herm under its gate
   *  key carries the channel DEGRADED — withholding cannot be tolerated through one herm. `stands` false: no herm,
   *  or an address that pins no gate key, so the channel refuses to stand. */
  | { readonly suspect: "pins";  readonly stands: boolean; readonly reason: string }
  /** The repo already routes this sibling's derived peer id through ANOTHER adapter, so the sibling gets no route
   *  here: a peer id never names two carriers at once. */
  | { readonly suspect: "route"; readonly peerKey: string; readonly peerId: string; readonly reason: string };

/** A refusal's suspect, as one short label a vessel's log line reads: the cause or the key it names, abbreviated. */
export function siblingRefusalLabel(r: SiblingRefusal): string {
  switch (r.suspect) {
    case "peer":  return `peer ${r.peerKey.slice(0, 8)}…`;
    case "route": return `route ${r.peerKey.slice(0, 8)}…`;
    case "self":  return `self: ${r.cause}`;
    case "relay": return "relay";
    case "pins":  return r.stands ? "pins: degraded" : "pins";
  }
}

/** One log line for a surfaced refusal: what the channel did, whom it suspects, and why. A degraded channel still
 *  stands, so its line reads `degraded`, never `refused`. */
export function siblingRefusalLine(r: SiblingRefusal): string {
  return `${r.suspect === "pins" && r.stands ? "degraded" : "refused"} (${siblingRefusalLabel(r)}): ${r.reason}`;
}

/**
 * The repo peer id a sibling stands under: a hash, under `SIBLING_PEER_ID_INFO`, of the device key it proved over
 * the session and the FACE the session proves under (the persona KEL's prefix, which both ends hold and every event of
 * that KEL carries). A sibling NAMES this id inside the session and the leaf refuses any other, so a sibling never
 * stands under an id another adapter carries (the operator's own node, a relay peer, an island worker) and never
 * inherits that peer's share verdict. Both sides derive the id alone; nothing a sibling chooses enters it. The face
 * rides the derivation so one key's peer id differs under each face it proves: a peer that meets the key under two
 * faces reads two ids (residency-follows-the-contract#/faces-sit-flat).
 */
export function siblingPeerIdOf(deviceKey: string, face: string): PeerId {
  return `sibling-${hex(sha256(canonicalJsonBytes({ domain: SIBLING_PEER_ID_INFO, face, key: deviceKey.toLowerCase() })))}` as PeerId;
}

/**
 * SEAT A SIBLING CHANNEL AS THE WIRE LEG OF ITS (FACE, NEXUS), before it joins the Repo: the door `standSiblingChannel`
 * calls for both vessels. The channel then names the pair's alias store id inside each proven session and rests a
 * sibling's store id under the pair's local scope (`WireIdentity.leg`); the peer id a sibling reads stays the one its
 * proven key derives under the face (`siblingPeerIdOf`). `at.face` names the PersonaGroup the channel proves for, the
 * name every other leg of that face seats under, so one face reads one alias at one Nexus on every leg.
 */
export function seatSiblingLeg<T extends object>(
  wire: Pick<WireIdentity, "leg">, adapter: T, at: WireLegAt, onRefusal?: (refusal: WireLegRefusal, peerId: string) => void,
): T {
  return wire.leg(adapter, at, onRefusal);
}

/**
 * THE SIBLING DIAL SHIPS SHUT BY NAME (the shut-routes house ruling, stable-founding-road #/rulings): walker arms, the
 * sibling dial and the herm membership relay ship SHUT by name, and a closed route grants no silent authority. A
 * sibling frame rides the herm's membership relay alone, so no sibling transport opens until a proven gate-native
 * caller flips the route. The channel says so as `pins` on every dial.
 */
export const SIBLING_ROUTE_SHUT = "sibling-route-shut: the sibling dial ships shut by name (the shut-routes house ruling, stable-founding-road #/rulings); no sibling channel opens until a gate-native caller flips it";

/** The refusal a channel names when the face reading it stands under names no lease epoch. */
export const SIBLING_LEASE_UNREAD = "lease-unread: the face reading names no lease epoch, so no sibling edge licenses against it";

/** Dial a herm's relay as a leaf: SHUT. It opens no socket and rejects with `SIBLING_ROUTE_SHUT`. */
export function dialSiblingHerm(_opts: {
  readonly address: string;
  readonly deviceKey: string;
  readonly sign: (bytes: Uint8Array) => Promise<string> | string;
}): Promise<SiblingTransport> {
  return Promise.reject(new Error(SIBLING_ROUTE_SHUT));
}

/** One sibling, as this leaf holds it. */
interface SiblingSlot {
  /** The exchange in flight with it, and this leaf's role in it. */
  proving?: { readonly role: "initiator" | "responder"; readonly state: LeafPeerState };
  /** The session its proof admitted. */
  session?: LeafPeerSession;
  /** The repo peer id it named inside the session — always `siblingPeerIdOf` its proven key. */
  peerId?: PeerId;
  /** The pinned herm (its index) the exchange runs over: every frame to this sibling rides it. */
  readonly via: number;
}

/** What the adapter reads a leaf off a KEL: its device key and signer, every enrolment it holds under that KEL, and
 *  the reader of the lease epoch it holds. The adapter stands it under the enrolment the KEL's head op-key sealed. */
export interface SiblingLeaf {
  readonly deviceKey: string;
  readonly sign: (bytes: Uint8Array) => Promise<string> | string;
  readonly kel: readonly PersonaKelEvent[];
  readonly standing: LeafStanding;
  /** THE LEASE READER, consulted at every licensing act (a relicense, each proof), never once at compose: a roll that
   *  lands after the leaf stood refuses an edge bound below it at the next act. A null reading licenses no edge. Absent:
   *  the leaf holds no lease, and an edge's signature and pin decide alone. */
  readonly expectedEpoch?: () => number | null;
}

/** A null lease reading at a licensing act: every bound epoch reads below it, so no edge licenses against a reading
 *  nobody made. */
const LEASE_UNREAD_EPOCH = Number.POSITIVE_INFINITY;

/** A leaf's pinned herms' successor drops, as the adapter reaches them. */
export interface SiblingKelDrops {
  onChange?(listener: (pull: PersonaKelPull) => void): () => void;
  /** Pull the successors of `kel` off every pinned herm at once: the KEL to stand under, every value refused, every
   *  herm whose transport failed or still holds a request, and the fork the fold stopped at. */
  pull(kel: readonly PersonaKelEvent[]): Promise<PersonaKelPull>;
  /** Deposit `kel`'s chain at every pinned herm at once. A herm may refuse; each answering herm carries the move,
   *  and every herm that answered nothing is named. */
  deposit(kel: readonly PersonaKelEvent[]): Promise<{ readonly unanswered: readonly string[] }>;
}

/**
 * The drops of a leaf's pinned herms. `land` hears the events a pull added beyond `kel`, a fork's events included —
 * the caller writes them to its own board, the same board every other KEL move lands on, so every reader of that
 * board meets the same fork.
 */
export function siblingKelDropsOf(herms: readonly PersonaKelDropHerm[], land?: (events: readonly PersonaKelEvent[]) => void): SiblingKelDrops {
  const listeners = new Set<(pull: PersonaKelPull) => void>();
  return {
    onChange(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    pull: async (kel) => {
      const held = new Set(kel.map((e) => e.eventCid));
      const update = (pulled: PersonaKelPull): void => {
        const fresh = [...pulled.kel, ...(pulled.fork?.events ?? [])].filter(e => !held.has(e.eventCid));
        if (fresh.length > 0) {
          try { land?.(fresh); for (const e of fresh) held.add(e.eventCid); }
          catch { /* the board reports its own write failure */ }
        }
        for (const listener of listeners) listener(pulled);
      };
      const pulled = await pullPersonaKelSuccessors(kel, herms, update);
      return pulled;
    },
    deposit: (kel) => depositPersonaKelChain(kel, herms),
  };
}

export interface SiblingNetworkAdapterOptions {
  /** Stand the herm-facing transport to each pinned herm, one dialer per herm. Each is called on connect and again
   *  after its transport drops; the channel carries over every herm that stands. */
  readonly transports: readonly (() => Promise<SiblingTransport>)[];
  /** Why the channel refuses to stand at all: it dials nothing, and says so as `pins` on every dial. */
  readonly refusal?: string;
  /** Why the channel stands DEGRADED: it dials and syncs, and says so as `pins` (`stands`) on every dial. */
  readonly degraded?: string;
  /** This leaf under a KEL: its device key and signer, its enrolments, the lease epoch it holds. Read again
   *  whenever the KEL moves (`leafStandingUnder` composes it). */
  readonly leaf: (kel: readonly PersonaKelEvent[]) => Promise<SiblingLeaf>;
  /** The PersonaGroup's persona-KEL as this leaf carries it at the start. */
  readonly kel: readonly PersonaKelEvent[];
  /** The successor drops of this leaf's pinned herms. Absent, the leaf catches up only off what its caller hands
   *  `relicense`. */
  readonly drops?: SiblingKelDrops;
  /** Hears every refusal, as `onRefused` listeners do. */
  readonly onRefusal?: (refusal: SiblingRefusal) => void;
}

/** What a sibling channel stands as, read whole: a vessel's status shows it. */
export interface SiblingChannelStatus {
  /** Why the channel refuses to stand, or null when it stands. */
  readonly refusal: string | null;
  /** Why the channel stands degraded — one herm, so withholding cannot be tolerated — or null. */
  readonly degraded: string | null;
  /** How many herms the channel pins, and over how many a transport stands. */
  readonly herms: number;
  readonly carried: number;
  /** This leaf's own standing cause when it stands under none, or a fork it met; null while it stands. */
  readonly self: SiblingSelfCause | null;
}

/** Why a leaf closes a session it holds, said inside that session so only the sibling reads it. */
type CloseWhy =
  /** The KEL head moved past the edge the sibling proved with: the pair proves again under the head. */
  | "rolled"
  /** This leaf's own KEL revoked it: it leaves every session and proves to no one. */
  | "revoked"
  /** The sibling's repo already routes this leaf's peer id through another adapter. */
  | "route";

type SealedBody =
  | { readonly t: "peer";  readonly peerId: string; readonly peerMetadata?: PeerMetadata }
  | { readonly t: "msg";   readonly m: Message }
  | { readonly t: "close"; readonly why: CloseWhy };

/** The repo surface a sibling channel reads to keep one peer id on one carrier. */
export interface SiblingRepoRoutes {
  /** Every peer the repo holds, through any adapter. */
  readonly peers: readonly PeerId[];
  readonly networkSubsystem: { on(event: "peer", listener: (p: { peerId: PeerId }) => void): unknown };
}

/** A slot's key: the herm it runs over and the sibling's device key. */
function slotOf(via: number, key: string): string { return `${via}|${key}`; }
function keyOfSlot(slotKey: string): string { return slotKey.slice(slotKey.indexOf("|") + 1); }

/**
 * The automerge-repo network adapter over a PersonaGroup's sibling channel. Sync messages ride only sessions a
 * leaf-peer proof admitted; see the module header for the threshold it keeps.
 */
export class SiblingNetworkAdapter extends NetworkAdapter {
  readonly #opts: SiblingNetworkAdapterOptions;
  #kel: readonly PersonaKelEvent[];
  /** The leaf as its KEL last read it: its key, signer and enrolments. */
  #leaf: SiblingLeaf | null = null;
  /** The leaf as it proves: the edge and secret its KEL head sealed to it. Null while it stands under none. */
  #self: LeafPeerSelf | null = null;
  /** True while the KEL this leaf carries leaves it no enrolment under the head: it proves to no one. */
  #revoked = false;
  /** Why this leaf stands under no standing of its own, or the fork it met; null while it stands. */
  #selfCause: SiblingSelfCause | null = null;
  /** The last set-aside events and fork this leaf surfaced, by their cids — one board state surfaces once. */
  #unreadableSeen: string | null = null;
  #forkSeen: string | null = null;
  /** Every drop refusal already said — one refused value surfaces once. */
  readonly #dropRefusalsSeen = new Set<string>();
  /** The herms a pull reading last named as still holding a request: each says once while it hangs. */
  #pendingSaid = new Set<string>();
  /** The live transport to each pinned herm, by the herm's index. */
  readonly #transports = new Map<number, SiblingTransport>();
  readonly #unsubs = new Map<number, Array<() => void>>();
  /** The herms a dial is standing a transport to right now. */
  readonly #standing = new Set<number>();
  /** Every sibling as this leaf holds it over one herm, keyed by the herm's index and the sibling's key
   *  (`slotOf`): each herm carries its own exchange and session, and a sibling stands as one peer while any of its
   *  sessions stands. */
  readonly #siblings = new Map<string, SiblingSlot>();
  readonly #keyOfPeer = new Map<PeerId, string>();
  /** Sessions this leaf closed itself, by slot, kept only to read the sibling's frames still in flight on them. */
  readonly #closing = new Map<string, LeafPeerSession>();
  #routes: SiblingRepoRoutes | null = null;
  /** The peer id this adapter is announcing, while the repo's own `peer` event for it fires. */
  #announcing: PeerId | null = null;
  #ready = false;
  #stopped = false;
  #unfollowDrops: (() => void) | undefined;
  #readyResolvers: Array<() => void> = [];
  readonly #dirtyDials = new Set<number>();
  readonly #refusalListeners = new Set<(refusal: SiblingRefusal) => void>();
  /** Frames judge one at a time, in arrival order: a proof's verdict lands before the next frame reads it. */
  #inbound: Promise<void> = Promise.resolve();
  /** KEL moves judge one at a time, in arrival order: a standing read lands before the next one reads it. */
  #licensing: Promise<void> = Promise.resolve();

  constructor(opts: SiblingNetworkAdapterOptions) {
    super();
    this.#opts = opts;
    this.#kel = opts.kel;
  }

  /** The face this channel proves under: the prefix every event of its KEL carries (the empty text while it holds none,
   *  where the leaf stands under no standing and names no peer id). */
  #face(): string { return this.#kel[0]?.prefix ?? ""; }

  isReady(): boolean { return this.#ready; }
  isStopped(): boolean { return this.#stopped; }

  whenReady(): Promise<void> {
    return this.#ready ? Promise.resolve() : new Promise((r) => this.#readyResolvers.push(r));
  }

  /** Hear every refusal this channel surfaces. Returns the unsubscribe. */
  onRefused(listener: (refusal: SiblingRefusal) => void): () => void {
    this.#refusalListeners.add(listener);
    return () => { this.#refusalListeners.delete(listener); };
  }

  /** The device key `peerId` PROVED over this channel, or null for a peer it proved nothing about. */
  provenKeyOf(peerId: PeerId): string | null {
    return this.#keyOfPeer.get(peerId) ?? null;
  }

  /** The KEL this leaf carries, as its last pull or board move left it. */
  get kel(): readonly PersonaKelEvent[] { return this.#kel; }

  /** What the channel stands as, read whole. */
  status(): SiblingChannelStatus {
    return {
      refusal: this.#opts.refusal ?? null,
      degraded: this.#opts.refusal === undefined ? this.#opts.degraded ?? null : null,
      herms: this.#opts.transports.length,
      carried: this.#transports.size,
      self: this.#selfCause,
    };
  }

  /**
   * Bind this channel to the repo that carries it, so one peer id never names two carriers. A sibling whose
   * derived id the repo already holds through another adapter gets no route here; an adapter that announces a
   * sibling's id after it stood takes the route, and the sibling leaves. Both surface as `route`.
   */
  bindRepo(repo: SiblingRepoRoutes): void {
    this.#routes = repo;
    repo.networkSubsystem.on("peer", ({ peerId }) => this.#observeRoute(peerId));
  }

  connect(peerId: PeerId, peerMetadata?: PeerMetadata): void {
    this.peerId = peerId;
    this.peerMetadata = peerMetadata ?? {};
    this.#stopped = false;
    this.#unfollowDrops ??= this.#opts.drops?.onChange?.(pull => {
      void this.relicense([...pull.kel, ...pull.fork?.events ?? []]);
      this.#sayUnanswered(pull.unanswered, "pull");
    });
    void this.#dial(this.#opts.transports.map((_, i) => i));
  }

  disconnect(): void {
    this.#stopped = true;
    this.#unfollowDrops?.(); this.#unfollowDrops = undefined;
    this.#dirtyDials.clear();
    for (const i of [...this.#transports.keys()]) {
      const t = this.#transports.get(i);
      this.#dropHerm(i);
      t?.close();
    }
    this.#closing.clear();
    this.emit("close");
  }

  /**
   * Carry one repo message to the sibling it targets. A sibling vouches only for this repo's own words: a message
   * another peer authored (a relayed ephemeral) never crosses, and this repo's own speak under the peer id the
   * sibling derives for this leaf's proven key.
   */
  send(message: Message): void {
    const key = this.#keyOfPeer.get(message.targetId);
    const self = this.#self;
    if (!key || !self || message.senderId !== this.peerId) return;
    // One standing session carries it — the one over the lowest-indexed herm that stands.
    for (const [slotKey, slot] of this.#slotsOf(key)) {
      if (!slot.session || slot.session.refusal !== null || !slot.peerId) continue;
      this.#sendSealed(slotKey, slot.session, { t: "msg", m: { ...message, senderId: siblingPeerIdOf(self.deviceKey, this.#face()) } as Message });
      return;
    }
  }

  /**
   * Stand this leaf again under a KEL it now carries. It deposits a KEL that moved at every pinned herm FIRST, so a
   * sibling that hears the close finds the move waiting — through each answering herm independently. Then it judges
   * every standing session under the head: one whose sibling proved with an edge the head rolled past closes, the
   * sibling hears why inside it while both still share the channel it leaves, and only then does this leaf join the head's
   * channel and say `here` — where the head re-enrolled that sibling it catches up and they prove again, and where it
   * revoked it the sibling says so itself. Moves judge one at a time, in arrival order.
   */
  relicense(kel: readonly PersonaKelEvent[]): Promise<void> {
    const next = this.#licensing.then(() => this.#relicense(kel));
    this.#licensing = next.catch(() => { /* a standing read that threw keeps the standing before it */ });
    return next;
  }

  async #relicense(offered: readonly PersonaKelEvent[]): Promise<void> {
    const kel = this.#readable(offered);
    if (!kel) return;
    const moved = this.#leaf !== null && chainKey(kel) !== chainKey(this.#kel);
    if (moved) await this.#deposit(kel);
    const leaf = await this.#opts.leaf(kel);
    const under = await enrolmentUnderHead(kel, leaf.standing);
    const before = this.#self?.secret.opKeyDid ?? null;
    const wasRevoked = this.#revoked;
    this.#kel = kel;
    this.#leaf = leaf;
    if (!under) {
      this.#self = null;
      if (!this.#revoked) {
        this.#revoked = true;
        const unsealed = leaf.standing.held.length === 0;
        this.#selfCause = unsealed ? "unsealed" : "revoked";
        this.#surface(unsealed
          ? { suspect: "self", cause: "unsealed", reason: "this leaf holds no PersonaGroup secret sealed to it under any op-key its KEL seats — its enrolment seal is missing" }
          : { suspect: "self", cause: "revoked", reason: "this leaf holds no enrolment its KEL head sealed — the rotation that seated the head left this device out" });
        // GOODBYE: every sibling hears it inside its session, so none syncs on into a leaf that proves to no one.
        for (const [slotKey, slot] of [...this.#siblings]) {
          if (slot.session) this.#close(slotKey, slot.session, "revoked");
          else this.#leave(slotKey);
        }
      }
      // A revoked leaf leaves every channel and keeps pulling: a later rotation may enrol it again.
      for (const t of this.#transports.values()) t.join([]);
      return;
    }
    const self: LeafPeerSelf = {
      deviceKey: leaf.deviceKey.toLowerCase(), sign: leaf.sign, edge: under.edge, kel,
      secret: { opKeyDid: under.opKeyDid, secret: under.secret },
    };
    // The proof reads the lease AT THE ACT: a getter over the leaf's reader, so a roll between two relicenses reaches the
    // next proof (never a spread, which would read it once here).
    const lease = leaf.expectedEpoch;
    if (lease !== undefined) Object.defineProperty(self, "expectedEpoch", { enumerable: true, get: () => lease() ?? LEASE_UNREAD_EPOCH });
    this.#self = self;
    this.#revoked = false;
    if (this.#selfCause !== "fork") this.#selfCause = null;
    const rolled: Array<{ key: string; via: number }> = [];
    for (const [slotKey, slot] of [...this.#siblings]) {
      const session = slot.session;
      if (!session) continue;
      const verdict = await session.relicense(kel, self.expectedEpoch);
      if (verdict.ok || this.#siblings.get(slotKey)?.session !== session) continue;
      this.#close(slotKey, session, "rolled");
      rolled.push({ key: keyOfSlot(slotKey), via: slot.via });
    }
    if (wasRevoked || before === null || before.toLowerCase() !== under.opKeyDid.toLowerCase()) {
      // A new head's secret keys a new channel: join it alone at every herm and say `here` there.
      for (const t of this.#transports.values()) {
        t.join([under.secret]);
        t.send(null, { t: "here" });
      }
      return;
    }
    for (const { key, via } of rolled) if (self.deviceKey < key) this.#hello(key, via);
  }

  /**
   * The KEL this leaf may stand under, read through the one reader over every event it holds and every event it is
   * handed — so a handed chain never rolls the leaf back past what it already verified. An event that does not
   * verify moves nothing and revokes nothing: it surfaces as `unreadable` once per state. A fork surfaces as `fork`
   * once per state, and a leaf that already stands keeps its standing (null) rather than let order settle it.
   */
  #readable(offered: readonly PersonaKelEvent[]): readonly PersonaKelEvent[] | null {
    const fold = foldPersonaContests([...this.#kel, ...offered]);
    const said = personaKelFoldSaid(fold);
    const aside = fold.setAside.map((x) => x.event.eventCid).sort().join(",");
    if (said.unreadable && this.#unreadableSeen !== aside) {
      this.#unreadableSeen = aside;
      this.#surface({ suspect: "self", cause: "unreadable", reason: `the KEL this leaf was handed holds events that do not verify: ${said.unreadable} — they move nothing` });
    }
    if (fold.fork) {
      this.#sayFork(fold.fork);
      if (this.#leaf) return null;
    } else if (this.#selfCause === "fork") {
      this.#selfCause = null;
    }
    return fold.kel;
  }

  #sayFork(fork: PersonaKelFork): void {
    const key = fork.events.map((e) => e.eventCid).sort().join(",");
    this.#selfCause = "fork";
    if (this.#forkSeen === key) return;
    this.#forkSeen = key;
    const said = personaKelFoldSaid({ kel: [], setAside: [], fork }).fork!;
    this.#surface({ suspect: "self", cause: "fork", reason: `${said} — this leaf keeps the standing it last read` });
  }

  /** Every herm whose transport failed surfaces as the relay path it is; the leaf goes on. */
  #sayUnanswered(gates: readonly string[], act: string): void {
    for (const gate of gates) {
      this.#surface({ suspect: "relay", session: null, reason: `the herm ${gate.slice(0, 8)}… ended its ${act} transport without an answer — the leaf proceeds on the other herms` });
    }
  }

  /** A settled pull names every herm whose transport failed or still holds a request: a hanging herm surfaces as the
   *  relay path it is, once while it hangs, and says again only after it answered and hung anew; the leaf goes on. A
   *  progress reading mid-walk names no pending herm, since a herm still walking its answers holds a request too. */
  #sayPulled(pull: PersonaKelPull, act: string): void {
    this.#sayUnanswered(pull.unanswered, act);
    const pending = new Set(pull.pending ?? []);
    for (const gate of pending) {
      if (this.#pendingSaid.has(gate)) continue;
      this.#surface({ suspect: "relay", session: null, reason: `the herm ${gate.slice(0, 8)}… still holds its ${act} request unanswered — the leaf proceeds on the other herms` });
    }
    this.#pendingSaid = pending;
  }

  async #deposit(kel: readonly PersonaKelEvent[]): Promise<void> {
    const drops = this.#opts.drops;
    if (!drops) return;
    try { this.#sayUnanswered((await drops.deposit(kel)).unanswered, "deposit"); }
    catch { /* a herm may refuse: withholding */ }
  }

  /** Pull the successors of `kel`'s head off this leaf's pinned herms and say every value refused, every herm that
   *  answered nothing and any fork: the KEL the pull folds, or null when the leaf pins no drop or the pull failed. */
  async #pull(kel: readonly PersonaKelEvent[]): Promise<readonly PersonaKelEvent[] | null> {
    const drops = this.#opts.drops;
    if (!drops) return null;
    let pulled: PersonaKelPull;
    try { pulled = await drops.pull(kel); } catch { return null; }
    for (const reason of pulled.refused) {
      if (this.#dropRefusalsSeen.has(reason)) continue;
      this.#dropRefusalsSeen.add(reason);
      this.#surface({ suspect: "relay", session: null, reason: `a herm's drop refused: ${reason}` });
    }
    this.#sayPulled(pulled, "drop pull");
    return pulled.fork ? [...pulled.kel, ...pulled.fork.events] : pulled.kel;
  }

  /** Pull the successors of this leaf's head, and stand under the KEL the pull folds when it moved. */
  async #catchUp(): Promise<void> {
    await this.#licensing;
    const kel = await this.#pull(this.#kel);
    if (kel && chainKey(kel) !== chainKey(this.#kel)) await this.relicense(kel);
  }

  /**
   * Dial the herms at `indices`. EVERY LEAF PULLS BEFORE IT JOINS, on every dial — a waking leaf before it first
   * reads its own standing — and re-deposits its own head chain; then it stands a transport to each herm at once.
   * A hanging herm holds only its own request; a dropped herm re-dials on a real edge or next use.
   */
  async #dial(indices: readonly number[]): Promise<void> {
    if (this.#stopped) return;
    if (this.#opts.refusal !== undefined) {
      this.#surface({ suspect: "pins", stands: false, reason: this.#opts.refusal });
      this.#markReady();
      return;
    }
    if (this.#opts.degraded !== undefined) this.#surface({ suspect: "pins", stands: true, reason: this.#opts.degraded });
    for (const i of indices) if (this.#standing.has(i)) this.#dirtyDials.add(i);
    const due = indices.filter((i) => !this.#transports.has(i) && !this.#standing.has(i));
    if (due.length === 0) return;
    for (const i of due) this.#standing.add(i);
    try {
      if (!this.#leaf) {
        const base = this.#readable(this.#kel) ?? this.#kel;
        await this.relicense((await this.#pull(base)) ?? base);
      } else {
        await this.#catchUp();
      }
      if (this.#stopped) { this.#markReady(); return; }
      await this.#deposit(this.#kel);
      if (this.#stopped) { this.#markReady(); return; }
      await Promise.all(due.map((i) => this.#stand(i)));
    } finally {
      for (const i of due) this.#standing.delete(i);
      const owed = due.filter(i => this.#dirtyDials.delete(i));
      if (owed.length && !this.#stopped) {
        for (const i of owed) { const t = this.#transports.get(i); this.#dropHerm(i); t?.close(); }
        void this.#dial(owed);
      }
    }
    this.#markReady();
  }

  async #stand(i: number): Promise<void> {
    let transport: SiblingTransport;
    try {
      transport = await this.#opts.transports[i]!();
    } catch {
      // A herm that cannot be reached still settles readiness: the repo's documents must not wait on a dial.
      this.#surface({ suspect: "relay", session: null, reason: "disconnected · re-dials on next use" });
      return;
    }
    if (this.#stopped) { transport.close(); return; }
    this.#transports.set(i, transport);
    this.#unsubs.set(i, [
      transport.onFrame((from, frame) => {
        this.#inbound = this.#inbound.then(() => this.#onFrame(i, from.toLowerCase(), frame)).catch(() => { /* judged */ });
      }),
      transport.onClose(() => {
        this.#dropHerm(i);
        this.#surface({ suspect: "relay", session: null, reason: "disconnected · re-dials on next use" });
      }),
    ]);
    if (this.#revoked || !this.#self) return;
    transport.join([this.#self.secret.secret]);
    transport.send(null, { t: "here" });
  }

  #markReady(): void {
    if (this.#ready) return;
    this.#ready = true;
    for (const r of this.#readyResolvers.splice(0)) r();
  }

  /** The herm at `i` dropped: its transport goes, and every sibling met over it leaves. */
  #dropHerm(i: number): void {
    for (const u of this.#unsubs.get(i) ?? []) u();
    this.#unsubs.delete(i);
    this.#transports.delete(i);
    for (const [slotKey, slot] of [...this.#siblings]) if (slot.via === i) this.#leave(slotKey);
    for (const slotKey of [...this.#closing.keys()]) if (slotKey.startsWith(`${i}|`)) this.#closing.delete(slotKey);
  }

  /** Every slot this leaf holds with the sibling `key`, over each herm, lowest herm first. */
  #slotsOf(key: string): Array<[string, SiblingSlot]> {
    return [...this.#siblings].filter(([slotKey]) => keyOfSlot(slotKey) === key).sort((a, b) => a[1].via - b[1].via);
  }

  /** Send one wire frame to `key` over the herm at `via`. */
  #sendVia(via: number, key: string | null, frame: SiblingWireFrame): void {
    this.#transports.get(via)?.send(key, frame);
  }

  /** One slot clears. The sibling's peer leaves this repo once no session of it names its peer id on any herm. */
  #leave(slotKey: string): void {
    const slot = this.#siblings.get(slotKey);
    this.#siblings.delete(slotKey);
    if (!slot?.peerId) return;
    if (this.#slotsOf(keyOfSlot(slotKey)).some(([, other]) => other.peerId === slot.peerId)) return;
    this.#keyOfPeer.delete(slot.peerId);
    this.emit("peer-disconnected", { peerId: slot.peerId });
  }

  /**
   * Close a session this leaf holds and tell the sibling why, inside the session, so its half closes too and it
   * syncs nothing on into a session that has closed. The session stays readable only for the sibling's
   * frames already in flight.
   */
  #close(slotKey: string, session: LeafPeerSession, why: CloseWhy): void {
    if (session.refusal === null) this.#sendSealed(slotKey, session, { t: "close", why });
    this.#closing.set(slotKey, session);
    this.#leave(slotKey);
  }

  #surface(refusal: SiblingRefusal): void {
    for (const l of [this.#opts.onRefusal, ...this.#refusalListeners]) {
      try { l?.(refusal); } catch { /* a listener's throw never hides the refusal from another */ }
    }
  }

  /**
   * The sibling's own proof failed. When a session stood with it, the sibling hears `here` so its own half
   * closes too and the pair proves again — where that sibling's edge still fails, it fails again, said again.
   */
  #refusePeer(key: string, via: number, reason: string, hadSession = false): void {
    this.#leave(slotOf(via, key));
    if (hadSession) this.#sendVia(via, key, { t: "here" });
    this.#surface({ suspect: "peer", peerKey: key, reason });
  }

  /**
   * The herm's carriage disturbed the session held with `key`. The session closes on this side, the sibling hears
   * `here` so its half closes as well (no half-open pair, no stale peer left proven), and the refusal names the
   * relay path — never the sibling as the frame's author.
   */
  #refuseRelay(key: string | null, via: number, reason: string, tellSibling: boolean): void {
    if (key !== null) {
      const hadSession = Boolean(this.#siblings.get(slotOf(via, key))?.session);
      this.#leave(slotOf(via, key));
      if (tellSibling && hadSession) this.#sendVia(via, key, { t: "here" });
    }
    this.#surface({ suspect: "relay", session: key, reason });
  }

  /** Another carrier holds the sibling's peer id: the sibling gets no route here, hears why and stays closed. */
  #refuseRoute(key: string, peerId: PeerId, reason: string): void {
    for (const [slotKey, slot] of this.#slotsOf(key)) {
      if (slot.session) this.#close(slotKey, slot.session, "route");
      else this.#leave(slotKey);
    }
    this.#surface({ suspect: "route", peerKey: key, peerId, reason });
  }

  /** The repo announced `peerId` through some adapter. When another adapter took a sibling's id, the route moved. */
  #observeRoute(peerId: PeerId): void {
    if (peerId === this.#announcing) return;
    const key = this.#keyOfPeer.get(peerId);
    if (key) this.#refuseRoute(key, peerId, "another adapter announced this sibling's peer id after it stood — the repo routes the id there, so the sibling leaves");
  }

  /** Seal `body` under the session a slot holds, and carry it over that slot's herm. */
  #sendSealed(slotKey: string, session: LeafPeerSession, body: SealedBody): void {
    const slot = this.#siblings.get(slotKey);
    if (!slot) return;
    this.#sendVia(slot.via, keyOfSlot(slotKey), { t: "seal", s: session.seal(cbor.encode(body)) });
  }

  /** Open an exchange with `key` as its initiator over the herm at `via`, under the secret this leaf's KEL head
   *  sealed to it. */
  #hello(key: string, via: number): void {
    const self = this.#self;
    if (!self || this.#revoked) return;
    const { frame: hello, state } = startLeafPeerProof(self);
    this.#siblings.set(slotOf(via, key), { proving: { role: "initiator", state }, via });
    this.#sendVia(via, key, { t: "proof", p: hello });
  }

  async #onFrame(via: number, from: string, raw: unknown): Promise<void> {
    const deviceKey = this.#leaf?.deviceKey.toLowerCase();
    if (!deviceKey || !this.#transports.has(via)) return;
    if (from === deviceKey) {
      this.#refuseRelay(null, via, "the herm carried a frame stamped with this leaf's own key back to it", false);
      return;
    }
    const frame = raw as Partial<{ t: string; p: LeafPeerFrame; s: unknown }> | null;
    if (!frame || typeof frame.t !== "string") return;
    // A frame sealed under a session this leaf closed itself is the sibling's, still in flight: it opens there, or
    // the herm carried it, and the refusal says so.
    const at = slotOf(via, from);
    if (frame.t === "seal" && !this.#siblings.get(at)?.session && this.#closing.has(at)) {
      const opened = isLeafSessionFrame(frame.s) ? this.#closing.get(at)!.open(frame.s) : null;
      if (!opened?.ok) { this.#closing.delete(at); this.#refuseRelay(from, via, "a sealed frame arrived under a session this leaf closed, and it never sealed there", false); }
      return;
    }
    const self = this.#self;
    if (this.#revoked || !self) return;
    const slot = this.#siblings.get(at);

    if (frame.t === "here") {
      // A sibling (re)joined this herm — or the herm says so. A session that stood with it over this herm closes,
      // and that surfaces: either the sibling dropped and came back, or the herm forged the word. The pair
      // re-proves: the lower key initiates, the higher says `here` back so the lower one does. An exchange already
      // in flight answers it.
      if (slot?.session) this.#refuseRelay(from, via, "a here arrived for a standing session — the sibling rejoined or the herm forged it; the pair proves again", false);
      else if (slot?.proving?.role === "initiator") return;
      if (self.deviceKey < from) this.#hello(from, via);
      else this.#sendVia(via, from, { t: "here" });
      return;
    }

    if (frame.t === "proof" && frame.p && typeof frame.p === "object") {
      const p = frame.p;
      if (p.step === "hello") {
        if (slot?.session) this.#refuseRelay(from, via, "a hello arrived for a standing session — the sibling rejoined or the herm forged it; the pair proves again", false);
        const answered = await answerLeafPeerProof(self, p);
        if (answered.kind === "malformed") { this.#refuseRelay(from, via, `a malformed hello: ${answered.reason}`, false); return; }
        if (answered.kind === "unmatched") {
          // No box: the hint names no secret this leaf stands under. The sender stands under another head, holds
          // no secret of this group, or the herm carried a hello from outside this channel.
          this.#refusePeer(from, via, "the hello names no PersonaGroup secret this leaf stands under — the sender stands under another KEL head, or holds none");
          return;
        }
        this.#siblings.set(at, { proving: { role: "responder", state: answered.state }, via });
        this.#sendVia(via, from, { t: "proof", p: answered.frame });
        return;
      }
      if (!slot?.proving) { this.#refuseRelay(from, via, `a ${String(p.step)} arrived for no exchange this leaf opened`, false); return; }
      if (p.step === "answer" && slot.proving.role === "initiator") {
        const { verdict, frame: finish } = await finishLeafPeerProof(self, slot.proving.state, p, from);
        if (!verdict.ok) { this.#refusePeer(from, via, verdict.reason); return; }
        if (finish) this.#sendVia(via, from, { t: "proof", p: finish });
        this.#open(from, verdict.session, via);
        return;
      }
      if (p.step === "finish" && slot.proving.role === "responder") {
        const verdict = await acceptLeafPeerProof(self, slot.proving.state, p, from);
        if (!verdict.ok) { this.#refusePeer(from, via, verdict.reason); return; }
        this.#open(from, verdict.session, via);
        return;
      }
      this.#refuseRelay(from, via, `a ${String(p.step)} arrived out of its exchange's order`, false);
      return;
    }

    if (frame.t === "seal") {
      const session = slot?.session;
      if (!session || !isLeafSessionFrame(frame.s)) { this.#refuseRelay(from, via, "a sealed frame arrived under a key that holds no proven session", false); return; }
      const opened = session.open(frame.s);
      if (!opened.ok) { this.#refuseRelay(from, via, `the herm carried a frame this session never sealed: ${opened.reason}`, true); return; }
      let body: SealedBody;
      try { body = cbor.decode(opened.plaintext) as SealedBody; } catch { this.#refusePeer(from, via, "a sealed frame opened torn", true); return; }
      if (body?.t === "close") {
        // The sibling closed its half and said why, inside the session the herm cannot speak in.
        this.#leave(at);
        this.#closing.set(at, session);
        // The head rolled: the sibling deposited the move before it closed, so this leaf pulls it now. Where the
        // move re-enrolled this leaf it joins the head's channel and says `here` there, and the pair proves again.
        if (body.why === "rolled") { void this.#catchUp(); return; }
        // A goodbye closes the sibling's every session, on every herm.
        for (const [slotKey] of this.#slotsOf(from)) this.#leave(slotKey);
        this.#surface({ suspect: "peer", peerKey: from, reason: body.why === "revoked"
          ? "the sibling closed its session: its own KEL revoked it"
          : "the sibling closed its session: its repo routes this leaf's peer id through another adapter" });
        return;
      }
      if (body?.t === "peer") {
        if (typeof body.peerId !== "string" || slot!.peerId) { this.#refusePeer(from, via, "a sibling named its peer id twice", true); return; }
        const peerId = siblingPeerIdOf(from, this.#face());
        if (body.peerId !== peerId) { this.#refusePeer(from, via, "a sibling named a repo peer id its proven device key does not derive", true); return; }
        // A sibling already standing as a peer over another herm takes this session as a second path, and the
        // repo hears of it once.
        if (this.#keyOfPeer.get(peerId) === from) { slot!.peerId = peerId; this.#closing.delete(at); return; }
        if (this.#routes?.peers.includes(peerId)) {
          this.#refuseRoute(from, peerId, "the repo already holds this sibling's peer id through another adapter — one id names one carrier");
          return;
        }
        slot!.peerId = peerId;
        this.#keyOfPeer.set(peerId, from);
        this.#closing.delete(at);
        this.#announcing = peerId;
        try { this.emit("peer-candidate", { peerId, peerMetadata: body.peerMetadata ?? {} }); }
        finally { this.#announcing = null; }
        return;
      }
      if (body?.t === "msg" && body.m && typeof body.m === "object") {
        if (!slot!.peerId || body.m.senderId !== slot!.peerId) { this.#refusePeer(from, via, "a sibling spoke under a peer id it never named", true); return; }
        this.emit("message", { ...body.m, targetId: this.peerId } as Message);
        return;
      }
      this.#refusePeer(from, via, "a sealed frame carried nothing this channel speaks", true);
    }
  }

  /** A proof passed: the session stands over the herm at `via`, and the first thing it carries is the peer id this
   *  leaf's key derives. */
  #open(key: string, session: LeafPeerSession, via: number): void {
    const slotKey = slotOf(via, key);
    this.#siblings.set(slotKey, { session, via });
    const self = this.#self;
    if (!self) return;
    this.#sendSealed(slotKey, session, { t: "peer", peerId: siblingPeerIdOf(self.deviceKey, this.#face()), ...(this.peerMetadata ? { peerMetadata: this.peerMetadata } : {}) });
  }
}

/** A chain's identity, by its event cids in order — two reads of one KEL compare equal. */
function chainKey(kel: readonly PersonaKelEvent[]): string {
  return kel.map((e) => e.eventCid).join(",");
}

/**
 * THE LEAF THE ONE COMPOSITION READS at every licensing act: this device's key and signer, its standing under the KEL
 * handed, and the lease READER (never a number captured at compose), so a roll that lands after the channel stood
 * reaches the next relicense and the next proof alike.
 */
export function siblingLeafOf(opts: {
  readonly deviceKey: string;
  readonly sign: (bytes: Uint8Array) => Promise<string> | string;
  readonly enrolment: PersonaGroupEnrolment;
  readonly open: GroupSecretOpener;
  readonly expectedEpoch: () => number | null;
}): (kel: readonly PersonaKelEvent[]) => Promise<SiblingLeaf> {
  const deviceKey = opts.deviceKey.toLowerCase();
  return async (kel) => ({
    deviceKey, sign: opts.sign, kel, expectedEpoch: opts.expectedEpoch,
    standing: await leafStandingUnder({ kel, deviceKey, enrolment: opts.enrolment, open: opts.open }),
  });
}

/**
 * STAND THE SIBLING CHANNEL on a vessel — the ONE composition both vessel shores call (isomorphism by
 * composition: only the seed custody differs, and it rides in as `sign` and `open`).
 *
 * It reads the face's persona-KEL off the vessel's own per-Nexus board through the one reader, stands this leaf
 * under it — the enrolment it was handed, every re-enrolment the KEL's rotations carry, the lease epoch the vessel
 * holds — and adds the adapter over a dial to EVERY pinned herm to the repo: siblings meet over whichever herms
 * stand, and every herm carries the leaf's successor drops. A pull lands on the same board, and the board's every
 * change stands the leaf again, so a sibling whose edge the moved head rolled past leaves the repo with its refusal
 * said.
 *
 * Two herms under distinct gate keys are the condition for tolerance: one herm that withholds, floods or hangs is
 * tolerated through another. ONE herm is a named DEGRADED mode: the channel stands over it, and says on every dial
 * and in `status()` that withholding cannot be tolerated through one herm. NO herm, or an address that pins no gate
 * key, and the CHANNEL refuses to stand: the adapter dials nothing and says why as `pins` on every dial and in
 * `status()`. Neither stops the rest of the vessel's boot.
 *
 * A peer this channel yields is a device of THIS vessel's own PersonaGroup, proven over the session. It holds
 * STANDING and nothing more: the vessel's share policy hands it to the PersonaGroup ring, which admits it to its
 * face's own planes and the public boards — never the vessel's daemon-plane, never another face's planes.
 */
export async function standSiblingChannel(opts: {
  readonly repo: Repo;
  /** The wire identity of the composition `repo` stands on: the channel seats as one of its legs (`seatSiblingLeg`). */
  readonly wire: Pick<WireIdentity, "leg">;
  /** The PersonaGroup this channel proves for: with `nexusPubkey`, the (face, Nexus) its leg seats under. */
  readonly face: string;
  /** The herms' pinned relay addresses, `ws://host:port#<gate key hex>`: two or more under distinct gate keys for
   *  tolerance, one for the degraded mode. The channel dials every one, and every one carries the drops. */
  readonly herms: readonly string[];
  /** The island whose persona-KEL board this vessel reads. */
  readonly nexusPubkey: string;
  readonly personaKelPrefix: string;
  /** This vessel's device key and its signer. */
  readonly deviceKey: string;
  readonly sign: (bytes: Uint8Array) => Promise<string> | string;
  /** The enrolment the PersonaGroup's root handed this device: its edge and its sealed secret. */
  readonly enrolment: PersonaGroupEnrolment;
  /** Opens a secret sealed to this device — its own seed's custody, carried as a function. */
  readonly open: GroupSecretOpener;
  /** THE LEASE READER: the epoch this vessel's face reading holds for the PersonaGroup, read at every licensing act; a
   *  sibling's edge bound below it reads as lapsed. Null where the face reading names no epoch: at compose the channel
   *  then refuses `lease-unread`, and at a later act no edge licenses against a reading nobody made (an epoch of 0 would
   *  read every lapsed edge current). */
  readonly expectedEpoch: () => number | null;
  /** Hears every refusal, as `onRefused` listeners do. */
  readonly onRefusal?: (refusal: SiblingRefusal) => void;
}): Promise<SiblingNetworkAdapter> {
  const deviceKey = opts.deviceKey.toLowerCase();
  const board = await materializeSharedLarDoc(opts.repo, personaKelBoardDocUrl(opts.nexusPubkey), "board:persona-kel");
  /** Every event the board holds for this face: the adapter folds them through the one reader. */
  const eventsNow = (): readonly PersonaKelEvent[] =>
    personaKelEventsFromBoard(board.doc()).filter((e) => e.prefix === opts.personaKelPrefix).sort((a, b) => a.seq - b.seq);
  let drops: PersonaKelDropHerm[] = [];
  let refusal: string | undefined;
  let degraded: string | undefined;
  try {
    drops = opts.herms.map((address) => httpPersonaKelDropHerm(address));
    const gates = new Set(drops.map((d) => d.gatePubKey)).size;
    if (gates === 0) {
      refusal = "the channel pins no herm, so it has nothing to dial";
    } else if (gates === 1) {
      degraded = "the channel stands over one herm, and withholding cannot be tolerated through one herm: what that herm withholds no other herm answers — pin a second herm under its own gate key for tolerance";
    }
  } catch (err) {
    refusal = `a pinned herm address reads no gate key, so the channel pins nothing it can dial: ${(err as Error).message}`;
  }
  // A face reading that names no lease epoch licenses no edge: the channel refuses by name before any pin reads.
  if (opts.expectedEpoch() === null) {
    refusal = `${SIBLING_LEASE_UNREAD}${refusal === undefined ? "" : `; ${refusal}`}`;
  }
  // The route is shut: the adapter dials nothing, and says why on every dial and in `status()`.
  refusal = `${SIBLING_ROUTE_SHUT}${refusal === undefined ? "" : ` (${refusal})`}`;
  const adapter = new SiblingNetworkAdapter({
    kel: eventsNow(),
    leaf: siblingLeafOf({ deviceKey, sign: opts.sign, enrolment: opts.enrolment, open: opts.open, expectedEpoch: opts.expectedEpoch }),
    transports: refusal === undefined ? opts.herms.map((address) => () => dialSiblingHerm({ address, deviceKey, sign: opts.sign })) : [],
    ...(refusal === undefined
      ? { drops: siblingKelDropsOf(drops, (events) => { board.change((draft) => { for (const e of events) writePersonaKelEvent(draft, e); }); }) }
      : { refusal }),
    ...(degraded !== undefined ? { degraded } : {}),
    ...(opts.onRefusal ? { onRefusal: opts.onRefusal } : {}),
  });
  if (refusal === undefined) board.on("change", () => { void adapter.relicense(eventsNow()); });
  // THE SEAT STANDS BEFORE THE CHANNEL JOINS: the Repo connects it under the alias of its (face, Nexus).
  opts.repo.networkSubsystem.addNetworkAdapter(shoreInbound(seatSiblingLeg(opts.wire, adapter, { face: opts.face, nexus: opts.nexusPubkey })));
  adapter.bindRepo(opts.repo);
  return adapter;
}
