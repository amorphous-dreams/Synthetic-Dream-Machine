import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
/**
 * THE VESSEL'S SECRET HOME, BY PLACEMENT (operator ruling 2026-11-09, "placement over patterns"). Group-secret seals,
 * dyads and Keyhive cap event bytes rest in one private document of the place's hive. The founding order: custody seats,
 * the place's hive takes the home, its address lands in custody after the document flushed, and only then does any seal,
 * dyad or cap event write.
 */
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decodeChange, getAllChanges } from "@automerge/automerge";
import type { AutomergeUrl } from "@automerge/automerge-repo";
import { afterAll, describe, expect, test } from "vitest";
import { foundTheFace, foundThePlace, runDeviceAdmitEdge } from "@lararium/keyhive";
import { DAEMON_BAG_ID, SECRET_HOME_ID } from "@lararium/mesh/lar-uris";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { SecretHomeUnavailable } from "@lararium/mesh/secret-home";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { groupSecretSealTitle } from "@lararium/mesh/persona-group-secret";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { vesselStandingOf, PLACE_FACELESS } from "@lararium/mesh/answer-home";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { plainRecord } from "@lararium/mesh/stored-value";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { runFoundTheFace, runInit } from "../src/commands/init.js";
import { seatedCustody, unseatCustody } from "../src/custody-seat.js";
import { ensureFaceCustodyOfGroup } from "../src/face-route.js";
import { standFaceAtom } from "../src/face-atom-store.js";
import { holdStore as ownedStore } from "./direct-store.js";
import { SECRET_HOME_FILE, openVesselSecretHome, readSecretHomeAddress, standVesselSecretHome } from "../src/secret-home-store.js";
import { larBootstrapPath, larDataDir, larIdentityDir } from "../src/vessel-paths.js";
import { direct } from "./direct-store.js";
import { foundDirect, seatSeedCharter } from "./found-route.js";
import { founderAndJoineeActs, frontierFromFoundingSeed } from "./admit-acts.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { readSocialBootstrap } from "../src/social-bootstrap.js";
import { testFaceCard } from "./support/test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const genesisSource = join(import.meta.dirname, "..", "..", "..", "genesis");
const foundFace = direct(runFoundTheFace);
const land = direct(runInit);
const roots: string[] = [];

function scratchRoot(): { root: string; genesisDir: string } {
  const root = mkdtempSync(join(tmpdir(), "lar-secret-home-"));
  roots.push(root);
  const genesisDir = join(root, "genesis");
  cpSync(genesisSource, genesisDir, { recursive: true });
  return { root, genesisDir };
}

afterAll(() => { for (const root of roots) rmSync(root, { recursive: true, force: true }); });

async function inScratchRoot(root: string, act: () => Promise<void>): Promise<void> {
  await withLarRoot(root, async () => {
    try { await act(); }
    finally {
      const holder = seatedCustody();
      if (holder) { await holder.lock(); unseatCustody(holder); }
    }
  });
}

function packedBootstrap(): Record<string, { text: string }> {
  return readSocialBootstrap(larBootstrapPath());
}

/** Every file under `dir`, recursively. */
function filesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) out.push(...filesUnder(path));
    else if (st.isFile()) out.push(path);
  }
  return out;
}

/** The vessel's standing as its custody door reads it: the door opens the home its custody names. */
const standingNow = () => vesselStandingOf(async () => { await ownedStore(larDataDir(), openVesselSecretHome); return true; });

const holds = (hay: Buffer, needle: Buffer): boolean => hay.indexOf(needle) >= 0;

