import { homeOnRepo } from "./face-home-fixture.js";
import { describe, expect, it, vi } from "vitest";
import { memoryRepo } from "./memory-repo.js";
import { foundThePlace, foundTheFace, retireFaceCheckpoint } from "../src/index.js";
import { Hive, memoryRest } from "../src/hive.js";
import { faceAtomKeyFromSeed, mintFaceAtomSeed } from "@lararium/mesh/face-atom";
import { groupSecretOpenerFromSeed, sealGroupSecret, personaGroupSecret } from "@lararium/mesh/persona-group-secret";
import { verifyDeviceDelegation } from "@lararium/mesh/device-delegation";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { withMemorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const vesselSeed = new Uint8Array(32).fill(41);
const rootSeed = new Uint8Array(32).fill(42);
const key = async (seed: Uint8Array) => groupSecretOpenerFromSeed(seed).deviceKey;

describe("one random atom founds the face", () => {
  it("delegates, seals, and seats the atom; the place seed cannot reproduce its relation", async () => {
    const repo = memoryRepo();
    const atomSeed = mintFaceAtomSeed();
    const placeKey = await key(vesselSeed);
    const place = await withMemorySecretHome(await foundThePlace({ repo }), repo);
    const face = await foundTheFace({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), repo, daemonHandle: place.daemonHandle, secretHandle: place.secretHandle, placeVerifyingKey: placeKey,
      vesselDisplayName: "place", binding: { mode: "self-stood", signerSeed: rootSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "hearth",
      nexusPubkey: placeKey, atomSeed });
    const atom = faceAtomKeyFromSeed(atomSeed, face.personaGroupId);
    expect(face.founderEdge.deviceVerifyingKey).toBe(atom.key);
    expect(atom.key).not.toBe(placeKey);
    expect(await verifyDeviceDelegation(face.founderEdge, face.signerDid)).toMatchObject({ ok: true });
    expect(face.groupSecretSeal.deviceKey).toBe(atom.key);
    expect(atom.opener.seal(face.groupSecretSeal)).not.toBeNull();
    expect(groupSecretOpenerFromSeed(vesselSeed).seal(face.groupSecretSeal)).toBeNull();
    const veil = await Hive.open({ seed: async () => atomSeed.slice(), rest: memoryRest(face.veilArchive) });
    expect(veil.id).toBe(atom.key);
    expect(await veil.seats(face.personaGroupId), "the atom sits in the circle it founded").toEqual(new Map([[atom.key, "edit"], [expect.any(String), "admin"]].map((e) => e as [string, string])));
    await veil.close();
    expect(JSON.stringify(place.daemonHandle.doc())).not.toContain(placeKey);
    expect(JSON.stringify(place.daemonHandle.doc())).not.toContain(Buffer.from(atomSeed).toString("base64"));
    expect(JSON.stringify(place.daemonHandle.doc())).not.toContain(Buffer.from(face.veilArchive).toString("base64"));
    expect(groupSecretOpenerFromSeed(vesselSeed).deviceKey).not.toBe(atom.key);
    expect(Buffer.from(personaGroupSecret(vesselSeed, face.personaKelPrefix)).equals(Buffer.from(atom.opener.seal(face.groupSecretSeal)!))).toBe(false);
    const control = await sealGroupSecret({ opSeed: rootSeed, prefix: face.personaKelPrefix, deviceVerifyingKey: placeKey });
    expect(groupSecretOpenerFromSeed(vesselSeed).seal(control)).not.toBeNull();
  });

  it("re-enters the same planes after a cut between secret-home writes", async () => {
    const repo = memoryRepo();
    const atomSeed = mintFaceAtomSeed();
    const placeKey = await key(vesselSeed);
    const place = await withMemorySecretHome(await foundThePlace({ repo }), repo);
    const input = { vesselTag: testVesselTagDoor(1), lightHome: homeOnRepo(repo), repo, daemonHandle: place.daemonHandle, secretHandle: place.secretHandle, vesselSeed, placeVerifyingKey: placeKey,
      vesselDisplayName: "place", binding: { mode: "self-stood" as const, signerSeed: rootSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "hearth",
      nexusPubkey: placeKey, atomSeed };
    // The face seats no pin in the daemon document: its checkpoint lands first in the secret home, then the seal and
    // dyad land beside it, so the cut falls between those two secret-home writes and re-entry reads the checkpoint.
    const daemonBefore = JSON.stringify(place.daemonHandle.doc());
    const original = place.secretHandle.change.bind(place.secretHandle);
    let writes = 0;
    const cut = vi.spyOn(place.secretHandle, "change").mockImplementation(((fn: never) => {
      writes += 1;
      if (writes === 2) throw new Error("cut between face writes");
      return original(fn);
    }) as never);
    await expect(foundTheFace(input)).rejects.toThrow("cut between face writes");
    cut.mockRestore();
    expect(writes).toBe(2);
    const landed = await foundTheFace(input);
    const bytes = JSON.stringify(place.secretHandle.doc());
    expect(await foundTheFace(input)).toEqual(landed);
    expect(JSON.stringify(place.secretHandle.doc())).toBe(bytes);
    expect(JSON.stringify(place.daemonHandle.doc())).toBe(daemonBefore);
  });

  it("A5: its write-ahead checkpoint rests in the secret home (never the daemon document), named opaquely, and retires there at commit", async () => {
    const repo = memoryRepo();
    const atomSeed = mintFaceAtomSeed();
    const placeKey = await key(vesselSeed);
    const place = await withMemorySecretHome(await foundThePlace({ repo }), repo);
    await foundTheFace({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), repo, daemonHandle: place.daemonHandle, secretHandle: place.secretHandle, placeVerifyingKey: placeKey,
      vesselDisplayName: "place", binding: { mode: "self-stood", signerSeed: rootSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "hearth",
      nexusPubkey: placeKey, atomSeed });
    const atomKey = faceAtomKeyFromSeed(atomSeed, "founding").key;
    const checkpointsIn = (doc: { tiddlers: Record<string, unknown> } | undefined) => Object.keys(doc?.tiddlers ?? {}).filter((title) => title.includes("face-founding-checkpoint/"));
    const titles = checkpointsIn(place.secretHandle.doc());
    expect(titles).toHaveLength(1);
    expect(titles[0]).not.toContain(atomKey);
    // No state of the daemon document's whole history ever held one.
    const A = await import("@automerge/automerge");
    for (const { snapshot } of A.getHistory(place.daemonHandle.doc() as never)) expect(checkpointsIn(snapshot as never)).toEqual([]);
    await retireFaceCheckpoint(place.secretHandle, atomSeed);
    expect(checkpointsIn(place.secretHandle.doc())).toEqual([]);
  });
});
