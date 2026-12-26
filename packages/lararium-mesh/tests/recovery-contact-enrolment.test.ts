/**
 * recovery-contact-enrolment — a face founded one-of-one takes its recovery contacts by its OWN two keys, under its own prefix.
 *
 * The ruling ("Recovery contact enrolment's shape", lar:///ha.ka.ba/lares/docs/stable-founding-road#/rulings): each face
 * founds one-of-one with no recovery contacts; its log's verifier knows a TYPED first-enrolment event from the start; the
 * face's own CURRENT key signs it, and so does the recovery key its inception committed; it commits the recovery contact set and threshold; the prefix stays as it stands; every
 * later change to the set takes the recovery contacts' authority.
 *
 * Proven:
 *   · the current op-key enrols a set over a one-of-one head; prefix, op-key and every device edge stand,
 *   · the root alone refuses, at the writer and at every reader, and so does another key's signature beside it,
 *   · after a self-rotation the CURRENT key enrols and the retired key cannot,
 *   · a second enrolment refuses, at the mint and at the reader; the recovery contacts' quorum then rotates and the self set
 *     refuses,
 *   · a stranger's, a tampered, an untyped or a padded enrolment moves nothing; a veto never names one,
 *   · the board carries the type and both signatures through,
 *   · no prefix incepts unarmed, at the mint or at the reader,
 *   · the verb's refusals: possession unproven, a repeated key, an unmeetable threshold, a key serving another face.
 */
import { describe, test, expect } from "vitest";
import * as ed from "@noble/ed25519";
import { hex } from "../src/crypto.js";
import { sealKeySetHash } from "../src/wax-stamp.js";
import { buildDeviceDelegation } from "../src/device-delegation.js";
import {
  mintPersonaInception, mintPersonaRotation, recoverySetCommitment, mintRecoveryContactEnrolment, mintVeto, personaRotationSigningBytes,
  personaEnrolmentSigningBytes, personaEventBytes, personaEventCidOf, personaPrefixOf, sealedEnrolmentBytes,
  verifyPersonaKel, verifyPersonaKelFull,
  foldPersonaContests, headOpKey, verifyEdgeAgainstPersonaKel, enrolmentDigestOf, RECOVERY_CONTACT_ENROLMENT_KIND, RECOVERY_KEY_DID_NOT_SIGN,
  type PersonaKelEvent,
} from "../src/persona-kel.js";
import { writePersonaKelEvent, personaKelEventsFromBoard } from "../src/persona-kel-board.js";
import {
  attestAndRotate, enrolRecoveryContacts, recoveryContactCompartmentCheck, recoveryContactPossessionBytes,
  type RecoveryContactEnrolmentOffer,
} from "../src/recovery-keel-core.js";
import { recoveryContactRegistrationCard } from "../src/recovery-registration.js";
import type { LarDoc } from "../src/base-doc.js";

const SEEDS = {
  opA:      new Uint8Array(32).fill(11),
  opB:      new Uint8Array(32).fill(22),
  self:     new Uint8Array(32).fill(5),
  vessel:   new Uint8Array(32).fill(33),
  g1:       new Uint8Array(32).fill(1),
  g2:       new Uint8Array(32).fill(2),
  g3:       new Uint8Array(32).fill(3),
  g4:       new Uint8Array(32).fill(4),
  stranger: new Uint8Array(32).fill(9),
};
const pubOf    = (s: Uint8Array): Promise<string> => ed.getPublicKeyAsync(s).then(hex);
const didOf    = async (s: Uint8Array): Promise<string> => `0x${await pubOf(s)}`;
const signerOf = (s: Uint8Array) => async (bytes: Uint8Array): Promise<string> => hex(await ed.signAsync(bytes, s));

