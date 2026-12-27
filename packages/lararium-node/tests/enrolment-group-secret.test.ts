/**
 * enrolment-group-secret.test — the PersonaGroup secret rides EVERY enrolment, beside the edge.
 *
 * When the persona root signs a DeviceDelegation it seals its secret to that device key in the same act:
 *   · CONTROL: a founding rests a seal on its own daemon doc that opens, for this device alone, to the secret the
 *     root derives;
 *   · CONTROL: a device admit carries a seal for the JOINEE's key; the carried payload lands it on the joinee's
 *     own daemon doc, and it opens there;
 *   · RED: an admit payload that carries no seal, or one sealed to another device, refuses at apply.
 */
import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { describe, test, expect } from "vitest";
import type { Repo } from "@automerge/automerge-repo";
import * as ed25519 from "@noble/ed25519";
import { FacelessKeyhiveRefused, runFoundingCeremony, runDeviceAdmitEdge, runApplyAdmitPayload } from "@lararium/keyhive";
import { hex } from "@lararium/mesh/crypto";
import { personaKelBoardDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import {
  groupSecretSealTitle,
  groupSecretOpenerFromSeed,
  personaGroupSecret,
  verifyGroupSecretSeal,
  sealGroupSecret,
} from "@lararium/mesh/persona-group-secret";
import { seedDaemonDoc } from "@lararium/mesh/social-seed";
import { tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";

import { founderAndJoineeActs, frontierFromFoundingSeed } from "./admit-acts.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";

import { groupSecretSealOf } from "./fixtures/group-secret-seal.js";
import { testFaceCard } from "./support/test-face-card.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;
const FOUNDER_SEED = new Uint8Array(32).fill(7);
const JOINEE_SEED  = new Uint8Array(32).fill(11);
const JOINEE_PLACE_SEED = new Uint8Array(32).fill(12);
const OTHER_SEED   = new Uint8Array(32).fill(13);
const pubOf = async (seed: Uint8Array): Promise<string> => hex(await ed25519.getPublicKeyAsync(seed));

async function restedSeal(repo: Repo, secretUrl: string, group: string): Promise<unknown> {
  const daemon = await repo.find<LarDoc>(secretUrl as never);
  return JSON.parse(tiddlerText(daemon.doc()?.tiddlers?.[groupSecretSealTitle(group)]) ?? "null");
}

async function founded() {
  const repo = openRepo({ backend: new MemoryBackend() });
  const verifyingKey = await pubOf(FOUNDER_SEED);
  const f = await runFoundingCeremony({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), ...(await memorySecretHome(repo)), repo, atomSeed: new Uint8Array(32).fill(8), placeVerifyingKey: verifyingKey, vesselDisplayName: "founder",
    binding: { mode: "self-stood", signerSeed: FOUNDER_SEED, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "", nexusPubkey: verifyingKey,
  });
  const board = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(verifyingKey), "board:persona-kel");
  const chain = personaKelChainForPrefix(board.doc(), f.personaKelPrefix)!;
  return { repo, f, chain };
}

async function admitFor(founder: Awaited<ReturnType<typeof founded>>, joineeKey: string) {
  return runDeviceAdmitEdge({
    signerSeed: FOUNDER_SEED, edgeFrontier: await frontierFromFoundingSeed(FOUNDER_SEED), joineeVerifyingKey: joineeKey,
    personaKelPrefix: founder.f.personaKelPrefix, personaKelChain: founder.chain, hearthTrueName: "bafyHearth",
    personaGroupId: founder.f.personaGroupId,
    meshCabalDocIdHex: founder.f.meshCabalDocIdHex, syncUrl: null, islandDocUrl: null,
    hearthDaemonUrl: founder.f.daemonUrl, personaUrl: founder.f.personaUrl,
    personaActs: await founderAndJoineeActs({ face: founder.f, signerSeed: FOUNDER_SEED, founderAtomSeed: founder.f.atomSeed, joineeKey, chain: founder.chain }),
  });
}

const apply = async (payload: Awaited<ReturnType<typeof runDeviceAdmitEdge>>, atomSeed: Uint8Array = JOINEE_SEED) => {
  const repo = openRepo({ backend: new MemoryBackend() });
  const joineeKey = await pubOf(JOINEE_PLACE_SEED);
  const applied = await runApplyAdmitPayload({ lightHome: homeOnRepo(repo), repo, daemonHandle: await seedDaemonDoc(repo), ...(await memorySecretHome(repo)), atomSeed, vesselDisplayName: "joinee", payload, nexusPubkey: joineeKey });
  return { repo, applied };
};

describe("every enrolment delivers the PersonaGroup secret beside the edge", () => {
  test("CONTROL: a founding rests a seal on its own daemon doc that opens for this device alone", async () => {
    const { repo, f } = await founded();
    const rested = await restedSeal(repo, f.secretUrl, f.personaGroupId);
    expect(await verifyGroupSecretSeal(rested)).not.toBeNull();
    expect(rested).toEqual(groupSecretSealOf(f));
    const secret = personaGroupSecret(FOUNDER_SEED, f.personaKelPrefix);
    expect(groupSecretOpenerFromSeed(f.atomSeed).seal(groupSecretSealOf(f))).toEqual(secret);
    expect(groupSecretOpenerFromSeed(FOUNDER_SEED).seal(groupSecretSealOf(f))).toBeNull();
    expect(groupSecretOpenerFromSeed(JOINEE_SEED).seal(groupSecretSealOf(f))).toBeNull();
  });

  test("CONTROL: a device admit carries the joinee's seal, and the joinee's own daemon doc rests it", async () => {
    const founder = await founded();
    const payload = JSON.parse(JSON.stringify(await admitFor(founder, await pubOf(JOINEE_SEED))));
    expect(payload.groupSecretSeal.deviceKey).toBe(await pubOf(JOINEE_SEED));
    const { repo, applied } = await apply(payload);
    const rested = await restedSeal(repo, applied.secretUrl, founder.f.personaGroupId);
    expect(groupSecretOpenerFromSeed(JOINEE_SEED).seal(rested as never)).toEqual(personaGroupSecret(FOUNDER_SEED, founder.f.personaKelPrefix));
  });

  test("RED: an admit that carries no seal, or one sealed to another device, refuses at apply", async () => {
    const founder = await founded();
    const payload = await admitFor(founder, await pubOf(JOINEE_SEED));
    await expect(apply({ ...payload, groupSecretSeal: undefined as never })).rejects.toThrow(/no PersonaGroup secret sealed to this device/);
    const elsewhere = await sealGroupSecret({ opSeed: FOUNDER_SEED, prefix: founder.f.personaKelPrefix, deviceVerifyingKey: await pubOf(OTHER_SEED) });
    await expect(apply({ ...payload, groupSecretSeal: elsewhere })).rejects.toThrow(/no PersonaGroup secret sealed to this device/);
  });
  test("a faceless joinee cannot open the group's seal or apply its admit", async () => {
    const founder = await founded();
    const payload = await admitFor(founder, await pubOf(JOINEE_SEED));
    const control = await apply(payload);
    expect(control.applied.deviceEdge.deviceVerifyingKey).toBe(await pubOf(JOINEE_SEED));
    await expect(apply(payload, new Uint8Array(0))).rejects.toThrow(FacelessKeyhiveRefused);
  });
});
