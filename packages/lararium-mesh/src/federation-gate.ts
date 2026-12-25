/**
 * FederationGate — the deny-by-default relay-share decision (the V5 socket).
 *
 * A vessel's Automerge `sharePolicy` decides which docs it VOLUNTEERS to a sync
 * peer. In-process island peers (MessageChannel workers) are house members and
 * share freely; a WS *relay* peer (LarWSClientAdapter) reaches the wider Nexus,
 * so the vessel must NOT blanket-share every doc with it — the private planes
 * (catalog, personal, draft, wikis, corpus bags) stay home, only the public
 * federation surface crosses.
 *
 * This gate names that decision behind ONE narrow, deny-by-default shore, shaped
 * deliberately like `IdentitySlot.verifyCapability(docUrl, "read")`: the alpha
 * allow-set fork and the V5 capability-check fork are the SAME gate at two
 * capability resolutions — the deterministic allow-set IS a degenerate cap set.
 * A capability slot binds nothing here unless it joins a PROVED peer or session
 * presenter to the decision (a self-DID verifier alone binds nothing); any
 * peer-bound restriction rides P27 (stable-founding-road).
 *
 * HONEST BOUND: this gate decides at this vessel's Repo alone, and it encrypts
 * nothing. Seated on both share hooks (`shareConfigOf`), it stops the repo
 * VOLUNTEERING a private doc to the relay and refuses a relay peer that asks for
 * one by a known id. It hides no bytes: a peer that already holds a doc keeps
 * reading it. Crypto read-control rests with the sealed store's content keys,
 * out of this shore's scope. This gate IS that shore's alpha socket.
 *
 * SECOND HONEST BOUND — THIS GATE OFFERS NO PROBE RESISTANCE, and nothing here should read as
 * though it did. It decides what a peer may PULL; it never conceals that a lararium answers at
 * all. An adversary that connects and speaks the opening move learns what a passive observer
 * could not — the move a national censor has run for over a decade, at a measured median
 * half-second, from prober addresses too numerous and too short-lived to block.
 *
 * What probe resistance would require, none of which this shore holds: the CLIENT authenticating
 * BEFORE the responder emits a byte (else the responder itself serves as the oracle) · SILENCE on
 * failure rather than a rejection, since a rejection confesses that something understood the
 * question · and a PER-VESSEL gating secret, because a mesh-wide one hands a single infiltrator a
 * universal probe key. That belongs to the transport, not to a share-policy shore — named here so
 * a later reader never mistakes this gate's deny for a mesh that stays unobserved.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/federation-gate
 */
import {
  interpretAsDocumentId,
  type AutomergeUrl,
  type DocumentId,
  type PeerId,
} from "@automerge/automerge-repo";
import { crossroadsDocUrl, whoBoardDocUrl, kapaeAntigenDocUrl, personaKelBoardDocUrl, carriageDocUrl, realmAnnounceDocUrl, publicationDocUrl } from "./deterministic-doc.js";
import type { IdentitySlot } from "./identity-slot.js";
import type { PeerClass } from "./island-protocol.js";
import { type CapTierRing, resolveTierForDoc, tierPermitsRelayPeer } from "./cap-tier.js";

/**
 * FederationGate — MAY this document cross to this (relay) peer? DENY-BY-DEFAULT.
 *
 * The vessel only consults the gate for a RELAY peer; in-process peers never
 * reach it (they share freely). The signature mirrors verifyCapability so the V5
 * slot substitutes without touching the sharePolicy call site.
 */
export interface FederationGate {
  mayFederate(documentId: DocumentId, peerId?: PeerId): boolean | Promise<boolean>;
}

/**
 * DeterministicFederationGate — the alpha gate.
 *
 * The federatable surface spans the per-island PUBLIC boards, addressed
 * deterministically from each confederation (relay-gate) key the gate holds. For
 * EVERY key it federates that island's seven boards: the crossroads public-plane
 * doc, the WHO board, the Kapae-ANTIGEN board (the immune antigen rides the
 * mandatory-carry plane, carry-contract MANDATORY tier), the carriage-contracts
 * board, the persona-KEL board, the realm-announce board, and the publication board. Automerge-repo does NOT auto-follow doc refs
 * (each doc syncs independently under its own sharePolicy verdict), so these board
 * ids name the WHOLE relay surface — no transitive dep-set to chase and ZERO
 * hand-maintenance (the key set alone derives the set).
 *
 * `nexusPubkey` takes one key or a carried key set. A single string federates
 * exactly that island's seven boards; an empty set federates nothing. Federating a
 * carried set sends every carried island's PUBLIC boards to this vessel's
 * cross-operator peers — that is CARRY, and carry ⊥ read holds: the gate admits
 * only the derived public addresses, never a private plane (private planes carry
 * random 16-byte ids that no derivation reaches).
 *
 * `extraBoardUrls` admits any further public board a leaf deliberately federates
 * (e.g. a WHERE/mesh board) — passed in by the composing vessel, still
 * deny-by-default for everything absent.
 */
