/**
 * carriage-registry — the operator CARRIAGE-registry: the Kapae-antigen's ALLOW-twin. Where the antigen
 * folds a quorum-signed DENY set (who stands banned), this folds a quorum-signed ALLOW set (which vessels
 * CARRY for this Nexus).
 *
 * IT RECORDS A CONTRACT, NEVER A BELONGING. An entry here answers "does this vessel carry for us?" — the
 * infrastructure relation a human's PersonaGroup contracts with a kahu Cabal. It says NOTHING about whether
 * that human JOINED any Cabal; joining is a mutual hold on the realm's authority graph (cabal-realm), an
 * orthogonal axis. A human may contract without joining, join without contracting, hold both, or neither.
 * Reading a carriage entry as belonging reads it exactly backwards. Same additive evidence shape (entries accrete,
 * causal heads determine the local relation, contradictory heads fail closed), same quorum authority
 * (≥ k founding-kahu signatures rooted on the charter epoch), and it
 * FAILS CLOSED at every shore. `blocked{}` ⊥ `carriage{}`: a nym may sit in either, neither,
 * or — pathologically — both (the antigen still draws Mu; a ban outranks a membership at enforcement).
 *
 * TRACK CONTRACTS, NEVER IDENTITIES (membership-doctrine). A CarriageEntry carries the operator-contract
 * FLOOR and nothing above it: the operator's PUBKEY (the nym), the CHARTER-EPOCH it roots on, and — for an
 * admit — proof the operator SIGNED "I accept carriage" (the `contractSig`). NO name, NO email, NO device
 * list, NO behavior. A user NEVER lands here — this registry names contracting OPERATORS only; a user
 * soft-attaches and leaves no roster trace (membership-doctrine #the-two-stacks).
 *
 * WAX-SEALS ONLY, NEVER A REGISTRAR GRANT. An admit is not a central registrar writing a record — it is a
 * quorum of stewards counter-signing an act the operator itself consented to. Two seals ride every admit:
 *   · the OPERATOR's own signature over an act-independent "accepts carriage" token (`contractSig`) — the
 *     contract-in; without it, an admit does NOT count (a Nexus cannot conscript an operator into carriage).
 *   · ≥ k founding-kahu quorum signatures over the entry — the steward act (identical to the antigen's).
 * A REVOKE needs the steward quorum only (an uncooperative member cannot veto its own removal), mirroring
 * the antigen's `un_kapae`.
 *
 * FAIL CLOSED, every shore: an entry whose kahu quorum does not verify is IGNORED; an admit missing / carrying
 * a bad `contractSig` is IGNORED (never a member); an entry rooting on an unknown charter epoch is IGNORED; a
 * concurrent admit/revoke heads stay UNSETTLED (a contradiction never grants membership). An unbound
 * (empty-key) roster meets no threshold → nobody reads
 * member.
 *
 * Platform-blind: rides ./crypto + @noble/ed25519 + ./kapae-antigen types only. NO node: imports.
 * Meme: lar:///ha.ka.ba/lararium/mesh/membership-doctrine#/the-operator-contract
 */

import { frameFloorDuty, verifyPlaceDuty, verifyPlaceDutyAtHead } from "./place-signer.js";
import type { PlaceKelHead } from "./vessel-kel.js";
import { CARRIAGE_ADMIT_OPENING_DOMAIN, CARRIAGE_CARRIER_DOMAIN, CARRIAGE_CONTRACT_DOMAIN, CARRIAGE_ENTRY_DOMAIN, CARRIAGE_ROLL_ANCHOR_DOMAIN } from "./domains.js";
import { canonicalJsonBytes, sha256HexBytesSync } from "./crypto.js";
import { admitGatePinDigest, readAdmitGatePin } from "./admit-gate-pin.js";
import type { GateBundlePin } from "./gate-bundle.js";
import type { QuorumSignature, KahuQuorumSeats } from "./kapae-antigen.js";
import { foldAntigenVerdicts, type KapaeAntigenEntry, type QuorumVerifier } from "./kapae-antigen.js";
import { sealKeySetHash, verifySealLineage, type SealEpoch } from "./wax-stamp.js";
import { verifyEd25519 } from "./ed25519-door.js";

/** The domain a CarriageEntry's quorum signs over — a signature is meaningless without its domain. */
export { CARRIAGE_ENTRY_DOMAIN } from "./domains.js";
/** The domain the operator's OWN "accepts carriage" contract-token signs over — DISTINCT from the entry
 *  domain, and act-INDEPENDENT: the operator consents to carriage-under-this-epoch ONCE, and a kahu
 *  quorum may then admit / re-admit it by citing that one standing consent. */
export { CARRIAGE_CONTRACT_DOMAIN } from "./domains.js";
/** The domain a PLACE's own "I carry for this Nexus" seal signs over — its OWN name, so a carrier seal can
 *  never present as a member's accepts-carriage token and no token crosses the two folds. */
export { CARRIAGE_CARRIER_DOMAIN } from "./domains.js";
/**
 * A steward act on this board. FOUR acts, TWO relations, and the relations never fold into one another:
 *
 *   · ADMIT / REVOKE name an OPERATOR — a person, whose own PERSONA ROOT signs the accepts-carriage token.
 *     They fold through `foldCarriageSet` into the member set the carry-split gates on.
 *   · CARRY / UNCARRY name a PLACE — a Herm or an unlit hearth, faceless by class
 *     (`personaSlotCeiling("herm") === 0`), whose own device-minted VESSEL key signs a CARRIER seal. They
 *     fold through `foldCarrierSet` and NEVER enter the member set: a place is not an operator, and the
 *     members board holds "the maximum the system ever holds about a contracting operator"
 *     (membership-doctrine#the-operator-contract).
 *
 * One board, one monotone CRDT, two folds. Canon: heraldry#/the-herm-card.
 */
export type CarriageAction = "admit" | "revoke" | "carry" | "uncarry";

/**
 * WHAT AN ADMIT CARRIES TO THE JOINEE, BOUND BY ITS SIGNATURE (face-proof#/the-gate-exchange, step 5): the gate pin
 * of the hearth the joinee dials, and the canon documents that hearth names to it, by canon title.
 *
 * THE FLOOR STAYS THE FLOOR. A membership entry carries the operator's pubkey, the accepts-carriage proof and the
 * charter epoch, and nothing above it (membership-doctrine#/the-operator-contract, operator-ruled), and the members
 * board travels. So the quorum signs a HIDING COMMITMENT to the carriage (`carriageCommit`, a digest over a fresh
 * random salt beside the pin and the canon list) and the board carries that commitment alone: no hearth key and
 * no document address rides the board, and no two admits share a value. The OPENING (the carriage and its salt)
 * rides only where the subject's own hands carry it: the admit bundle, and the partial that crosses between the
 * founders' vaults. A joinee accepts either value only off an opening whose commitment the held quorum signed
 * (`verifySignedAdmitBundle`).
 *
 * A canon title names a carried canon document, never a derivable system plane (`hearth-canon.ts`). The map stays
 * small: a hearth names a handful of canon documents, never a catalog.
 */
export interface AdmitCarriage {
  /**
   * The hearth's FULL gate pin for its sovereign sync route at the Nexus (`readAdmitGatePin`): tier, Nexus, route, the
   * X25519 key that answers a flight and the Ed25519 key that signs the verdict. The commitment is over its digest.
   */
  readonly gatePin: GateBundlePin;
  /** Canon title → document url. */
  readonly canon:   Readonly<Record<string, string>>;
}

/** The carriage and the salt its commitment hides it under. */
export interface AdmitOpening {
  readonly carriage: AdmitCarriage;
  /** 32 random bytes, 64 lower-case hex. */
  readonly salt:     string;
}

/** How many canon documents one admit may name. */
export const ADMIT_CANON_BOUND = 16;
const ADMIT_CANON_TEXT = /^[\x21-\x7e]{1,512}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const plain = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const exactly = (v: Record<string, unknown>, keys: readonly string[]): boolean =>
  Reflect.ownKeys(v).length === keys.length && keys.every((k) => Object.hasOwn(v, k));

/**
 * Read an admit's carriage at its exact shape, or null. It copies the two fields alone, and holds the pin to the
 * sovereign tier and the sovereign sync route. The Nexus it stands at is held where the Nexus is known
 * (`readAdmitGatePinAt`): the signed-bundle door and the fleet-join answer.
 */
