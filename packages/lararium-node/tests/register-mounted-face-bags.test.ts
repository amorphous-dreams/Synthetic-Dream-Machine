import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { setMountedFace } from "../src/node-vessel-identity.js";
import { ensureFaceCustodyOfGroup } from "../src/face-route.js";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test, vi } from "vitest";
import { foundTheFace, foundThePlace, runDeviceAdmitEdge } from "@lararium/keyhive";
import { BAG_IDS, DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { personaScopedBagIds } from "@lararium/mesh/persona-scope";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { runFoundTheFace, runInit } from "../src/commands/init.js";
import { standFaceAtom } from "../src/face-atom-store.js";
import { direct } from "./direct-store.js";
import { foundDirect, seatSeedCharter } from "./found-route.js";
import { larDataDir } from "../src/vessel-paths.js";
import { openNodeVessel } from "../src/open-node-vessel.js";
import { seatedCustody, unseatCustody } from "../src/custody-seat.js";

import { founderAndJoineeActs, frontierFromFoundingSeed } from "./admit-acts.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { withMemorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./support/test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;
const capture = vi.hoisted(() => ({
  registerBags: [] as string[][],
  faces: [] as Array<ReadonlyArray<{ readonly personaGroupId: string; readonly registerBags: readonly string[] }>>,
}));

vi.mock("../src/open-daemon-vm.js", () => ({
  openDaemonVm: async (opts: { daemonAuth?: { registerBags?: string[]; joinedFaces?: Array<{ personaGroupId: string; registerBags: string[] }> } }) => {
    const bags = opts.daemonAuth?.registerBags;
    if (!bags) throw new Error("capture-register-bags: daemonAuth.registerBags missing");
    capture.registerBags.push([...bags]);
    capture.faces.push(opts.daemonAuth?.joinedFaces ?? []);
    throw new Error("capture-register-bags");
  },
}));

const foundFace = direct(runFoundTheFace);
const land = direct(runInit);
const roots: string[] = [];
const genesisSource = join(import.meta.dirname, "..", "..", "..", "genesis");
// The vessel's own ground. The live lararium document rests in the Kahu realm and registers only on a
// vessel the realm names (W26); the smoke e2e reads that registration, and this file reads face scoping alone.
const GROUND = [DAEMON_BAG_ID, BAG_IDS.catalog, BAG_IDS.floor] as const;

function scratchRoot(): { root: string; genesisDir: string } {
  const root = mkdtempSync(join(tmpdir(), "register-mounted-face-bags-"));
  roots.push(root);
  const genesisDir = join(root, "genesis");
  cpSync(genesisSource, genesisDir, { recursive: true });
  return { root, genesisDir };
}

async function withScratchRoot<T>(root: string, act: () => Promise<T>): Promise<T> {
  return withLarRoot(root, async () => {
    try {
      return await act();
    } finally {
      setMountedFace(undefined);
      const holder = seatedCustody();
      if (holder) {
        await holder.lock();
        unseatCustody(holder);
      }
    }
  });
}

async function founderForSecondFace() {
  const founderRepo = openRepo({ backend: new MemoryBackend() });
  const vesselSeed = new Uint8Array(32).fill(91);
  const signerSeed = new Uint8Array(32).fill(92);
  const atomSeed = new Uint8Array(32).fill(93);
  const founderKey = faceAtomKeyFromSeed(vesselSeed, "founder-vessel").key;
  const hearthTrueName = "hearth-for-second-face";
  const place = await withMemorySecretHome(await foundThePlace({ repo: founderRepo }), founderRepo);
  const face = await foundTheFace({ lightHome: homeOnRepo(founderRepo), vesselTag: testVesselTagDoor(1),
    repo: founderRepo,
    daemonHandle: place.daemonHandle, secretHandle: place.secretHandle, 
    placeVerifyingKey: founderKey,
    binding: { signerSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) },
    hearthTrueName,
    nexusPubkey: founderKey,
    atomSeed,
  });
  const board = await materializeSharedLarDoc(founderRepo, personaKelBoardDocUrl(founderKey), "board:persona-kel");
  const chain = personaKelChainForPrefix(board.doc(), face.personaKelPrefix);
  if (!chain) throw new Error("second face founder seated no persona KEL chain");
  return {
    groupB: face.personaGroupId,
    admit: async (joineeKey: string) => runDeviceAdmitEdge({
      signerSeed, edgeFrontier: await frontierFromFoundingSeed(signerSeed),
      joineeVerifyingKey: joineeKey,
      personaKelPrefix: face.personaKelPrefix,
      personaKelChain: chain,
      hearthTrueName,
      personaGroupId: face.personaGroupId,
      meshCabalDocIdHex: face.meshCabalDocIdHex,
      syncUrl: null,
      islandDocUrl: null,
      hearthDaemonUrl: place.daemonUrl,
      personaUrl: face.personaUrl,
      personaActs: await founderAndJoineeActs({ face, signerSeed, founderAtomSeed: atomSeed, joineeKey, chain }),
    }),
  };
}

