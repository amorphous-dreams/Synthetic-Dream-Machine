/**
 * recovery-contact-two-of-three — enrolment takes exactly THREE recovery contacts at a threshold of TWO.
 *
 * The ruling (operator, 2026-10-31, "2 of 3"; lar:///ha.ka.ba/lares/docs/stable-founding-road#/rulings, "Recovery
 * contacts, custodians and the Handle"): a person enrols three recovery contacts and two of them, together, restore the
 * person's Handle. The face's own self-recovery key counts as none of the three: it stands beside the set as the genesis
 * wall, and a set that names it would let one of the three be the face itself.
 *
 * RED first: 2-of-2, 1-of-3 and 3-of-5 each enrolled before this law; the self-recovery key enrolled as a contact.
 * CONTROL: 2-of-3 enrols.
 */
import { describe, test, expect } from "vitest";
import * as ed from "@noble/ed25519";
import { hex } from "../src/crypto.js";
import { sealKeySetHash } from "../src/wax-stamp.js";
import {
  mintPersonaInception, mintPersonaRotation, recoverySetCommitment, personaRotationSigningBytes, mintRecoveryContactEnrolment, personaEventBytes, personaEventCidOf, verifyPersonaKelFull, type PersonaKelEvent,
} from "../src/persona-kel.js";
import { enrolRecoveryContacts, recoveryContactPossessionBytes, type RecoveryContactEnrolmentOffer } from "../src/recovery-keel-core.js";
import { recoveryContactRegistrationCard } from "../src/recovery-registration.js";

const seed = (n: number): Uint8Array => new Uint8Array(32).fill(n);
const pubOf = (s: Uint8Array): Promise<string> => ed.getPublicKeyAsync(s).then(hex);
const signerOf = (s: Uint8Array) => async (bytes: Uint8Array): Promise<string> => hex(await ed.signAsync(bytes, s));
const SELF = seed(5);
/** The recovery key on the face's card, signing beside the op-key. */
const card = async () => ({ signer: await pubOf(SELF), sign: signerOf(SELF) });

async function face(): Promise<PersonaKelEvent> {
  return mintPersonaInception(`0x${await pubOf(seed(11))}`, sealKeySetHash([await pubOf(SELF)], 1));
}
async function offerOf(s: Uint8Array, prefix: string): Promise<RecoveryContactEnrolmentOffer> {
  const key = await pubOf(s);
  return { registration: recoveryContactRegistrationCard("contact-a", key, null), possessionSig: await signerOf(s)(recoveryContactPossessionBytes(prefix, key)) };
}
async function enrol(seeds: Uint8Array[], threshold: number) {
  const head = await face();
  const offers = await Promise.all(seeds.map((s) => offerOf(s, head.prefix)));
  return enrolRecoveryContacts({ head, recoveryContacts: offers, threshold, heldByOtherFaces: [], sign: signerOf(seed(11)), recoverySigner: await card() });
}
const contacts = (n: number): Uint8Array[] => Array.from({ length: n }, (_, i) => seed(i + 1));

describe("the 2-of-3 law", () => {
  test("★ CONTROL: three recovery contacts at a threshold of two enrol ★", async () => {
    const r = await enrol(contacts(3), 2);
    expect(r.ok, r.ok ? "" : r.reason).toBe(true);
  });

  test("★ RED: 2-of-2 refuses recovery-contacts-not-three ★", async () => {
    const r = await enrol(contacts(2), 2);
    expect(r.ok).toBe(false);
    if (!r.ok) { expect(r.refusal).toBe("recovery-contacts-not-three"); expect(r.reason).toContain("three"); }
  });

  test("★ RED: 3-of-5 refuses recovery-contacts-not-three ★", async () => {
    const r = await enrol(contacts(5), 3);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.refusal).toBe("recovery-contacts-not-three");
  });

  test("★ RED: 1-of-3 refuses threshold-not-two ★", async () => {
    const r = await enrol(contacts(3), 1);
    expect(r.ok).toBe(false);
    if (!r.ok) { expect(r.refusal).toBe("threshold-not-two"); expect(r.reason).toContain("two"); }
  });

  test("a threshold of three over three, zero, or a fraction refuses threshold-not-two", async () => {
    for (const t of [0, 3, 1.5, -2]) {
      const r = await enrol(contacts(3), t);
      expect(r.ok, String(t)).toBe(false);
      if (!r.ok) expect(r.refusal, String(t)).toBe("threshold-not-two");
    }
  });

  test("a single contact at one, and no contact at all, refuse recovery-contacts-not-three", async () => {
    for (const n of [0, 1, 4]) {
      const r = await enrol(contacts(n), 2);
      expect(r.ok, String(n)).toBe(false);
      if (!r.ok) expect(r.refusal, String(n)).toBe("recovery-contacts-not-three");
    }
  });

  test("★ RED: a set that includes the face's own self-recovery key refuses self-recovery-key-offered ★", async () => {
    const r = await enrol([SELF, seed(1), seed(2)], 2);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.refusal).toBe("self-recovery-key-offered");
  });

  test("CONTROL: the count and the threshold refuse before the self key is looked at, so each refusal names one cause", async () => {
    const r = await enrol([SELF, seed(1)], 2);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.refusal).toBe("recovery-contacts-not-three");
  });
});

