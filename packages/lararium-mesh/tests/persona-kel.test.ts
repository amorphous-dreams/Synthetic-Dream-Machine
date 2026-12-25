/**
 * persona-kel.test — the Reading-B continuity anchor: a stable identifier PREFIX the operational key
 * rotates BENEATH, and a threshold-attest rotation that reconstructs NOTHING.
 *
 * Proven:
 *   · inception → rotate → verify round-trips; the prefix stays FIXED, the LATEST head carries the op-key,
 *   · a broken hash-link / tampered event REFUSES (structural verify fails closed),
 *   · THRESHOLD-ATTEST: k distinct recovery contact sigs ACCEPT a rotation; k-1 REFUSE; a non-roster signer and a
 *     duplicated signer never pad the quorum; a revealed roster off the pre-commit REFUSES,
 *   · NOTHING RECONSTRUCTS — the rotation seats a fresh op-key from recovery contact SIGNATURES over public keys
 *     alone; no seed, share, or reconstruct is ever assembled,
 *   · THE GATE-WALK: an edge signed by the CURRENT head verifies; a rotated (fresh) op-key still verifies
 *     under a re-issued edge; an edge signed by the SUPERSEDED op-key rejects (kapae-shadowed).
 */
import { describe, test, expect } from "vitest";
import * as ed from "@noble/ed25519";
import { hex, hexToBytes } from "../src/crypto.js";
import { buildDeviceDelegation } from "../src/device-delegation.js";
import {
  personaRotationSigningBytes,
  personaPrefixOf, verifyPersonaKel, verifyPersonaKelFull, verifyRotationQuorum,
  headOpKey, verifyEdgeAgainstPersonaKel, personaEventBytes, enrolmentDigestOf,
  type PersonaKelEvent,
} from "../src/persona-kel.js";
import { provisionThresholdRecoveryAtFounding, attestAndRotate } from "../src/recovery-keel-core.js";
import { recoveryContactRegistrationCard } from "../src/recovery-registration.js";

// Fixed seeds → deterministic run. Op-key seeds (A = founding, B = post-rotation) + three recovery contact
// recovery seeds + one stranger who holds no recovery authority.
const SEEDS = {
  opA:      new Uint8Array(32).fill(11),
  opB:      new Uint8Array(32).fill(22),
  vesselX:  new Uint8Array(32).fill(33),
  vesselY:  new Uint8Array(32).fill(44),
  g1:       new Uint8Array(32).fill(1),
  g2:       new Uint8Array(32).fill(2),
  g3:       new Uint8Array(32).fill(3),
  stranger: new Uint8Array(32).fill(9),
};
const pubOf    = (s: Uint8Array) => ed.getPublicKeyAsync(s).then(hex);
const didOf    = async (s: Uint8Array) => `0x${await pubOf(s)}`;
const signerOf = (s: Uint8Array) => async (bytes: Uint8Array) => hex(await ed.signAsync(bytes, s));
const recoveryContactSigner = async (s: Uint8Array) => ({ signer: await pubOf(s), sign: signerOf(s) });

async function foundedInception(threshold = 2) {
  const foundingOpKeyDid = await didOf(SEEDS.opA);
  const recoveryContactKeys = await Promise.all([pubOf(SEEDS.g1), pubOf(SEEDS.g2), pubOf(SEEDS.g3)]);
  const slots = ["mine", "contact-a", "contact-b"] as const;
  const recoveryContacts = recoveryContactKeys.map((k, i) => recoveryContactRegistrationCard(slots[i]!, k, null));
  const prov = provisionThresholdRecoveryAtFounding({ foundingOpKeyDid, recoveryContacts, recoveryThreshold: threshold });
  return { foundingOpKeyDid, recoveryContactKeys, ...prov };
}

describe("persona-kel — inception + structural verify", () => {
  test("inception binds the prefix to (op-key + recovery-set digest); verifyPersonaKel accepts", async () => {
    const { inception, foundingOpKeyDid, recoverySetHash } = await foundedInception();
    expect(inception.seq).toBe(0);
    expect(inception.prevEventCid).toBeNull();
    expect(inception.prefix).toBe(personaPrefixOf(foundingOpKeyDid, recoverySetHash));
    expect(inception.recoveryRoster).toEqual([]);           // inception reveals no roster — only the digest
    expect(verifyPersonaKel([inception])).toBe(true);
    expect(await headOpKey([inception])).toBe(foundingOpKeyDid);
  });

  test("a tampered inception cid or swapped recovery-set REFUSES (fail-closed)", async () => {
    const { inception } = await foundedInception();
    expect(verifyPersonaKel([{ ...inception, eventCid: "pkel0-forged" }])).toBe(false);
    // A different recovery digest no longer derives the pinned prefix → structural verify fails.
    expect(verifyPersonaKel([{ ...inception, recoverySetHash: "beef".repeat(16) }])).toBe(false);
  });
});