/** A face founded one-of-one: its genesis set names its own self-recovery key alone, at threshold one. */
async function oneOfOne(): Promise<{ inception: PersonaKelEvent; selfPub: string }> {
  const selfPub = await pubOf(SEEDS.self);
  return { inception: mintPersonaInception(await didOf(SEEDS.opA), sealKeySetHash([selfPub], 1)), selfPub };
}

async function friends(threshold = 2): Promise<{ keys: string[]; hash: string }> {
  const keys = await Promise.all([pubOf(SEEDS.g1), pubOf(SEEDS.g2), pubOf(SEEDS.g3)]);
  return { keys, hash: recoverySetCommitment((await oneOfOne()).inception.prefix, keys, threshold) };
}

/** The recovery key on the face's card, as it signs beside the op-key; another key stands in for a forger. */
const cardSigner = async (seed: Uint8Array = SEEDS.self) => ({ signer: await pubOf(seed), sign: signerOf(seed) });

async function enrolled(head: PersonaKelEvent, seed: Uint8Array = SEEDS.opA): Promise<PersonaKelEvent> {
  const { hash } = await friends();
  const r = await mintRecoveryContactEnrolment({ head, recoveryContactSetHash: hash, sign: signerOf(seed), recoverySigner: await cardSigner() });
  if (!r.ok) throw new Error(r.reason);
  return r.event;
}

/** Re-address an event after a field changed, so a probe reaches the authority check past the cid check. */
function readdressed(e: PersonaKelEvent): PersonaKelEvent {
  return { ...e, eventCid: personaEventCidOf(e) };
}

/** Re-address AND re-sign under `seed`, so a probe passes the cid and the signature and meets the shape rule alone. */
async function resigned(e: PersonaKelEvent, seed: Uint8Array = SEEDS.opA): Promise<PersonaKelEvent> {
  const r = readdressed(e);
  const bytes = personaEventBytes(r);
  return { ...r, enrolSig: await signerOf(seed)(bytes), rotationSigs: [{ signer: await pubOf(SEEDS.self), sig: await signerOf(SEEDS.self)(bytes) }] };
}

