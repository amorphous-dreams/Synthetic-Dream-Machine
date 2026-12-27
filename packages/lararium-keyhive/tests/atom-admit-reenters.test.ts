import { homeOnRepo } from "./face-home-fixture.js";
import { describe, expect, it, vi } from "vitest";
import { memoryRepo } from "./memory-repo.js";
import * as KH from "@keyhive/keyhive/slim";
import { groupSecretOpenerFromSeed } from "@lararium/mesh/persona-group-secret";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { vesselDyads } from "@lararium/mesh/dyad";
import { seedDaemonDoc } from "@lararium/mesh/social-seed";
import { verifyDeviceDelegation, type DeviceDelegationTiddler } from "@lararium/mesh/device-delegation";
import { founderAndJoineeActs, frontierFromFoundingSeed } from "./admit-acts.js";
import { foundThePlace, foundTheFace, runDeviceAdmitEdge, runApplyAdmitPayload } from "../src/index.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { withMemorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const rootSeed = new Uint8Array(32).fill(52);
const vesselSeed = new Uint8Array(32).fill(53);
const atomSeed = new Uint8Array(32).fill(54);
const joineeVesselSeed = new Uint8Array(32).fill(55);
const joineeAtomSeed = new Uint8Array(32).fill(56);
const key = (seed: Uint8Array) => groupSecretOpenerFromSeed(seed).deviceKey;
const repo = () => memoryRepo();

describe("atom admit re-entry", () => {
  it("the joinee completes the root half and re-entry lands one atom seat", async () => {
    const founderRepo = repo();
    const place = await withMemorySecretHome(await foundThePlace({ repo: founderRepo }), founderRepo);
    const face = await foundTheFace({ lightHome: homeOnRepo(founderRepo), vesselTag: testVesselTagDoor(1), repo: founderRepo, daemonHandle: place.daemonHandle, secretHandle: place.secretHandle, 
      placeVerifyingKey: key(vesselSeed), vesselDisplayName: "founder", binding: { mode: "self-stood", signerSeed: rootSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) },
      hearthTrueName: "hearth", nexusPubkey: key(vesselSeed), atomSeed });
    const board = await materializeSharedLarDoc(founderRepo, personaKelBoardDocUrl(key(vesselSeed)), "board:persona-kel");
    const chain = personaKelChainForPrefix(board.doc(), face.personaKelPrefix);
    if (!chain) throw new Error("founder KEL chain absent");
    const payload = await runDeviceAdmitEdge({ signerSeed: rootSeed, edgeFrontier: await frontierFromFoundingSeed(rootSeed), joineeVerifyingKey: key(joineeAtomSeed),
      personaKelPrefix: face.personaKelPrefix, personaKelChain: chain, hearthTrueName: "hearth", personaGroupId: face.personaGroupId,
      meshCabalDocIdHex: face.meshCabalDocIdHex, syncUrl: null, hearthDaemonUrl: place.daemonUrl, personaUrl: face.personaUrl,
      personaActs: await founderAndJoineeActs({ face, signerSeed: rootSeed, founderAtomSeed: atomSeed, joineeKey: key(joineeAtomSeed), chain }) });
    expect(payload.deviceEdge).not.toHaveProperty("atomSignature");
    expect(await verifyDeviceDelegation(payload.deviceEdge as DeviceDelegationTiddler, payload.signerDid)).toMatchObject({ ok: false, reason: "atom countersignature missing" });
    const joineeRepo = repo();
    const daemonHandle = await seedDaemonDoc(joineeRepo);
    const secretHandle = await seedDaemonDoc(joineeRepo);
    const input = { lightHome: homeOnRepo(joineeRepo), repo: joineeRepo, daemonHandle, secretHandle, vesselSeed: joineeVesselSeed, placeVerifyingKey: key(joineeVesselSeed),
      atomSeed: joineeAtomSeed, vesselDisplayName: "joinee", payload, nexusPubkey: key(joineeVesselSeed),
      };
    // The admit seats no pin in the daemon document: its checkpoint lands first in the secret home, then the dyad, seal
    // and carried acts land beside it, so the cut falls between those two secret-home writes.
    const daemonBefore = JSON.stringify(daemonHandle.doc());
    const original = secretHandle.change.bind(secretHandle);
    let writes = 0;
    const cut = vi.spyOn(secretHandle, "change").mockImplementation(((fn: never) => {
      writes += 1;
      if (writes === 2) throw new Error("cut between secret-home writes");
      return original(fn);
    }) as never);
    await expect(runApplyAdmitPayload(input)).rejects.toThrow("cut between secret-home writes");
    cut.mockRestore();
    expect(writes).toBe(2);
    const first = await runApplyAdmitPayload(input);
    const landed = JSON.stringify(secretHandle.doc());
    const second = await runApplyAdmitPayload(input);
    expect(second).toEqual(first);
    expect(JSON.stringify(secretHandle.doc())).toBe(landed);
    expect(JSON.stringify(daemonHandle.doc())).toBe(daemonBefore);
    const slots = vesselDyads(secretHandle.doc() as never);
    expect(slots).toHaveLength(1);
    expect(slots[0]!.ref.deviceDid).toBe("0x" + key(joineeAtomSeed));
    expect(slots[0]!.edge).toHaveProperty("atomSignature");
    expect(KH.ContactCard.fromBytes(new Uint8Array(Buffer.from(first.contactCardB64, "base64"))).id.toBytes()).toEqual(new Uint8Array(Buffer.from(key(joineeAtomSeed), "hex")));

    // A checkpoint answers only the payload it was cut for: a different admit to the same atom lands its own edge.
    const other = await runDeviceAdmitEdge({ signerSeed: rootSeed, edgeFrontier: await frontierFromFoundingSeed(rootSeed), joineeVerifyingKey: key(joineeAtomSeed),
      personaKelPrefix: face.personaKelPrefix, personaKelChain: chain, hearthTrueName: "hearth-two", personaGroupId: face.personaGroupId,
      meshCabalDocIdHex: face.meshCabalDocIdHex, syncUrl: null, hearthDaemonUrl: place.daemonUrl, personaUrl: face.personaUrl,
      personaActs: await founderAndJoineeActs({ face, signerSeed: rootSeed, founderAtomSeed: atomSeed, joineeKey: key(joineeAtomSeed), chain }) });
    const third = await runApplyAdmitPayload({ ...input, payload: other });
    expect(third.deviceEdge.hearthTrueName).toBe("hearth-two");
    expect(first.deviceEdge.hearthTrueName).toBe("hearth");
  });
});