export class DeterministicFederationGate implements FederationGate {
  readonly #federatable: ReadonlySet<DocumentId>;

  constructor(nexusPubkey: string | readonly string[], extraBoardUrls: readonly AutomergeUrl[] = []) {
    const keys: readonly string[] = typeof nexusPubkey === "string" ? [nexusPubkey] : nexusPubkey;
    const urls: AutomergeUrl[] = [
      ...keys.flatMap((key) => [
        crossroadsDocUrl(key),
        whoBoardDocUrl(key),
        kapaeAntigenDocUrl(key),   // the immune antigen (DENY-twin) rides the always-carried plane (MANDATORY tier)
        carriageDocUrl(key),        // the operator carriage-contracts board (ALLOW-twin) — quorum-signed contracts, MANDATORY tier
        personaKelBoardDocUrl(key), // the persona-KEL board — PUBLIC identifier→head mapping (federates once)
        realmAnnounceDocUrl(key),   // the realm-announce board — each realm's PUBLIC book addresses, read by carriers
        publicationDocUrl(key),     // the publication board — the Nexus's signed offerings and floor releases
      ]),
      ...extraBoardUrls,
    ];
    this.#federatable = new Set(urls.map((u) => interpretAsDocumentId(u) as DocumentId));
  }

  mayFederate(documentId: DocumentId): boolean {
    return this.#federatable.has(documentId);
  }
}

/**
 * ShadowConsult — the edge-shadow consult every share verdict runs FIRST (kapae#/reach).
 *
 * `aside(peerId)` answers true when a standing shadow sets this peer's DEVICE aside from the fleet this vessel
 * serves: its dyad reads `held`, `unsettled`, `unavailable` or `rejected` on the fleet's own edge board. A gate
 * then answers as though the relation never stood. The peer draws the same `false` a caught-up peer draws — the
 * Mu of `./mu-void` — and no refusal names a cause.
 *
 * PURELY SUBTRACTIVE: a null consult, and a peer the consult cannot name, deny nothing here. The fail-closed
 * discipline sits in the consult itself, which answers `true` until its first fold lands (`edge-shadow-ring`).
 * A MEMBER's shadow scopes to one realm's documents, so it rides the realm's own gate (`RealmBagGate`), never this.
 */
export interface ShadowConsult {
  aside(peerId: string): boolean;
}

/** Does a standing shadow set this peer aside? A null consult sets nobody aside. */
export function presenterStandsAside(shadow: ShadowConsult | null | undefined, peerId: string): boolean {
  return shadow ? shadow.aside(peerId) : false;
}

/**
 * SiblingShare — how a share policy reads the peers a SIBLING CHANNEL yielded (`sibling-channel`). A sibling is a
 * device of the face's own PersonaGroup, proven over the sibling session: it holds STANDING, never the vessel. It
 * is neither a house member nor the operator's own node, so it never shares freely: every doc it asks for passes
 * the sibling gate, which a vessel composes from its PersonaGroup ring (`composeSiblings`) over the public boards —
 * the face's own planes and nothing else, never the daemon-plane, never another face's planes.
 */
export interface SiblingShare {
  /** True for a peer a sibling channel PROVED. */
  isSibling(peerId: string): boolean;
  /** The gate a sibling's every doc passes. Null before it stands → deny-by-default. */
  gate(): FederationGate | null;
  /** True when a standing shadow sets this sibling's device aside from the fleet (kapae#/reach). Absent → none. */
  aside?(peerId: string): boolean;
}

/** The sibling verdict: deny-by-default, and only what the sibling gate federates crosses. A sibling whose
 *  dyad stands shadowed reaches nothing (kapae#/reach). */
export async function siblingShareDecision(
  gate:        FederationGate | null,
  peerId:      string,
  documentId?: DocumentId,
  shadow?:     ShadowConsult | null,
): Promise<boolean> {
  if (presenterStandsAside(shadow, peerId)) return false;
  if (!gate || !documentId) return false;
  return gate.mayFederate(documentId, peerId as PeerId);
}

/**
 * federationShareDecision — the relay-ring verdict a vessel's Automerge `sharePolicy`
 * delegates to. Pure (given the ring set + gate), so the vessel's sharePolicy stays a
 * one-liner and the whole decision is unit-testable without booting a vessel.
 *
 *   - a SIBLING (`siblings`) → only the sibling gate's surface crosses (`siblingShareDecision`). Sibling-ness
 *     decides FIRST: a peer id a sibling channel proved never reads the relay or house verdict, and an id that
 *     both a sibling and a relay peer claim reads as neither → DENY (one id names one carrier).
 *   - a relay peer with NO gate (same-operator own node, own DID) → full sovereign sync.
 *   - a gated relay peer with no documentId → DENY (deny-by-default).
 *   - a gated relay peer → only the gate's federatable surface crosses.
 *   - every other peer is IN-PROCESS → share freely (house member).
 */