describe("P1 — the self-recovery key is excluded by the key itself, whatever shape the genesis set holds", () => {
  test("★ RED: a multi-key genesis that names the self key still refuses it as a contact ★", async () => {
    const selfPub = await pubOf(SELF);
    const head = mintPersonaInception(`0x${await pubOf(seed(11))}`, sealKeySetHash([selfPub, await pubOf(seed(9))], 1));
    const offers = await Promise.all([SELF, seed(1), seed(2)].map((s) => offerOf(s, head.prefix)));
    const r = await enrolRecoveryContacts({ head, recoveryContacts: offers, threshold: 2, heldByOtherFaces: [], sign: signerOf(seed(11)), recoverySigner: await card() });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.refusal).toBe("self-recovery-key-offered");
  });

  test("an upper-case offer of the self key refuses too", async () => {
    const selfPub = await pubOf(SELF);
    const head = await face();
    const offers = await Promise.all([SELF, seed(1), seed(2)].map((s) => offerOf(s, head.prefix)));
    const loud = { ...offers[0]!, registration: { ...offers[0]!.registration, recoveryPubKey: selfPub.toUpperCase() } };
    const r = await enrolRecoveryContacts({ head, recoveryContacts: [loud, offers[1]!, offers[2]!], threshold: 2, heldByOtherFaces: [], sign: signerOf(seed(11)), recoverySigner: await card() });
    expect(r.ok).toBe(false);
  });
});

describe("P2 — the KEL verifier decides: an enrolment event carries its count and threshold and refuses any but three-at-two", () => {
  async function realEnrolment() {
    const inception = await face();
    const r = await mintRecoveryContactEnrolment({ head: inception, recoveryContactSetHash: sealKeySetHash(contacts(3).map((_, i) => `${i}`.padStart(64, "a")), 2), sign: signerOf(seed(11)), recoverySigner: await card() });
    if (!r.ok) throw new Error(r.reason);
    return { inception, event: r.event };
  }
  /** Re-address and re-sign past the cid and the signature, so the probe meets the shape rule alone. */
  async function resigned(e: PersonaKelEvent): Promise<PersonaKelEvent> {
    const readdressed = { ...e, eventCid: personaEventCidOf(e) };
    const bytes = personaEventBytes(readdressed);
    return { ...readdressed, enrolSig: await signerOf(seed(11))(bytes), rotationSigs: [{ signer: await pubOf(SELF), sig: await signerOf(SELF)(bytes) }] };
  }

  test("CONTROL: the minted three-at-two enrolment verifies", async () => {
    const { inception, event } = await realEnrolment();
    expect((await verifyPersonaKelFull([inception, event])).ok).toBe(true);
  });

  test("★ RED: a direct 1-of-2 enrolment event refuses at the verifier ★", async () => {
    const { inception, event } = await realEnrolment();
    const forged = await resigned({ ...event, enrolCount: 2, enrolThreshold: 1 } as PersonaKelEvent);
    expect((await verifyPersonaKelFull([inception, forged])).ok).toBe(false);
  });

  test("★ RED: an enrolment event that carries no count and threshold refuses ★", async () => {
    const { inception, event } = await realEnrolment();
    const { enrolCount: _c, enrolThreshold: _t, ...bare } = event as PersonaKelEvent & { enrolCount?: number; enrolThreshold?: number };
    const forged = await resigned(bare as PersonaKelEvent);
    expect((await verifyPersonaKelFull([inception, forged])).ok).toBe(false);
  });
});