export function readAdmitCarriage(v: unknown): AdmitCarriage | null {
  if (!plain(v) || !exactly(v, ["gatePin", "canon"])) return null;
  const { gatePin, canon } = v;
  const pin = readAdmitGatePin(gatePin);
  if (!("pin" in pin) || !plain(canon)) return null;
  const entries = Object.entries(canon);
  if (entries.length > ADMIT_CANON_BOUND) return null;
  const read: Record<string, string> = {};
  for (const [title, url] of entries) {
    if (!ADMIT_CANON_TEXT.test(title) || typeof url !== "string" || !ADMIT_CANON_TEXT.test(url)) return null;
    read[title] = url;
  }
  return { gatePin: pin.pin, canon: read };
}

/** Read an opening at its exact shape, or null. */
export function readAdmitOpening(v: unknown): AdmitOpening | null {
  if (!plain(v) || !exactly(v, ["carriage", "salt"])) return null;
  const carriage = readAdmitCarriage(v["carriage"]);
  const salt = v["salt"];
  return carriage !== null && typeof salt === "string" && HEX64.test(salt) ? { carriage, salt } : null;
}

/** The commitment an admit's quorum signs: one digest over the opening under its own domain. */
export function admitCarriageCommit(opening: AdmitOpening): string {
  return sha256HexBytesSync(canonicalJsonBytes({
    domain: CARRIAGE_ADMIT_OPENING_DOMAIN, salt: opening.salt, gatePin: admitGatePinDigest(opening.carriage.gatePin), canon: opening.carriage.canon,
  }));
}

/** Hide a carriage under a fresh random salt. */
export function openAdmitCarriage(carriage: AdmitCarriage): AdmitOpening {
  const salt = new Uint8Array(32);
  globalThis.crypto.getRandomValues(salt);
  return { carriage, salt: Array.from(salt, (b) => b.toString(16).padStart(2, "0")).join("") };
}

/**
 * One entry in the members set — a quorum-signed admit or revoke of ONE operator nym. Monotone/additive
 * CRDT (entries only accrete; the fold reads causal heads per nym). The signatures
 * ride OUTSIDE the signed content, so re-carrying an entry never re-signs it (the antigen's discipline).
 *
 * THE PAYLOAD FLOOR (membership-doctrine): pubkey (`nym`) + charter-epoch + the accepts-carriage proof
 * (`contractSig`), and NOTHING else the antigen entry does not also carry. No identity of the human behind
 * the key ever rides here.
 */
export interface CarriageEntry {
  readonly kind:            typeof CARRIAGE_ENTRY_DOMAIN;
  /** The contracting operator's ed25519 verifying-key hex — the member nym (an operator pubkey, never a doc). */
  readonly nym:             string;
  /** ADMIT the operator into carriage, or REVOKE it. */
  readonly action:          CarriageAction;
  /** Content-addressed causal parents. Empty means the relation's genesis act. */
  readonly parents:         readonly string[];
  /** The nexus-charter epoch this quorum act roots on (the wax-stamp epoch-chain — SealEpoch.epochCid). */
  readonly sealEpochCid: string;
  /** ≥ threshold distinct founding-kahu signatures over `carriageEntryBytes` — the steward quorum. */
  readonly signatures:      readonly QuorumSignature[];
  /**
   * The subject's OWN wax-seal, and WHICH seal depends on the act:
   *   · an `admit` carries the OPERATOR's signature over `carriageContractBytes` — the accepts-carriage
   *     contract-in, signed by that operator's PERSONA ROOT. REQUIRED, `signer` MUST equal `nym`.
   *   · a `carry` carries the PLACE's signature over `carrierContractBytes` — signed by its own
   *     device-minted VESSEL key, and by no persona anywhere. REQUIRED, `signer` MUST equal `nym`.
   *   · a `revoke` / `uncarry` carries none (an uncooperative subject cannot veto its own removal).
   * The two seals sign DIFFERENT DOMAINS, so neither ever counts on the other's fold — without that a
   * Nexus could conscript an operator by re-presenting a place's seal, or the reverse.
   */
  readonly contractSig?:    QuorumSignature;
  /** An ADMIT's hiding commitment to its carriage (`admitCarriageCommit`), 64 lower-case hex, signed inside the act
   *  image. An admit may carry none, and then hands out no carriage; any other act that carries one never counts. */
  readonly carriageCommit?: string;
}

/**
 * The canonical bytes the KAHU QUORUM signs over — everything but the signatures + the contract sig.
 * Parents are sorted into the semantic act image, so the act's CID is stable across gossip order and
 * quorum-signature ordering. The operator's accepts-carriage token signs SEPARATE bytes and stays a
 * distinct, board-local gate.
 */
export function carriageEntryBytes(
  entry: Omit<CarriageEntry, "signatures" | "contractSig">,
): Uint8Array {
  return canonicalJsonBytes({
    kind: entry.kind,
    nym: entry.nym,
    action: entry.action,
    parents: [...new Set(entry.parents)].sort(),
    sealEpochCid: entry.sealEpochCid,
    // Absent, the image stays byte-identical to an entry that never knew the field.
    ...(entry.carriageCommit !== undefined ? { carriageCommit: entry.carriageCommit } : {}),
  });
}

/** The semantic act CID. Signatures are evidence around this act, not part of its identity. */
export function carriageEntryActCid(
  entry: Omit<CarriageEntry, "signatures" | "contractSig"> | CarriageEntry,
): string {
  return sha256HexBytesSync(carriageEntryBytes(entry));
}

/**
 * The canonical bytes the OPERATOR signs over to accept carriage — act-INDEPENDENT (only the nym + the
 * charter epoch). The operator signs this ONCE; a kahu quorum may cite the resulting `contractSig` on any
 * later admit act. The token IS the acceptance — its verified presence proves "accepts carriage".
 */
export function carriageContractBytes(parts: { nym: string; sealEpochCid: string }): Uint8Array {
  return canonicalJsonBytes({
    kind:            CARRIAGE_CONTRACT_DOMAIN,
    nym:             parts.nym,
    sealEpochCid: parts.sealEpochCid,
  });
}

/**
 * The canonical bytes a PLACE signs over to carry for a Nexus — act-INDEPENDENT, exactly as the
 * operator's accepts-carriage token is, and DOMAIN-SEPARATED from it. The place signs this ONCE with its
 * own vessel key; a kahu quorum may cite the resulting seal on any later `carry` act.
 *
 * NO PERSONA IS READ ANYWHERE ON THIS PATH. That is the whole point: a Herm holds no persona root by law
 * (`vessel-standing.ts` — `personaSlotCeiling("herm") === 0`, argument-ignoring), so a relation that asked
 * for one asked a crossroads to seat the one thing its class exists to prevent.
 */
export function carrierContractBytes(parts: { nym: string; sealEpochCid: string }): Uint8Array {
  return frameFloorDuty(CARRIAGE_CARRIER_DOMAIN, canonicalJsonBytes({
    kind:         CARRIAGE_CARRIER_DOMAIN,
    nym:          parts.nym,
    sealEpochCid: parts.sealEpochCid,
  }));
}

/**
 * Mint a place's carrier seal. The caller supplies the vessel signer; the module holds no key. The returned
 * `QuorumSignature` rides a `carry` entry's `contractSig`.
 */
export async function signCarrierContract(
  nym: string,
  sealEpochCid: string,
  sign: (bytes: Uint8Array) => Promise<string>,
): Promise<QuorumSignature> {
  const sig = await sign(carrierContractBytes({ nym, sealEpochCid }));
  return { signer: nym, sig };
}

/**
 * Does a carrier seal prove itself? FAIL CLOSED: a malformed nym or signature hex, a signature over any
 * other domain's bytes, or one raised by a hand other than the named place — each reads false. Exported so
 * a writer self-verifies before landing an entry the fold would ignore.
 */
export async function verifyCarrierContract(
  seal: { nym: string; sealEpochCid: string; sig: string },
): Promise<boolean> {
  const nym = seal.nym.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(nym)) return false;
  if (!/^[0-9a-f]+$/.test(seal.sig) || seal.sig.length === 0) return false;
  const bytes = carrierContractBytes({ nym, sealEpochCid: seal.sealEpochCid });
  try { return verifyPlaceDuty({ domain: CARRIAGE_CARRIER_DOMAIN, image: bytes, sig: seal.sig, signerKey: nym }); }
  catch { return false; }
}

/**
 * Does a carrier seal prove itself AT THE HEAD of the place's KEL it names? The signer is the one the KEL seats at `kel`
 * (`verifyPlaceDutyAtHead`), and the seal names that signer as its nym: an older signer after a rotation, and a seal naming any
 * other key, each read false. The landing doors judge a carry through here with the head the carried floor pin claim names;
 * the fold itself stays keyless of any KEL (`verifyCarrierContract`), since a counted seal records the signer the place held when
 * it consented.
 */