export async function federationShareDecision(
  relayPeers: ReadonlySet<string>,
  fedGate:    FederationGate | null,
  peerId:     string,
  documentId?: DocumentId,
  siblings?:  SiblingShare | null,
  shadow?:    ShadowConsult | null,
): Promise<boolean> {
  // THE EDGE SHADOW reads FIRST, on every lane: a device set aside from the fleet draws Mu whether it arrives as
  // a sibling, as a same-operator relay or as a gated one.
  if (presenterStandsAside(shadow, peerId)) return false;
  if (siblings?.isSibling(peerId)) {
    if (relayPeers.has(peerId)) return false;  // two carriers claim one id → deny, whichever announced last
    if (siblings.aside?.(peerId)) return false; // the sibling's own dyad stands shadowed → the lane closes
    return siblingShareDecision(siblings.gate(), peerId, documentId);
  }
  if (!relayPeers.has(peerId)) {
    return true;                               // in-process island peer — house member
  }
  if (!fedGate)                return true;    // same-operator relay (own node) — full device sync
  if (!documentId)             return false;   // relay ring gated, no doc id → deny-by-default
  return fedGate.mayFederate(documentId, peerId as PeerId);
}

/**
 * IdentityRing — the INNER capability ring the identity slot supplies to a
 * composed sharePolicy. The slot answers "may I (this vessel, presenter = self)
 * sync this doc" against the REAL barrier; `bagUrlForDoc` resolves the Automerge
 * `documentId` the sharePolicy carries back to the registered bag URL the slot's
 * `verifyCapability` speaks. A null return from `bagUrlForDoc` names an
 * unresolvable doc→bag mapping — treated as DENY (a cap cannot be proven for a
 * doc whose bag is unknown), never a silent allow.
 */
export interface IdentityRing {
  readonly slot: IdentitySlot;
  /** Resolve an Automerge documentId → the registered bag URL the slot verifies. */
  bagUrlForDoc(documentId: DocumentId): string | null;
  /** The ability the sharePolicy self-question asks of the barrier (default "read"). */
  readonly ability?: "read" | "edit";
}

/**
 * identityShareDecision — the #58 COMPOSITION: the #49 federation gate (OUTER
 * ring) AND the identity slot's capability barrier (INNER ring), deny-by-default,
 * with AND semantics — a doc crosses to a relay peer only if BOTH rings allow it.
 *
 * The rings compose the same way the node sharePolicy already layers them
 * (per-peer admission OUTSIDE, per-doc caps INSIDE — open-node-vessel.ts:278-282):
 *   - fed gate DENIES         → deny (the private planes never reach the ring).
 *   - no identity ring wired  → the fed gate verdict IS the whole decision (today's
 *                               behavior; the slot socket stays inert until injected).
 *   - in-process island peer  → house member, the slot is NOT consulted (freely shared).
 *   - gated relay, no doc id   → deny-by-default.
 *   - doc→bag unresolvable     → deny (cannot prove a cap for an unknown bag).
 *   - else                    → the slot's verifyCapability against the REAL barrier.
 *
 * ── HONEST BOUND (the #58 wiring gap this fn is the socket for) ──────────────
 * This fn ENFORCES a genuine capability check ONLY where a live `IdentityRing`
 * is passed — i.e. where a slot backed by a REAL provider AND a doc→bag resolver
 * are both in scope at the sharePolicy shore. TODAY neither vessel has that at its
 * main-thread sharePolicy: the live KeyhiveProvider runs INSIDE the daemon-island
 * worker (bootDaemonKeyhive over the worker composite), and the bag↔docId registry
 * lives there too — the founding ceremony DISPOSES its transient provider before
 * returning. No vessel record carries an identity slot; its one record carries capability
 * members only. So the node vessel passes `identity = null` and this degenerates
 * EXACTLY to federationShareDecision (zero behavior change, deny-by-default intact); the browser
 * vessel reads `federationShareDecision` directly, its PersonaGroup ring composed onto the gate itself.
 * The BRIDGE and the MAP both stand already, and conflating their absence with the ring's absence
 * mis-sizes the work: `daemon:verify-request`/`-result` runs worker-side and the node vessel arms it for
 * its peer gate, while the worker's provider holds the docId→bagUrl map. What is missing sits between
 * them — no message carries that map across, and `verify-request` already takes a bagUrl, so it assumes
 * a caller who knows one while a sharePolicy shore holds only a documentId. One message, then the ring.
 *
 * Lighting it CLOSES A DOOR: a bag URL gets hashed to seed the Document it names, so a name that has
 * passed through a live ring costs a re-founding to change. Naming fusions resolve BEFORE, never after
 * (canon: lar:///ha.ka.ba/lares/api/pono/one-name-one-relation).
 *
 * This fn is that shore's tested socket; it never fakes a verdict.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/identity-share-decision
 */