async function captureRegisterBags(root: string): Promise<string[]> {
  const storageDir = larDataDir();
  await expect(openNodeVessel({
    hostId: "register-bags",
    wikiId: "register-bags",
    storageDir,
    projectionRoot: root,
    
    genesisDir: join(root, "genesis"),
  } as never)).rejects.toThrow(/capture-register-bags/);
  const latest = capture.registerBags.at(-1);
  if (!latest) throw new Error("capture-register-bags: openNodeVessel never reached openDaemonVm");
  return latest;
}

function facePlaneBags(personaGroupId: string): string[] {
  const plane = personaScopedBagIds(personaGroupId);
  return [plane.persona, plane.identities, plane.sessions];
}

/** The house's own set names its ground alone, and no bag of any face. Each face that stands open brings its own bags, and nobody else's. */
function assertHouseGroundAlone(registerBags: readonly string[], ...groups: readonly string[]): void {
  expect(registerBags).toEqual(expect.arrayContaining([...GROUND]));
  for (const bag of groups.flatMap(facePlaneBags)) expect(registerBags, `the open names ${bag}, a face's own`).not.toContain(bag);
  const open = capture.faces.at(-1)!;
  expect(open.length, "a face stands open, so its own set gets read").toBeGreaterThan(0);
  for (const face of open) {
    const own = personaScopedBagIds(face.personaGroupId);
    expect(face.registerBags).toEqual(expect.arrayContaining([own.persona, own.intents]));
    for (const bag of groups.filter((group) => group !== face.personaGroupId).flatMap(facePlaneBags)) expect(face.registerBags).not.toContain(bag);
  }
}

afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

describe("registerBags at node open names the house's own ground, and no face's", () => {
  test("a house of one face opens on its ground alone", async () => {
    const { root, genesisDir } = scratchRoot();
    await withScratchRoot(root, async () => {
      await foundDirect({ storageDir: larDataDir(), genesisDir });
      await seatSeedCharter();
      const faceA = await foundFace({ storageDir: larDataDir(), genesisDir });

      const bags = await captureRegisterBags(root);
      assertHouseGroundAlone(bags, faceA.personaGroupId);
    });
  });

  test("a house of two faces names neither's bags, whichever one a person chose", async () => {
    const { root, genesisDir } = scratchRoot();
    await withScratchRoot(root, async () => {
      await foundDirect({ storageDir: larDataDir(), genesisDir });
      await seatSeedCharter();
      const faceA = await foundFace({ storageDir: larDataDir(), genesisDir });

      const founderB = await founderForSecondFace();
      await ensureFaceCustodyOfGroup(founderB.groupB);
      const atomSeedB = await standFaceAtom(founderB.groupB);
      const atomB = faceAtomKeyFromSeed(atomSeedB, founderB.groupB);
      const payload = await founderB.admit(atomB.key);
      await land({
        storageDir: larDataDir(),
        genesisDir,
        force: true,
        admitPayload: payload,
        custody: { slots: [] },
      });

      setMountedFace(0);                         // the unlock names the face the composition mounts: A
      const bags = await captureRegisterBags(root);
      assertHouseGroundAlone(bags, faceA.personaGroupId, founderB.groupB);
    });
  });
});