describe("persona-kel — threshold-attest rotation (Fork B, NOTHING reconstructs)", () => {
  test("k distinct recovery contact sigs seat a FRESH op-key; the prefix stays fixed, the head advances", async () => {
    const { inception, recoveryContactKeys, recoveryThreshold } = await foundedInception();
    const freshOpKeyDid = await didOf(SEEDS.opB);
    const recoveryContactSigners = await Promise.all([recoveryContactSigner(SEEDS.g1), recoveryContactSigner(SEEDS.g2)]);

    const res = await attestAndRotate({ head: inception, freshOpKeyDid, recoveryContactKeys, recoveryThreshold, recoveryContactSigners });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const rotation = res.event;

    expect(rotation.seq).toBe(1);
    expect(rotation.prefix).toBe(inception.prefix);                 // the identifier survives the rotation
    expect(rotation.opKeyDid).toBe(freshOpKeyDid);                  // a FRESH op-key seats
    expect(rotation.opKeyDid).not.toBe(inception.opKeyDid);         // the old key turned over
    expect(rotation.prevEventCid).toBe(inception.eventCid);         // hash-linked

    const chain: PersonaKelEvent[] = [inception, rotation];
    expect(verifyPersonaKel(chain)).toBe(true);
    expect((await verifyPersonaKelFull(chain)).ok).toBe(true);
    expect(await headOpKey(chain, { verifyQuorums: true })).toBe(freshOpKeyDid);   // LATEST head wins
  });

  test("NOTHING reconstructs — the rotation carries only PUBLIC keys + signatures, never a secret", async () => {
    const { inception, recoveryContactKeys, recoveryThreshold } = await foundedInception();
    const freshOpKeyDid = await didOf(SEEDS.opB);
    const recoveryContactSigners = await Promise.all([recoveryContactSigner(SEEDS.g1), recoveryContactSigner(SEEDS.g3)]);
    const res = await attestAndRotate({ head: inception, freshOpKeyDid, recoveryContactKeys, recoveryThreshold, recoveryContactSigners });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    // The event's whole recovery surface is PUBLIC: the revealed pubkey roster + detached signatures. No
    // field carries share/seed material, and every signer value is a known recovery contact PUBLIC key.
    for (const s of res.event.rotationSigs) expect(recoveryContactKeys).toContain(s.signer);
    expect(res.event.recoveryRoster).toEqual(recoveryContactKeys);
    // The recovery contacts signed the SAME bytes the event binds — an independent recompute matches, proving the
    // attestation rode signatures alone (no reconstruction shore exists to assemble a secret).
    const bytes = personaRotationSigningBytes(inception, freshOpKeyDid);
    for (const s of res.event.rotationSigs) {
      expect(await ed.verifyAsync(hexToBytes(s.sig), bytes, hexToBytes(s.signer))).toBe(true);
    }
    expect(bytes).toEqual(personaEventBytes({
      seq: 1, prefix: inception.prefix, opKeyDid: freshOpKeyDid,
      recoverySetHash: inception.recoverySetHash, nextRecoverySetHash: inception.nextRecoverySetHash,
      provisional: false, vetoOfCid: null,
      prevEventCid: inception.eventCid,
      enrolmentDigest: enrolmentDigestOf([]),
    }));
  });

  test("k-1 signatures REFUSE (below threshold, fail-closed)", async () => {
    const { inception, recoveryContactKeys, recoveryThreshold } = await foundedInception(2);
    const freshOpKeyDid = await didOf(SEEDS.opB);
    const recoveryContactSigners = await Promise.all([recoveryContactSigner(SEEDS.g1)]);   // only 1 of a 2-of-3
    const res = await attestAndRotate({ head: inception, freshOpKeyDid, recoveryContactKeys, recoveryThreshold, recoveryContactSigners });
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.reason).toMatch(/below-threshold|quorum/i);
  });

  test("a non-roster signer never pads the quorum; a duplicated signer counts once", async () => {
    const { inception, recoveryContactKeys, recoveryThreshold } = await foundedInception(2);
    const freshOpKeyDid = await didOf(SEEDS.opB);

    // g1 (real) + stranger (not in the pre-committed set): only ONE valid distinct roster signer → REFUSE.
    const withStranger = await Promise.all([recoveryContactSigner(SEEDS.g1), recoveryContactSigner(SEEDS.stranger)]);
    const r1 = await attestAndRotate({ head: inception, freshOpKeyDid, recoveryContactKeys, recoveryThreshold, recoveryContactSigners: withStranger });
    expect(r1.ok).toBe(false);

    // g1 signing TWICE — a duplicate counts once, so still below a 2 threshold → REFUSE.
    const g1 = await recoveryContactSigner(SEEDS.g1);
    const r2 = await attestAndRotate({ head: inception, freshOpKeyDid, recoveryContactKeys, recoveryThreshold, recoveryContactSigners: [g1, g1] });
    expect(r2.ok).toBe(false);
  });

  test("a revealed roster that misses the pre-commit REFUSES (reveal mismatch)", async () => {
    const { inception, recoveryThreshold } = await foundedInception(2);
    const freshOpKeyDid = await didOf(SEEDS.opB);
    // Swap g3 for the stranger — the revealed roster's digest no longer matches recoverySetHash.
    const forgedRoster = await Promise.all([pubOf(SEEDS.g1), pubOf(SEEDS.g2), pubOf(SEEDS.stranger)]);
    const recoveryContactSigners = await Promise.all([recoveryContactSigner(SEEDS.g1), recoveryContactSigner(SEEDS.g2)]);
    const res = await attestAndRotate({ head: inception, freshOpKeyDid, recoveryContactKeys: forgedRoster, recoveryThreshold, recoveryContactSigners });
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.reason).toMatch(/reveal mismatch|does not match/i);
  });

  test("verifyRotationQuorum rejects a signature over the WRONG bytes (tamper-evident)", async () => {
    const { inception, recoveryContactKeys, recoveryThreshold } = await foundedInception(2);
    const freshOpKeyDid = await didOf(SEEDS.opB);
    const recoveryContactSigners = await Promise.all([recoveryContactSigner(SEEDS.g1), recoveryContactSigner(SEEDS.g2)]);
    const res = await attestAndRotate({ head: inception, freshOpKeyDid, recoveryContactKeys, recoveryThreshold, recoveryContactSigners });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    // Re-verify the SAME sigs against a DIFFERENT seated op-key (opA) — the core bytes change → quorum fails.
    const wrongCore = {
      seq: res.event.seq, prefix: res.event.prefix, opKeyDid: inception.opKeyDid,
      recoverySetHash: res.event.recoverySetHash, nextRecoverySetHash: res.event.nextRecoverySetHash,
      prevEventCid: res.event.prevEventCid, provisional: res.event.provisional, vetoOfCid: res.event.vetoOfCid,
      enrolmentDigest: res.event.enrolmentDigest,
    };
    // CONTROL: the same core under the key the quorum signed for verifies.
    expect((await verifyRotationQuorum({ ...wrongCore, opKeyDid: res.event.opKeyDid }, recoveryContactKeys, recoveryThreshold, res.event.rotationSigs)).ok).toBe(true);
    const q = await verifyRotationQuorum(wrongCore, recoveryContactKeys, recoveryThreshold, res.event.rotationSigs);
    expect(q.ok).toBe(false);
  });
});