export async function identityShareDecision(
  relayPeers: ReadonlySet<string>,
  fedGate:    FederationGate | null,
  identity:   IdentityRing | null,
  peerId:     string,
  documentId?: DocumentId,
  siblings?:  SiblingShare | null,
  shadow?:    ShadowConsult | null,
): Promise<boolean> {
  // OUTER ring — the #49 federation gate (and the sibling gate for a sibling). Its deny-by-default holds first.
  const fedAllows = await federationShareDecision(relayPeers, fedGate, peerId, documentId, siblings, shadow);
  if (!fedAllows)               return false;   // outer ring denies → done (AND semantics)
  if (!identity)                return true;    // no inner ring wired → fed gate is the whole verdict
  if (!relayPeers.has(peerId))  return true;    // in-process peer, or a sibling the sibling gate already judged
  if (!documentId)              return false;   // gated relay, no doc id → deny-by-default
  // INNER ring — resolve doc→bag, then ask the REAL barrier "may I sync this doc".
  const bagUrl = identity.bagUrlForDoc(documentId);
  if (!bagUrl)                  return false;   // doc→bag unresolvable → cannot prove a cap → DENY
  return identity.slot.verifyCapability(bagUrl, identity.ability ?? "read");
}

/**
 * AntigenRing — the #59 identity-ring shore the carry-contract enforces: consult the quorum-signed
 * Kapae-antigen and deny a Kapae'd PRESENTER with Mu. This is NOT a second peer-gate (peer-auth lives,
 * live, at the face gate) and it is NOT the self-slot capability ring (that stays inert — see the
 * surfaced fork below). It is a purely ADDITIVE deny path keyed on the PEER, orthogonal to the per-doc
 * cap barrier.
 *
 * `kapaed` is the folded antigen set (kapae-antigen `foldAntigenSet`); `presenterNym` resolves a sync
 * peerId → the presenter's verifying-key nym, or null when the wire cannot yet name the presenter.
 */
export interface AntigenRing {
  /** The currently-Kapae'd nym set — folded from the quorum-signed, always-carried antigen board. */
  readonly kapaed: ReadonlySet<string>;
  /** Resolve a sync peerId → the presenter's ed25519 verifying-key nym, or null when unknown. */
  presenterNym(peerId: string): string | null;
}

/**
 * presenterIsKapaed — does the antigen positively identify this presenter as Kapae'd? PURELY ADDITIVE:
 * a null ring or an UNRESOLVABLE presenter returns false (NOT a deny) — the antigen only DENIES a
 * positively-identified Kapae'd presenter; it never opens a new allow path, and it never fail-closed-denies
 * an unknown peer (deny-by-default for READ already lives at the fed gate + the BeeKEM read-floor). The
 * fail-closed discipline sits UPSTREAM, in the antigen fold: an unverified entry never reaches `kapaed`.
 */
export function presenterIsKapaed(antigen: AntigenRing | null, peerId: string): boolean {
  if (!antigen) return false;
  const nym = antigen.presenterNym(peerId);
  if (nym === null) return false;
  return antigen.kapaed.has(nym);
}

