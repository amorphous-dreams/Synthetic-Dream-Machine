/**
 * recovery-contact-enrolment — the face's first recovery contact set, enrolled on this vessel (`lares persona recovery-contact enrol`).
 *
 * A face founds one-of-one; its first recovery contacts land by ONE typed event its own current key and its recovery key sign
 * (lar:///ha.ka.ba/lararium/mesh/persona-kel#/the-enrolment). This module runs that act against this vessel's own
 * records: it reads the face's KEL head off the local board, gathers the recovery contact keys every OTHER face of this vessel
 * already holds (so no key serves two faces: persona-policy#/distinct-recovery), checks each recovery contact's possession
 * proof, signs with the face's root beside the recovery key's signature the caller brings, and lands two things:
 *
 *   · the face's own record of its set (`recovery-contact-set-h<N>.json`, a sealed per-face record): the registrations a
 *     later rotation reveals against the digest, and what the next enrolment of ANOTHER face reads to refuse a
 *     shared key. It lands FIRST.
 *   · the typed event on the face's KEL board. A run that stops between the two leaves a record whose digest the
 *     head does not show yet; the same command run again with the same offers lands the event. A record that
 *     names another set while the head still stands one-of-one refuses by name (`record-names-another-set`), so
 *     no rerun commits a set the record does not hold.
 *
 * The recovery contact's half: `recoveryContactOffer` mints a fresh key for ONE face, at random, and answers its card code and
 * one offer line (`lar-recovery-contact-offer:<key>:<proof>`). The key rests with the recovery contact, never on this vessel.
 *
 * The face's recovery half: `signRecoveryContactEnrolment` signs the event's bytes with the recovery key off the face's card,
 * in the process that read the card. The signature crosses to the vessel; the card and its seeds never do.
 *
 * The set takes exactly three recovery contacts at a threshold of two, and never the face's own self-recovery key.
 * How an offer reaches the face, the veto and succession stay open (kahu#/seed-and-nexus).
 */
import type { WardCredential } from "./ward-credential.js";
import { randomBytes } from "node:crypto";
import type { Repo } from "@automerge/automerge-repo";
import * as ed from "@noble/ed25519";
import { coldKeyCode } from "@lararium/mesh/cold-key-card";
import {
  enrolRecoveryContacts,
  recoveryContactPossessionBytes,
  type RecoveryContactEnrolmentOffer,
  type RecoveryContactKeysOfFace,
} from "@lararium/mesh/recovery-keel-core";
import {
  RECOVERY_KEY_DID_NOT_SIGN, foldPersonaContests, personaEnrolmentSigningBytes, recoverySetCommitment, type PersonaKelEvent,
} from "@lararium/mesh/persona-kel";
import type { QuorumSignature } from "@lararium/mesh/kapae-antigen";
import { recoveryContactRegistrationCard, type RecoveryContactRegistration } from "@lararium/mesh/recovery-registration";
import { hex } from "@lararium/mesh/crypto";
import { readCustodyRecord, updateCustodyRecord } from "./custody-seat.js";
import { loadIdentityAnchors } from "./identity-anchors.js";
import { listPersonaRosterLines, loadPersonaGroupRootSeed } from "./node-vessel-identity.js";
import { refuseWhileProvisional } from "./face-provisional.js";
import { readLocalPersonaKelEvents, seatLocalPersonaKelChain } from "./local-persona-kel.js";

/** One face's recovery-contact-set record: its sealed record's filename. */
export const RECOVERY_CONTACT_SET_FILE = /^recovery-contact-set-h(\d+)\.json$/;
export function recoveryContactSetFile(handleIndex: number): string {
  return `recovery-contact-set-h${handleIndex}.json`;
}

/** What a face's record holds: the set its typed first enrolment commits, the keys a later rotation reveals. */
export interface RecoveryContactSetRecord {
  readonly prefix:          string;
  readonly recoveryContactSetHash: string;
  readonly threshold:       number;
  readonly recoveryContacts:       readonly RecoveryContactRegistration[];
}

/** Why an enrolment on this vessel refused, by name: the core's refusals and this vessel's own. */
export type RecoveryContactEnrolmentRefusal =
  | "face-not-held"              // no root of this face stands here, or its anchors name no KEL
  | "kel-unread"                 // the board's lineage for the face reads nothing, or forks
  | "offer-malformed"            // an offer line reads as no offer
  | "record-names-another-set"   // a record stands for another set while the head still stands one-of-one
  | "face-holds-recovery-contacts" | "recovery-contacts-not-three" | "threshold-not-two" | "self-recovery-key-offered" | "recovery-contact-key-repeated" | "possession-unproven"
  | "recovery-contact-key-serves-another-face"
  | typeof RECOVERY_KEY_DID_NOT_SIGN | "enrolment-refused";

