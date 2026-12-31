/** face-join-pair — an admit a founding device signs, applied by the joining one: the door it names reaches the joinee's boot. */
import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { describe, test, expect } from "vitest";
import { tiddlerText } from "@lararium/mesh/base-doc";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { withMemorySecretHome, memorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./support/test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;
const HEARTH = "bafkreift7cvcpxxqusdb4lkxsxnt3mzv5uip6tpytinrh7ibgrvu7ceqwa";

describe("an admit, applied", () => {
  test("an applied admit returns the door, and pins no singular door entry on the joinee's daemon doc", async () => {
    // The REAL path (no hand-shaped inception): a founder founds the place and the face, issues the admit through `runDeviceAdmitEdge`,
    // and the joinee applies it. The apply refuses a bundle whose KEL carries no verified lineage or whose log is unfounded.
    const { openRepo } = await import("@lararium/mesh/automerge-repo");
    const { MemoryBackend } = await import("@lararium/mesh/document-backend");
    const { foundThePlace, foundTheFace, runApplyAdmitPayload, runDeviceAdmitEdge } = await import("@lararium/keyhive");
    const { DAEMON_BAG_ID } = await import("@lararium/mesh/lar-uris");
    const { seedDaemonDoc } = await import("@lararium/mesh/social-seed");
    const { materializeSharedLarDoc, personaKelBoardDocUrl } = await import("@lararium/mesh/deterministic-doc");
    const { personaKelChainForPrefix } = await import("@lararium/mesh/persona-kel-board");
    const { groupSecretOpenerFromSeed } = await import("@lararium/mesh/persona-group-secret");
    const { founderAndJoineeActs, frontierFromFoundingSeed } = await import("./admit-acts.js");

    const HEARTH_DOOR = "automerge:2fakeHearthDoorUrl000000000";
    const key = (seed: Uint8Array) => groupSecretOpenerFromSeed(seed).deviceKey;
    const founderRepo = openRepo({ backend: new MemoryBackend() });
    const founderSeed = new Uint8Array(32).fill(81), signerSeed = new Uint8Array(32).fill(82);
    const atomSeed = new Uint8Array(32).fill(83), joineeAtom = new Uint8Array(32).fill(72);
    const founder = await withMemorySecretHome(await foundThePlace({ repo: founderRepo }), founderRepo);
    const face = await foundTheFace({ lightHome: homeOnRepo(founderRepo), vesselTag: testVesselTagDoor(1),
      repo: founderRepo, daemonHandle: founder.daemonHandle, secretHandle: founder.secretHandle, placeVerifyingKey: key(founderSeed), vesselDisplayName: "founder",
      binding: { mode: "self-stood", signerSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: HEARTH, nexusPubkey: key(founderSeed), atomSeed,
    });
    const board = await materializeSharedLarDoc(founderRepo, personaKelBoardDocUrl(key(founderSeed)), "board:persona-kel");
    const chain = personaKelChainForPrefix(board.doc(), face.personaKelPrefix)!;
    const personaActs = await founderAndJoineeActs({ face, signerSeed, founderAtomSeed: atomSeed, joineeKey: key(joineeAtom), chain });
    const payload = await runDeviceAdmitEdge({
      signerSeed, joineeVerifyingKey: key(joineeAtom), personaKelPrefix: face.personaKelPrefix, personaKelChain: chain, personaActs,
      edgeFrontier: await frontierFromFoundingSeed(signerSeed), hearthTrueName: HEARTH, personaGroupId: face.personaGroupId,
      meshCabalDocIdHex: face.meshCabalDocIdHex, syncUrl: null, hearthDaemonUrl: HEARTH_DOOR, personaUrl: face.personaUrl,
    });
    const repo = openRepo({ backend: new MemoryBackend() });
    const applied = await runApplyAdmitPayload({ lightHome: homeOnRepo(repo), repo, atomSeed: joineeAtom, daemonHandle: await seedDaemonDoc(repo), ...await memorySecretHome(repo), vesselDisplayName: "a joining leaf", nexusPubkey: key(founderSeed), payload });

    // The RESULT carries it into this boot's bootstrap …
    expect(applied.hearthDaemonUrl).toBe(HEARTH_DOOR);

    // … and the joinee's daemon doc pins no singular door entry (pin step 6 burned the unread write).
    const daemon = await repo.find(applied.daemonUrl as never);
    const held = tiddlerText((daemon.doc() as { tiddlers?: Record<string, never> })?.tiddlers?.[`${DAEMON_BAG_ID}/hearth/daemon-url`]);
    expect(held).toBeNull();
  });
});
