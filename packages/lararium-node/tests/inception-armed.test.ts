/**
 * inception-armed — a founding commits the card's recovery key into the face's prefix, and that key alone rotates the face.
 *
 * The person loses the device and keeps the card: a fresh operating key seats under the unchanged name. A thief who holds the
 * face's root holds no key the prefix committed, so the root rotates nothing.
 */
import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { expect, test } from "vitest";
import { type AutomergeUrl } from "@automerge/automerge-repo";
import { runFoundingCeremony } from "@lararium/keyhive";
import * as ed25519 from "@noble/ed25519";
import { hex } from "@lararium/mesh/crypto";
import { mintPersonaRotation, personaPrefixOf, personaRotationSigningBytes } from "@lararium/mesh/persona-kel";
import { sealKeySetHash } from "@lararium/mesh/wax-stamp";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./support/test-face-card.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

test("the card's recovery key rotates the face under its own name, and the root rotates nothing", async () => {
  const { root, recovery, circle } = await testFaceCard(7);
  const repo = openRepo({ backend: new MemoryBackend() });
  const face = await runFoundingCeremony({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), ...(await memorySecretHome(repo)), repo,
    placeVerifyingKey: root.verifyingKey, vesselDisplayName: "The Strandbeest Shrine", hearthTrueName: "", nexusPubkey: root.verifyingKey,
    binding: { mode: "self-stood", signerSeed: Uint8Array.from(root.seed), recoveryVerifyingKey: recovery.verifyingKey, circleSeed: Uint8Array.from(circle.seed) } });
  expect(face.personaKelPrefix).toBe(personaPrefixOf(face.signerDid, sealKeySetHash([recovery.verifyingKey], 1)));

  const board = await repo.find(personaKelBoardDocUrl(root.verifyingKey) as AutomergeUrl);
  const head = personaKelChainForPrefix(board.doc() as unknown as LarDoc, face.personaKelPrefix)!.at(-1)!;
  const freshOpKeyDid = `0x${hex(await ed25519.getPublicKeyAsync(new Uint8Array(32).fill(23)))}`;
  const rotateBy = async (key: { readonly seed: Uint8Array; readonly verifyingKey: string }) => mintPersonaRotation({ head, freshOpKeyDid,
    recoveryRoster: [key.verifyingKey], recoveryThreshold: 1,
    rotationSigs: [{ signer: key.verifyingKey, sig: hex(await ed25519.signAsync(personaRotationSigningBytes(head, freshOpKeyDid), key.seed)) }] });

  expect(await rotateBy(root)).toMatchObject({ ok: false });
  expect(await rotateBy(recovery)).toMatchObject({ ok: true, event: { prefix: face.personaKelPrefix, opKeyDid: freshOpKeyDid } });
});
