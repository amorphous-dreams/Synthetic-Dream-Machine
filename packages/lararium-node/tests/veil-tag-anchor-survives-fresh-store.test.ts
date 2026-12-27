/** A kept atom seed restores one face identity across a fresh store. */
import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { describe, test, expect } from "vitest";
import type { Repo } from "@automerge/automerge-repo";
import { foundThePlace, foundTheFace } from "@lararium/keyhive";
import * as ed25519 from "@noble/ed25519";
import { faceAtomKeyFromSeed, mintFaceAtomSeed } from "@lararium/mesh/face-atom";
import { hex } from "@lararium/mesh/crypto";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { withMemorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./support/test-face-card.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const SEED = new Uint8Array(32).fill(9);
const pubOf = async (s: Uint8Array): Promise<string> => hex(await ed25519.getPublicKeyAsync(s));

async function lightAFace(repo: Repo, verifyingKey: string, atomSeed: Uint8Array) {
  const place = await withMemorySecretHome(await foundThePlace({ repo }), repo);
  const face = await foundTheFace({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), repo, daemonHandle: place.daemonHandle, secretHandle: place.secretHandle, 
    atomSeed, placeVerifyingKey: verifyingKey, vesselDisplayName: "Repave Shrine",
    binding: { mode: "self-stood", signerSeed: SEED, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "", nexusPubkey: verifyingKey,
  });
  return faceAtomKeyFromSeed(atomSeed, face.personaGroupId).key;
}

describe("the face identity follows its kept atom", () => {
  test("a re-light handed the kept atom stands the same Individual", async () => {
    const verifyingKey = await pubOf(SEED);
    const atomSeed = mintFaceAtomSeed();
    const repo1 = openRepo({ backend: new MemoryBackend() });
    const first = await lightAFace(repo1, verifyingKey, atomSeed);
    await repo1.shutdown();
    const repo2 = openRepo({ backend: new MemoryBackend() });
    const second = await lightAFace(repo2, verifyingKey, atomSeed);
    await repo2.shutdown();
    expect(second).toBe(first);
  });

  test("a fresh atom stands a different Individual", async () => {
    const verifyingKey = await pubOf(SEED);
    const repoA = openRepo({ backend: new MemoryBackend() });
    const a = await lightAFace(repoA, verifyingKey, mintFaceAtomSeed());
    await repoA.shutdown();
    const repoB = openRepo({ backend: new MemoryBackend() });
    const b = await lightAFace(repoB, verifyingKey, mintFaceAtomSeed());
    await repoB.shutdown();
    expect(b).not.toBe(a);
  });
});