export function verifyCarrierContractAtHead(seal: { nym: string; sealEpochCid: string; sig: string }, kel: PlaceKelHead): boolean {
  try {
    const nym = seal.nym.trim().toLowerCase();
    if (!kel || kel.ok !== true || kel.signerKey !== nym || !/^[0-9a-f]+$/.test(seal.sig)) return false;
    return verifyPlaceDutyAtHead({ kel, domain: CARRIAGE_CARRIER_DOMAIN, image: carrierContractBytes({ nym, sealEpochCid: seal.sealEpochCid }), sig: seal.sig });
  } catch { return false; }
}

/**
 * Verify a k-of-n founding-kahu quorum over a CarriageEntry — the SAME k-of-n multi-signature the antigen's
 * `makeMultiSigQuorumVerifier` runs, re-applied at the membership domain (that antigen verifier stays
 * UNCHANGED for the antigen). Guards, each fail-closed: a non-roster signer never counts; a signer counted
 * twice counts once; a signature that does not verify over the entry bytes does not count; the entry MUST root
 * on the roster's charter epoch. An unbound / short roster meets no threshold → false.
 */
async function verifyMembershipQuorum(entry: CarriageEntry, roster: KahuQuorumSeats): Promise<boolean> {
  if (entry.kind !== CARRIAGE_ENTRY_DOMAIN)             return false;
  if (roster.threshold < 1)                              return false;
  if (roster.keys.length < roster.threshold)             return false;   // unbound / short roster → deny
  if (entry.sealEpochCid !== roster.sealEpochCid)  return false;   // roots on an unknown epoch → deny
  return quorumSignaturesCount(carriageEntryBytes(entry), entry.signatures, roster);
}

/** ≥ threshold distinct roster keys whose signature verifies over `bytes`. A non-roster signer, a repeat
 *  signer and a malformed signature each count as no signature; a short roster meets no threshold. */
async function quorumSignaturesCount(
  bytes: Uint8Array, signatures: readonly QuorumSignature[], roster: KahuQuorumSeats,
): Promise<boolean> {
  if (roster.threshold < 1 || roster.keys.length < roster.threshold) return false;
  const rosterKeys = new Set(roster.keys.map((k) => k.toLowerCase()));
  const counted    = new Set<string>();
  for (const s of signatures) {
    const signer = s.signer.toLowerCase();
    if (counted.has(signer))     continue;   // a signer pads the quorum at most once
    if (!rosterKeys.has(signer)) continue;   // a non-roster signer never counts
    let ok = false;
    try { ok = verifyEd25519(s.sig, bytes, s.signer); }
    catch { ok = false; }                    // a malformed sig / key counts as no signature
    if (ok) counted.add(signer);
    if (counted.size >= roster.threshold) return true;
  }
  return false;
}

/**
 * Verify the operator's own "accepts carriage" contract-sig on an ADMIT entry. FAIL CLOSED: no contractSig,
 * a contractSig whose `signer` is not the entry's own nym, or a signature that does not verify over the
 * act-independent carriage-token bytes — each reads false (the admit then does NOT count). A Nexus can
 * never manufacture this seal: only the operator holding the nym's seed can produce it.
 */
async function verifyContractIn(entry: CarriageEntry): Promise<boolean> {
  const cs = entry.contractSig;
  if (!cs) return false;
  if (cs.signer.toLowerCase() !== entry.nym.toLowerCase()) return false;   // the seal MUST be the operator's own
  return verifyCarriageConsent({ nym: entry.nym, sealEpochCid: entry.sealEpochCid, contractSig: cs.sig });
}

/** Verify a PLACE's own carrier seal on a `carry` entry — the vessel-key twin of `verifyContractIn`, over
 *  its own domain. FAIL CLOSED at every shore, exactly as the member seal is. */
async function verifyCarrierIn(entry: CarriageEntry): Promise<boolean> {
  const cs = entry.contractSig;
  if (!cs) return false;
  if (cs.signer.toLowerCase() !== entry.nym.toLowerCase()) return false;   // the seal MUST be the place's own
  return verifyCarrierContract({ nym: entry.nym, sealEpochCid: entry.sealEpochCid, sig: cs.sig });
}

/**
 * Does this WHOLE entry count? Each act names the seals it needs, and no act ever borrows another's:
 *   · REVOKE / UNCARRY — the kahu quorum alone (an uncooperative subject cannot veto its own removal),
 *   · ADMIT — the kahu quorum AND the OPERATOR's persona-signed accepts-carriage token,
 *   · CARRY — the kahu quorum AND the PLACE's own VESSEL-key carrier seal.
 * An unreadable shape, a foreign charter epoch or an unsupported act never counts. Anything short is ignored,
 * never guessed into a relation. It reads the fold's own per-entry verdict, so the writer and the fold never
 * disagree. Exported so a WRITER self-verifies before landing
 * an entry (a written-but-dead act reads as enforced while granting nothing).
 */
export async function carriageEntryCounts(entry: CarriageEntry, roster: KahuQuorumSeats): Promise<boolean> {
  return (await countReason(entry, roster)).counted;   // the fold's own verdict — one decision, never a re-dispatch
}

export type CarriageFoldWinnerState = "accepted" | "revoked" | "unsettled" | "unavailable" | "ignored";

export interface CarriageFoldEntryDetail {
  readonly nym: string;
  readonly action: CarriageAction | string;
  readonly parents: readonly string[];
  readonly evidenceCid: string;
  readonly sealEpochCid: string;
  readonly counted: boolean;
  readonly state: CarriageFoldWinnerState;
  readonly reason: string;
}

export interface CarriageFoldDetails {
  /** The charter head the caller supplied to this fold; this is a CID lineage, never an integer epoch. */
  readonly charterEpochCid: string | null;
  /** The member set is intentionally identical to `foldCarriageSet`. */
  readonly members: ReadonlySet<string>;
  /** The place set is intentionally identical to `foldCarrierSet`. */
  readonly carriers: ReadonlySet<string>;
  /** Every supplied entry, including uncounted evidence, with a named local reason. */
  readonly entries: readonly CarriageFoldEntryDetail[];
}

function entryShapeIsReadable(entry: CarriageEntry): boolean {
  return typeof entry === "object" && entry !== null &&
    typeof entry.kind === "string" && typeof entry.nym === "string" &&
    typeof entry.action === "string" && Array.isArray(entry.parents) &&
    entry.parents.every((parent) => typeof parent === "string" && /^[0-9a-f]{64}$/.test(parent)) &&
    typeof entry.sealEpochCid === "string" && Array.isArray(entry.signatures);
}

async function countReason(entry: CarriageEntry, roster: KahuQuorumSeats): Promise<{ counted: boolean; reason: string }> {
  if (!entryShapeIsReadable(entry)) return { counted: false, reason: "malformed-entry" };
  if (entry.carriageCommit !== undefined && (entry.action !== "admit" || typeof entry.carriageCommit !== "string" || !HEX64.test(entry.carriageCommit))) {
    return { counted: false, reason: "carriage-malformed" };
  }
  if (entry.sealEpochCid !== roster.sealEpochCid) return { counted: false, reason: "wrong-charter-epoch" };
  if (entry.action !== "admit" && entry.action !== "revoke" && entry.action !== "carry" && entry.action !== "uncarry") {
    return { counted: false, reason: "unsupported-action" };
  }
  if (!(await verifyMembershipQuorum(entry, roster))) return { counted: false, reason: "quorum-not-counted" };
  if (entry.action === "revoke" || entry.action === "uncarry") return { counted: true, reason: "quorum-counted" };
  if (entry.action === "carry") {
    return (await verifyCarrierIn(entry))
      ? { counted: true, reason: "quorum-and-carrier-seal-counted" }
      : { counted: false, reason: "carrier-seal-not-counted" };
  }
  return (await verifyContractIn(entry))
    ? { counted: true, reason: "quorum-and-contract-in-counted" }
    : { counted: false, reason: "contract-in-not-counted" };
}

export function relationFamily(action: CarriageAction | string): "member" | "carrier" | null {
  if (action === "admit" || action === "revoke") return "member";
  if (action === "carry" || action === "uncarry") return "carrier";
  return null;
}

/** Whether `candidate` is a causal descendant of `ancestor` in the supplied evidence set. */
export function isCarriageDescendant(
  candidate: string,
  ancestor: string,
  byCid: ReadonlyMap<string, { readonly parents: readonly string[] }>,
): boolean {
  const todo = [...(byCid.get(candidate)?.parents ?? [])];
  const seen = new Set<string>();
  while (todo.length) {
    const cid = todo.pop()!;
    if (cid === ancestor) return true;
    if (seen.has(cid)) continue;
    seen.add(cid);
    const node = byCid.get(cid);
    if (node) todo.push(...node.parents);
  }
  return false;
}