/**
 * carryContractShareDecision — the #59 WIRE: the antigen peer-consult layered AHEAD of the #58
 * composition. A Kapae'd presenter draws the SAME `false` a caught-up peer draws (no doc crosses, no
 * denial announced) — that identical `false` IS the Mu the caller emits as the indistinguishable void
 * (./mu-void): the wire cannot tell nothing-more-permitted from nothing-more-to-extract.
 *
 * The layering is ADDITIVE and self-slot-safe:
 *   1. antigen peer-consult — a Kapae'd presenter → deny (Mu). Adds a deny, never an allow.
 *   2. the existing #58 `identityShareDecision`, UNCHANGED — the inner self-slot ring stays inert
 *      (identity = null on the live path) exactly as today; deny-by-default intact.
 *
 * ── SURFACED FORK (the #59 self-slot question), AS MEASURED ─────────────────
 * WHERE THE ALLOW-ALL HAZARD LIVES: at the OUTER `fedGate` position, NOT at this fn's `identity` param.
 * A permissive ring substituted for `DeterministicFederationGate` leaks a private-own plane to a gated
 * cross-operator peer, because nothing runs ahead of the outer gate. A permissive ring passed as `identity`
 * leaks NOTHING: `identityShareDecision` runs the fed gate FIRST, its `if (!fedAllows) return false` holds
 * absolute, and the composition ANDs — so a slot answering `true` unconditionally degenerates to the
 * fed-gate verdict doc for doc, exactly as `identity = null` does, and over a private-own doc the slot never
 * even gets asked. Both verdicts, and the leak the INVERTED ordering would produce, stand pinned in
 * `tests/allow-all-ring-ordering.test.ts`. THE AND-ORDERING CARRIES THE SAFETY, not the ring's answer: a
 * refactor that consulted `identity` for an ALLOW ahead of the fed verdict would convert the inner ring
 * from narrowing to widening, and that test goes red on it.
 *
 * So this fn passes `identity` straight through and wires only the antigen-consult — and the remaining
 * blockers on lighting the inner ring read as ONE safety condition and ONE IRREVERSIBILITY condition:
 *
 *   ① federatable-own ⊥ private-own — STANDS, ENFORCED, not merely stated. `DeterministicFederationGate
 *      .mayFederate` (above) is a closed-set membership test over deterministic doc ids derived from the
 *      Nexus key; private-own means NOT IN THE SET, and the private planes carry random 16-byte ids that
 *      can never collide with a derived address. Pinned in `lararium-node/tests/self-slot-share.test.ts`
 *      (a cross-operator reaches crossroads / WHO / kapae-antigen and is DENIED catalog- and
 *      personal-like planes; an unclassified peer routes to the same stricter branch).
 *   ② THE WORKER-BOUNDARY MESSAGE — the one open safety condition, and it is ONE MESSAGE WIDE. See this
 *      fn's HONEST BOUND above: the bridge (`daemon:verify-request`/`-result`) and the docId→bagUrl map
 *      BOTH stand; what is absent sits between them. `DaemonMsg_VerifyRequest` (island-protocol.ts) takes a
 *      `bagUrl`, so it assumes a caller who knows one, while a sharePolicy shore holds only a `documentId`.
 *      One message carries that map across, then the ring.
 *   ③ THE NAMING FREEZE — an IRREVERSIBILITY condition, and the loudest of the three because no later fix
 *      undoes it. A bag URL gets hashed to seed the Document it names, so a name that has passed through a
 *      live ring costs a RE-FOUNDING to change. Every remaining naming fusion resolves BEFORE this lights,
 *      never after (canon: lar:///ha.ka.ba/lares/api/pono/one-name-one-relation; the same freeze is written
 *      at `lararium-browser`'s `open-browser-vessel.ts` identityRing shore).
 *
 * ── TWO DOORS, TWO BLOCKERS — three readers have fused these ────────────────
 * `identity` here takes an `IdentityRing` (`{slot, bagUrlForDoc, ability}`): the INNER per-doc capability
 * ring, which only ever NARROWS the fed-gate verdict, and which conditions ②+③ gate. `makePersonaGroupIdentityRing`
 * (`persona-group-ring.ts`) builds a `PersonaGroupIdentityRing` (`{admitsPeer, compose(base)}`): it plugs into
 * the OUTER `fedGate` position and only WIDENS — the base's allow stands untouched and it adds one admit path
 * for the planes a face governs. Wiring the PersonaGroup ring lights NO self-slot and trips NEITHER
 * precondition. Two different doors with two different blockers; one question does not answer both.
 *
 * NOT KEYHIVE. This fn's wait carries no keyhive dependency: mesh holds none and never will
 * (`persona-group-ring.ts` — the seal check rides in as an injected function precisely so keyhive never
 * enters this package). The wait is the worker-boundary message of ② and the naming freeze of ③.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/carry-contract#/carry-read-contract
 */
export async function carryContractShareDecision(
  relayPeers: ReadonlySet<string>,
  fedGate:    FederationGate | null,
  antigen:    AntigenRing | null,
  identity:   IdentityRing | null,
  peerId:     string,
  documentId?: DocumentId,
  shadow?:    ShadowConsult | null,
): Promise<boolean> {
  // ANTIGEN peer-consult FIRST — a Kapae'd presenter draws Mu (an in-process island peer never reaches a
  // relay antigen; the ring's presenterNym returns null for a house member, so this is a no-op there).
  if (presenterIsKapaed(antigen, peerId)) return false;
  // Then the #58 composition. The edge shadow rides down to the federation floor, which reads it FIRST
  // (kapae#/reach); the self-slot inner ring stays inert (see the surfaced fork).
  return identityShareDecision(relayPeers, fedGate, identity, peerId, documentId, null, shadow);
}

/**
 * NexusMembership — the nexus-doc CONSULT the carry-split gates on: is this cross-operator peer a CONTRACTED
 * Nexus MEMBER, or a mere STRANGER (a valid identity carrying no contract)?
 *
 * The mesh breathes across a Nexus because a MEMBER relay blind-transits sealed ciphertext (carry, never
 * read); a STRANGER reaches ONLY the public shelf (the federatable set). This consult draws that line — and
 * it reads the node's OWN nexus-doc replica (as of last sync; no global now). It is NOT a peer-auth gate (that
 * lives, live, at the face gate) and NOT a read-cap (the BeeKEM read-floor stays absolute). It answers
 * ONE question: MEMBER or not.
 *
 * FAIL-CLOSED: an unrecognized / unconsultable peer reads `false` (STRANGER) — a node NEVER assumes a peer
 * is Nexus-pono. A null `NexusMembership` treats EVERY cross-operator STRANGER (public-read only), so a
 * boot window before the consult stands, or a Nexus with no members-record, denies all sealed carriage.
 */