describe("the typed first enrolment", () => {
  test("★ the face's own current key enrols a recovery contact set; the prefix, the op-key and the device edge stand ★", async () => {
    const { inception } = await oneOfOne();
    const { hash } = await friends();
    const edge = await buildDeviceDelegation({
      personaRootSeed: SEEDS.opA, atomSeed: SEEDS.vessel, hearthTrueName: "", boundEpoch: 0,
    });
    const r = await mintRecoveryContactEnrolment({ head: inception, recoveryContactSetHash: hash, sign: signerOf(SEEDS.opA), recoverySigner: await cardSigner() });
    expect(r.ok, r.ok ? "" : r.reason).toBe(true);
    if (!r.ok) return;
    expect(r.event.kind).toBe(RECOVERY_CONTACT_ENROLMENT_KIND);
    expect(r.event.prefix).toBe(inception.prefix);
    expect(r.event.opKeyDid).toBe(inception.opKeyDid);
    expect(r.event.recoverySetHash).toBe(inception.recoverySetHash);
    expect(r.event.nextRecoverySetHash).toBe(hash);
    const chain = [inception, r.event];
    expect(verifyPersonaKel(chain)).toBe(true);
    expect((await verifyPersonaKelFull(chain)).ok).toBe(true);
    expect(foldPersonaContests(chain).kel.map((e) => e.eventCid)).toEqual(chain.map((e) => e.eventCid));
    expect(await headOpKey(chain)).toBe(inception.opKeyDid);
    expect((await verifyEdgeAgainstPersonaKel(edge, chain)).ok).toBe(true);
  });

  test("★ the root alone refuses, the root with the card's recovery key lands, another key's signature refuses ★", async () => {
    const { inception, selfPub } = await oneOfOne();
    const { hash } = await friends();
    const honest = await enrolled(inception);
    expect(honest).toMatchObject({ recoveryRoster: [selfPub], recoveryThreshold: 1, rotationSigs: [{ signer: selfPub }] });
    expect((await verifyPersonaKelFull([inception, honest])).ok).toBe(true);

    // THE WRITER refuses by the code of its own: the root signing twice, a stranger, and a stranger naming the card's key.
    for (const recoverySigner of [
      await cardSigner(SEEDS.opA), await cardSigner(SEEDS.stranger), { signer: selfPub, sign: signerOf(SEEDS.stranger) },
    ]) {
      const r = await mintRecoveryContactEnrolment({ head: inception, recoveryContactSetHash: hash, sign: signerOf(SEEDS.opA), recoverySigner });
      expect(r.ok ? "LANDED" : r.reason.split(":")[0]).toBe(RECOVERY_KEY_DID_NOT_SIGN);
    }
    // EVERY READER refuses the same acts forged past the writer: the root alone, no signature under the revealed key,
    // another key's reveal, and a signature lifted off another event.
    const stranger = await pubOf(SEEDS.stranger);
    const forgeries: PersonaKelEvent[] = [
      { ...honest, recoveryRoster: [], recoveryThreshold: 0, rotationSigs: [] },
      { ...honest, rotationSigs: [] },
      { ...honest, recoveryRoster: [stranger], rotationSigs: [{ signer: stranger, sig: await signerOf(SEEDS.stranger)(personaEventBytes(honest)) }] },
      { ...honest, rotationSigs: [{ signer: selfPub, sig: await signerOf(SEEDS.self)(personaRotationSigningBytes(inception, await didOf(SEEDS.opB))) }] },
    ];
    for (const forged of forgeries) {
      expect((await verifyPersonaKelFull([inception, forged])).reason).toContain(RECOVERY_KEY_DID_NOT_SIGN);
      const fold = foldPersonaContests([inception, forged]);
      expect(fold.kel).toHaveLength(1);
      expect(fold.setAside[0]!.reason).toContain(RECOVERY_KEY_DID_NOT_SIGN);
      expect(await headOpKey([inception, forged])).toBeNull();
    }
  });

  test("the signed bytes name the kind, so an untyped copy of the same fields reads another event", async () => {
    const { inception } = await oneOfOne();
    const e = await enrolled(inception);
    const { kind: _kind, ...untyped } = e;
    expect(personaEventCidOf(untyped)).not.toBe(e.eventCid);
    expect(hex(personaEnrolmentSigningBytes(inception, e.nextRecoverySetHash))).toBe(hex(personaEventBytes(e)));
    expect(verifyPersonaKel([inception, { ...untyped, eventCid: e.eventCid }])).toBe(false);
  });

  test("★ after a self-rotation the CURRENT key enrols, and the retired key cannot ★", async () => {
    const { inception, selfPub } = await oneOfOne();
    const fresh = await didOf(SEEDS.opB);
    const sig = await signerOf(SEEDS.self)(personaRotationSigningBytes(inception, fresh));
    const rotated = await mintPersonaRotation({
      head: inception, freshOpKeyDid: fresh, recoveryRoster: [selfPub], recoveryThreshold: 1,
      rotationSigs: [{ signer: selfPub, sig }],
    });
    expect(rotated.ok).toBe(true);
    if (!rotated.ok) return;
    const { hash } = await friends();
    const byRetired = await mintRecoveryContactEnrolment({ head: rotated.event, recoveryContactSetHash: hash, sign: signerOf(SEEDS.opA), recoverySigner: await cardSigner() });
    expect(byRetired.ok).toBe(false);
    const byCurrent = await mintRecoveryContactEnrolment({ head: rotated.event, recoveryContactSetHash: hash, sign: signerOf(SEEDS.opB), recoverySigner: await cardSigner() });
    expect(byCurrent.ok, byCurrent.ok ? "" : byCurrent.reason).toBe(true);
    if (byCurrent.ok) expect((await verifyPersonaKelFull([inception, rotated.event, byCurrent.event])).ok).toBe(true);
  });

  test("★ a later change takes the recovery contacts: a second enrolment refuses; their quorum rotates; the self set refuses ★", async () => {
    const { inception, selfPub } = await oneOfOne();
    const first = await enrolled(inception);
    const g = await friends();
    const g4 = await pubOf(SEEDS.g4);
    const again = await mintRecoveryContactEnrolment({ head: first, recoveryContactSetHash: sealKeySetHash([g4], 1), sign: signerOf(SEEDS.opA), recoverySigner: await cardSigner() });
    expect(again.ok).toBe(false);
    // The reader refuses the same act forged past the mint.
    const forgedCore = { ...first, seq: first.seq + 1, prevEventCid: first.eventCid, nextRecoverySetHash: sealKeySetHash([g4], 1) };
    const forged = await resigned(forgedCore);
    expect((await verifyPersonaKelFull([inception, first, forged])).ok).toBe(false);
    expect(foldPersonaContests([inception, first, forged]).kel).toHaveLength(2);

    const quorum = await attestAndRotate({
      head: first, freshOpKeyDid: await didOf(SEEDS.opB), recoveryContactKeys: g.keys, recoveryThreshold: 2,
      recoveryContactSigners: [
        { signer: g.keys[0]!, sign: signerOf(SEEDS.g1) },
        { signer: g.keys[1]!, sign: signerOf(SEEDS.g2) },
      ],
    });
    expect(quorum.ok, quorum.ok ? "" : quorum.reason).toBe(true);
    const bySelf = await attestAndRotate({
      head: first, freshOpKeyDid: await didOf(SEEDS.opB), recoveryContactKeys: [selfPub], recoveryThreshold: 1,
      recoveryContactSigners: [{ signer: selfPub, sign: signerOf(SEEDS.self) }],
    });
    expect(bySelf.ok).toBe(false);
  });

  test("an enrolment over a set an inception already names for recovery contacts refuses: only a one-of-one face enrols", async () => {
    // A genesis that grafts no set reads one-of-one; a head whose rolling set moved off the genesis set reads enrolled.
    const { inception } = await oneOfOne();
    const g = await friends();
    const moved = readdressed({ ...inception, seq: 1, prevEventCid: inception.eventCid, nextRecoverySetHash: g.hash, rotationSigs: [] });
    const r = await mintRecoveryContactEnrolment({ head: moved, recoveryContactSetHash: sealKeySetHash([await pubOf(SEEDS.g4)], 1), sign: signerOf(SEEDS.opA), recoverySigner: await cardSigner() });
    expect(r.ok).toBe(false);
  });

  test("an enrolment that commits the genesis set again, or no digest at all, refuses", async () => {
    const { inception } = await oneOfOne();
    for (const recoveryContactSetHash of [inception.recoverySetHash, "", "zz"]) {
      const r = await mintRecoveryContactEnrolment({ head: inception, recoveryContactSetHash, sign: signerOf(SEEDS.opA), recoverySigner: await cardSigner() });
      expect(r.ok, recoveryContactSetHash).toBe(false);
    }
  });

  test("an enrolment over a provisional head refuses: a contested key signs no authority change", async () => {
    const { inception, selfPub } = await oneOfOne();
    const fresh = await didOf(SEEDS.opB);
    const sig = await signerOf(SEEDS.self)(personaRotationSigningBytes(inception, fresh, inception.nextRecoverySetHash, true));
    const provisional = await mintPersonaRotation({
      head: inception, freshOpKeyDid: fresh, recoveryRoster: [selfPub], recoveryThreshold: 1,
      rotationSigs: [{ signer: selfPub, sig }], provisional: true,
    });
    expect(provisional.ok).toBe(true);
    if (!provisional.ok) return;
    const { hash } = await friends();
    const r = await mintRecoveryContactEnrolment({ head: provisional.event, recoveryContactSetHash: hash, sign: signerOf(SEEDS.opB), recoverySigner: await cardSigner() });
    expect(r.ok).toBe(false);
    const core = { ...provisional.event, seq: 2, prevEventCid: provisional.event.eventCid, nextRecoverySetHash: hash,
      provisional: false, kind: RECOVERY_CONTACT_ENROLMENT_KIND, enrolCount: 3, enrolThreshold: 2 } as PersonaKelEvent;
    const forged = await resigned(core, SEEDS.opB);
    expect((await verifyPersonaKelFull([inception, provisional.event, forged])).ok).toBe(false);
  });
});

