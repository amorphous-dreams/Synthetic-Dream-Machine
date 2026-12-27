/** A founding's archive seats in the face's hive rest, so the home that lights reads the circle the ceremony made. */
import { homeOnRepo } from "./face-home-fixture.js";
import { expect, test } from "vitest";
import { faceAtomKeyFromSeed, mintFaceAtomSeed } from "@lararium/mesh/face-atom";
import { groupSecretOpenerFromSeed } from "@lararium/mesh/persona-group-secret";
import { foundThePlace, foundTheFace } from "../src/index.js";
import { seatHiveArchive } from "../src/hive.js";
import { standVesselHives, type HiveRests } from "../src/vessel-hives.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { withMemorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { memoryRepo } from "./memory-repo.js";
import { testFaceCard } from "./test-face-card.js";

const rests = (): HiveRests => {
  let archive: Uint8Array | null = null;
  return {
    archive: { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } },
    pieces: { names: async () => [], read: async () => null, write: async () => {}, drop: async () => {} },
    folds: { read: async () => [], write: async () => {}, drop: async () => {} },
    locks: { all: async () => [], add: async () => {} },
    close: () => {},
  };
};

test("a founded face's home lights on the ceremony's archive and reads the founding circle", async () => {
  const repo = memoryRepo(), atomSeed = mintFaceAtomSeed(), placeSeed = new Uint8Array(32).fill(41);
  const placeKey = groupSecretOpenerFromSeed(placeSeed).deviceKey;
  const place = await withMemorySecretHome(await foundThePlace({ repo }), repo);
  const face = await foundTheFace({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), repo, daemonHandle: place.daemonHandle, secretHandle: place.secretHandle, placeVerifyingKey: placeKey,
    vesselDisplayName: "place", binding: { mode: "self-stood", signerSeed: new Uint8Array(32).fill(42), recoveryVerifyingKey: (await testFaceCard(200)).recovery.verifyingKey, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "hearth",
    nexusPubkey: placeKey, atomSeed });
  const atom = faceAtomKeyFromSeed(atomSeed, face.personaGroupId), mine = rests();

  await seatHiveArchive(atomSeed, mine.archive, face.veilArchive);
  const seated = await mine.archive.read();
  await seatHiveArchive(atomSeed, mine.archive, face.veilArchive);
  expect(await mine.archive.read(), "a rest that holds an archive keeps it").toBe(seated);

  const hives = await standVesselHives({ seed: async () => placeSeed.slice(), rests: rests() }, (where, error) => { throw new Error(where, { cause: error }); });
  const home = await hives.light(atom.key, { seed: async () => atomSeed.slice(), circle: face.personaGroupId, rests: mine });
  expect(home.hive.id).toBe(atom.key);
  expect((await home.hive.seats(face.personaGroupId)).get(atom.key)).toBe("edit");
  await hives.close();
});