export interface NexusMembership {
  /** True ONLY when the peer is provably a contracted Nexus member (fail-closed: unknown/unconsultable → false). */
  holdsCarriagePeer(peerId: string): boolean;
}

/**
 * PlaneSeal — the ENCRYPT-FIRST guard on the carry-split: is this plane PROVABLY sealed (BeeKEM ciphertext)
 * or immutable (content-addressed CID), such that carrying its bytes hands a member NOTHING readable?
 *
 * ONLY a provably-sealed / immutable plane may blind-transit. A cleartext-local plane MUST NEVER cross to a
 * cross-operator — carrying it would leak plaintext, breaching the read-lane denial the split MUST keep
 * absolute. This oracle is the guard on that gap.
 *
 * FAIL-CLOSED: a plane whose seal status the oracle cannot positively affirm reads `false` (deny-carry). A
 * null `PlaneSeal` deny-carries EVERY plane — the correct floor while no sealed plane type stands (today the
 * automerge sync wire carries cleartext, so no private plane is provably sealed; the cad ciphertext-CAS /
 * BeeKEM-on-wire path is the design-north that will register the first sealed planes here).
 */
export interface PlaneSeal {
  /** True ONLY when the doc's bytes are ciphertext a carrier cannot read (fail-closed: unknown → false → deny-carry). */
  isSealedPlane(documentId: DocumentId): boolean;
}

/**
 * carrierShareDecision — the CARRY-SPLIT that lets the mesh breathe across a Nexus (operator-ruled
 * 2026-07-20). It layers a MEMBER blind-transit lane ATOP the unchanged public floor, so:
 *
 *   1. antigen + the federatable-public FLOOR — `carryContractShareDecision`, VERBATIM. A Kapae'd presenter
 *      draws Mu; the federatable set (crossroads / WHO / kapae-antigen) crosses to member AND stranger alike;
 *      an in-process house member full-syncs. This is today's behavior, untouched.
 *   2. the MEMBER blind-transit — a plane the floor DENIED (a private-own plane) may STILL cross to a peer the
 *      nexus-doc consult names a MEMBER, but ONLY when the seal oracle proves it sealed. The member relays the
 *      CIPHERTEXT it can never read; the read-cap (BeeKEM group key) NEVER crosses this shore — sharePolicy
 *      governs WHICH docs sync, never key material, so this adds ZERO decrypt path.
 *
 * THE THREE DENIALS the split holds absolute (each fail-closed):
 *   · Kapae'd → Mu (re-checked after the floor so the split never resurrects a banned presenter).
 *   · STRANGER (or unconsultable peer, or null membership) → public-read only, no sealed carriage.
 *   · cleartext-local plane (or unknown seal, or null seal) → NEVER carried (the encrypt-first invariant).
 *
 * DEGENERATION (the read-lane-untouched proof): with `membership = null` OR `seal = null`, this returns
 * EXACTLY `carryContractShareDecision(...)` — the carry-split adds a lane, it never widens the floor.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/carry-contract#/carry-read-contract
 */
export async function carrierShareDecision(
  relayPeers: ReadonlySet<string>,
  fedGate:    FederationGate | null,
  antigen:    AntigenRing | null,
  identity:   IdentityRing | null,
  membership: NexusMembership | null,
  seal:       PlaneSeal | null,
  peerId:     string,
  documentId?: DocumentId,
  shadow?:    ShadowConsult | null,
): Promise<boolean> {
  // 0. THE EDGE SHADOW — a device set aside from the fleet reaches neither the floor nor the sealed lane.
  if (presenterStandsAside(shadow, peerId)) return false;
  // 1. The FLOOR, verbatim — antigen-first (Kapae'd → Mu), then the federatable-public set (#58/#59).
  const floor = await carryContractShareDecision(relayPeers, fedGate, antigen, identity, peerId, documentId, shadow);
  if (floor) return true;                                   // federatable/public/house already crosses — done
  // 2. The MEMBER blind-transit lane — additive, over a plane the floor DENIED.
  if (!membership || !seal)              return false;      // no consult / no seal oracle → fail-closed (stranger)
  if (presenterIsKapaed(antigen, peerId)) return false;    // a Kapae'd presenter drew Mu at the floor — keep it Mu
  if (!documentId)                       return false;      // deny-by-default
  if (!relayPeers.has(peerId))           return false;      // a house member already crossed at the floor
  if (!membership.holdsCarriagePeer(peerId))  return false;      // STRANGER → public-read only (no sealed carriage)
  if (!seal.isSealedPlane(documentId))   return false;      // cleartext-local plane → NEVER carried (encrypt-first)
  return true;                                             // MEMBER + provably-sealed → blind-transit the ciphertext
}