describe("persona-kel — structural break across a rotation", () => {
  test("a broken hash-link REFUSES", async () => {
    const { inception, recoveryContactKeys, recoveryThreshold } = await foundedInception();
    const freshOpKeyDid = await didOf(SEEDS.opB);
    const recoveryContactSigners = await Promise.all([recoveryContactSigner(SEEDS.g1), recoveryContactSigner(SEEDS.g2)]);
    const res = await attestAndRotate({ head: inception, freshOpKeyDid, recoveryContactKeys, recoveryThreshold, recoveryContactSigners });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const broken = { ...res.event, prevEventCid: "pkel0-wrong" };
    expect(verifyPersonaKel([inception, broken])).toBe(false);
    expect(await headOpKey([inception, broken])).toBeNull();
  });
});

describe("persona-kel — the gate-walk (pin-move mechanism, pure)", () => {
  test("an edge under the CURRENT head verifies; a rotated key still verifies; a SUPERSEDED key rejects", async () => {
    const { inception, recoveryContactKeys, recoveryThreshold, foundingOpKeyDid } = await foundedInception();

    // Founding edge: opA delegates to vesselX. It chains to the inception head (opA).
    const foundingEdge = await buildDeviceDelegation({
      personaRootSeed: SEEDS.opA, atomSeed: SEEDS.vesselX,
      hearthTrueName: "", boundEpoch: 0,
    });
    expect(foundingEdge.personaRootDid).toBe(foundingOpKeyDid);
    const g1 = await verifyEdgeAgainstPersonaKel(foundingEdge, [inception]);
    expect(g1.ok).toBe(true);
    expect(g1.headOpKey).toBe(foundingOpKeyDid);

    // Rotate the op-key to opB via a recovery contact quorum.
    const freshOpKeyDid = await didOf(SEEDS.opB);
    const recoveryContactSigners = await Promise.all([recoveryContactSigner(SEEDS.g1), recoveryContactSigner(SEEDS.g2)]);
    const rot = await attestAndRotate({ head: inception, freshOpKeyDid, recoveryContactKeys, recoveryThreshold, recoveryContactSigners });
    expect(rot.ok).toBe(true);
    if (!rot.ok) return;
    const chain = [inception, rot.event];

    // The recovering vessel re-issues its device edge under the FRESH op-key opB → still verifies.
    const rotatedEdge = await buildDeviceDelegation({
      personaRootSeed: SEEDS.opB, atomSeed: SEEDS.vesselY,
      hearthTrueName: "", boundEpoch: 0,
    });
    const g2v = await verifyEdgeAgainstPersonaKel(rotatedEdge, chain);
    expect(g2v.ok).toBe(true);
    expect(g2v.headOpKey).toBe(freshOpKeyDid);

    // The OLD founding edge (signed by the SUPERSEDED opA) no longer chains to the head → REJECT.
    const stale = await verifyEdgeAgainstPersonaKel(foundingEdge, chain);
    expect(stale.ok).toBe(false);
    expect(stale.headOpKey).toBe(freshOpKeyDid);
  });
});

