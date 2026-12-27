import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { describe, expect, test } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import * as ed from "@noble/ed25519";
import { mintJoiningHive, runFoundingCeremony } from "@lararium/keyhive";
import {
  composeFleetJoinRequest,
  fleetJoinOffer,
  fleetJoinRequestImage,
  fleetJoinSealPair,
  readFleetJoinRequest,
} from "@lararium/mesh/fleet-join";
import { ed25519SignerFromSeed } from "@lararium/mesh/ed25519-door";
import { hex } from "@lararium/mesh/crypto";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";

import type { FleetJoinRefusal } from "@lararium/mesh/fleet-join";
import { testFaceCard } from "./support/test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const isRefusal = (v: unknown): v is FleetJoinRefusal => typeof v === "object" && v !== null && Object.hasOwn(v, "refusal");
const seed = (n: number) => new Uint8Array(32).fill(n);
const placeSeed = seed(31);
const atomSeed = seed(32);
const faceBSeed = seed(33);
const key = async (s: Uint8Array) => hex(await ed.getPublicKeyAsync(s));

describe("fleet-join request uses the selected face", () => {
  test("the founded atom's request reads; place, face B and unnamed requests refuse", async () => {
    const placeKey = await key(placeSeed);
    const repo = openRepo({ backend: new MemoryBackend() });
    const founded = await runFoundingCeremony({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), ...await memorySecretHome(repo),
      repo, atomSeed, placeVerifyingKey: placeKey, vesselDisplayName: "requester",
      binding: { mode: "self-stood", signerSeed: placeSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "",
      nexusPubkey: placeKey,
    });
    const offer = fleetJoinOffer({
      personaGroup: founded.personaGroupId, rootKey: await key(seed(34)),
      nonce: "ab".repeat(32), scopes: [],
    });
    const atomKey = founded.founderEdge.deviceVerifyingKey;
    const seal = fleetJoinSealPair();
    const request = await composeFleetJoinRequest({
      offer, atomKey, card: (await mintJoiningHive(founded.atomSeed)).card, sealKey: seal.key, mintFaceKey: async () => { throw new Error("no scopes"); },
      custody: {} as never, sign: ed25519SignerFromSeed(founded.atomSeed), vesselTag: testVesselTagDoor(2),
    });
    expect(isRefusal(request)).toBe(false);
    if (isRefusal(request)) return;
    expect(isRefusal(readFleetJoinRequest(request, offer))).toBe(false);

    const image = fleetJoinRequestImage(request);
    const placeSigned = { ...request, signature: await ed25519SignerFromSeed(placeSeed)(image) };
    expect(readFleetJoinRequest(placeSigned, offer)).toMatchObject({ refusal: "request-unsigned" });
    const faceBSigned = { ...request, signature: await ed25519SignerFromSeed(faceBSeed)(image) };
    expect(readFleetJoinRequest(faceBSigned, offer)).toMatchObject({ refusal: "request-unsigned" });
    expect(readFleetJoinRequest({ ...request, atomKey: "" }, offer)).toMatchObject({ refusal: "request-malformed" });
  });
});
