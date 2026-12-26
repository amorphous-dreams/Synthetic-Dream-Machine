import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
/**
 * THE VESSEL'S SECRET HOME, BY PLACEMENT (operator ruling 2026-11-09, "placement over patterns"). Group-secret seals,
 * dyads and Keyhive cap event bytes rest in one vessel-held document, sealed under the held key the vessel's custody
 * keeps. The founding order: custody seats, the home enrolls on the holder's rest (mapped BEFORE its first byte), its
 * address lands in custody after the document rests, and only then does any seal, dyad or cap event write.
 */
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decodeChange, getAllChanges } from "@automerge/automerge";
import { Repo, type AutomergeUrl, type Chunk, type StorageAdapterInterface, type StorageKey } from "@automerge/automerge-repo";
import { afterAll, describe, expect, test } from "vitest";
import { foundTheFace, foundThePlace, runDeviceAdmitEdge } from "@lararium/keyhive";
import { DAEMON_BAG_ID, SECRET_HOME_ID } from "@lararium/mesh/lar-uris";
import { SealedDocumentStore } from "@lararium/mesh/sealed-doc-store";
import { bindSecretHomeRest, vesselHeldHomes } from "@lararium/mesh/secret-home";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { groupSecretSealTitle } from "@lararium/mesh/persona-group-secret";
import { makeIslandRepo } from "@lararium/mesh/island-repo-door";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { vesselStandingOf, PLACE_FACELESS } from "@lararium/mesh/answer-home";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { plainRecord } from "@lararium/mesh/stored-value";
import { type HeldRestKey } from "@lararium/mesh/held-rest-key";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { runFoundTheFace, runInit } from "../src/commands/init.js";
import { seatedCustody, unseatCustody } from "../src/custody-seat.js";
import { ensureFaceCustodyOfGroup } from "../src/face-route.js";
import { standFaceAtom } from "../src/face-atom-store.js";
import { ownedStore } from "../src/owned-store.js";
import { SECRET_HOME_FILE, openVesselSecretHome, readSecretHomeAddress, standVesselSecretHome } from "../src/secret-home-store.js";
import { larBootstrapPath, larDataDir, larIdentityDir } from "../src/vessel-paths.js";
import { nodeFateStorage } from "../src/vessel-fate-storage.js";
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
const MAGIC = [0x85, 0x6f, 0x4a, 0x83];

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

const holds = (hay: Buffer, needle: Buffer): boolean => hay.indexOf(needle) >= 0;