describe("what a board writer reaches", () => {
  test("★ a stranger's enrolment moves nothing: the fold sets it aside and the head stands ★", async () => {
    const { inception } = await oneOfOne();
    await expect(enrolled(inception, SEEDS.stranger)).rejects.toThrow();   // the mint checks the signature it took
    const honest = await enrolled(inception);
    const strangerSigned = { ...honest, enrolSig: await signerOf(SEEDS.stranger)(personaEventBytes(honest)) };
    const fold = foldPersonaContests([inception, strangerSigned]);
    expect(fold.kel).toHaveLength(1);
    expect(fold.setAside).toHaveLength(1);
    const unsigned = { ...honest, enrolSig: null };
    expect((await verifyPersonaKelFull([inception, unsigned])).ok).toBe(false);
  });

  test("a tampered graft, an unknown kind, or an enrolment that pads the roster, the quorum or the devices refuses", async () => {
    const { inception } = await oneOfOne();
    const e = await enrolled(inception);
    const g4 = sealKeySetHash([await pubOf(SEEDS.g4)], 1);
    const probes: PersonaKelEvent[] = [
      { ...e, nextRecoverySetHash: g4 },                                                        // cid breaks
      await resigned({ ...e, kind: "recovery-contact-revocation" as typeof RECOVERY_CONTACT_ENROLMENT_KIND }),    // a kind the reader knows not
      { ...e, recoveryRoster: [...e.recoveryRoster, await pubOf(SEEDS.g1)] },                      // a padded reveal
      { ...e, rotationSigs: [{ signer: await pubOf(SEEDS.g1), sig: "00".repeat(64) }] },
      // The face's own key signs an "enrolment" that also seats another op-key: a rotation no recovery contact attested.
      await resigned({ ...e, opKeyDid: await didOf(SEEDS.opB) }),
    ];
    for (const p of probes) expect((await verifyPersonaKelFull([inception, p])).ok).toBe(false);
    // A device box the face's own key sealed: an enrolment re-enrols no device, so the shape refuses it whole.
    const box = { kind: "sealed-enrolment" as const, e: "11".repeat(32), n: "22".repeat(12), c: "33".repeat(48) };
    const sealed = { ...box, sig: await signerOf(SEEDS.opA)(sealedEnrolmentBytes(e.prefix, e.opKeyDid, box)) };
    const padded = await resigned({ ...e, enrolments: [sealed], enrolmentDigest: enrolmentDigestOf([sealed]) });
    expect((await verifyPersonaKelFull([inception, padded])).ok).toBe(false);
  });

  test("an inception that names a kind refuses", async () => {
    const { inception } = await oneOfOne();
    expect(verifyPersonaKel([readdressed({ ...inception, kind: RECOVERY_CONTACT_ENROLMENT_KIND })])).toBe(false);
  });

  test("a veto never names an enrolment", async () => {
    const { inception } = await oneOfOne();
    const e = await enrolled(inception);
    const veto = await mintVeto({ contested: e, standing: inception, sign: signerOf(SEEDS.opA) });
    const fold = foldPersonaContests([inception, e, veto]);
    expect(fold.kel.map((x) => x.eventCid)).toEqual([inception.eventCid, e.eventCid]);
    expect(fold.fork).toBeNull();
  });

  test("★ the board carries the kind and both signatures through ★", async () => {
    const { inception } = await oneOfOne();
    const e = await enrolled(inception);
    const doc = { tiddlers: {} } as unknown as LarDoc;
    writePersonaKelEvent(doc, inception);
    writePersonaKelEvent(doc, e);
    const read = personaKelEventsFromBoard(doc).sort((a, b) => a.seq - b.seq);
    expect(read[1]!.kind).toBe(RECOVERY_CONTACT_ENROLMENT_KIND);
    expect(read[1]).toMatchObject({ enrolSig: e.enrolSig, recoveryRoster: e.recoveryRoster, recoveryThreshold: 1, rotationSigs: e.rotationSigs });
    expect((await verifyPersonaKelFull(read)).ok).toBe(true);
  });
});