export class RecoveryContactEnrolmentRefused extends Error {
  constructor(readonly refusal: RecoveryContactEnrolmentRefusal, message: string) {
    super(message);
    this.name = "RecoveryContactEnrolmentRefused";
  }
}
const refuse = (refusal: RecoveryContactEnrolmentRefusal, message: string): never => { throw new RecoveryContactEnrolmentRefused(refusal, message); };

const OFFER_RE = /^lar-recovery-contact-offer:([0-9a-f]{64}):([0-9a-f]{128})$/;

/** One offer line as a recovery contact's half prints it. */
export function recoveryContactOfferLine(recoveryPubKey: string, possessionSig: string): string {
  return `lar-recovery-contact-offer:${recoveryPubKey.toLowerCase()}:${possessionSig.toLowerCase()}`;
}

/** Read one offer line, or refuse `offer-malformed`. The slot follows the offer's place: the first reads `contact-a`, the second `contact-b`, the third `contact-c`. */
export function readRecoveryContactOffer(line: string, at: number): RecoveryContactEnrolmentOffer {
  const m = OFFER_RE.exec(line.trim().toLowerCase());
  if (!m) return refuse("offer-malformed", `offer ${at + 1} reads as no recovery contact offer (lar-recovery-contact-offer:<key>:<proof>)`);
  return {
    registration:  recoveryContactRegistrationCard((["contact-a", "contact-b", "contact-c"] as const)[Math.min(at, 2)]!, m[1]!, null),
    possessionSig: m[2]!,
  };
}

/**
 * THE RECOVERY CONTACT'S HALF: mint a fresh recovery key for ONE face (named by its prefix) at random, and answer the card
 * code the recovery contact keeps and the offer line the face's holder enrols. A recovery contact cuts a fresh key for each face.
 */
export async function recoveryContactOffer(prefix: string): Promise<{ readonly code: string; readonly recoveryPubKey: string; readonly offer: string }> {
  if (!/^persona-[0-9a-f]{64}$/.test(prefix)) throw new Error("a recovery contact offer names one face by its prefix (persona-<64 hex>)");
  const seed = new Uint8Array(randomBytes(32));
  try {
    const recoveryPubKey = hex(await ed.getPublicKeyAsync(seed));
    const proof = hex(await ed.signAsync(recoveryContactPossessionBytes(prefix, recoveryPubKey), seed));
    return { code: coldKeyCode(seed), recoveryPubKey, offer: recoveryContactOfferLine(recoveryPubKey, proof) };
  } finally { seed.fill(0); }
}

/**
 * THE FACE'S RECOVERY HALF: sign the enrolment of these offers at `threshold` over `head` with the recovery key off the
 * face's card. The signer reads the set from the offers itself, so its signature names the three contacts the person brought.
 */
export async function signRecoveryContactEnrolment(input: {
  readonly head: PersonaKelEvent; readonly offers: readonly string[]; readonly threshold: number; readonly recoverySeed: Uint8Array;
}): Promise<QuorumSignature> {
  const keys = input.offers.map((line, at) => readRecoveryContactOffer(line, at).registration.recoveryPubKey);
  const bytes = personaEnrolmentSigningBytes(input.head, recoverySetCommitment(input.head.prefix, keys, input.threshold));
  return { signer: hex(await ed.getPublicKeyAsync(input.recoverySeed)), sig: hex(await ed.signAsync(bytes, input.recoverySeed)) };
}

function readRecord(bytes: Uint8Array | null): RecoveryContactSetRecord | null {
  if (bytes === null) return null;
  const raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as RecoveryContactSetRecord;
  if (typeof raw?.prefix !== "string" || typeof raw.recoveryContactSetHash !== "string" || !Number.isInteger(raw.threshold) || !Array.isArray(raw.recoveryContacts)) {
    throw new Error("a recovery-contact-set record stands and reads as no record");
  }
  return raw;
}

/** One face's recovery-contact-set record, or null where none stands. */
export async function readRecoveryContactSet(handleIndex: number): Promise<RecoveryContactSetRecord | null> {
  return readRecord(await readCustodyRecord("identity", recoveryContactSetFile(handleIndex)));
}

/** The recovery contact keys every face of this vessel but `handleIndex` holds in its set. */
export async function recoveryContactKeysOfOtherFaces(handleIndex: number): Promise<RecoveryContactKeysOfFace[]> {
  const out: RecoveryContactKeysOfFace[] = [];
  for (const line of await listPersonaRosterLines()) {
    if (line.handleIndex === handleIndex) continue;
    const record = await readRecoveryContactSet(line.handleIndex);
    if (record) out.push({ handleIndex: line.handleIndex, keys: record.recoveryContacts.map((g) => g.recoveryPubKey) });
  }
  return out;
}

/** What an enrolment answers: public parts alone. */
export interface RecoveryContactEnrolled {
  readonly handleIndex:     number;
  readonly prefix:          string;
  readonly recoveryContactSetHash: string;
  readonly threshold:       number;
  readonly recoveryContacts:       number;
  readonly seq:             number;
}

