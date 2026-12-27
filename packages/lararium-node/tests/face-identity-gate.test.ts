/**
 * face-identity-gate.test.ts — the checks a face clears before its daemon island answers for it.
 *
 * `standFaceIdentity` holds no key and starts no provider: it reads the public id of the face's own hive and the face's
 * pins, and it clears whole or refuses by name:
 *   - a hive grown from another seed stops at Gate A
 *   - a forged, stale or foreign edge stops at the Binding Gate
 *   - every persona-KEL event the Binding Gate set aside as unverified gets said, on the log and in the answer
 *
 * A real founding (`runFoundingCeremony`) into an in-memory Repo supplies the pins, as the platform's own start does.
 *
 * Meme: lar:///ha.ka.ba/lares/api/lararium/vessel-platform#/authn-home
 */

import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { describe, test, expect, beforeAll } from "vitest";
import * as ed25519 from "@noble/ed25519";
import { hex } from "@lararium/mesh/crypto";
import { type PersonaKelEvent, enrolmentDigestOf, personaEventCidOf } from "@lararium/mesh/persona-kel";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { mintFaceAnchor } from "@lararium/mesh/face-anchor";
import { ed25519SignerFromSeed } from "@lararium/mesh/ed25519-door";
import { deviceAtomProofBytes } from "@lararium/mesh/device-delegation";
import { runFoundingCeremony, standFaceIdentity, FacelessIdentityRefused, type FaceIdentityInput } from "@lararium/keyhive";
import { Hive } from "@lararium/keyhive/hive";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./support/test-face-card.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const SEED = new Uint8Array(32).fill(7);
const ATOM_SEED = new Uint8Array(32).fill(8);

interface Founded {
  verifyingKey: string;
  /** The public id of a hive grown from the place seed: another identity than the face's. */
  placeHiveId:  string;
  bootArgs:     FaceIdentityInput;
}
/** The public id of a hive grown from one seed, as the vessel's own hive of that face answers it. */
const hiveIdOf = async (seed: Uint8Array): Promise<string> => {
  const hive = await Hive.open({ seed: async () => Uint8Array.from(seed), rest: { read: async () => null, swap: async () => {} } } as never);
  try { return hive.id; } finally { await hive.close(); }
};

let founded: Founded;

beforeAll(async () => {
  const repo = openRepo({ backend: new MemoryBackend() });

  // The place's public key, as the seed grows it.
  const verifyingKey = hex(await ed25519.getPublicKeyAsync(SEED));

  // Found a real operator into the in-memory repo (host pre-spawn step).
  const cer = await runFoundingCeremony({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), ...(await memorySecretHome(repo)), repo, atomSeed: ATOM_SEED,
    placeVerifyingKey: verifyingKey,
    vesselDisplayName:  "Test Operator",
    binding: { mode: "self-stood", signerSeed: SEED, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) },          // self-signed (signerDid == deviceDid) for the test founder
    hearthTrueName: "",         // hearth-agnostic in the unit test
    nexusPubkey: verifyingKey,  // this vessel's own gate key IS its Nexus key
  });

  // Read the persona-KEL chain the founding seated on the per-Nexus board — the Binding Gate walks it.
  const kelBoard = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(verifyingKey), "board:persona-kel");
  const kelChain = personaKelChainForPrefix(kelBoard.doc(), cer.personaKelPrefix);
  if (!kelChain) throw new Error("founding seated no persona-KEL chain");

  founded = {
    verifyingKey: cer.founderEdge.deviceVerifyingKey, placeHiveId: await hiveIdOf(SEED),
    bootArgs: {
      hiveId:           await hiveIdOf(ATOM_SEED),
      personaGroupId:   cer.personaGroupId,
      signerDid:             cer.signerDid,
      personaKel:            { prefix: cer.personaKelPrefix, chain: kelChain },
      deviceEdge:            cer.founderEdge,
      faceAnchor: mintFaceAnchor({ personaGroup: cer.personaGroupId, personaKelPrefix: cer.personaKelPrefix,
        personaRootDid: cer.founderEdge.personaRootDid, edge: cer.founderEdge, leaseEpoch: 0 }),
      faceVerifyingKey:      cer.founderEdge.deviceVerifyingKey,
    },
  };
});