/**
 * Fold with evidence retained for a receiver-local relation verifier. The fold never picks a winner
 * between contradictory concurrent heads: both remain visible as `unsettled` and the member/carrier
 * projection fails closed.
 *
 * `ancestry` lets an act at a CLOSED epoch count where a counted chain of roll anchors carries it to the head
 * and the act stood in every such anchor's past (`anchoredAncestryReader`); a counted parent at an ancestor
 * epoch then stays a valid parent. Absent, only acts at the head count.
 */
export async function foldCarriageDetails(
  entries: Iterable<CarriageEntry> | undefined,
  roster: KahuQuorumSeats | undefined,
  ancestry?: CarriageAncestry,
): Promise<CarriageFoldDetails> {
  if (entries === undefined || roster === undefined) {
    return { charterEpochCid: roster?.sealEpochCid ?? null, members: new Set<string>(), carriers: new Set<string>(), entries: [] };
  }
  const source = [...entries];
  type MutableDetail = { nym: string; action: CarriageAction | string; parents: readonly string[]; evidenceCid: string; sealEpochCid: string; counted: boolean; state: CarriageFoldWinnerState; reason: string };
  const counted: Array<{ entry: CarriageEntry; detail: MutableDetail; anchored: boolean }> = [];
  const details: MutableDetail[] = [];
  const anchoredRead = ancestry === undefined ? null : anchoredAncestryReader(source, roster, ancestry);
  for (const entry of source) {
    let result = await countReason(entry, roster);
    let anchored = false;
    if (anchoredRead !== null && result.reason === "wrong-charter-epoch") {
      result = await anchoredRead.countReason(entry);
      anchored = result.counted;
    }
    const readable = entryShapeIsReadable(entry);
    const parents = readable ? [...entry.parents].sort() : [];
    const evidenceCid = readable ? carriageEntryActCid(entry) : "";
    const detail: CarriageFoldEntryDetail = {
      nym: typeof entry?.nym === "string" ? entry.nym.toLowerCase() : "",
      action: typeof entry?.action === "string" ? entry.action : "malformed",
      parents,
      evidenceCid,
      sealEpochCid: typeof entry?.sealEpochCid === "string" ? entry.sealEpochCid : "",
      counted: result.counted,
      state: "ignored",
      reason: result.reason,
    };
    details.push(detail);
    if (result.counted) counted.push({ entry, detail, anchored });
  }
  const byCid = new Map<string, { entry: CarriageEntry; detail: MutableDetail; anchored: boolean }>();
  for (const candidate of counted) byCid.set(candidate.detail.evidenceCid, candidate);
  // A counted act whose causal parent is absent or belongs to another relation cannot become a head.
  // Re-run to a fixed point: a child of a parent invalidated by a missing grandparent is unavailable too.
  let invalidated = true;
  while (invalidated) {
    invalidated = false;
    for (const candidate of counted) {
      if (!candidate.detail.counted) continue;
      const family = relationFamily(candidate.entry.action);
      const missing = candidate.entry.parents.some((parent) => {
        const parentNode = byCid.get(parent);
        return !parentNode || relationFamily(parentNode.entry.action) !== family ||
          parentNode.entry.nym.toLowerCase() !== candidate.entry.nym.toLowerCase() ||
          (parentNode.entry.sealEpochCid !== candidate.entry.sealEpochCid &&
            !(anchoredRead?.epochPrecedes(parentNode.entry.sealEpochCid, candidate.entry.sealEpochCid) ?? false));
      });
      if (missing) {
        candidate.detail.counted = false;
        candidate.detail.state = "unavailable";
        candidate.detail.reason = "missing-parent";
        byCid.delete(candidate.detail.evidenceCid);
        invalidated = true;
      }
    }
  }

  const byRelation = new Map<string, Array<{ entry: CarriageEntry; detail: MutableDetail; anchored: boolean }>>();
  for (const candidate of counted) {
    if (!candidate.detail.counted) continue;
    const family = relationFamily(candidate.entry.action);
    if (!family) continue;
    const key = `${family}:${candidate.detail.nym}`;
    const list = byRelation.get(key);
    if (list) list.push(candidate); else byRelation.set(key, [candidate]);
  }
  const members = new Set<string>();
  const carriers = new Set<string>();
  // An act counted through anchored ancestry says so on every reason the relation fold hands it.
  const road = (candidate: { anchored: boolean }, reason: string): string =>
    candidate.anchored ? `${reason}${THROUGH_ANCHORED_ANCESTRY}` : reason;
  for (const [key, candidates] of byRelation) {
    const family = key.slice(0, key.indexOf(":"));
    const heads = candidates.filter((candidate) => !candidates.some((other) =>
      other !== candidate && other.entry.parents.includes(candidate.detail.evidenceCid)));
    if (heads.length === 0) {
      for (const candidate of candidates) { candidate.detail.state = "unsettled"; candidate.detail.reason = road(candidate, "causal-cycle"); }
      continue;
    }
    const actions = new Set(heads.map((head) => head.entry.action));
    const contradictory = (family === "member" && actions.has("admit") && actions.has("revoke")) ||
      (family === "carrier" && actions.has("carry") && actions.has("uncarry"));
    if (contradictory) {
      for (const head of heads) { head.detail.state = "unsettled"; head.detail.reason = road(head, "concurrent-contradictory-heads"); }
      continue;
    }
    const headState: CarriageFoldWinnerState = heads[0]!.entry.action === "admit" || heads[0]!.entry.action === "carry" ? "accepted" : "revoked";
    for (const candidate of candidates) {
      if (heads.includes(candidate)) {
        candidate.detail.state = headState;
        candidate.detail.reason = road(candidate, headState === "accepted" ? "causal-head-accepted" : "causal-head-revoked");
      } else {
        candidate.detail.state = "ignored";
        candidate.detail.reason = road(candidate, "superseded-by-descendant");
      }
    }
    const nym = candidates[0]!.detail.nym;
    if (family === "member" && headState === "accepted") members.add(nym);
    if (family === "carrier" && headState === "accepted") carriers.add(nym);
  }
  return { charterEpochCid: roster.sealEpochCid, members, carriers, entries: details.map((detail) => ({ ...detail })) };
}

/**
 * Sign a CarriageEntry's KAHU QUORUM — collect ≥ threshold of these into an entry's `signatures`. The
 * module holds no key; each kahu supplies its own signer (mirrors the antigen's `signAntigenEntry`).
 */
export async function signCarriageQuorum(
  parts: Omit<CarriageEntry, "kind" | "signatures" | "contractSig">,
  signers: ReadonlyArray<{ readonly signer: string; readonly sign: (bytes: Uint8Array) => Promise<string> }>,
  contractSig?: QuorumSignature,
): Promise<CarriageEntry> {
  const unsigned = {
    ...parts,
    parents: [...new Set(parts.parents)].sort(),
    kind: CARRIAGE_ENTRY_DOMAIN,
  } as Omit<CarriageEntry, "signatures" | "contractSig">;
  const bytes = carriageEntryBytes(unsigned);
  const signatures: QuorumSignature[] = [];
  for (const s of signers) signatures.push({ signer: s.signer, sig: await s.sign(bytes) });
  const entry: CarriageEntry = { ...unsigned, signatures };
  return contractSig ? { ...entry, contractSig } : entry;
}

/**
 * Does a KEPT contract-in prove itself?
 *
 * A joining operator keeps the consent she signed so her vessel can read the relation it stands in
 * without holding a partner's document. That record sits on disk, and disk is not a trust boundary —
 * `LAR_ROOT` names the whole seal home, so anything running as its owner may write there. Reading it
 * by LOCATION would report a Nexus a vessel never joined.
 *
 * So the kept copy earns its reading the way the admit path earns its own: the seal binds the nym and
 * the epoch TOGETHER, and only the operator holding that nym's seed can produce it. Moving either
 * field breaks it, so a consent cannot be lifted onto a later charter to carry a relation across terms
 * it never read.
 *
 * NOT THE WHOLE GATE. A consent signed by ANOTHER operator verifies here, correctly — it is genuine
 * evidence that somebody joined. A caller asking "did I join?" must also establish that the nym is a
 * root IT holds; this answers only whether the seal is real.
 */
export async function verifyCarriageConsent(
  consent: { nym: string; sealEpochCid: string; contractSig: string },
): Promise<boolean> {
  const nym = consent.nym.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(nym)) return false;
  if (!/^[0-9a-f]+$/.test(consent.contractSig) || consent.contractSig.length === 0) return false;
  const bytes = carriageContractBytes({ nym, sealEpochCid: consent.sealEpochCid });
  try { return verifyEd25519(consent.contractSig, bytes, nym); }
  catch { return false; }
}

/**
 * Mint the operator's "accepts carriage" contract-sig — the contract-in the operator signs ONCE for a charter
 * epoch. The caller supplies the operator's own signer (the module holds no key). The returned `QuorumSignature`
 * rides an admit entry's `contractSig`.
 */