describe("persona-kel — the gate-walk survives a malformed board", () => {
  test("RED: a junk event planted on the board leaves the valid edge admitted, and names the tail it set aside", async () => {
    const { inception, recoveryContactKeys, recoveryThreshold } = await foundedInception();
    const foundingEdge = await buildDeviceDelegation({
      personaRootSeed: SEEDS.opA, atomSeed: SEEDS.vesselX, hearthTrueName: "", boundEpoch: 0,
    });
    // A board writer plants a "rotation" to a key of its own: its cid recomputes, and no recovery contact signed it.
    const core = {
      seq: 1, prefix: inception.prefix, opKeyDid: await didOf(SEEDS.stranger), recoverySetHash: inception.recoverySetHash,
      nextRecoverySetHash: inception.nextRecoverySetHash, prevEventCid: inception.eventCid, provisional: false, vetoOfCid: null,
      enrolmentDigest: enrolmentDigestOf([]),
    };
    const { personaEventCidOf } = await import("../src/persona-kel.js");
    const junk: PersonaKelEvent = { ...core, eventCid: personaEventCidOf(core), recoveryRoster: [], recoveryThreshold: 0, rotationSigs: [] };
    expect(verifyPersonaKel([inception, junk])).toBe(true);                 // structurally a rotation
    expect((await verifyPersonaKelFull([inception, junk])).ok).toBe(false);  // no quorum attests it
    const planted = await verifyEdgeAgainstPersonaKel(foundingEdge, [inception, junk]);
    expect(planted).toMatchObject({ ok: true, headOpKey: await didOf(SEEDS.opA), unreadable: expect.stringMatching(/do not verify and move nothing.*lineage stands at seq 0/) });
    // A torn tail past a lawful rotation stands the gate under that rotation's head.
    const recoveryContactSigners = await Promise.all([recoveryContactSigner(SEEDS.g1), recoveryContactSigner(SEEDS.g2)]);
    const rot = await attestAndRotate({ head: inception, freshOpKeyDid: await didOf(SEEDS.opB), recoveryContactKeys, recoveryThreshold, recoveryContactSigners });
    if (!rot.ok) throw new Error(rot.reason);
    const torn = { ...rot.event, seq: 2, prevEventCid: rot.event.eventCid, eventCid: "pkel2-junk" };
    const rotatedEdge = await buildDeviceDelegation({
      personaRootSeed: SEEDS.opB, atomSeed: SEEDS.vesselY, hearthTrueName: "", boundEpoch: 0,
    });
    expect(await verifyEdgeAgainstPersonaKel(rotatedEdge, [inception, rot.event, torn])).toMatchObject({ ok: true, headOpKey: await didOf(SEEDS.opB) });
    // CONTROL: a truly revoking event — the lawful rotation — still refuses the edge it rolled past, junk or no junk.
    expect((await verifyEdgeAgainstPersonaKel(foundingEdge, [inception, rot.event])).ok).toBe(false);
    expect((await verifyEdgeAgainstPersonaKel(foundingEdge, [inception, rot.event, torn])).ok).toBe(false);
    // CONTROL: a chain whose inception itself does not verify still denies.
    expect((await verifyEdgeAgainstPersonaKel(foundingEdge, [{ ...inception, eventCid: "pkel0-forged" }])).ok).toBe(false);
  });
});