describe("standFaceIdentity", () => {
  test("RED: a faceless place refuses by name; CONTROL: its selected face clears", async () => {
    await expect(standFaceIdentity({ hiveId: founded.placeHiveId })).rejects.toThrow(FacelessIdentityRefused);
    await standFaceIdentity({ ...founded.bootArgs, expectedEpoch: 0 });
    expect(founded.bootArgs.hiveId.endsWith(founded.verifyingKey)).toBe(true);
  });

  test("RED: a hive grown from the place seed cannot pass Gate A for the face; CONTROL: the face's own hive can", async () => {
    await expect(standFaceIdentity({ ...founded.bootArgs, hiveId: founded.placeHiveId, expectedEpoch: 0 })).rejects.toThrow(/Gate A.*atom/);
    await standFaceIdentity({ ...founded.bootArgs, expectedEpoch: 0 });
  });

  test("RED: a face edge countersigned by the place key stops at the Binding Gate; CONTROL: the atom edge boots", async () => {
    const edge = founded.bootArgs.deviceEdge!;
    const old = { ...edge, atomSignature: await ed25519SignerFromSeed(SEED)(deviceAtomProofBytes(edge)) };
    await expect(standFaceIdentity({ ...founded.bootArgs, deviceEdge: old, expectedEpoch: 0 })).rejects.toThrow(/Binding Gate|Face anchor/);
    await standFaceIdentity({ ...founded.bootArgs, expectedEpoch: 0 });
  });
  test("RED: face B cannot countersign A's edge; CONTROL: A's atom clears the Binding Gate", async () => {
    const edge = founded.bootArgs.deviceEdge!;
    const otherAtom = new Uint8Array(32).fill(9);
    const other = { ...edge, atomSignature: await ed25519SignerFromSeed(otherAtom)(deviceAtomProofBytes(edge)) };
    await expect(standFaceIdentity({ ...founded.bootArgs, deviceEdge: other, expectedEpoch: 0 })).rejects.toThrow(/Binding Gate|Face anchor/);
    await standFaceIdentity({ ...founded.bootArgs, expectedEpoch: 0 });
  });
  test("RED: a junk persona-KEL event beside the chain moves nothing at the Binding Gate, and the boot SAYS it set it aside; CONTROL: a clean chain says nothing", async () => {
    const chain = founded.bootArgs.personaKel!.chain;
    const head = chain[chain.length - 1]!;
    const core = {
      seq: head.seq + 1, prefix: head.prefix, opKeyDid: `0x${"ee".repeat(32)}`, recoverySetHash: head.recoverySetHash,
      nextRecoverySetHash: head.nextRecoverySetHash, prevEventCid: head.eventCid, provisional: false, vetoOfCid: null,
      enrolmentDigest: enrolmentDigestOf([]),
    };
    const junk: PersonaKelEvent = { ...core, eventCid: personaEventCidOf(core), recoveryRoster: [], recoveryThreshold: 0, rotationSigs: [] };
    const warned: string[] = [];
    const warn = console.warn;
    console.warn = (...a: unknown[]) => { warned.push(a.map(String).join(" ")); };
    try {
      const planted = await standFaceIdentity({ ...founded.bootArgs, personaKel: { prefix: head.prefix, chain: [...chain, junk] }, expectedEpoch: 0 });
      expect(planted.unreadable).toMatch(/do not verify and move nothing/);
      expect(warned.some((w) => w.includes("Binding Gate") && w.includes(junk.eventCid.slice(0, 16)))).toBe(true);
      warned.length = 0;
      const clean = await standFaceIdentity({ ...founded.bootArgs, expectedEpoch: 0 });
      expect(clean.unreadable).toBeNull();
      expect(warned.some((w) => w.includes("Binding Gate"))).toBe(false);
    } finally { console.warn = warn; }
  });

  test("a device set aside cannot boot, while clear and returned devices boot", async () => {
    await expect(standFaceIdentity({ ...founded.bootArgs, expectedEpoch: 0, dyad: "aside" })).rejects.toThrow(/SET ASIDE/);
    await standFaceIdentity({ ...founded.bootArgs, expectedEpoch: 0, dyad: "clear" });
    await standFaceIdentity({ ...founded.bootArgs, expectedEpoch: 0, dyad: "returned" });
  });

  test("HALTs on identity drift (Gate A)", async () => {
    await expect(standFaceIdentity({
      ...founded.bootArgs, faceVerifyingKey: "deadbeefdeadbeef",
    })).rejects.toThrow(/Gate A/);
  });

  test("HALTs on a forged binding edge (Binding Gate, fail-closed)", async () => {
    await expect(standFaceIdentity({
      ...founded.bootArgs,
      deviceEdge: { ...founded.bootArgs.deviceEdge!, signature: "00".repeat(64) },
    })).rejects.toThrow(/Binding Gate/);
  });

  test("HALTs on an empty persona-KEL chain (the pin cannot reach a head, fail-closed)", async () => {
    await expect(standFaceIdentity({
      ...founded.bootArgs,
      personaKel: { prefix: founded.bootArgs.personaKel!.prefix, chain: [] as PersonaKelEvent[] },
    })).rejects.toThrow(/Binding Gate/);
  });

  test("HALTs when the local chain does not head the pinned identifier (no-global-now deny)", async () => {
    await expect(standFaceIdentity({
      ...founded.bootArgs,
      personaKel: { prefix: "persona-not-the-founded-one", chain: founded.bootArgs.personaKel!.chain },
    })).rejects.toThrow(/Binding Gate/);
  });

  // ── THE LEASE-EPOCH FENCE (Option 1: license off the PersonaGroup lease epoch, not the wall clock) ──────
  // The founding edge mints `boundEpoch: 0` (a genesis founding — `signedLeaseEpoch` over no slots IS 0,
  // ceremony-core.ts). Passing `expectedEpoch` to the Binding Gate must therefore ADMIT at 0 and HALT above it.
  describe("★ the Binding Gate fences on `expectedEpoch` (the PersonaGroup lease), not the wall clock alone ★", () => {
    test("RED-FIRST — expectedEpoch ABOVE the edge's boundEpoch HALTS; AT it, boots clean", async () => {
      await expect(standFaceIdentity({
        ...founded.bootArgs, expectedEpoch: 1,
      })).rejects.toThrow(/Binding Gate/);

      await standFaceIdentity({ ...founded.bootArgs, expectedEpoch: 0 });
    });

    test("RED — omitting expectedEpoch refuses rather than substituting a wall-clock window", async () => {
      await expect(standFaceIdentity(founded.bootArgs)).rejects.toThrow(/current lease frontier unavailable/);
    });
  });
});