/** A founder B on its own memory-only Repo, signing an admit to a joinee atom. */
async function founderForB() {
  const founderRepo = openRepo({ backend: new MemoryBackend() });
  const vesselSeed = new Uint8Array(32).fill(71);
  const signerSeed = new Uint8Array(32).fill(72);
  const atomSeed = new Uint8Array(32).fill(73);
  const founderKey = faceAtomKeyFromSeed(vesselSeed, "founder-vessel").key;
  const hearthTrueName = "hearth-for-secret-home";
  const place = await foundThePlace({ repo: founderRepo });
  const face = await foundTheFace({ lightHome: homeOnRepo(founderRepo), vesselTag: testVesselTagDoor(1),
    repo: founderRepo, daemonHandle: place.daemonHandle, ...(await memorySecretHome(founderRepo)),
    placeVerifyingKey: founderKey, vesselDisplayName: "founder B",
    binding: { mode: "self-stood", signerSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName,
    nexusPubkey: founderKey, atomSeed,
  });
  const board = await materializeSharedLarDoc(founderRepo, personaKelBoardDocUrl(founderKey), "board:persona-kel");
  const chain = personaKelChainForPrefix(board.doc(), face.personaKelPrefix);
  if (!chain) throw new Error("founder B seated no persona KEL chain");
  const admit = async (joineeKey: string) => runDeviceAdmitEdge({
    signerSeed, edgeFrontier: await frontierFromFoundingSeed(signerSeed), joineeVerifyingKey: joineeKey,
    personaKelPrefix: face.personaKelPrefix, personaKelChain: chain,
    hearthTrueName, personaGroupId: face.personaGroupId,
    meshCabalDocIdHex: face.meshCabalDocIdHex,
    syncUrl: null, islandDocUrl: null,
    hearthDaemonUrl: place.daemonUrl, personaUrl: face.personaUrl,
    personaActs: await founderAndJoineeActs({ face, signerSeed, founderAtomSeed: atomSeed, joineeKey, chain }),
  });
  return { groupB: face.personaGroupId, admit };
}

describe("the vessel's secret home, by placement", () => {
  test("RED ORDER: the address lands in custody only after the home flushed: a flush that dies leaves custody naming none", async () => {
    const { root, genesisDir } = scratchRoot();
    await inScratchRoot(root, async () => {
      // The place founding stood custody and minted no home (the face mints it).
      await foundDirect({ storageDir: larDataDir(), genesisDir });
      expect(existsSync(join(larIdentityDir(), SECRET_HOME_FILE))).toBe(false);
      await ownedStore(larDataDir(), async (repo) => {
        const flush = repo.flush.bind(repo);
        let named: boolean | null = null;
        repo.flush = async () => { named = existsSync(join(larIdentityDir(), SECRET_HOME_FILE)); throw new Error("the disk died under the flush"); };
        await expect(standVesselSecretHome(repo)).rejects.toThrow(/the disk died under the flush/);
        expect(named, "no record stood while the home flushed").toBe(false);
        repo.flush = flush;
      });
      expect(await readSecretHomeAddress()).toBeNull();
      // CONTROL: a flush that lands leaves the address in custody, naming the home it stood.
      const id = await ownedStore(larDataDir(), async (repo) => (await standVesselSecretHome(repo)).handle.documentId);
      expect((await readSecretHomeAddress())?.documentId).toBe(id);
    });
  });

  test("RED (Gaia Thursday): a place founding (a herm, no face) mints no secret home; its custody record names none, and the vessel stands `place-faceless`", async () => {
    const { root, genesisDir } = scratchRoot();
    await inScratchRoot(root, async () => {
      await foundDirect({ storageDir: larDataDir(), genesisDir });
      expect(await readSecretHomeAddress()).toBeNull();
      expect(existsSync(join(larIdentityDir(), SECRET_HOME_FILE))).toBe(false);
      await expect(ownedStore(larDataDir(), openVesselSecretHome)).rejects.toBeInstanceOf(SecretHomeUnavailable);
      const standing = await standingNow();
      expect(standing).toMatchObject({ name: "VesselUnavailable", refusal: PLACE_FACELESS });
    });
  });

  test("CONTROL (hearth founding): the face's founding mints the secret home alone, and the vessel stands open over it", async () => {
    const { root, genesisDir } = scratchRoot();
    await inScratchRoot(root, async () => {
      await foundDirect({ storageDir: larDataDir(), genesisDir });
      await seatSeedCharter();
      await foundFace({ storageDir: larDataDir(), genesisDir });
      const address = await readSecretHomeAddress();
      expect(address?.documentId).toBeDefined();
      expect(Object.keys(address ?? {})).toEqual(["documentId"]);
      expect(await standingNow()).toBeNull();
    });
  });

  test("no secret family's bytes reach any plaintext file under the root after a founding, an admission and a restart", async () => {
    const { root, genesisDir } = scratchRoot();
    await inScratchRoot(root, async () => {
      await foundDirect({ storageDir: larDataDir(), genesisDir });
      await seatSeedCharter();
      const faceA = await foundFace({ storageDir: larDataDir(), genesisDir });
      // An admission lands face B beside A: its dyad, seal and cap events rest in the same home.
      const founder = await founderForB();
      await ensureFaceCustodyOfGroup(founder.groupB);
      const seedB = await standFaceAtom(founder.groupB);
      const payload = await founder.admit(faceAtomKeyFromSeed(seedB, founder.groupB).key);
      await land({ storageDir: larDataDir(), genesisDir, force: true, admitPayload: payload, custody: { slots: [] } });

      // THE RESTART: a fresh holder reopens the home from its custody record alone.
      const secrets = await ownedStore(larDataDir(), async (repo) => {
        const home = await openVesselSecretHome(repo);
        const records = Object.entries(home.handle.doc()!.tiddlers).map(([title, rec]) => ({ title, text: String(plainRecord(rec as never).tiddler.text ?? "") }));
        const daemonUrl = packedBootstrap()[DAEMON_BAG_ID]!.text;
        const daemonTitles = Object.keys((await repo.find<LarDoc>(daemonUrl as AutomergeUrl)).doc()!.tiddlers);
        // THE HOME'S OWN HISTORY: each op that wrote or took off a key of the home, in the order the changes landed.
        const ops = getAllChanges(home.handle.doc()!).flatMap((bytes) => decodeChange(bytes).ops
          .filter((op) => typeof op.key === "string" && op.key.startsWith("lar:///"))
          .map((op) => ({ key: String(op.key), action: op.action })));
        return { records, documentId: home.handle.documentId, daemonTitles, ops };
      });
      const titles = secrets.records.map((r) => r.title);
      // The setup took: both faces' seals, at least one dyad, and cap events rest in the home.
      expect(titles).toContain(groupSecretSealTitle(faceA.personaGroupId));
      expect(titles).toContain(groupSecretSealTitle(founder.groupB));
      expect(titles.some((t) => t.includes("/dreamnet/dyad/"))).toBe(true);
      expect(titles.some((t) => t.startsWith(`${SECRET_HOME_ID}/cap/`))).toBe(true);
      // THE LANDSECRET WALK (seven writes in ceremony-core): each checkpoint wrote its record and retired it, so the history holds its put
      // AND its delete while the standing home holds none; each seal and each dyad stands once, and each cap event stands under its own cid.
      for (const prefix of ["lar:///ha.ka.ba/dreamnet/face-founding-checkpoint/", "lar:///ha.ka.ba/dreamnet/apply-admit-checkpoint/"]) {
        const walked = secrets.ops.filter((op) => op.key.startsWith(prefix));
        expect(walked.some((op) => op.action === "makeMap"), `a ${prefix} record was written`).toBe(true);
        expect(walked.some((op) => op.action === "del"), `a ${prefix} record was retired`).toBe(true);
        expect(titles.filter((t) => t.startsWith(prefix)), `no ${prefix} record stands after its retire`).toEqual([]);
      }
      expect(new Set(titles).size, "every record of the home stands once").toBe(titles.length);
      expect(titles.filter((t) => t === groupSecretSealTitle(faceA.personaGroupId)), "face A's seal stands once").toHaveLength(1);
      expect(titles.filter((t) => t === groupSecretSealTitle(founder.groupB)), "face B's seal stands once").toHaveLength(1);
      const dyads = titles.filter((t) => t.includes("/dreamnet/dyad/"));
      expect(dyads.length, "each face's dyad stands").toBeGreaterThanOrEqual(2);
      const acts = titles.filter((t) => t.startsWith("lar:///ha.ka.ba/dreamnet/persona-act/"));
      expect(acts.length, "the joinee's persona acts rest in the home").toBeGreaterThan(0);
      const caps = titles.filter((t) => t.startsWith(`${SECRET_HOME_ID}/cap/`));
      expect(new Set(caps).size, "each cap event rests under its own cid, none twice").toBe(caps.length);
      // None of them rests in the daemon document.
      expect(secrets.daemonTitles.filter((t) => titles.includes(t))).toEqual([]);

      // No file under the root carries any of their bytes.
      const needles = secrets.records.map((r) => r.text).filter((t) => t.length >= 32).map((t) => Buffer.from(t, "utf8"));
      expect(needles.length).toBeGreaterThanOrEqual(titles.length - 1);
      const scan = (): string[] => filesUnder(root).filter((f) => !f.startsWith(genesisDir)).filter((f) => { const bytes = readFileSync(f); return needles.some((n) => holds(bytes, n)); });
      expect(scan()).toEqual([]);
      // CONTROL: the scan sees a secret written in the clear.
      const planted = join(larDataDir(), "planted-clear");
      writeFileSync(planted, needles[0]!);
      expect(scan()).toEqual([planted]);
      rmSync(planted);
    });
  });
});