export async function signCarriageContract(
  nym: string,
  sealEpochCid: string,
  sign: (bytes: Uint8Array) => Promise<string>,
): Promise<QuorumSignature> {
  const sig = await sign(carriageContractBytes({ nym, sealEpochCid }));
  return { signer: nym, sig };
}

/**
 * Fold the membership entries into the locally observed operator-nym set. Only entries that fully COUNT
 * (kahu quorum, plus the contract-in for an admit) participate. Causal heads determine the relation; concurrent
 * contradictory heads remain unsettled and fail closed.
 *
 * The result is a plain nym set: what the board's RECORD says (`nexus members --list`). No enforcement shore
 * reads it as an allow set — the membership consult seats a peer only on an admit that peer PRESENTS
 * (`verifyPresentedAdmit`), with this board read as a deny board.
 */
export async function foldCarriageSet(
  entries: Iterable<CarriageEntry>,
  roster: KahuQuorumSeats,
  ancestry?: CarriageAncestry,
): Promise<ReadonlySet<string>> {
  return (await foldCarriageDetails(entries, roster, ancestry)).members;
}

/** Does this operator nym stand a contracted member in the folded members set? */
export function holdsCarriage(nym: string, memberSet: ReadonlySet<string>): boolean {
  return memberSet.has(nym.toLowerCase());
}

/**
 * Fold the SAME board into the currently-contracted CARRIER set — the places, held apart from the members.
 *
 * ONE BOARD, TWO FOLDS, AND THEY NEVER MEET. `foldCarriageSet` above counts an `admit` winner; this counts a
 * `carry` winner. A place therefore never appears in the member set however the board is written, and
 * `holdsCarriagePeer` stays false for it at the enforcement shore — which is the structural half of the class
 * law: a crossroads runs infrastructure and holds no civic standing (identity-classes#the-four-classes).
 *
 * Same discipline as the member fold: only entries that fully COUNT participate, causal heads decide, and
 * contradictory concurrent heads leave the place unsettled.
 */
export async function foldCarrierSet(
  entries: Iterable<CarriageEntry>,
  roster: KahuQuorumSeats,
  ancestry?: CarriageAncestry,
): Promise<ReadonlySet<string>> {
  return (await foldCarriageDetails(entries, roster, ancestry)).carriers;
}

/** Does this PLACE's vessel key stand a contracted carrier in the folded carrier set? */
export function holdsCarrier(nym: string, carrierSet: ReadonlySet<string>): boolean {
  return carrierSet.has(nym.toLowerCase());
}

/**
 * What lets the fold count an act at a CLOSED epoch: the charter's epoch lineage (genesis first, its last
 * epoch the roster's head) and the roll anchors the board holds, orphans included. Absent, the fold counts
 * acts at the head alone.
 */
export interface CarriageAncestry {
  readonly sealLineage: readonly SealEpoch[];
  readonly anchors:     readonly RollAnchor[];
}

/** The suffix a fold reason wears when its act counted through anchored ancestry. */
const THROUGH_ANCHORED_ANCESTRY = "-through-anchored-ancestry";
/** The walk steps through at most this many anchors that pass their check per epoch (a refused one costs no step), and keeps at most this many whole chains. */
const ANCESTRY_STEP_BOUND = 256;
const ANCESTRY_CHAIN_BOUND = 16;

/**
 * The fold's anchored-ancestry reader. An act at epoch E, apart from the head, counts only when:
 *   1. E stands on the verified charter lineage below the head;
 *   2. some chain of the supplied anchors carries E to the head, each step judged as `resolveAnchoredChain`
 *      judges it; a board may hold orphans, so the walk tries every candidate at each step, bounded;
 *   3. the act counts under E's roster, the one the chain resolves;
 *   4. the act sits in the causal past of EVERY anchor on that chain, read over all supplied entries plus
 *      the anchors: an act minted under E's keys after E rolled stands in no anchor's past.
 * Fails 1 or 2 → `epoch-not-anchored`; fails 4 → `not-in-anchor-past`; fails 3 → the act's own reason.
 */
function anchoredAncestryReader(source: readonly CarriageEntry[], head: KahuQuorumSeats, ancestry: CarriageAncestry) {
  const lineage = Array.isArray(ancestry.sealLineage) ? ancestry.sealLineage : [];
  // Every copy stays: a CID omits the signatures, so a stripped copy shares the real anchor's CID and must
  // never displace it. Copies collapse only after one passes its check (`step`).
  const anchors = (Array.isArray(ancestry.anchors) ? ancestry.anchors : []).filter((a) => isRollAnchor(a));
  // The signature count is the dear check: one verdict per anchor under each opening roster.
  const countsMemo = new Map<RollAnchor, Map<string, Promise<boolean>>>();
  const countsUnder = (anchor: RollAnchor, opened: KahuQuorumSeats): Promise<boolean> => {
    const key = `${opened.sealEpochCid}|${opened.threshold}|${opened.keys.join(",")}`;
    let per = countsMemo.get(anchor);
    if (per === undefined) { per = new Map(); countsMemo.set(anchor, per); }
    let verdict = per.get(key);
    if (verdict === undefined) { verdict = rollAnchorCounts(anchor, opened); per.set(key, verdict); }
    return verdict;
  };
  // The checks of `anchorStepRefusal`, cheap ones first and the signature count memoised.
  const stepPasses = async (anchor: RollAnchor, closed: SealEpoch, opened: KahuQuorumSeats, later: RollAnchor | null): Promise<boolean> =>
    anchor.prevEpochCid === closed.epochCid &&
    sealKeySetHash(anchor.prevKeys, anchor.prevThreshold) === closed.keySetHash &&
    (later === null || later.parents.includes(rollAnchorCid(anchor))) &&
    (await countsUnder(anchor, opened));
  const lineageHolds = lineage.length > 0 && verifySealLineage(lineage) &&
    lineage[lineage.length - 1]!.epochCid === head.sealEpochCid;
  const position = new Map<string, number>();
  if (lineageHolds) lineage.forEach((e, i) => { if (!position.has(e.epochCid)) position.set(e.epochCid, i); });

  const graph = new Map<string, { readonly parents: readonly string[] }>();
  for (const entry of source) if (entryShapeIsReadable(entry)) graph.set(carriageEntryActCid(entry), entry);
  for (const anchor of anchors) graph.set(rollAnchorCid(anchor), anchor);

  const chainsTo = new Map<string, Promise<AnchoredChain[]>>();
  async function walk(epoch: string): Promise<AnchoredChain[]> {
    const at = position.get(epoch);
    const last = lineage.length - 1;
    if (at === undefined || at >= last) return [];
    const out: AnchoredChain[] = [];
    let steps = 0;
    const rosters = new Map<string, KahuQuorumSeats>([[head.sealEpochCid, head]]);
    const walked: RollAnchor[] = [];
    async function step(j: number, opened: KahuQuorumSeats, later: RollAnchor | null): Promise<void> {
      if (j === at) { out.push({ rosters: new Map(rosters), anchors: [...walked] }); return; }
      const closed = lineage[j - 1]!;
      const passed = new Set<string>();
      for (const anchor of anchors) {
        if (anchor.sealEpochCid !== lineage[j]!.epochCid) continue;
        if (out.length >= ANCESTRY_CHAIN_BOUND) return;
        // A refused anchor spends no budget, so a board flooded with forgeries never starves the real one;
        // a second passing copy of one CID walks nothing new.
        if (!(await stepPasses(anchor, closed, opened, later))) continue;
        const cid = rollAnchorCid(anchor);
        if (passed.has(cid)) continue;
        passed.add(cid);
        if (++steps > ANCESTRY_STEP_BOUND) return;
        const next = rosterClosedBy(anchor, closed);
        rosters.set(closed.epochCid, next);
        walked.unshift(anchor);
        await step(j - 1, next, anchor);
        walked.shift();
        rosters.delete(closed.epochCid);
      }
    }
    await step(last, head, null);
    return out;
  }

  return {
    /** The fold reason for an act at an epoch apart from the head. */
    async countReason(entry: CarriageEntry): Promise<{ counted: boolean; reason: string }> {
      let chains = chainsTo.get(entry.sealEpochCid);
      if (!chains) { chains = walk(entry.sealEpochCid); chainsTo.set(entry.sealEpochCid, chains); }
      const found = await chains;
      if (found.length === 0) return { counted: false, reason: "epoch-not-anchored" };
      const cid = carriageEntryActCid(entry);
      let own: { counted: boolean; reason: string } | null = null;
      let countedSomewhere = false;
      for (const chain of found) {
        const result = await countReason(entry, chain.rosters.get(entry.sealEpochCid)!);
        if (!result.counted) { own ??= result; continue; }
        countedSomewhere = true;
        if (chain.anchors.every((anchor) => isCarriageDescendant(rollAnchorCid(anchor), cid, graph))) {
          return { counted: true, reason: `${result.reason}${THROUGH_ANCHORED_ANCESTRY}` };
        }
      }
      return countedSomewhere || own === null ? { counted: false, reason: "not-in-anchor-past" } : own;
    },
    /** Whether `ancestor` stands strictly below `epoch` on the verified lineage. */
    epochPrecedes(ancestor: string, epoch: string): boolean {
      const a = position.get(ancestor);
      const b = position.get(epoch);
      return a !== undefined && b !== undefined && a < b;
    },
  };
}

