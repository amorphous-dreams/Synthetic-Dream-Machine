/**
 * recovery-keel.test — the split → device-loss → recovery lifecycle, composing all three keel layers.
 * A citizen founds (split 2-of-3), its device drowns, and it recovers the SAME root from the surviving
 * two custodians {recorded-code, escrow} to re-admit a fresh device — whose edge verifies against the
 * original pinned root. The device-share (dead with the device) is never the recovery path.
 */
import { beforeAll, describe, test, expect } from "vitest";
import * as ed25519 from "@noble/ed25519";
import { countersignDeviceDelegation, type DeviceDelegationRootHalf, verifyDeviceDelegation } from "@lararium/mesh/device-delegation";
import { faceAtomKeyFromSeed, mintFaceAtomSeed } from "@lararium/mesh/face-atom";
import { assembleQuorum, decodeShareBytes } from "@lararium/mesh/recovery-share";
import { personaPrefixOf } from "@lararium/mesh/persona-kel";
import { splitRootAtFounding, reconstructAndReadmit } from "../src/recovery-keel.js";

import { enrolmentDigestOf } from "@lararium/mesh/persona-kel";

const ROOT = Uint8Array.from(Array.from({ length: 32 }, (_, i) => (i * 61 + 13) & 0xff));
const PLACE = "bafkreic7r3jrao44srh5bp47uryotaqp62bnmovzpqccbfy2kclf447bra";

function seededRng(seed: number) {
  let s = seed >>> 0;
  return {
    getRandomValues<T extends Uint8Array<ArrayBuffer>>(arr: T): T {
      for (let i = 0; i < arr.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; arr[i] = (s >>> 24) & 0xff; }
      return arr;
    },
    randomUUID(): string { return "00000000-0000-0000-0000-000000000000"; },
  };
}
const deviceSeeds = new Map<string, Uint8Array>();
const freshDeviceKey = (): string => {
  const seed = mintFaceAtomSeed();
  const key = faceAtomKeyFromSeed(seed, "recovery").key;
  deviceSeeds.set(key, seed);
  return key;
};
/** The fresh device completes the root's half with its own countersignature. */
const complete = (half: DeviceDelegationRootHalf) => countersignDeviceDelegation(half, faceAtomKeyFromSeed(deviceSeeds.get(half.deviceVerifyingKey)!, "recovery").sign);
// The persona's stable inception prefix over (root op-key + unarmed recovery-commit). In Fork-A reconstruct
// the op-key does NOT rotate, so the reconstructed root IS the KEL head and this is the identifier the
// re-admit carries. Computed once (async pubkey derivation) before the suite runs.
let ROOT_PREFIX = "";
beforeAll(async () => {
  const pk = await ed25519.getPublicKeyAsync(ROOT);
  ROOT_PREFIX = personaPrefixOf(`0x${Buffer.from(pk).toString("hex")}`, "");
});
// `boundEpoch` defaults to 0 here ONLY because every existing test below never rolls the group's lease —
// 0 reads correctly fresh in that case. `ReadmitEdgeInput.boundEpoch` (keyhive recovery-core.ts) is a
// REQUIRED field precisely so a caller cannot omit this the way this default quietly could; the describe
// block below ("the readmitted edge binds the PRESENT lease epoch") is the vector that would catch a
// caller who forgot to thread a LIVE read.
// REQUIRED on every (re-)admit payload now (early alpha, no back-compat): `runDeviceAdmitEdge` only WRITES
// this chain forward, it never re-verifies it cryptographically at mint time, so a minimal hand-shaped
// inception for the root's own prefix is sufficient here (the real chain is proven elsewhere).
const fakeKelChain = (prefix: string, opKeyDid: string) => [{
  seq: 0, eventCid: "recovery-probe-cid-0", prefix, opKeyDid,
  recoverySetHash: "recovery-probe-recovery-hash", nextRecoverySetHash: "recovery-probe-recovery-hash",
  recoveryRoster: [], recoveryThreshold: 0, prevEventCid: null, provisional: false,
  vetoOfCid: null, rotationSigs: [], enrolmentDigest: enrolmentDigestOf([]),
}];
const readmitFields = (joineeVerifyingKey: string, boundEpoch = 0) => ({
  joineeVerifyingKey, personaKelPrefix: ROOT_PREFIX,
  personaKelChain: fakeKelChain(ROOT_PREFIX, `0x${ROOT_PREFIX}`), hearthTrueName: PLACE,
  personaGroupId: "aa".repeat(32),
  meshCabalDocIdHex: "cc".repeat(32), syncUrl: null, boundEpoch,
  hearthDaemonUrl: null, personaUrl: "automerge:2fakeRecoveryPersonaDocUrl0000",
  // This vector mints the edge alone; the log and frontier a re-admit carries have their reds in persona-act-boot and fleet-frontier-wiring.
  personaActs: [], edgeFrontier: { records: [], snapshots: [] },
});