/**
 * FederationPosture — a per-Nexus stance toward STRANGERS, read as-of-last-sync off the nexus doc. A Nexus develops
 * in ISOLATION until the operator flips it open, so the default is PRIVATE (fail-closed: an absent / unreadable
 * posture reads PRIVATE — see `federationPostureFromDoc`).
 *
 *   · private — a stranger (a proven key that is neither this operator's, nor contracted, nor a walker this
 *     hearth hosts) draws SILENCE at the gate: no verdict, no frame, nothing a refusal could confess.
 *   · open    — a stranger is admitted at the bounded public shelf (crossroads / WHO / kapae-antigen / boards),
 *     never a private plane.
 *
 * The posture governs WHO a gate answers; it never widens WHAT crosses. The BeeKEM read-floor and the self-slot's
 * private-plane denial hold absolute in BOTH postures.
 */
export type FederationPosture = "private" | "open";

/** The fail-closed default — a Nexus develops in isolation until the operator opens it. */
export const DEFAULT_FEDERATION_POSTURE: FederationPosture = "private";

/**
 * Does a gate answer strangers? One gate key serves every Nexus its vessel carries, and silence is PER SHRINE
 * (siege-resilience#/the-active-prober): the gate answers a stranger iff SOME Nexus it carries reads exactly
 * "open". A gate carrying none answers none. This is the multi-Nexus law itself, and it reduces exactly to
 * per-Nexus posture once each Nexus carries its own wire key.
 */
export function answersStrangers(postures: readonly FederationPosture[]): boolean {
  return postures.some((p) => p === "open");
}

/**
 * classifySocket — THE SORT, as a pure fold over what the gate has already proven about one socket:
 *
 *   · `sameOperator` — the keyholder worker vouched it (cap=admin@daemon, or a KEL-pinned device edge);
 *   · `contracted`   — it presented an admit that reads HELD against a Nexus this vessel carries;
 *   · `walker`       — it presented this hearth's hosting grant, or redeemed a token, and that holds;
 *   · otherwise a STRANGER — admitted at the public shelf iff `answersStrangers`, else null: SILENCE.
 *
 * Every input is a fact the caller proved before asking; this fold decides precedence and nothing else, so one
 * reading orders every gate (the relay and the flow socket alike).
 */
export function classifySocket(proven: {
  readonly sameOperator:     boolean;
  readonly contracted:       boolean;
  readonly walker:           boolean;
  readonly answersStrangers: boolean;
}): PeerClass | null {
  if (proven.sameOperator) return "same-operator";
  if (proven.contracted)   return "contracted";
  if (proven.walker)       return "walker";
  return proven.answersStrangers ? "stranger" : null;
}

/**
 * capTierShareDecision — the DECLARED-TIER TIGHTENING layered ATOP `carrierShareDecision`. The bag's
 * self-describing cap-tier (cap-tier.ts) refines WHO holds the read-cap, and it may only ever TIGHTEN the
 * structural verdict — never loosen it. So this fn wraps the whole carry-split and ANDs a pure tier
 * predicate over its `true`:
 *
 *   1. the STRUCTURAL floor — `carrierShareDecision`, VERBATIM. Its deny stands ABSOLUTE: a tier can
 *      never resurrect a doc the structure denied (the keystone runs one direction only). If the base says
 *      `false`, this says `false`.
 *   2. the DECLARED-TIER tighten — over a doc the base ALLOWED to a RELAY peer, the bag's resolved tier
 *      (`resolveTier(declared ∧ structuralFloor)`) may still WITHDRAW it: a bag structurally-PUBLIC that
 *      DECLARES itself PERSONAGROUP drops out of a stranger's crossing; a bag resolving to VEIL crosses to
 *      no relay peer at all. `tierPermitsRelayPeer` reads the resolved tier against the peer's membership.
 *
 * ── THE SAFETY KEYSTONE (proven in cap-tier.test) ────────────────────────────────────────────────
 * Because `resolveTierForDoc` returns a tier ≤ the STRUCTURAL floor, and the base verdict already encodes
 * that floor, this layer can only ADD a deny — it is mechanically impossible for a declared datum to grant
 * a doc MORE openness than `carrierShareDecision` already permits. A bag that DECLARES itself PUBLIC but
 * whose structural floor is PERSONAGROUP resolves to PERSONAGROUP and never reaches a stranger.
 *
 * DEGENERATION (the read-lane-untouched proof): with `capTiers = null`, this returns EXACTLY
 * `carrierShareDecision(...)` — the tier layer adds tightening, it never widens the floor, and it stays
 * INERT until a bag actually carries the datum.
 *
 * ── HONEST BOUND (the not-yet-wired shore) ────────────────────────────────────────────────────────
 * No vessel's share config calls this fn: the node composes `carrierShareDecision` and the browser
 * `federationShareDecision`, so no `CapTierRing` stands on a live path, neither its `floor` oracle nor its
 * `declared` source. A bag's declared tier reaches production through the `bagTier` readers alone (the
 * crossing gate, the bulb read face). Lighting this shore needs a composer that hands it a floor source
 * answering all three readings (cap-tier.ts `makeTierFloorSource`) + a doc→bag resolver over the bag
 * registry (the same bridge `identityShareDecision`'s bound names). This fn is that shore's tested socket;
 * it never fakes a verdict.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/cap-tier
 */