// ── the roll anchor ──────────────────────────────────────────────────────────────────────────────────────────
// A seal roll changes the roster every carriage act counts under. An admit minted at the closed epoch still
// counts there, and the anchor is how it carries across: the NEW epoch's quorum signs the closed epoch's cid,
// that epoch's public key-set, and the board's causal heads at the roll. An admit standing in those heads was
// minted BEFORE the roll; one minted under the closed keys afterwards sits in no anchor's past.

/**
 * RollAnchor — one seal roll, recorded on the carriage board.
 *
 *   · `prevEpochCid` / `sealEpochCid` — the epoch the roll closes and the epoch it opens.
 *   · `prevKeys` / `prevThreshold`    — the CLOSED epoch's seated key-set: public charter material that the
 *                                       charter lineage already binds (`sealKeySetHash` = that epoch's
 *                                       `keySetHash`), carried so a verifier can count the closed epoch's acts.
 *   · `parents`                       — the board's causal heads at the roll (`rollAnchorParents`).
 *   · `signatures`                    — the OPENED epoch's quorum. The closed keys never sign the anchor: they
 *                                       may be the reason for the roll.
 *
 * Its act CID sits in the same 64-hex space as a carriage act's, so a later anchor cites it as a parent.
 */
export interface RollAnchor {
  readonly kind:          typeof CARRIAGE_ROLL_ANCHOR_DOMAIN;
  readonly prevEpochCid:  string;
  readonly sealEpochCid:  string;
  readonly prevKeys:      readonly string[];
  readonly prevThreshold: number;
  readonly parents:       readonly string[];
  readonly signatures:    readonly QuorumSignature[];
}

/** The domain a roll anchor's quorum signs over — its own name, apart from every carriage act. */
export { CARRIAGE_ROLL_ANCHOR_DOMAIN } from "./domains.js";

/** The canonical bytes the opened epoch's quorum signs: everything but the signatures, keys and parents
 *  sorted and de-duplicated so the CID is stable across gossip order. */
export function rollAnchorBytes(anchor: Omit<RollAnchor, "signatures">): Uint8Array {
  return canonicalJsonBytes({
    kind:          anchor.kind,
    prevEpochCid:  anchor.prevEpochCid,
    sealEpochCid:  anchor.sealEpochCid,
    prevKeys:      [...new Set(anchor.prevKeys.map((k) => k.toLowerCase()))].sort(),
    prevThreshold: anchor.prevThreshold,
    parents:       [...new Set(anchor.parents)].sort(),
  });
}

/** The anchor's act CID — 64-hex, citable as a causal parent. Signatures are evidence, not identity. */
export function rollAnchorCid(anchor: Omit<RollAnchor, "signatures"> | RollAnchor): string {
  return sha256HexBytesSync(rollAnchorBytes(anchor));
}

/** Shape only: the anchor domain, two epoch cids, a key-set, 64-hex parents and signature records. */
export function isRollAnchor(v: unknown): v is RollAnchor {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const x = v as Record<string, unknown>;
  return x["kind"] === CARRIAGE_ROLL_ANCHOR_DOMAIN &&
    typeof x["prevEpochCid"] === "string" && x["prevEpochCid"].length > 0 &&
    typeof x["sealEpochCid"] === "string" && x["sealEpochCid"].length > 0 &&
    Array.isArray(x["prevKeys"]) && x["prevKeys"].every((k) => typeof k === "string" && /^[0-9a-fA-F]{64}$/.test(k)) &&
    typeof x["prevThreshold"] === "number" && Number.isInteger(x["prevThreshold"]) && x["prevThreshold"] >= 1 &&
    Array.isArray(x["parents"]) && x["parents"].every((p) => typeof p === "string" && /^[0-9a-f]{64}$/.test(p)) &&
    Array.isArray(x["signatures"]) && x["signatures"].every((s) =>
      typeof s === "object" && s !== null &&
      typeof (s as Record<string, unknown>)["signer"] === "string" &&
      typeof (s as Record<string, unknown>)["sig"] === "string");
}

/** Sign a roll anchor with the OPENED epoch's quorum. The module holds no key; each kahu supplies a signer. */
export async function signRollAnchor(
  parts: Omit<RollAnchor, "kind" | "signatures">,
  signers: ReadonlyArray<{ readonly signer: string; readonly sign: (bytes: Uint8Array) => Promise<string> }>,
): Promise<RollAnchor> {
  const unsigned: Omit<RollAnchor, "signatures"> = {
    kind:          CARRIAGE_ROLL_ANCHOR_DOMAIN,
    prevEpochCid:  parts.prevEpochCid,
    sealEpochCid:  parts.sealEpochCid,
    prevKeys:      [...new Set(parts.prevKeys.map((k) => k.toLowerCase()))].sort(),
    prevThreshold: parts.prevThreshold,
    parents:       [...new Set(parts.parents)].sort(),
  };
  const bytes = rollAnchorBytes(unsigned);
  const signatures: QuorumSignature[] = [];
  for (const s of signers) signatures.push({ signer: s.signer, sig: await s.sign(bytes) });
  return { ...unsigned, signatures };
}

/**
 * Does the anchor count under `opened` — the roster of the epoch it OPENS? It must name that epoch and carry a
 * quorum of that roster's keys over its bytes. Exported so the writer self-verifies before landing an anchor.
 */
export async function rollAnchorCounts(anchor: RollAnchor, opened: KahuQuorumSeats): Promise<boolean> {
  if (!isRollAnchor(anchor)) return false;
  if (anchor.sealEpochCid !== opened.sealEpochCid) return false;
  return quorumSignaturesCount(rollAnchorBytes(anchor), anchor.signatures, opened);
}

/**
 * The board's causal heads at a roll that CLOSES `closing`'s epoch: every act that counts under `closing`, and
 * every anchor that opened `closing`'s epoch and counts there, that no other of them cites. Acts at any other
 * epoch are left out, so an act a stale key minted at an older epoch never enters the roll's past. Sorted.
 */
export async function rollAnchorParents(
  entries: Iterable<CarriageEntry>,
  anchors: Iterable<RollAnchor>,
  closing: KahuQuorumSeats,
): Promise<string[]> {
  const nodes = new Map<string, readonly string[]>();
  for (const entry of entries) {
    if (!entryShapeIsReadable(entry) || entry.sealEpochCid !== closing.sealEpochCid) continue;
    if (!(await countReason(entry, closing)).counted) continue;
    nodes.set(carriageEntryActCid(entry), entry.parents);
  }
  for (const anchor of anchors) {
    if (!(await rollAnchorCounts(anchor, closing))) continue;
    nodes.set(rollAnchorCid(anchor), anchor.parents);
  }
  const cited = new Set<string>();
  for (const parents of nodes.values()) for (const p of parents) cited.add(p);
  return [...nodes.keys()].filter((cid) => !cited.has(cid)).sort();
}

// ── presented-admit verifier ─────────────────────────────────────────────────────────────────────────────
// The subject PRESENTS its own quorum-signed admit and that admit's causal lineage; the gate checks the
// presentation against a DENY-only board and the Kapae antigen. Nothing here folds an allow roster.

/** One act a presentation's lineage carries: a carriage act on the admit's relation, or a roll anchor. */
export type PresentedLineageAct = CarriageEntry | RollAnchor;

/** The act CID of a lineage act, whichever kind it is. */
export function presentedActCid(act: PresentedLineageAct): string {
  return isRollAnchor(act) ? rollAnchorCid(act) : carriageEntryActCid(act as CarriageEntry);
}

/**
 * The verdict on one presented admit:
 *   · `held`        — the admit counts, its lineage chains, and no counted denial closes it or stands concurrent.
 *   · `denied`      — a counted revoke descends from the admit, or the antigen holds a kapae on its nym.
 *   · `unsettled`   — a counted revoke stands concurrent with the admit (or its ancestry does not resolve
 *                     here), or the antigen's verdict on the nym is contradictory. Refuses: a contradiction
 *                     never grants.
 *   · `wrong-epoch` — the admit roots on an epoch that no counted chain of roll anchors carries to the
 *                     roster's head: an epoch off the charter lineage, a missing or uncounted anchor, or an
 *                     admit (or lineage act) outside an anchor's causal past — minted after its epoch rolled.
 *                     An admit at an ancestor epoch carries across the roll only when it stood in the board's
 *                     causal past at every roll since.
 *   · `rejected`    — no admit was presented, the presented act is not an admit, it does not count, or its
 *                     lineage does not chain.
 */