describe("recovery-keel — found → device drowns → recover → re-admit", () => {
  test("a drowned device recovers from {recorded-code, escrow} and re-admits a fresh device", async () => {
    // FOUNDING: split the root 2-of-3; the citizen writes the recorded code, a peer holds the escrow.
    const founding = splitRootAtFounding(ROOT, seededRng(7));
    // The recorded code round-trips through the citizen's transcription.
    expect([...decodeShareBytes(founding.recordedCode).ys]).toEqual([...founding.recordedCodeShare.bytes.ys]);

    // DEVICE DROWNS: the device-share is gone. Recovery rides the two SURVIVING custodians.
    const surviving = [founding.recordedCodeShare, founding.escrowShare];
    const freshTreeKey = freshDeviceKey();
    const payload = await reconstructAndReadmit(surviving, readmitFields(freshTreeKey));

    // The re-admit edge verifies against the ORIGINAL root — the Handle's pinned signer is unchanged.
    const rootDid = `0x${Buffer.from(await ed25519.getPublicKeyAsync(ROOT)).toString("hex")}`;
    expect(payload.signerDid).toBe(rootDid);
    expect(payload.deviceEdge.deviceVerifyingKey).toBe(freshTreeKey);
    expect((await verifyDeviceDelegation(await complete(payload.deviceEdge), rootDid)).ok).toBe(true);
  });

  test("the recorded code ALONE cannot recover — it is one share, below threshold", async () => {
    const founding = splitRootAtFounding(ROOT, seededRng(7));
    await expect(reconstructAndReadmit([founding.recordedCodeShare], readmitFields(freshDeviceKey())))
      .rejects.toThrow(/below threshold/);
  });

  test("the escrow peer's share ALONE cannot recover (single custodian, even were it enough count)", () => {
    const founding = splitRootAtFounding(ROOT, seededRng(7));
    // Two copies of the escrow share = one custodian → forbidden, independent of count.
    expect(() => assembleQuorum([founding.escrowShare, founding.escrowShare], 2)).toThrow(/single-custodian|duplicate/);
  });

  test("normal life recovers from any two custodians — {device, escrow} works too", async () => {
    const founding = splitRootAtFounding(ROOT, seededRng(7));
    const payload = await reconstructAndReadmit([founding.deviceShare, founding.escrowShare], readmitFields(freshDeviceKey()));
    const rootDid = `0x${Buffer.from(await ed25519.getPublicKeyAsync(ROOT)).toString("hex")}`;
    expect((await verifyDeviceDelegation(await complete(payload.deviceEdge), rootDid)).ok).toBe(true);
  });
});

describe("recovery-keel — the readmitted edge binds the PRESENT lease epoch, not a stale one", () => {
  // `:814` (6b0910fbc) wired `expectedEpoch` into every LIVE admission door — a readmitted edge that binds
  // a STALE `boundEpoch` is denied at that door, silently, with no signal at mint time. This block proves
  // the mint-time signal exists (via the REQUIRED `boundEpoch` field) and that the byte-level consequence
  // (`verifyDeviceDelegation`'s `expectedEpoch` fence) reads exactly as the follow-on predicted.
  const rootDid = async (): Promise<string> => `0x${Buffer.from(await ed25519.getPublicKeyAsync(ROOT)).toString("hex")}`;

  test("RED-shape (now GREEN because the type forces it): a readmit minted with boundEpoch:0 against a ROLLED group is denied", async () => {
    const founding = splitRootAtFounding(ROOT, seededRng(7));
    const surviving = [founding.recordedCodeShare, founding.escrowShare];
    // The group rolled to epoch 2 sometime after founding (a face-join regrant, a device loss elsewhere —
    // any live-lease event `signedLeaseEpoch` folds). A readmit that binds `boundEpoch: 0` (the
    // founding-genesis floor, never re-read) is what a caller gets if it forgets to thread a live lease read.
    const payload = await reconstructAndReadmit(surviving, readmitFields(freshDeviceKey(), 0));
    const verdict = await verifyDeviceDelegation(await complete(payload.deviceEdge), await rootDid(), { expectedEpoch: 2 });
    expect(verdict.ok).toBe(false);
    expect(verdict.ok === false && verdict.reason).toMatch(/lease stale|boundEpoch/i);
  });

  test("CONTROL: the identical readmit against an UN-ROLLED group (expectedEpoch: 0) verifies fine", async () => {
    const founding = splitRootAtFounding(ROOT, seededRng(7));
    const surviving = [founding.recordedCodeShare, founding.escrowShare];
    const payload = await reconstructAndReadmit(surviving, readmitFields(freshDeviceKey(), 0));
    const verdict = await verifyDeviceDelegation(await complete(payload.deviceEdge), await rootDid(), { expectedEpoch: 0 });
    expect(verdict.ok).toBe(true);
  });

  test("a readmit that THREADS the live (rolled) epoch verifies against the SAME rolled group", async () => {
    const founding = splitRootAtFounding(ROOT, seededRng(7));
    const surviving = [founding.recordedCodeShare, founding.escrowShare];
    // The caller read the live lease (2) before minting — exactly the pattern device-admit.ts's own
    // `leaseEpochPrefix` → `signedLeaseEpoch` composition would produce, threaded by hand here since no
    // CLI door exists yet to do the daemon-doc read itself.
    const payload = await reconstructAndReadmit(surviving, readmitFields(freshDeviceKey(), 2));
    const verdict = await verifyDeviceDelegation(await complete(payload.deviceEdge), await rootDid(), { expectedEpoch: 2 });
    expect(verdict.ok).toBe(true);
  });
});