describe("persona-kel — the gate-walk LICENSES OFF THE LEASE EPOCH, never a clock", () => {
  // Device-delegation admission fences on the PersonaGroup's clockless lease epoch (`boundEpoch` vs.
  // `expectedEpoch`). `verifyEdgeAgainstPersonaKel` FORWARDS `opts.expectedEpoch` into the inner
  // `verifyDeviceDelegation` call, so every KEL-wrapped door reaches the epoch fence.
  test("★ RED-FIRST — a device bound BELOW the current lease epoch is DENIED; AT/ABOVE it, ADMITTED ★", async () => {
    const { inception, foundingOpKeyDid } = await foundedInception();

    // A device edge minted at epoch 1 — a PersonaGroup that has since rolled its lease to epoch 3
    // (a retirement / rekey) must deny this device at the door.
    const staleLeaseEdge = await buildDeviceDelegation({
      personaRootSeed: SEEDS.opA, atomSeed: SEEDS.vesselX,
      hearthTrueName: "", boundEpoch: 1,
    });
    const denied = await verifyEdgeAgainstPersonaKel(staleLeaseEdge, [inception], { expectedEpoch: 3 });
    expect(denied.ok).toBe(false);
    expect(denied.reason).toMatch(/lease stale/i);

    // The SAME device, re-minted at the current epoch (3), admits.
    const currentLeaseEdge = await buildDeviceDelegation({
      personaRootSeed: SEEDS.opA, atomSeed: SEEDS.vesselX,
      hearthTrueName: "", boundEpoch: 3,
    });
    const admitted = await verifyEdgeAgainstPersonaKel(currentLeaseEdge, [inception], { expectedEpoch: 3 });
    expect(admitted.ok).toBe(true);
    expect(admitted.headOpKey).toBe(foundingOpKeyDid);
  });

  test("CONTROL — the KEL-head rotation refusal still fires even with an epoch fence in play", async () => {
    const { inception, recoveryContactKeys, recoveryThreshold } = await foundedInception();

    const foundingEdge = await buildDeviceDelegation({
      personaRootSeed: SEEDS.opA, atomSeed: SEEDS.vesselX,
      hearthTrueName: "", boundEpoch: 0,
    });
    const freshOpKeyDid = await didOf(SEEDS.opB);
    const recoveryContactSigners = await Promise.all([recoveryContactSigner(SEEDS.g1), recoveryContactSigner(SEEDS.g2)]);
    const rot = await attestAndRotate({ head: inception, freshOpKeyDid, recoveryContactKeys, recoveryThreshold, recoveryContactSigners });
    expect(rot.ok).toBe(true);
    if (!rot.ok) return;
    const chain = [inception, rot.event];

    // A superseded op-key still refuses under the head — EVEN when the epoch itself would have passed
    // (expectedEpoch: 0, well below the edge's own boundEpoch). The KEL walk and the epoch fence are
    // independent gates; either can deny alone.
    const stale = await verifyEdgeAgainstPersonaKel(foundingEdge, chain, { expectedEpoch: 0 });
    expect(stale.ok).toBe(false);
  });

  test("omitting expectedEpoch skips the lease fence entirely — signature and KEL head alone", async () => {
    const { inception } = await foundedInception();
    // boundEpoch 0 would fail ANY expectedEpoch > 0, but with no expectedEpoch supplied the fence never runs.
    const edge = await buildDeviceDelegation({
      personaRootSeed: SEEDS.opA, atomSeed: SEEDS.vesselX,
      hearthTrueName: "", boundEpoch: 0,
    });
    const v = await verifyEdgeAgainstPersonaKel(edge, [inception]);
    expect(v.ok).toBe(true);
  });
});