export type PresentedAdmitState = "held" | "denied" | "unsettled" | "wrong-epoch" | "rejected";

export interface PresentedAdmitVerdict {
  readonly state:  PresentedAdmitState;
  /** A named local reason; never a timestamp. */
  readonly reason: string;
  /** The presented admit's nym, lowercased; empty when no readable admit was presented. */
  readonly nym:    string;
}

export interface PresentedAdmitInput {
  /** The subject's own quorum-signed admit. REQUIRED: the verifier never looks an admit up anywhere. */
  readonly admit:           CarriageEntry;
  /**
   * The admit's causal lineage — every act the admit transitively cites, each a counted admit or revoke on
   * the same nym at the ADMIT's epoch, plus — when that epoch is an ancestor of the head — the roll anchors
   * that carry it there, one per roll. The acts must be CLOSED (every cited parent resolves inside them) and
   * TIGHT (every act is an ancestor of the admit). Order does not matter. A genesis admit at the head
   * presents an empty lineage.
   */
  readonly lineage:         readonly PresentedLineageAct[];
  /** The kahu quorum's seats at the charter head. */
  readonly roster:          KahuQuorumSeats;
  /**
   * The charter's epoch lineage, genesis first, its last epoch the roster's head. Read only for an admit at
   * an ancestor epoch: the anchors are walked against it by `prevEpochCid`. Absent → such an admit reads
   * `wrong-epoch`.
   */
  readonly sealLineage?:    readonly SealEpoch[];
  /** The shared deny board. Only counted `revoke` acts on the admit's nym are read; every other act is skipped. */
  readonly denyBoard:       Iterable<CarriageEntry>;
  /** The Kapae antigen entries. */
  readonly antigen:         Iterable<KapaeAntigenEntry>;
  /** The ANTIGEN quorum's roster — held apart from the membership roster. */
  readonly antigenRoster:   KahuQuorumSeats;
  /** The antigen quorum verifier — held apart from the membership quorum check. */
  readonly antigenVerifier: QuorumVerifier;
  /**
   * Every key the admitted nym's line holds at this Nexus (`followNexusKeyLine`), the admitted nym first. A kapae on
   * ANY of them closes the admit: the antigen follows the hand-over, so a key handed on never sheds a kapae and a
   * kapae raised on the line's head reaches the admit. Absent → the admitted nym alone.
   */
  readonly lineKeys?:       readonly string[];
}

function presentedVerdict(state: PresentedAdmitState, reason: string, nym: string): PresentedAdmitVerdict {
  return { state, reason, nym };
}

/** The rosters a counted anchor chain resolves, keyed by epoch cid, and the anchors oldest-first. */
export interface AnchoredChain {
  readonly rosters: ReadonlyMap<string, KahuQuorumSeats>;
  readonly anchors: readonly RollAnchor[];
}

/**
 * One step of an anchored walk: the anchor that opens the epoch above `closed`. It must name `closed` as the
 * epoch it closes, count under `opened` (the roster of the epoch it opens), carry a key-set that hashes to
 * `closed.keySetHash`, and stand cited by `later`, the anchor one step nearer the head. Answers the
 * wrong-epoch reason, or null where the step holds. The presented-admit walk and the fold's walk share it.
 */
async function anchorStepRefusal(
  anchor: RollAnchor, closed: SealEpoch, opened: KahuQuorumSeats, later: RollAnchor | null,
): Promise<string | null> {
  if (anchor.prevEpochCid !== closed.epochCid) return "anchor-off-the-charter-lineage";
  if (!(await rollAnchorCounts(anchor, opened))) return "anchor-not-counted";
  if (sealKeySetHash(anchor.prevKeys, anchor.prevThreshold) !== closed.keySetHash) return "anchor-key-set-unbound";
  if (later && !later.parents.includes(rollAnchorCid(anchor))) return "anchor-chain-broken";
  return null;
}

/** The roster a counted anchor step resolves for the epoch it closes. */
function rosterClosedBy(anchor: RollAnchor, closed: SealEpoch): KahuQuorumSeats {
  return { keys: [...anchor.prevKeys], threshold: anchor.prevThreshold, sealEpochCid: closed.epochCid };
}

/**
 * Walk the anchors from the head back to `admitEpoch` along the charter lineage. Each step: the anchor that
 * OPENS lineage[j] must name lineage[j-1] as the epoch it closes, count under lineage[j]'s roster, carry a
 * key-set that hashes to lineage[j-1]'s `keySetHash` (which becomes lineage[j-1]'s roster), and be cited by
 * the anchor that opens lineage[j+1]. Every presented anchor must sit on the walk. A string names the
 * wrong-epoch reason; a `{ rejected }` names a malformed presentation.
 */
export async function resolveAnchoredChain(
  admitEpoch: string,
  head: KahuQuorumSeats,
  sealLineage: readonly SealEpoch[] | undefined,
  anchors: readonly RollAnchor[],
): Promise<AnchoredChain | string | { rejected: string }> {
  if (anchors.length === 0) return "admit-not-at-head-epoch";   // nothing presented carries it across a roll
  if (!sealLineage || sealLineage.length === 0 || !verifySealLineage(sealLineage)) return "no-charter-lineage";
  const last = sealLineage.length - 1;
  if (sealLineage[last]!.epochCid !== head.sealEpochCid) return "charter-lineage-not-at-roster-head";
  const at = sealLineage.findIndex((e) => e.epochCid === admitEpoch);
  if (at < 0) return "admit-epoch-not-an-ancestor";

  const opens = new Map<string, RollAnchor>();
  for (const anchor of anchors) {
    if (opens.has(anchor.sealEpochCid)) return { rejected: "lineage-duplicate-anchor" };
    opens.set(anchor.sealEpochCid, anchor);
  }

  const rosters = new Map<string, KahuQuorumSeats>([[head.sealEpochCid, head]]);
  const walked: RollAnchor[] = [];
  let opened = head;
  let later: RollAnchor | null = null;
  for (let j = last; j > at; j--) {
    const anchor = opens.get(sealLineage[j]!.epochCid);
    if (!anchor) return "anchor-missing";
    const closed = sealLineage[j - 1]!;
    const refusal = await anchorStepRefusal(anchor, closed, opened, later);
    if (refusal !== null) return refusal;
    opened = rosterClosedBy(anchor, closed);
    rosters.set(closed.epochCid, opened);
    walked.unshift(anchor);
    later = anchor;
  }
  if (walked.length !== anchors.length) return { rejected: "lineage-unchained-anchor" };   // an anchor off the walk
  return { rosters, anchors: walked };
}

/**
 * Verify a PRESENTED admit against the deny board and the antigen. Pure and clockless: every ordering it
 * reads is causal lineage by CID, and every epoch it reads is a seal-epoch CID.
 *
 * Steps, each fail-closed:
 *   1. The presented act must be a readable `admit` (a `carry`, `revoke` or `uncarry` is `rejected`).
 *   2. The admit's epoch E resolves a roster. E = the head: the roster itself. E an ancestor: a chain of
 *      roll anchors E→…→head, each counted under the roster of the epoch it opens, walked against the
 *      charter lineage by `prevEpochCid`, each carrying the key-set its closed epoch's `keySetHash` binds,
 *      each cited by the next. No such chain → `wrong-epoch`.
 *   3. The admit must count under E's roster — the kahu quorum plus the operator's own accepts-carriage seal
 *      (else `rejected`).
 *   4. Every lineage act must name the same nym, sit in the member family, root on E (else `wrong-epoch`),
 *      and count; the acts must be closed and tight by CID (else `rejected`).
 *   5. Only counted `revoke` acts on the nym are read from the board, each counted under the roster of its
 *      own epoch on the chain (a revoke at any epoch E…head closes). Against the admit, each one is:
 *        · a DESCENDANT of the admit — it closes the admit → `denied`;
 *        · an ANCESTOR of the admit (the lineage covers it: re-admit after revoke) — superseded, no effect;
 *        · neither, or its ancestry does not resolve here — concurrent → `unsettled`.
 *   6. Every anchor on the chain must hold the admit in its causal past, read over the presented acts, the
 *      anchors and the counted revokes — an admit minted under E's keys after E rolled is in no anchor's
 *      past → `wrong-epoch`.
 *   7. The antigen folds through its OWN verifier and roster. A `held` kapae on the nym → `denied`; an
 *      `un_kapae` head lifts it; any contradictory or unresolvable antigen verdict → `unsettled`.
 *   `denied` outranks `unsettled`, which outranks `held`.
 *
 * The board stays deny-only: every anchor reaches this verifier inside the PRESENTATION, never read off a board.
 * The verifier checks the LEAF NYM only. A kapae closing carry may name either the admit's leaf nym or the
 * wire vessel key; matching the wire vessel key belongs to the gate, which holds that key.
 */
