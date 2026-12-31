import { homeOnRepo } from "./face-home-fixture.js";
import { founderAndJoineeActs, frontierFromFoundingSeed } from "./admit-acts.js";
import { memoryRepo } from "./memory-repo.js";
import { describe, expect, it } from "vitest";
import { groupSecretOpenerFromSeed } from "@lararium/mesh/persona-group-secret";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { foundTheFace, foundThePlace, runApplyAdmitPayload, runDeviceAdmitEdge } from "../src/index.js";
import { Hive, memoryRest } from "../src/hive.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { withMemorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const rootSeed = new Uint8Array(32).fill(71);
const founderVesselSeed = new Uint8Array(32).fill(72);
const founderAtomSeed = new Uint8Array(32).fill(73);
const joineeVesselSeed = new Uint8Array(32).fill(74);
const joineeAtomSeed = new Uint8Array(32).fill(75);
const key = (seed: Uint8Array) => groupSecretOpenerFromSeed(seed).deviceKey;
const repo = () => memoryRepo();

/** A device standing again on the archive its ceremony left. */
const withArchive = (seed: Uint8Array, archive: Uint8Array): Promise<Hive> => Hive.open({ seed: async () => seed.slice(), rest: memoryRest(archive) });

const isGroupMember = async (device: Hive, group: string, who: string): Promise<boolean> => (await device.seats(group)).has(who);

describe("THE_ROSTER_LAW", () => {
  it("witnesses the place absent and the atoms present on the face roster after a founding, an admit and a fleet join seat", async () => {
    const founderRepo = repo();
    const founderPlace = await withMemorySecretHome(await foundThePlace({ repo: founderRepo }), founderRepo);
    const face = await foundTheFace({ lightHome: homeOnRepo(founderRepo), vesselTag: testVesselTagDoor(1),
      repo: founderRepo,
      daemonHandle: founderPlace.daemonHandle, secretHandle: founderPlace.secretHandle, 
      placeVerifyingKey: key(founderVesselSeed),
      vesselDisplayName: "founder",
      binding: { mode: "self-stood", signerSeed: rootSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) },
      hearthTrueName: "hearth",
      nexusPubkey: key(founderVesselSeed),
      atomSeed: founderAtomSeed,
    });

    const founderFace = await withArchive(founderAtomSeed, face.veilArchive);
    try {
      const founderAtomId = founderFace.id;
      expect(await isGroupMember(founderFace, face.personaGroupId, founderAtomId)).toBe(true);
      expect(await isGroupMember(founderFace, face.personaGroupId, key(founderVesselSeed))).toBe(false);
    } finally {
      await founderFace.close();
    }

    const board = await materializeSharedLarDoc(founderRepo, personaKelBoardDocUrl(key(founderVesselSeed)), "board:persona-kel");
    const chain = personaKelChainForPrefix(board.doc(), face.personaKelPrefix);
    if (!chain) throw new Error("founder KEL chain absent");
    const payload = await runDeviceAdmitEdge({
      signerSeed: rootSeed, edgeFrontier: await frontierFromFoundingSeed(rootSeed),
      joineeVerifyingKey: key(joineeAtomSeed),
      personaKelPrefix: face.personaKelPrefix,
      personaKelChain: chain,
      hearthTrueName: "hearth",
      personaGroupId: face.personaGroupId,
      meshCabalDocIdHex: face.meshCabalDocIdHex,
      syncUrl: null,
      hearthDaemonUrl: founderPlace.daemonUrl,
      personaUrl: face.personaUrl,
      personaActs: await founderAndJoineeActs({ face, signerSeed: rootSeed, founderAtomSeed: founderAtomSeed, joineeKey: key(joineeAtomSeed), chain }),
    });

    const joineeRepo = repo();
    const joineePlace = await withMemorySecretHome(await foundThePlace({ repo: joineeRepo }), joineeRepo);
    const joinee = await runApplyAdmitPayload({ lightHome: homeOnRepo(joineeRepo),
      repo: joineeRepo,
      daemonHandle: joineePlace.daemonHandle, secretHandle: joineePlace.secretHandle, 
      atomSeed: joineeAtomSeed,
      vesselDisplayName: "joinee",
      payload,
      nexusPubkey: key(joineeVesselSeed),
    });

    // The fleet join seats the joinee's ATOM through the founder's hand (runFaceJoinOperation adds its identifier).
    // The roster then reads exactly the two atoms; neither place stands on it.
    const joineeAtomProbe = await withArchive(joineeAtomSeed, joinee.archive);
    const joineeAtomId = joineeAtomProbe.id;
    await joineeAtomProbe.close();
    const seated = await withArchive(founderAtomSeed, face.veilArchive);
    try {
      await seated.meet(new Uint8Array(Buffer.from(joinee.contactCardB64, "base64")));
      await seated.seat(face.personaGroupId, joineeAtomId, "edit");
      const founderAtomId = seated.id;
      const roster = [...(await seated.seats(face.personaGroupId)).keys()];
      expect(roster).toContain(founderAtomId);
      expect(roster).toContain(joineeAtomId);
      expect(roster).not.toContain(key(founderVesselSeed));
      expect(roster).not.toContain(key(joineeVesselSeed));
    } finally {
      await seated.close();
    }
  });

  it("control — the founded atom reads present on its own face roster", async () => {
    const founderRepo = repo();
    const founderPlace = await withMemorySecretHome(await foundThePlace({ repo: founderRepo }), founderRepo);
    const face = await foundTheFace({ lightHome: homeOnRepo(founderRepo), vesselTag: testVesselTagDoor(1),
      repo: founderRepo,
      daemonHandle: founderPlace.daemonHandle, secretHandle: founderPlace.secretHandle, 
      placeVerifyingKey: key(founderVesselSeed),
      vesselDisplayName: "founder",
      binding: { mode: "self-stood", signerSeed: rootSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) },
      hearthTrueName: "hearth",
      nexusPubkey: key(founderVesselSeed),
      atomSeed: founderAtomSeed,
    });

    const founderFace = await withArchive(founderAtomSeed, face.veilArchive);
    try {
      const atomId = founderFace.id;
      expect(await isGroupMember(founderFace, face.personaGroupId, atomId)).toBe(true);
      expect(await isGroupMember(founderFace, face.personaGroupId, key(founderVesselSeed))).toBe(false);
    } finally {
      await founderFace.close();
    }
  });
});