describe("P2 — the reveal decides: a rotation revealing the enrolled set refuses any but three distinct keys at two, matching the signed fields", () => {
  async function enrolledOver(keys: Uint8Array[], threshold: number) {
    const inception = await face();
    const pubs = await Promise.all(keys.map(pubOf));
    const r = await mintRecoveryContactEnrolment({ head: inception, recoveryContactSetHash: recoverySetCommitment(inception.prefix, pubs, threshold), sign: signerOf(seed(11)), recoverySigner: await card() });
    if (!r.ok) throw new Error(r.reason);
    return { inception, enrolment: r.event, pubs };
  }
  async function reveal(head: PersonaKelEvent, pubs: string[], threshold: number, signers: Uint8Array[]) {
    const fresh = `0x${await pubOf(seed(22))}`;
    const bytes = personaRotationSigningBytes(head, fresh);
    const rotationSigs = await Promise.all(signers.map(async (s) => ({ signer: await pubOf(s), sig: await signerOf(s)(bytes) })));
    return mintPersonaRotation({ head, freshOpKeyDid: fresh, recoveryRoster: pubs, recoveryThreshold: threshold, rotationSigs });
  }

  test("CONTROL: a true three-at-two set reveals and rotates", async () => {
    const { enrolment, pubs } = await enrolledOver(contacts(3), 2);
    const r = await reveal(enrolment, pubs, 2, [seed(1), seed(2)]);
    expect(r.ok, r.ok ? "" : r.reason).toBe(true);
  });

  test("★ RED: fields say three-at-two over a 1-of-2 digest; the rotation revealing that set refuses ★", async () => {
    const { enrolment, pubs } = await enrolledOver(contacts(2), 1);
    const r = await reveal(enrolment, pubs, 1, [seed(1)]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("three distinct keys at a threshold of two");
  });

  test("★ RED (train Sol probe): a direct enrolment of [self, A, B] then a rotation signed by self + A refuses at the reveal ★", async () => {
    const { enrolment, pubs } = await enrolledOver([SELF, seed(1), seed(2)], 2);
    const r = await reveal(enrolment, pubs, 2, [SELF, seed(1)]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("self-recovery key");
  });

  test("CONTROL: three outside keys still rotate when the self key stands beside the set, not in it", async () => {
    const { enrolment, pubs } = await enrolledOver([seed(1), seed(2), seed(3)], 2);
    const r = await reveal(enrolment, pubs, 2, [seed(1), seed(3)]);
    expect(r.ok, r.ok ? "" : r.reason).toBe(true);
  });

  test("★ RED: a 2-of-2 reveal refuses though its digest matches ★", async () => {
    const { enrolment, pubs } = await enrolledOver(contacts(2), 2);
    const r = await reveal(enrolment, pubs, 2, [seed(1), seed(2)]);
    expect(r.ok).toBe(false);
  });

  test("★ RED: a 3-of-3 reveal refuses though its digest matches ★", async () => {
    const { enrolment, pubs } = await enrolledOver(contacts(3), 3);
    const r = await reveal(enrolment, pubs, 3, [seed(1), seed(2), seed(3)]);
    expect(r.ok).toBe(false);
  });
});

describe("P2 — the law describes the standing set: every rotation on a log that holds an enrolment reveals three distinct keys at two", () => {
  async function throughFirstRotation(graftKeys: Uint8Array[], graftThreshold: number) {
    const inception = await face();
    const first = contacts(3);
    const pubs = await Promise.all(first.map(pubOf));
    const en = await mintRecoveryContactEnrolment({ head: inception, recoveryContactSetHash: recoverySetCommitment(inception.prefix, pubs, 2), sign: signerOf(seed(11)), recoverySigner: await card() });
    if (!en.ok) throw new Error(en.reason);
    const nextPubs = await Promise.all(graftKeys.map(pubOf));
    const fresh1 = `0x${await pubOf(seed(22))}`;
    const bytes1 = personaRotationSigningBytes(en.event, fresh1, recoverySetCommitment(inception.prefix, nextPubs, graftThreshold));
    const r1 = await mintPersonaRotation({
      head: en.event, freshOpKeyDid: fresh1, recoveryRoster: pubs, recoveryThreshold: 2,
      rotationSigs: await Promise.all([seed(1), seed(2)].map(async (s) => ({ signer: await pubOf(s), sig: await signerOf(s)(bytes1) }))),
      nextRecoverySetHash: recoverySetCommitment(inception.prefix, nextPubs, graftThreshold),
    });
    if (!r1.ok) throw new Error(r1.reason);
    return { head: r1.event, nextPubs };
  }
  async function second(head: PersonaKelEvent, pubs: string[], threshold: number, signers: Uint8Array[]) {
    const fresh = `0x${await pubOf(seed(33))}`;
    const bytes = personaRotationSigningBytes(head, fresh);
    return mintPersonaRotation({
      head, freshOpKeyDid: fresh, recoveryRoster: pubs, recoveryThreshold: threshold,
      rotationSigs: await Promise.all(signers.map(async (s) => ({ signer: await pubOf(s), sig: await signerOf(s)(bytes) }))),
    });
  }

  test("CONTROL: three-at-two through two rotations rotates", async () => {
    const { head, nextPubs } = await throughFirstRotation([seed(4), seed(5 + 1), seed(7)], 2);
    const r = await second(head, nextPubs, 2, [seed(4), seed(7)]);
    expect(r.ok, r.ok ? "" : r.reason).toBe(true);
  });

  test("★ RED: a lawful first rotation grafts a 1-of-2 next set; the second rotation revealing it refuses ★", async () => {
    const { head, nextPubs } = await throughFirstRotation([seed(4), seed(6)], 1);
    const r = await second(head, nextPubs, 1, [seed(4)]);
    expect(r.ok).toBe(false);
  });
});

