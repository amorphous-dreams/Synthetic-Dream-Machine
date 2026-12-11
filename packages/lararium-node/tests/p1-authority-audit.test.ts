/**
 * P1 authority audit witness.
 *
 * This is deliberately a characterization test, not a policy implementation.  Each entry records the
 * inputs handed to one existing relation gate and the observable result.  The two `missing` entries are
 * red-first evidence for the open D-AE seam: an epoch or verifier clock is optional at today's API.
 * No relation is silently promoted to a universal epoch by this witness.
 */
import { describe, expect, test } from "vitest";
import * as ed25519 from "@noble/ed25519";
import { buildDeviceDelegation, verifyDeviceDelegation, type DeviceDelegationTiddler } from "@lararium/mesh/device-delegation";
import { DEFAULT_JOIN_POLICY, signCabalInvite } from "@lararium/mesh/cabal-invite";
import { signHandleCard, verifyHandleCard } from "@lararium/mesh/handle-card";
import { mintHandleInception } from "@lararium/mesh/handle-kel";
import { type AdmissionDials } from "@lararium/mesh/admission-price";
import { hex, hexToBytes } from "@lararium/mesh/crypto";
import { admitToRealm } from "../src/realm-admission.js";

type AuditEntry = {
  relation: string;
  inputs: Record<string, unknown>;
  outcome: Record<string, unknown>;
};

const auditEntries: AuditEntry[] = [];
const opSeed = new Uint8Array(32).fill(31);
const deviceSeed = new Uint8Array(32).fill(32);
const realm = "a".repeat(64);
const joiner = "b".repeat(64);
const dials: AdmissionDials = { epsilon: 0.15, beta: 0.9, rho: 1, supply: 1, alpha: 0.5 };

const pubOf = (seed: Uint8Array): Promise<string> => ed25519.getPublicKeyAsync(seed).then(hex);
const signWith = (seed: Uint8Array) => (bytes: Uint8Array): Promise<string> => ed25519.signAsync(bytes, seed).then(hex);

async function delegation(boundEpoch = 5): Promise<DeviceDelegationTiddler> {
  return buildDeviceDelegation({
    personaRootSeed: opSeed,
    atomSeed: deviceSeed,
    hearthTrueName: "",
    boundEpoch,
  });
}

describe("P1 authority relations — characterization witness", () => {
  test("records device/face delegation and exposes the missing expectedEpoch fallback", async () => {
    const edge = await delegation();
    const root = `0x${await pubOf(opSeed)}`;
    const withEpoch = await verifyDeviceDelegation(edge, root, { expectedEpoch: 5 });
    const staleWithEpoch = await verifyDeviceDelegation(edge, root, { expectedEpoch: 6 });
    // This is the open seam, recorded without selecting a policy: the same signed edge passes when
    // the caller omits the current resource frontier. A future D-AE choice may alter this contract.
    const omittedEpoch = await verifyDeviceDelegation(edge, root);
    auditEntries.push({
      relation: "device-face-delegation",
      inputs: { boundEpoch: edge.boundEpoch, expectedEpoch: 5, staleExpectedEpoch: 6, omittedExpectedEpoch: true },
      outcome: {
        withEpoch: withEpoch.ok,
        staleWithEpoch: staleWithEpoch.reason,
        omittedEpoch: omittedEpoch.ok,
        seam: "expectedEpoch optional; omission checks signature+pin+clock only",
      },
    });
    expect(withEpoch.ok).toBe(true);
    expect(staleWithEpoch).toMatchObject({ ok: false });
    expect(omittedEpoch).toMatchObject({ ok: true });
  });

  test("records handle recognition from a self-certifying causal act", async () => {
    const handleSeed = new Uint8Array(32).fill(35);
    const handleKey = `0x${await pubOf(handleSeed)}`;
    const chain = [mintHandleInception(handleKey, handleKey, "ab".repeat(32), `hkeynext-${"cd".repeat(32)}`)];
    const card = await signHandleCard({
      nym: chain[0]!.prefix,
      chain,
      glamour: "audit-face",
      parents: [],
      standing: null,
      fleetProof: null,
    }, signWith(handleSeed));
    const verified = await verifyHandleCard(card);
    auditEntries.push({
      relation: "handle-recognition",
      inputs: { nym: card.nym, actCid: card.actCid, parents: card.parents, ownerHeadResolver: false },
      outcome: { verified: verified.ok, tier: verified.tier, seam: "causal identity is separate from future freshness observation" },
    });
    expect(verified).toMatchObject({ ok: true, tier: 1, nym: card.nym });
    expect(card.parents).toEqual([]);
    expect(card.actCid).toMatch(/^[0-9a-f]{64}$/);
  });

  test("records Cabal admission's epoch fence — the invite carries no expiry text to be separate from", async () => {
    const voucherSeed = new Uint8Array(32).fill(36);
    const voucherDid = await pubOf(voucherSeed);
    const verify = (bytes: Uint8Array, sig: string, did: string): Promise<boolean> =>
      ed25519.verifyAsync(hexToBytes(sig), bytes, hexToBytes(did)).catch(() => false);
    const invite = await signCabalInvite({
      realmDocIdHex: realm,
      joinerIdentityHex: joiner,
      voucherDid,
      boundEpoch: "4",
    }, signWith(voucherSeed));
    expect(invite).not.toHaveProperty("expiresAt");   // the field is GONE, not merely unread
    const atBound = await admitToRealm({
      policy: DEFAULT_JOIN_POLICY, realmDocIdHex: realm, joinerIdentityHex: joiner, invite,
      effectiveEpoch: 4, verify, edges: [], seed: "seed", applicant: joiner, dials,
    });
    const rolled = await admitToRealm({
      policy: DEFAULT_JOIN_POLICY, realmDocIdHex: realm, joinerIdentityHex: joiner, invite,
      effectiveEpoch: 5, verify, edges: [], seed: "seed", applicant: joiner, dials,
    });
    auditEntries.push({
      relation: "cabal-vouch-admission",
      inputs: { boundEpoch: invite.boundEpoch, effectiveEpochAtBound: 4, effectiveEpochRolled: 5 },
      outcome: { atBound: atBound.admitted, rolled: rolled.refusal, authority: "effectiveEpoch max-register; no expiresAt field exists to consult" },
    });
    expect(atBound.admitted).toBe(true);
    expect(rolled).toMatchObject({ admitted: false, refusal: "expired" });
  });

  test("keeps the audit entries machine-readable and relation-scoped", () => {
    expect(auditEntries).toHaveLength(3);
    expect(auditEntries.map((entry) => entry.relation)).toEqual([
      "device-face-delegation",
      "handle-recognition",
      "cabal-vouch-admission",
    ]);
    expect(auditEntries.every((entry) => entry.inputs && entry.outcome)).toBe(true);
  });
});