/** A founder B on its own storage-less Repo, signing an admit to a joinee atom. */
async function founderForB() {
  const founderRepo = makeIslandRepo({ docsPort: new MessageChannel().port1 });
  const vesselSeed = new Uint8Array(32).fill(71);
  const signerSeed = new Uint8Array(32).fill(72);
  const atomSeed = new Uint8Array(32).fill(73);
  const founderKey = faceAtomKeyFromSeed(vesselSeed, "founder-vessel").key;
  const hearthTrueName = "hearth-for-secret-home";
  const place = await foundThePlace({ repo: founderRepo });
  const face = await foundTheFace({ vesselTag: testVesselTagDoor(1),
    repo: founderRepo, daemonHandle: place.daemonHandle, ...memorySecretHome(founderRepo),
    placeVerifyingKey: founderKey, vesselDisplayName: "founder B",
    binding: { mode: "self-stood", signerSeed, recoveryVerifyingKey: RECOVERY_KEY }, hearthTrueName,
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

/** A recording rest over the vessel's own store: it names each enrollment and each save, in order. */
function recordingHolder(storageDir: string) {
  const events: string[] = [];
  const held = new Map<string, HeldRestKey>();
  const durable = nodeFateStorage(storageDir, (id) => (held.has(id) ? "custody" : "replica"));
  const inner: StorageAdapterInterface = {
    load: (key: StorageKey) => durable.load(key),
    loadRange: (prefix: StorageKey): Promise<Chunk[]> => durable.loadRange(prefix),
    remove: (key: StorageKey) => durable.remove(key),
    removeRange: (prefix: StorageKey) => durable.removeRange(prefix),
    save: async (key: StorageKey, data: Uint8Array) => {
      if (held.has(key[0]!)) events.push(`save:${key[0]}:record=${existsSync(join(larIdentityDir(), SECRET_HOME_FILE))}:clear=${MAGIC.every((b, i) => data[i] === b)}`);
      return durable.save(key, data);
    },
  };
  const refuse = async () => ({ refusal: "signer-unavailable" }) as never;
  const homes = vesselHeldHomes();
  const store = new SealedDocumentStore({
    inner, bagOf: (id) => homes.bagOf(id),
    sessionFace: () => null, sessionOf: () => null, seal: refuse, open: refuse, refuseClearOverSealed: true,
  });
  const repo = new Repo({ storage: store, network: [] });
  const rest = homes.rest((documentId) => store.holdsSealed(documentId));
  bindSecretHomeRest(repo, {
    ...rest,
    enroll: (documentId, key) => { events.push(`enroll:${documentId}`); held.set(documentId, key); rest.enroll(documentId, key); },
    enrollBeside: (documentId, bagId) => { events.push(`enroll-beside:${documentId}`); const keyed = rest.enrollBeside(documentId, bagId); if (keyed) held.set(documentId, held.values().next().value!); return keyed; },
  });
  return { repo, events };
}

describe("the vessel's secret home, by placement", () => {
  test("RED ORDER: the home maps on the rest before its first byte, every byte rests sealed, and its address lands in custody only after", async () => {
    const { root, genesisDir } = scratchRoot();
    await inScratchRoot(root, async () => {
      // The place founding stood custody and minted no home (the face mints it); this suite stands one on a recording rest.
      await foundDirect({ storageDir: larDataDir(), genesisDir });
      expect(existsSync(join(larIdentityDir(), SECRET_HOME_FILE))).toBe(false);
      const { repo, events } = recordingHolder(join(root, "recorded-store"));
      const home = await standVesselSecretHome(repo);
      await repo.shutdown();
      const id = home.handle.documentId;
      const saves = events.filter((e) => e.startsWith(`save:${id}`));
      expect(events[0]).toBe(`enroll:${id}`);
      expect(saves.length).toBeGreaterThan(0);
      // Every save of the home came after its enrollment, rested sealed, and landed before the address record did.
      for (const save of saves) expect(save).toBe(`save:${id}:record=false:clear=false`);
      expect((await readSecretHomeAddress())?.documentId).toBe(id);
    });
  });

  test("RED (Gaia Thursday): a place founding (a herm, no face) mints no secret home; its custody record names none, and the vessel stands `place-faceless`", async () => {
    const { root, genesisDir } = scratchRoot();
    await inScratchRoot(root, async () => {
      await foundDirect({ storageDir: larDataDir(), genesisDir });
      expect(await readSecretHomeAddress()).toBeNull();
      expect(existsSync(join(larIdentityDir(), SECRET_HOME_FILE))).toBe(false);
      const standing = await ownedStore(larDataDir(), async (repo) => vesselStandingOf(repo));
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
      expect(Object.keys(address ?? {}).sort()).toEqual(["documentId", "key"]);
      const standing = await ownedStore(larDataDir(), async (repo) => vesselStandingOf(repo));
      expect(standing).toBeNull();
    });
  });

  test("RED ORDER: a Repo whose holder bound no sealed rest refuses the face's founding by name, before any secret write", async () => {
    const { root, genesisDir } = scratchRoot();
    await inScratchRoot(root, async () => {
      await foundDirect({ storageDir: larDataDir(), genesisDir });
      await seatSeedCharter();
      const bare = new Repo({ storage: nodeFateStorage(larDataDir(), () => "replica"), network: [] });
      await expect(runFoundTheFace({ repo: bare, genesisDir })).rejects.toThrow(/secret-home-unavailable/);
      await bare.shutdown();
      // The place's own daemon document holds no seal, dyad or cap event.
      const daemonUrl = packedBootstrap()[DAEMON_BAG_ID]!.text;
      const titles = await ownedStore(larDataDir(), async (repo) => Object.keys((await repo.find<LarDoc>(daemonUrl as AutomergeUrl)).doc()!.tiddlers));
      expect(titles.filter((t) => t.startsWith(`${SECRET_HOME_ID}/`) || t.includes("/group-secret/") || t.includes("/dreamnet/dyad/"))).toEqual([]);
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

      // No file under the root carries any of their bytes, and the home's own chunks rest sealed.
      const needles = secrets.records.map((r) => r.text).filter((t) => t.length >= 32).map((t) => Buffer.from(t, "utf8"));
      expect(needles.length).toBeGreaterThanOrEqual(titles.length - 1);
      const files = filesUnder(root).filter((f) => !f.startsWith(genesisDir));
      const leaks = files.filter((f) => { const bytes = readFileSync(f); return needles.some((n) => holds(bytes, n)); });
      expect(leaks).toEqual([]);
      const homeChunks = files.filter((f) => f.includes(secrets.documentId.slice(2)) || f.includes(secrets.documentId));
      // A scan of no chunk proves nothing: the home's document must rest at least one chunk under the root.
      expect(homeChunks.length, `no chunk of the secret home ${secrets.documentId} rests under the root`).toBeGreaterThan(0);
      for (const f of homeChunks) expect(MAGIC.every((b, i) => readFileSync(f)[i] === b), `the home's chunk ${f} rests as a raw engine chunk`).toBe(false);
    });
  });
});