export async function verifyPresentedAdmit(input: PresentedAdmitInput): Promise<PresentedAdmitVerdict> {
  const { admit, roster } = input;
  if (admit === undefined || admit === null || typeof admit !== "object") {
    return presentedVerdict("rejected", "no-presented-admit", "");
  }
  if (!entryShapeIsReadable(admit)) return presentedVerdict("rejected", "malformed-admit", "");
  const nym = admit.nym.toLowerCase();
  if (admit.kind !== CARRIAGE_ENTRY_DOMAIN) return presentedVerdict("rejected", "wrong-entry-kind", nym);
  if (admit.action !== "admit") return presentedVerdict("rejected", `not-an-admit:${admit.action}`, nym);
  if (!Array.isArray(input.lineage)) return presentedVerdict("rejected", "malformed-lineage", nym);

  // Split the lineage: the relation's own acts, and the roll anchors that carry its epoch to the head.
  const acts: CarriageEntry[] = [];
  const anchors: RollAnchor[] = [];
  for (const act of input.lineage) {
    if (act !== null && typeof act === "object" && (act as { kind?: unknown }).kind === CARRIAGE_ROLL_ANCHOR_DOMAIN) {
      if (!isRollAnchor(act)) return presentedVerdict("rejected", "lineage-malformed-anchor", nym);
      anchors.push(act);
    } else {
      acts.push(act as CarriageEntry);
    }
  }

  // The admit's epoch resolves a roster: the head's own, or the one an anchor chain carries back to it.
  let rosters: ReadonlyMap<string, KahuQuorumSeats> = new Map([[roster.sealEpochCid, roster]]);
  let chain: readonly RollAnchor[] = [];
  if (admit.sealEpochCid !== roster.sealEpochCid) {
    const resolved = await resolveAnchoredChain(admit.sealEpochCid, roster, input.sealLineage, anchors);
    if (typeof resolved === "string") return presentedVerdict("wrong-epoch", resolved, nym);
    if ("rejected" in resolved) return presentedVerdict("rejected", resolved.rejected, nym);
    rosters = resolved.rosters;
    chain = resolved.anchors;
  } else if (anchors.length > 0) {
    return presentedVerdict("rejected", "lineage-unchained-anchor", nym);   // an admit at the head needs none
  }
  const admitRoster = rosters.get(admit.sealEpochCid)!;
  const admitCount = await countReason(admit, admitRoster);
  if (!admitCount.counted) return presentedVerdict("rejected", `admit-${admitCount.reason}`, nym);
  const admitCid = carriageEntryActCid(admit);

  // The lineage acts: every act counts on the same relation at the admit's epoch, and the set chains by CID.
  const graph = new Map<string, CarriageEntry>();
  for (const entry of acts) {
    if (entry === null || typeof entry !== "object" || !entryShapeIsReadable(entry)) {
      return presentedVerdict("rejected", "lineage-malformed-entry", nym);
    }
    if (entry.nym.toLowerCase() !== nym) return presentedVerdict("rejected", "lineage-foreign-nym", nym);
    if (relationFamily(entry.action) !== "member") return presentedVerdict("rejected", "lineage-foreign-family", nym);
    if (entry.sealEpochCid !== admit.sealEpochCid) return presentedVerdict("wrong-epoch", "lineage-not-at-admit-epoch", nym);
    const counted = await countReason(entry, admitRoster);
    if (!counted.counted) return presentedVerdict("rejected", `lineage-${counted.reason}`, nym);
    graph.set(carriageEntryActCid(entry), entry);
  }
  if (graph.has(admitCid)) return presentedVerdict("rejected", "lineage-contains-admit", nym);
  for (const node of [admit, ...graph.values()]) {
    if (node.parents.some((parent) => !graph.has(parent))) return presentedVerdict("rejected", "lineage-broken-chain", nym);
  }
  graph.set(admitCid, admit);
  for (const lineageCid of graph.keys()) {
    if (lineageCid !== admitCid && !isCarriageDescendant(admitCid, lineageCid, graph)) {
      return presentedVerdict("rejected", "lineage-unchained-entry", nym);
    }
  }

  // The deny board: counted revokes on this nym, each under the roster of its own epoch on the chain.
  const revokes: Array<{ cid: string; entry: CarriageEntry }> = [];
  for (const entry of input.denyBoard) {
    if (entry === null || typeof entry !== "object" || !entryShapeIsReadable(entry)) continue;
    if (entry.action !== "revoke" || entry.nym.toLowerCase() !== nym) continue;
    const at = rosters.get(entry.sealEpochCid);
    if (!at || !(await countReason(entry, at)).counted) continue;
    revokes.push({ cid: carriageEntryActCid(entry), entry });
  }
  const causal = new Map<string, { readonly parents: readonly string[] }>(graph);
  for (const r of revokes) if (!causal.has(r.cid)) causal.set(r.cid, r.entry);
  for (const anchor of chain) causal.set(rollAnchorCid(anchor), anchor);

  // Every anchor on the chain holds the admit in its causal past — so the lineage acts, its ancestors, too.
  for (const anchor of chain) {
    if (!isCarriageDescendant(rollAnchorCid(anchor), admitCid, causal)) {
      return presentedVerdict("wrong-epoch", "admit-not-in-anchor-past", nym);
    }
  }

  let closing = false;
  let concurrent = false;
  let covered = false;
  for (const r of revokes) {
    if (isCarriageDescendant(admitCid, r.cid, causal)) covered = true;
    else if (isCarriageDescendant(r.cid, admitCid, causal)) closing = true;
    else concurrent = true;
  }

  // The antigen: its own fold, its own verifier, its own roster.
  const antigenVerdicts = await foldAntigenVerdicts(input.antigen, input.antigenRoster, input.antigenVerifier);
  let kapaeHeld = false;
  let kapaeUnsettled = false;
  const lineKeys = new Set([nym, ...(input.lineKeys ?? []).map((k) => k.toLowerCase())]);
  for (const [antigenNym, verdict] of antigenVerdicts) {
    if (!lineKeys.has(antigenNym.toLowerCase())) continue;
    if (verdict === "held") kapaeHeld = true;
    else if (verdict !== "withdrawn") kapaeUnsettled = true;
  }

  if (kapaeHeld) return presentedVerdict("denied", "kapae-held", nym);
  if (closing) return presentedVerdict("denied", "revoke-descends-from-admit", nym);
  if (kapaeUnsettled) return presentedVerdict("unsettled", "kapae-unsettled", nym);
  if (concurrent) return presentedVerdict("unsettled", "revoke-concurrent-with-admit", nym);
  return presentedVerdict("held", covered ? "held-revoke-covered-by-lineage" : "held", nym);
}

/** What a dialer presents for one nym on one board: the admit head and its closed, tight lineage. */
export interface AdmitPresentation {
  readonly admit:   CarriageEntry;
  readonly lineage: readonly PresentedLineageAct[];
}

/**
 * A note the presenter surfaces while deriving a presentation. INFORMATIONAL — it never refuses and never
 * changes which admit presents.
 *
 *   · `anchors-open-one-epoch` — two or more counted roll anchors open the same epoch. A rotate retried over
 *     one commitment lands a second anchor for the same new head; the earlier one is an orphan. Both stand
 *     on the board. The presenter names every such fork the board holds, whatever path the nym's own admit
 *     walks, so every door that presents watches the whole board.
 */
export interface PresentationFinding {
  readonly kind:       "anchors-open-one-epoch";
  readonly epochCid:   string;
  readonly anchorCids: readonly string[];
}

/**
 * The one human spelling of a finding, which every door that presents prints through its own report channel.
 * It names the epoch and every anchor that opens it, and says the presentation went ahead.
 */
export function presentationFindingLine(finding: PresentationFinding): string {
  const short = (cid: string): string => `${cid.slice(0, 16)}…`;
  return `${finding.anchorCids.length} roll anchors open epoch ${short(finding.epochCid)} ` +
    `(${finding.anchorCids.map(short).join(", ")}) — a roll landed more than once; ` +
    "the presentation went ahead";
}

/** A board's presentation for one nym, and what the presenter noticed deriving it. */
export interface BoardPresentation {
  readonly presentation: AdmitPresentation | null;
  readonly findings:     readonly PresentationFinding[];
}