export async function capTierShareDecision(
  relayPeers: ReadonlySet<string>,
  fedGate:    FederationGate | null,
  antigen:    AntigenRing | null,
  identity:   IdentityRing | null,
  membership: NexusMembership | null,
  seal:       PlaneSeal | null,
  capTiers:   CapTierRing | null,
  peerId:     string,
  documentId?: DocumentId,
  shadow?:    ShadowConsult | null,
): Promise<boolean> {
  // 1. The STRUCTURAL floor, verbatim. Its deny is absolute — a tier never loosens it.
  const base = await carrierShareDecision(relayPeers, fedGate, antigen, identity, membership, seal, peerId, documentId, shadow);
  if (!base)                    return false;   // structural deny stands (tier tightens only, never loosens)
  if (!capTiers)                return true;    // no declared-tier ring → the base verdict is whole (inert shore)
  if (!relayPeers.has(peerId))  return true;    // in-process house member — tier not consulted (full sync)
  if (!documentId)              return true;    // base allowed a no-doc case (house member) — nothing to tighten
  // 2. The DECLARED-TIER tighten — resolve declared ∧ structuralFloor, then AND the pure peer predicate.
  const resolved = resolveTierForDoc(capTiers, documentId);
  const holdsCarriage = membership ? membership.holdsCarriagePeer(peerId) : false;
  return tierPermitsRelayPeer(resolved, holdsCarriage);   // can only DENY where the base said allow
}

// ── ONE VERDICT, BOTH HOOKS ─────────────────────────────────────────────────────────────────────
/** A share verdict: may this peer hear of, and hold, this doc. */
export type SharePolicyFn = (peerId: PeerId, documentId?: DocumentId) => Promise<boolean>;

/** automerge-repo's `shareConfig` shape — `announce` (advertise) and `access` (hand over on request). */
export interface ShareConfigOf {
  readonly announce: SharePolicyFn;
  readonly access:   SharePolicyFn;
}

/** One answered verdict, as the wire witness reads it: which hook asked, for whom, over which doc, and how. */
export interface ShareVerdictRecord {
  readonly hook:       "announce" | "access";
  readonly peerId:     PeerId;
  readonly documentId: DocumentId | undefined;
  readonly verdict:    boolean;
}

/** An INJECTABLE, side-effect-only sink over the share verdict — the seam a witness arms and production leaves
 *  unarmed. Absent a sink `shareConfigOf` hands the policy through untouched, so an unarmed vessel wraps nothing. */
export type AsksFirstFn = (peerId: string, documentId: string | undefined) => boolean | Promise<boolean>;
export type ShareVerdictSink = (record: ShareVerdictRecord) => void;

/**
 * THE VERDICT SEATS ON BOTH HOOKS. A policy wired only to `announce` leaves
 * `access: () => true`, so a peer that asks for a doc by id pulls it past a denying policy. Every vessel
 * composes its share decision through this one function; the node's `nodeShareConfig` and the browser's
 * `browserShareConfig` both read it.
 *
 * `asksFirst` names what the vessel never tells a peer of (`islandHearsWhatItOpened`: a house island, a document the vessel
 * holds and that island never opened). Nothing advertises that document there; the verdict still decides what an ask takes.
 * An island loads a document it hears of from the store, whole, so a document pushed ahead of its own open would cost that
 * load for nothing. A hushed peer never gets asked, yet a search waits on it, so the rule never hushes a document the
 * vessel lacks.
 */
export function shareConfigOf(policy: SharePolicyFn, onVerdict?: ShareVerdictSink, asksFirst?: AsksFirstFn): ShareConfigOf {
  const announce: SharePolicyFn = asksFirst ? async (peerId, documentId) => !(await asksFirst(peerId, documentId)) && policy(peerId, documentId) : policy;
  if (!onVerdict) return { announce, access: policy };
  const watched = (hook: "announce" | "access", decide: SharePolicyFn): SharePolicyFn => async (peerId, documentId) => {
    const verdict = await decide(peerId, documentId);
    onVerdict({ hook, peerId, documentId, verdict });
    return verdict;
  };
  return { announce: watched("announce", announce), access: watched("access", policy) };
}