/**
 * ENROL the face at `handleIndex`'s first recovery contact set from the recovery contacts' offer lines, at `threshold`. The record
 * lands first, then the typed event on this vessel's board. Every refusal lands before any write.
 */
export async function runRecoveryContactEnrolment(input: {
  readonly repo:        Repo;
  readonly handleIndex: number;
  readonly offers:      readonly string[];
  readonly threshold:   number;
  /** The recovery key's signature over this enrolment (`signRecoveryContactEnrolment`): its key counts as none of the three. */
  readonly recovery:    QuorumSignature;
  /** The face's ward route: an enrolment moves the face's recovery authority, a ward act (seat-harness#/the-ward). */
  readonly ward?:       WardCredential;
}): Promise<RecoveryContactEnrolled> {
  const { repo, handleIndex, threshold } = input;
  const line = (await listPersonaRosterLines()).find((l) => l.handleIndex === handleIndex);
  const prefix = (await loadIdentityAnchors(handleIndex))?.personaKelPrefix;
  if (!line || !prefix) return refuse("face-not-held", `this vessel holds no face at h${handleIndex} with a key history to enrol on`);
  // An enrolment moves the face's recovery authority: a restored face waits on a party's view first.
  await refuseWhileProvisional(handleIndex, "recovery contact enrolment");
  const offers = input.offers.map(readRecoveryContactOffer);

  const fold = foldPersonaContests(await readLocalPersonaKelEvents(repo, prefix));
  const head: PersonaKelEvent | undefined = fold.kel[fold.kel.length - 1];
  if (!head || fold.fork) return refuse("kel-unread", `the key history this vessel reads for h${handleIndex} ${fold.fork ? `forks at sequence ${fold.fork.seq}` : "holds no inception"}; nothing moved`);

  const seed = await loadPersonaGroupRootSeed(handleIndex, input.ward);
  try {
    const result = await enrolRecoveryContacts({
      head, recoveryContacts: offers, threshold,
      heldByOtherFaces: await recoveryContactKeysOfOtherFaces(handleIndex),
      recoverySigner: { signer: input.recovery.signer, sign: async () => input.recovery.sig },
      sign: async (bytes) => hex(await ed.signAsync(bytes, seed)),
    });
    if (!result.ok) return refuse(result.refusal, result.reason);
    const record: RecoveryContactSetRecord = {
      prefix, recoveryContactSetHash: result.recoveryContactSetHash, threshold, recoveryContacts: offers.map((o) => o.registration),
    };
    await updateCustodyRecord("identity", recoveryContactSetFile(handleIndex), (standing) => {
      const held = readRecord(standing);
      if (held && held.recoveryContactSetHash !== record.recoveryContactSetHash) {
        return refuse("record-names-another-set", `a record of another recovery contact set stands for h${handleIndex} while its key history still stands one-of-one: the same offers complete that enrolment; nothing moved`);
      }
      return { plaintext: held ? null : new TextEncoder().encode(JSON.stringify(record)), value: undefined };
    });
    await seatLocalPersonaKelChain(repo, [result.event]);
    return { handleIndex, prefix, recoveryContactSetHash: result.recoveryContactSetHash, threshold, recoveryContacts: offers.length, seq: result.event.seq };
  } finally { seed.fill(0); }
}

/**
 * What a face shows a recovery contact and its holder: the prefix a recovery contact's offer names, the set its record holds, and
 * whether the face's key history as this vessel reads it commits that set (`committed`). A record the head does not
 * show stands PENDING: a run stopped between its two writes, or another vessel holding this face's root enrolled
 * first. `head` carries the event an enrolment signs over, null where the history reads nothing or forks. A pending record still reserves its keys against every other face, the safe side of the compartment law.
 */
export async function recoveryContactStanding(repo: Repo, handleIndex: number): Promise<{
  readonly handleIndex: number; readonly prefix: string; readonly recoveryContactSetHash: string | null;
  readonly threshold: number | null; readonly recoveryContacts: number; readonly committed: boolean;
  readonly headSet: string | null; readonly head: PersonaKelEvent | null;
}> {
  const prefix = (await loadIdentityAnchors(handleIndex))?.personaKelPrefix;
  if (!prefix) return refuse("face-not-held", `this vessel holds no face at h${handleIndex} with a key history`);
  const record = await readRecoveryContactSet(handleIndex);
  const fold = foldPersonaContests(await readLocalPersonaKelEvents(repo, prefix));
  const head = fold.fork ? undefined : fold.kel[fold.kel.length - 1];
  const headSet = head && head.nextRecoverySetHash !== head.recoverySetHash ? head.nextRecoverySetHash : null;
  return {
    handleIndex, prefix, recoveryContactSetHash: record?.recoveryContactSetHash ?? null, threshold: record?.threshold ?? null,
    recoveryContacts: record?.recoveryContacts.length ?? 0, committed: record !== null && headSet === record.recoveryContactSetHash, headSet,
    head: head ?? null,
  };
}