describe("an event that names no kind keeps its bare-domain vectors", () => {
  // Content addresses re-minted under the bare persona-kel domain: an inception, a provisional
  // self-recovery rotation and the veto that kills it, from fixed seeds.
  test("★ an inception, a rotation and a veto address under the bare domain ★", async () => {
    const { inception, selfPub } = await oneOfOne();
    const fresh = await didOf(SEEDS.opB);
    const sig = await signerOf(SEEDS.self)(personaRotationSigningBytes(inception, fresh, inception.nextRecoverySetHash, true));
    const rot = await mintPersonaRotation({
      head: inception, freshOpKeyDid: fresh, recoveryRoster: [selfPub], recoveryThreshold: 1,
      rotationSigs: [{ signer: selfPub, sig }], provisional: true,
    });
    if (!rot.ok) throw new Error(rot.reason);
    const veto = await mintVeto({ contested: rot.event, standing: inception, sign: signerOf(SEEDS.opA) });
    expect(inception.eventCid).toBe("pkel0-a767cb8dcff285f01ea69d692b9980c817dffc91f2478489f554ebde5700fa98");
    expect(rot.event.eventCid).toBe("pkel1-3f0112bf3c5b925158582887de5cc0cc8070f2f6ffc9c4bebc654a2424d64914");
    expect(veto.eventCid).toBe("pkel1-b96798509312b9c66f4373f68566802da01b3354296342b5f7a786882dce79db");
  });
});

