import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { ensureFaceCustodyOfGroup } from "../src/face-route.js";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AutomergeUrl } from "@automerge/automerge-repo";
import { afterAll, describe, expect, test } from "vitest";
import { runDeviceAdmitEdge, foundTheFace, foundThePlace } from "@lararium/keyhive";
import { DAEMON_BAG_ID, PERSONA_NAMESPACE } from "@lararium/mesh/lar-uris";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { documentIdToBinary, parseAutomergeUrl } from "@automerge/automerge-repo";
import { standVesselHives } from "@lararium/keyhive/vessel-hives";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { openHiveFiles } from "../src/hive-files.js";
import { carriageDocUrl, crossroadsDocUrl, kapaeAntigenDocUrl, materializeSharedLarDoc, personaKelBoardDocUrl, publicationDocUrl, realmAnnounceDocUrl, whoBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { hex } from "@lararium/mesh/crypto";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { personaScopedBagIds } from "@lararium/mesh/persona-scope";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { runFoundTheFace, runInit } from "../src/commands/init.js";
import { seatedCustody, unseatCustody } from "../src/custody-seat.js";
import { loadFaceAtomOfGroup, keepFaceAtom, standFaceAtom } from "../src/face-atom-store.js";
import { loadIdentityAnchors } from "../src/identity-anchors.js";
import { ownedStore, vesselPlace } from "../src/owned-store.js";
import { nodeNexusIsland } from "../src/nexus-standing.js";
import { loadVesselVerifyingKey } from "../src/node-vessel-identity.js";
import { larBootstrapPath, larDataDir } from "../src/vessel-paths.js";
import { direct } from "./direct-store.js";
import { foundDirect, seatSeedCharter } from "./found-route.js";

import { founderAndJoineeActs, frontierFromFoundingSeed } from "./admit-acts.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { mintSecretHomeAddress, standSecretHome } from "@lararium/mesh/secret-home";
import { readSocialBootstrap } from "../src/social-bootstrap.js";
import { testFaceCard } from "./support/test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;
const genesisSource = join(import.meta.dirname, "..", "..", "..", "genesis");
const foundFace = direct(runFoundTheFace);
const land = direct(runInit);
const roots: string[] = [];
let sharedPayload: Awaited<ReturnType<typeof runDeviceAdmitEdge>>;
let sharedSeedB: Uint8Array;
/** The singular titles a founding or admit once pinned for "the" mounted face; pin step 6 burned every one. */
const mountPins = [
  `${PERSONA_NAMESPACE}/binding/signer-did`, `${PERSONA_NAMESPACE}/binding/persona-kel-prefix`, `${PERSONA_NAMESPACE}/delegation/self`,
  `${PERSONA_NAMESPACE}/hearth/true-name`, `${PERSONA_NAMESPACE}/persona-group/group-id`,
] as const;
const NO_PINS = Object.fromEntries(mountPins.map((title) => [title, "null"]));

function scratchRoot(): { root: string; genesisDir: string } {
  const root = mkdtempSync(join(tmpdir(), "lar-holds-a-lands-b-"));
  roots.push(root);
  const genesisDir = join(root, "genesis");
  cpSync(genesisSource, genesisDir, { recursive: true });
  return { root, genesisDir };
}

function packedBootstrap(): Record<string, { text: string }> {
  return readSocialBootstrap(larBootstrapPath());
}

async function daemonMountPins(): Promise<Record<string, string>> {
  const daemonUrl = packedBootstrap()[DAEMON_BAG_ID]?.text;
  if (!daemonUrl) throw new Error("the place names no daemon doc");
  return ownedStore(larDataDir(), await vesselPlace(), async (repo) => {
    const daemon = await repo.find<LarDoc>(daemonUrl as AutomergeUrl);
    return Object.fromEntries(mountPins.map((title) => [title, JSON.stringify(daemon.doc()!.tiddlers[title] ?? null)]));
  });
}

async function founderForB() {
  // A second repo founds B and signs the edge to the atom held by the joining place.
  const vesselSeed = new Uint8Array(32).fill(91);
  const signerSeed = new Uint8Array(32).fill(92);
  const atomSeed = new Uint8Array(32).fill(93);
  const founderKey = faceAtomKeyFromSeed(vesselSeed, "founder-vessel").key;
  // The founder and the joining place stand on one Nexus. The founder keeps a place hive of its own and serves that Nexus's
  // boards, as a vessel there does, and no other.
  const nexus = nodeNexusIsland({ ownVesselKey: await loadVesselVerifyingKey() });
  const dir = mkdtempSync(join(tmpdir(), "lar-founder-b-"));
  roots.push(dir);
  const served = new Set([crossroadsDocUrl, whoBoardDocUrl, kapaeAntigenDocUrl, personaKelBoardDocUrl, carriageDocUrl, realmAnnounceDocUrl, publicationDocUrl]
    .map((board) => hex(documentIdToBinary(parseAutomergeUrl(board(nexus)).documentId)!).padEnd(64, "0")));
  const hives = await standVesselHives(
    { seed: async () => Uint8Array.from(vesselSeed), rests: await openHiveFiles(join(dir, "place")), serves: (address) => served.has(address) },
    (where, error) => { throw new Error(where, { cause: error }); },
  );
  const founderRepo = openRepo({ backend: hives.backend });
  const hearthTrueName = "hearth-for-face-b";
  const place = await foundThePlace({ repo: founderRepo });
  const secret = await standSecretHome(founderRepo, mintSecretHomeAddress());
  const face = await foundTheFace({ lightHome: homeOnRepo(founderRepo), vesselTag: testVesselTagDoor(1),
    repo: founderRepo, daemonHandle: place.daemonHandle, secretHandle: secret.handle,
    placeVerifyingKey: founderKey, vesselDisplayName: "founder B",
    binding: { mode: "self-stood", signerSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName,
    nexusPubkey: nexus, atomSeed,
  });
  const board = await materializeSharedLarDoc(founderRepo, personaKelBoardDocUrl(nexus), "board:persona-kel");
  const chain = personaKelChainForPrefix(board.doc(), face.personaKelPrefix);
  if (!chain) throw new Error("founder B seated no persona KEL chain");
  // The answer carries the founder's island beside the signed edge, as `carriedAdmitOfFleetJoin` builds it.
  const admit = async (joineeKey: string) => ({ ...await runDeviceAdmitEdge({
    signerSeed, edgeFrontier: await frontierFromFoundingSeed(signerSeed), joineeVerifyingKey: joineeKey,
    personaKelPrefix: face.personaKelPrefix, personaKelChain: chain,
    hearthTrueName, personaGroupId: face.personaGroupId,
    meshCabalDocIdHex: face.meshCabalDocIdHex,
    syncUrl: null, islandDocUrl: null,
    hearthDaemonUrl: place.daemonUrl, personaUrl: face.personaUrl,
    personaActs: await founderAndJoineeActs({ face, signerSeed, founderAtomSeed: atomSeed, joineeKey, chain }),
  }), hearthIslandKind: "charter" as const, hearthIslandScope: nexus });
  return { groupB: face.personaGroupId, admit };
}

afterAll(async () => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

async function inScratchRoot(root: string, act: () => Promise<void>): Promise<void> {
  await withLarRoot(root, async () => {
    try { await act(); }
    finally {
      const holder = seatedCustody();
      if (holder) { await holder.lock(); unseatCustody(holder); }
    }
  });
}

describe("a node holds A while B lands", () => {
  test("an admit stands B at h1 beside A and preserves every An entry; neither seats a singular pin", async () => {
    const { root, genesisDir } = scratchRoot();
    await inScratchRoot(root, async () => {
      await foundDirect({ storageDir: larDataDir(), genesisDir });
      await seatSeedCharter();
      const faceA = await foundFace({ storageDir: larDataDir(), genesisDir });
      const groupA = faceA.personaGroupId;
      const anchorsA = await loadIdentityAnchors(0);
      const seedA = await loadFaceAtomOfGroup(groupA);
      if (!anchorsA || !seedA) throw new Error("face A did not finish founding");
      const atomA = faceAtomKeyFromSeed(seedA, groupA);
      const before = packedBootstrap();
      const planesA = personaScopedBagIds(groupA);
      const planeTitlesA = [planesA.identities, planesA.circles, planesA.sessions, planesA.persona];
      const planeEntriesA = Object.fromEntries(planeTitlesA.map((title) => [title, before[title]]));
      expect(await daemonMountPins(), "A's founding seats no singular pin").toEqual(NO_PINS);

      const founder = await founderForB();
      const groupB = founder.groupB;
      await ensureFaceCustodyOfGroup(groupB);
      const seedB = await standFaceAtom(groupB);
      const atomB = faceAtomKeyFromSeed(seedB, groupB);
      const payload = await founder.admit(atomB.key);
      sharedPayload = payload;
      sharedSeedB = Uint8Array.from(seedB);

      await land({ storageDir: larDataDir(), genesisDir, force: true, admitPayload: payload, custody: { slots: [] } });

      // A's anchors (its mount entry), atom and planes remain exactly as they stood.
      expect(await loadIdentityAnchors(0)).toEqual(anchorsA);
      expect(await loadFaceAtomOfGroup(groupA)).toEqual(seedA);
      const after = packedBootstrap();
      for (const title of planeTitlesA) expect(after[title]).toEqual(planeEntriesA[title]);
      expect(await daemonMountPins(), "B's admit seats no singular pin").toEqual(NO_PINS);

      // B receives its own compartment and its own mount entry beside A's.
      expect((await loadIdentityAnchors(1))?.personaGroupId).toBe(groupB);
      expect(await loadFaceAtomOfGroup(groupB)).toEqual(seedB);
      expect(seedB).not.toEqual(seedA);
      const planesB = personaScopedBagIds(groupB);
      for (const title of [planesB.identities, planesB.circles, planesB.sessions, planesB.persona]) {
        expect(after[title]?.text).toBeTruthy();
      }
      expect((await loadIdentityAnchors(1))?.deviceEdge?.deviceVerifyingKey).toBe(atomB.key);
      expect(atomB.key).not.toBe(atomA.key);
    });
  });

  test("the same admit lands B at h0 on a faceless place", async () => {
    const { root, genesisDir } = scratchRoot();
    await inScratchRoot(root, async () => {
      await foundDirect({ storageDir: larDataDir(), genesisDir });
      const payload = sharedPayload;
      if (!payload || !sharedSeedB) throw new Error("the B admit did not stand in the first case");
      await ensureFaceCustodyOfGroup(payload.personaGroupId);
      await keepFaceAtom(payload.personaGroupId, sharedSeedB);
      await land({ storageDir: larDataDir(), genesisDir, force: true, admitPayload: payload, custody: { slots: [] } });
      expect((await loadIdentityAnchors(0))?.personaGroupId).toBe(payload.personaGroupId);
      const packed = packedBootstrap();
      const planes = personaScopedBagIds(payload.personaGroupId);
      for (const title of [planes.identities, planes.circles, planes.sessions, planes.persona]) {
        expect(packed[title]?.text).toBeTruthy();
      }
      // The face's mount entry rests whole in its own anchors; the daemon doc pins nothing for it.
      expect((await loadIdentityAnchors(0))?.deviceEdge).toBeTruthy();
      expect(await daemonMountPins()).toEqual(NO_PINS);
    });
  });
});
