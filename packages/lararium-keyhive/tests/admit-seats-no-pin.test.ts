import { homeOnRepo } from "./face-home-fixture.js";
import { describe, expect, test } from "vitest";
import { memoryRepo } from "./memory-repo.js";
import { DAEMON_BAG_ID, PERSONA_NAMESPACE } from "@lararium/mesh/lar-uris";
import { groupSecretOpenerFromSeed, groupSecretSealTitle } from "@lararium/mesh/persona-group-secret";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { seedDaemonDoc } from "@lararium/mesh/social-seed";
import { vesselDyads } from "@lararium/mesh/dyad";
import { PERSONA_ACT_ENTRY_PREFIX } from "@lararium/mesh/persona-act-board";
import { founderAndJoineeActs, frontierFromFoundingSeed } from "./admit-acts.js";
import { foundTheFace, foundThePlace, runApplyAdmitPayload, runDeviceAdmitEdge } from "../src/index.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { withMemorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

/** The singular titles an admit once pinned for "the" mounted face (pin step 6 burned them): no admit writes any. */
const BURNED_PINS = [
  `${PERSONA_NAMESPACE}/binding/signer-did`, `${PERSONA_NAMESPACE}/hearth/true-name`, `${PERSONA_NAMESPACE}/delegation/self`,
  `${PERSONA_NAMESPACE}/binding/persona-kel-prefix`, `${PERSONA_NAMESPACE}/persona-group/group-id`, `${DAEMON_BAG_ID}/sentinel/mesh-cabal/doc-id`,
  `${DAEMON_BAG_ID}/hearth/daemon-url`,
];
const key = (seed: Uint8Array) => groupSecretOpenerFromSeed(seed).deviceKey;
const repo = () => memoryRepo();

async function admitInput() {
  const founderRepo = repo();
  const founderSeed = new Uint8Array(32).fill(41);
  const signerSeed = new Uint8Array(32).fill(42);
  const atomSeed = new Uint8Array(32).fill(43);
  const founder = await withMemorySecretHome(await foundThePlace({ repo: founderRepo }), founderRepo);
  const face = await foundTheFace({ lightHome: homeOnRepo(founderRepo), vesselTag: testVesselTagDoor(1),
    repo: founderRepo, daemonHandle: founder.daemonHandle, secretHandle: founder.secretHandle, placeVerifyingKey: key(founderSeed),
    vesselDisplayName: "founder", binding: { mode: "self-stood", signerSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) },
    hearthTrueName: "hearth", nexusPubkey: key(founderSeed), atomSeed: new Uint8Array(32).fill(44),
  });
  const board = await materializeSharedLarDoc(founderRepo, personaKelBoardDocUrl(key(founderSeed)), "board:persona-kel");
  const chain = personaKelChainForPrefix(board.doc(), face.personaKelPrefix);
  if (!chain) throw new Error("founder KEL chain absent");
  const payload = await runDeviceAdmitEdge({
    signerSeed, edgeFrontier: await frontierFromFoundingSeed(signerSeed), joineeVerifyingKey: key(atomSeed), personaKelPrefix: face.personaKelPrefix,
    personaKelChain: chain, hearthTrueName: "hearth", personaGroupId: face.personaGroupId,
    meshCabalDocIdHex: face.meshCabalDocIdHex, syncUrl: null,
    hearthDaemonUrl: founder.daemonUrl, personaUrl: face.personaUrl,
    personaActs: await founderAndJoineeActs({ face, signerSeed, founderAtomSeed: new Uint8Array(32).fill(44), joineeKey: key(atomSeed), chain }),
  });
  const joineeRepo = repo();
  const daemonHandle = await seedDaemonDoc(joineeRepo);
  const secretHandle = await seedDaemonDoc(joineeRepo);
  return { lightHome: homeOnRepo(joineeRepo), repo: joineeRepo, daemonHandle, secretHandle, atomSeed, vesselDisplayName: "joinee", payload, nexusPubkey: key(founderSeed) };
}

describe("an admitted face seats no singular pin", () => {
  test("RED before the burn: an admit writes none of the singular titles; its seal, dyad and carried acts rest in the secret home", async () => {
    const input = await admitInput();
    const applied = await runApplyAdmitPayload(input);
    for (const title of BURNED_PINS) expect(input.daemonHandle.doc()?.tiddlers[title], `${title} stays unwritten`).toBeUndefined();
    // The face's mount entry travels in the RESULT, for the shore to rest in the face's own anchors.
    expect(applied.deviceEdge.hearthTrueName).toBe("hearth");
    expect(applied.hearthDaemonUrl).toBe(input.payload.hearthDaemonUrl);
    expect(input.secretHandle.doc()?.tiddlers[groupSecretSealTitle(input.payload.personaGroupId)]).toBeDefined();
    expect(vesselDyads(input.secretHandle.doc()!)).toHaveLength(1);
    expect(Object.keys(input.daemonHandle.doc()?.tiddlers ?? {}).some((title) => title.startsWith(PERSONA_ACT_ENTRY_PREFIX))).toBe(false);
    expect(vesselDyads(input.daemonHandle.doc()!)).toHaveLength(0);
    // The carried persona acts rest in the secret home until the plane syncs: every act the payload carried, none in the daemon document.
    const carried = Object.keys(input.secretHandle.doc()?.tiddlers ?? {}).filter((title) => title.startsWith(PERSONA_ACT_ENTRY_PREFIX));
    expect(carried.length).toBe(input.payload.personaActs.length);
  });

  test("an admit beside a standing face leaves that face's records byte-unchanged", async () => {
    const input = await admitInput();
    const standing = `${DAEMON_BAG_ID}/standing-face-witness`;
    input.daemonHandle.change((doc) => {
      doc.tiddlers[standing] = { tiddler: { title: standing, text: "worn-face", kind: "sentinel" }, meta: { authority: "test" } } as never;
    });
    const before = JSON.stringify(input.daemonHandle.doc()?.tiddlers[standing]);
    await runApplyAdmitPayload(input);
    expect(JSON.stringify(input.daemonHandle.doc()?.tiddlers[standing])).toBe(before);
    expect(vesselDyads(input.secretHandle.doc()!)).toHaveLength(1);
  });
});