describe("no prefix incepts unarmed", () => {
  test("★ the mint and the reader refuse an inception that commits no recovery set ★", async () => {
    const op = await didOf(SEEDS.opA);
    expect(() => mintPersonaInception(op, "")).toThrow(/unarmed/);
    const { inception } = await oneOfOne();
    const unarmed = readdressed({ ...inception, recoverySetHash: "", nextRecoverySetHash: "", prefix: personaPrefixOf(op, "") });
    expect(verifyPersonaKel([unarmed])).toBe(false);
    expect(foldPersonaContests([unarmed]).kel).toHaveLength(0);
  });
});

describe("the enrolment verb", () => {
  async function offer(seed: Uint8Array, prefix: string, slot: "mine" | "contact-a" | "contact-b" = "contact-a"): Promise<RecoveryContactEnrolmentOffer> {
    const key = await pubOf(seed);
    return {
      registration:  recoveryContactRegistrationCard(slot, key, null),
      possessionSig: await signerOf(seed)(recoveryContactPossessionBytes(prefix, key)),
    };
  }

  test("★ CONTROL: a fresh key per face enrols, each recovery contact proving possession first ★", async () => {
    const { inception } = await oneOfOne();
    const offers = [await offer(SEEDS.g1, inception.prefix), await offer(SEEDS.g2, inception.prefix), await offer(SEEDS.g3, inception.prefix)];
    const r = await enrolRecoveryContacts({ recoverySigner: await cardSigner(),
      head: inception, recoveryContacts: offers, threshold: 2, sign: signerOf(SEEDS.opA),
      heldByOtherFaces: [{ handleIndex: 1, keys: [await pubOf(SEEDS.g4)] }],
    });
    expect(r.ok, r.ok ? "" : r.reason).toBe(true);
    if (!r.ok) return;
    expect(r.event.nextRecoverySetHash).toBe((await friends()).hash);
    expect(r.recoveryContactSetHash).toBe((await friends()).hash);
  });

  test("★ RED: one recovery contact key offered to two faces refuses recovery-contact-key-serves-another-face ★", async () => {
    const { inception } = await oneOfOne();
    const offers = [await offer(SEEDS.g1, inception.prefix), await offer(SEEDS.g2, inception.prefix), await offer(SEEDS.g3, inception.prefix)];
    const r = await enrolRecoveryContacts({ recoverySigner: await cardSigner(),
      head: inception, recoveryContacts: offers, threshold: 2, sign: signerOf(SEEDS.opA),
      heldByOtherFaces: [{ handleIndex: 3, keys: [await pubOf(SEEDS.g2)] }],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.refusal).toBe("recovery-contact-key-serves-another-face");
    expect(r.reason).toContain("3");
  });

  test("the compartment check names the face whose set already holds the key, and passes a disjoint set", async () => {
    const k1 = await pubOf(SEEDS.g1), k2 = await pubOf(SEEDS.g2);
    expect(recoveryContactCompartmentCheck({ offered: [k1], heldByOtherFaces: [{ handleIndex: 2, keys: [k2] }] }).ok).toBe(true);
    const v = recoveryContactCompartmentCheck({ offered: [k1.toUpperCase()], heldByOtherFaces: [{ handleIndex: 2, keys: [k1] }] });
    expect(v.ok).toBe(false);
    if (!v.ok) { expect(v.handleIndex).toBe(2); expect(v.key).toBe(k1); }
  });

  test("a possession proof over another face's prefix, or by another key, refuses possession-unproven", async () => {
    const { inception } = await oneOfOne();
    const other = mintPersonaInception(await didOf(SEEDS.opB), sealKeySetHash([await pubOf(SEEDS.self)], 1));
    const wrongFace = await offer(SEEDS.g1, other.prefix);
    const wrongKey = { ...(await offer(SEEDS.g2, inception.prefix)), possessionSig: (await offer(SEEDS.g3, inception.prefix)).possessionSig };
    for (const bad of [wrongFace, wrongKey]) {
      const r = await enrolRecoveryContacts({ recoverySigner: await cardSigner(),
        head: inception, recoveryContacts: [bad, await offer(SEEDS.g4, inception.prefix), await offer(SEEDS.g3, inception.prefix)], threshold: 2, sign: signerOf(SEEDS.opA), heldByOtherFaces: [],
      });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.refusal).toBe("possession-unproven");
    }
  });

  test("a repeated key refuses; the count and the threshold are the law's, held in the 2-of-3 file", async () => {
    const { inception } = await oneOfOne();
    const a = await offer(SEEDS.g1, inception.prefix);
    const b = await offer(SEEDS.g2, inception.prefix);
    const repeated = await enrolRecoveryContacts({ recoverySigner: await cardSigner(), head: inception, recoveryContacts: [a, a, b], threshold: 2, sign: signerOf(SEEDS.opA), heldByOtherFaces: [] });
    expect(repeated.ok).toBe(false);
    if (!repeated.ok) expect(repeated.refusal).toBe("recovery-contact-key-repeated");
  });

  test("the verb refuses face-holds-recovery-contacts over an enrolled face", async () => {
    const { inception } = await oneOfOne();
    const first = await enrolled(inception);
    const r = await enrolRecoveryContacts({ recoverySigner: await cardSigner(),
      head: first, recoveryContacts: [await offer(SEEDS.g4, inception.prefix), await offer(SEEDS.g1, inception.prefix), await offer(SEEDS.g2, inception.prefix)], threshold: 2, sign: signerOf(SEEDS.opA), heldByOtherFaces: [],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.refusal).toBe("face-holds-recovery-contacts");
  });
});
