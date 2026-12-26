/**
 * floor-door — the node binds the vessel's floor pin to the store door (w26-floor-lane#/the-vessel-pin).
 *
 *   · both tiddlers stand on the door, as tiddlers of the PLACE: the pin keys on (vessel, Nexus), so no face tiddler carries it and a
 *     face switch reaches no pin;
 *   · the accept rides a person's hand alone (`floor-needs-hand`): a seat session reads the status and never moves the floor;
 *   · the node's binding answers the mesh's own decision: its module calls `acceptFloorRelease` and `readFloorStatus`, and
 *     declares no live floor swap (the remount raises the reboot-pending alert);
 *   · THE DOORS CROSS A REAL FOUNDING: on a hearth `runFoundHearth` stood (its bootstrap the founding's own, an address book of
 *     the social planes that names no catalog and no oracle), the status answers the genesis pin, reading the oracle island at
 *     its deterministic address, and the cut refuses: canon rests in no CRDT document to cut from (floor-design §14 T1), and
 *     only the steward's checkout cut makes a floor that leaves the house (§14 Q8, §18 G1). CONTROLS: a bare place in no charter, and a founded store that
 *     holds no oracle island, each refuse by their own name (the tiddler carries the refusal's own name, never the verb's);
 *   · THE STATUS NAMES BOTH TRUTHS CHARTER-FREE (D1, shore recommendation 8): the founding record beside the seed (offered)
 *     and the floor pin, ratchet by ratchet. A place in no Nexus charter whose store holds the island answers that part and
 *     refuses only the Nexus part, by name.
 *   · THE STATUS NAMES EACH DRIFT BY ITS OWN WORD (`drifts`): on a founded hearth the shadow tally reads as its own tiddler, a
 *     corrupt tally file by name; an unread tiddler says so, never a silent zero.
 */
import { seatCustody } from "../src/custody-seat.js";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test, vi } from "vitest";
import { BAG_IDS, DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import {
  REALM_ID_TIDDLER,
  foldRealmBags,
  realmDocPointer,
  realmDocUrl,
  writeRealmStanding,
} from "@lararium/mesh/realm-bag";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { genesisFloorCidOf } from "@lararium/mesh/floor-pin";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { STORE_DOOR_FACE_VERBS, STORE_DOOR_HAND_CODES, STORE_DOOR_HAND_ONLY_ACTS, STORE_DOOR_VERBS, storeDoorDirect } from "../src/store-door-verbs.js";
import { genesisCasDir, loadOrMaterializeFloor, readGenesisCasManifest } from "../src/genesis-artifact.js";
import { casDirForStorage, mirrorGenesisCasFs } from "../src/node-cas.js";
import { readNexusDoc } from "../src/nexus-doc.js";
import { holdStore as ownedStore } from "./direct-store.js";
import { readBootTiddlers } from "../src/vessel-private.js";
import { bootDaemonUrl } from "../src/boot-face-planes.js";
import { nodeFloorPorts } from "../src/commands/floor.js";
import { landOnFloor } from "@lararium/mesh/floor-pin";
import { larBootstrapPath, larDataDir, larSealHome } from "../src/vessel-paths.js";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { foundHearthDirect } from "./found-route.js";
import { generateOrLoadVesselIdentity } from "../src/node-vessel-identity.js";
import { heldAsk } from "../src/uds-channel.js";


/** A place opens its store under its own key, so a rig that stands no founding mints the key first. */
const keyPlace = () => generateOrLoadVesselIdentity({ placeFoundingCard: { readBack: async () => {} } });

describe("the floor tiddlers on the node's store door", () => {
  test("both tiddlers stand, as tiddlers of the place: no face tiddler carries the pin", () => {
    expect(STORE_DOOR_VERBS).toEqual(expect.arrayContaining(["floor-status", "floor-accept"]));
    expect(STORE_DOOR_FACE_VERBS.has("floor-status")).toBe(false);
    expect(STORE_DOOR_FACE_VERBS.has("floor-accept")).toBe(false);
  });

  test("RED: the settle door stands as a place tiddler open to a seat, holds as a held ask, and a direct act refuses floor-settle-unheld", async () => {
    expect(STORE_DOOR_VERBS).toEqual(expect.arrayContaining(["floor-settle"]));
    expect(STORE_DOOR_FACE_VERBS.has("floor-settle")).toBe(false);
    expect(STORE_DOOR_HAND_ONLY_ACTS.has("floor-settle")).toBe(false);
    expect(heldAsk("floor-settle", { title: "t", cid: "a".repeat(64) })).toBe(true);
    const root = mkdtempSync(join(tmpdir(), "floor-settle-"));
    try {
      const out = await withLarRoot(root, async () => {
        await keyPlace();
        return storeDoorDirect("floor-settle", { title: "lar:///ha.ka.ba/lares/api/x", cid: "a".repeat(64) }, { sealHome: larSealHome(), storageDir: larDataDir() });
      });
      expect(out["refusal"]).toBe("floor-settle-unheld");
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  test("RED: the accept rides a person's hand alone; the status stays open to a seat", () => {
    expect(STORE_DOOR_HAND_CODES.get("floor-accept")).toBe("floor-needs-hand");
    expect(STORE_DOOR_HAND_ONLY_ACTS.has("floor-accept")).toBe(true);
    expect(STORE_DOOR_HAND_ONLY_ACTS.has("floor-status")).toBe(false);
  });

  test("RED: no door moves a local floor by hand; the image's boot follows its seed and the boot's par settles it", () => {
    expect(STORE_DOOR_VERBS).not.toContain("floor-adopt");
    expect(STORE_DOOR_VERBS).not.toContain("floor-adopt-apply");
    expect(STORE_DOOR_HAND_CODES.has("floor-adopt-apply")).toBe(false);
    const source = readFileSync(new URL("../src/commands/floor.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/adoptFloorSeed|settleLocalFloor|decideFloorAdopt/);
    const cut = readFileSync(new URL("../src/commands/floor-cut.ts", import.meta.url), "utf8");
    expect(cut).toMatch(/floorPinBase\(floorPinOf\(/);                         // a cut builds on the base, never a local manifest
  });

  test("the node's binding answers the mesh's one decision and swaps live only where the standing vessel lends the swap", () => {
    const source = readFileSync(new URL("../src/commands/floor.ts", import.meta.url), "utf8");
    expect(source).toMatch(/acceptFloorRelease\(ports, opts\.target\)/);
    expect(source).toMatch(/const ports = await nodeFloorPorts\(opts\);[^\n]*readFloorStatus\(ports\)/);
    expect(source).toMatch(/floorSwap: swap !== undefined/);
    expect(source).not.toMatch(/floorPathFromPin|decideFloorAccept/);          // no second copy of the decision
  });
});

describe("the floor doors cross a founded hearth's own bootstrap", () => {
  const GENESIS = join(import.meta.dirname, "..", "..", "..", "genesis");
  const roots: string[] = [];
  // Each root carries its own genesis; a host that names one (`LAR_GENESIS`) would offer another seed beside it.
  vi.stubEnv("LAR_GENESIS", undefined);
  afterAll(() => { vi.unstubAllEnvs(); for (const r of roots) rmSync(r, { recursive: true, force: true }); });
  const freshRoot = (tag: string): string => {
    const r = mkdtempSync(join(tmpdir(), `lar-floor-door-${tag}-`));
    cpSync(GENESIS, join(r, "genesis"), { recursive: true, filter: (s) => !s.endsWith("social-bootstrap.json") });
    roots.push(r);
    return r;
  };
  const r = freshRoot("founded");

  /**
   * What the vessel's first boot stands beside a founding, each by its own producer: the oracle island under its deterministic
   * address (`loadOrMaterializeFloor`), the genesis CAS mirrored into the runtime CAS, and the catalog the pointer file names,
   * carrying the realm's pointer tiddlers and the standing verdict its plane folds off the founding's registrations.
   */
  async function standTheBootsDocuments(root: string): Promise<{ readonly genesisFloor: string }> {
    const genesisDir = join(root, "genesis");
    mirrorGenesisCasFs(readGenesisCasManifest(genesisDir)!, genesisCasDir(genesisDir), casDirForStorage(larDataDir()));
    return ownedStore(larDataDir(), async (repo) => {
      const oracle = await loadOrMaterializeFloor(repo, genesisDir);
      const aid = readNexusDoc(larSealHome())!.sealLineage![0]!.epochCid;
      const folded = await foldRealmBags((await materializeSharedLarDoc(repo, realmDocUrl(aid), "realm")).doc(), aid);
      const catalog = await repo.create<LarDoc>(emptyLarDoc());
      catalog.change((d) => {
        d.tiddlers[REALM_ID_TIDDLER] = storedLarRecord(REALM_ID_TIDDLER, { text: aid }, "vessel-boot");
        d.tiddlers[realmDocPointer(aid)] = storedLarRecord(realmDocPointer(aid), { text: realmDocUrl(aid) }, "vessel-boot");
        writeRealmStanding(d, aid, folded);
      });
      await repo.flush();
      writeFileSync(join(larDataDir(), "catalog-url"), catalog.url, "utf8");   // the boot's own pointer file
      return { genesisFloor: genesisFloorCidOf(oracle.doc())! };
    });
  }

  test("RED: on a founded hearth the status answers the genesis pin and the cut refuses outside a checkout, though the bootstrap names no catalog and no oracle", async () => {
    await withLarRoot(r, () => foundHearthDirect({ storageDir: join(r, "hearth", "vessel"), genesisDir: join(r, "genesis") }));
    await withLarRoot(r, async () => {
      const { genesisFloor } = await standTheBootsDocuments(r);
      // The founding's own bootstrap: an address book of the social planes. It names the daemon; it names no catalog, no oracle.
      const named = Object.keys(readBootTiddlers(larBootstrapPath())!);
      expect(named).toContain(DAEMON_BAG_ID);
      expect(named).not.toContain(BAG_IDS.catalog);
      expect(named).not.toContain(BAG_IDS.floor);

      const status = await storeDoorDirect("floor-status", {}, { sealHome: larSealHome() });
      expect(status["refused"]).toEqual([]);                                      // the status's own list of releases it set aside: a refusal reads as a string
      expect(status).toMatchObject({ verb: "floor-status", pinSource: "genesis", pinned: { manifest: genesisFloor, release: null }, board: "absent" });
      // Both truths beside the Nexus part: the founding record against the seed (offered) and against the floor pin it reads.
      const truths = status["genesis"] as { line?: string } | undefined;
      expect(truths?.line).toContain("seed (offered) ");
      expect(truths?.line).toContain(": same on every ratchet");
      expect(truths?.line).toContain(`floor pin ${genesisFloor}: engine same · grammar same · lararium same · plugins same · floor same`);

      // THE RELEASE CUT READS THE CHECKOUT ALONE. The old live-canon cut read the realm's CRDT canon documents; the floor model
      // founds a hearth with no canon in CRDT (floor-design §14 T1), so that road holds nothing to cut. Only the steward's
      // `release cut` makes a floor that leaves the house (§14 Q8), through the one assembly build and boot share (§18 G1),
      // and it reads the checkout. A founded hearth whose canon source stands in no checkout (a package house rides accepted
      // releases, §18 G4) refuses the cut by name and writes nothing; release-cut-checkout carries the cut itself.
      const out = join(r, "floor.json");
      const refused = await storeDoorDirect("floor-cut", { out }, { sealHome: larSealHome() });
      expect(refused).toMatchObject({ verb: "floor-cut", refusal: "floor-cut-refused" });
      expect(String(refused["refused"])).toMatch(/checkout canon source/);
      expect(existsSync(out)).toBe(false);

      // THE ACCEPT RESTS in the place's own daemon document, the one the bootstrap names, standing with no face; a direct act
      // accepts where the custody stands open, and with no custody seated refuses every accept write by name.
      await ownedStore(larDataDir(), async (repo) => {
        const ports = await nodeFloorPorts({ repo, sealHome: larSealHome(), casDir: casDirForStorage(larDataDir()) });
        expect((ports.home as { url?: string }).url).toBe(bootDaemonUrl(readBootTiddlers(larBootstrapPath())!));
        expect(ports.floorKey(), "open custody answers the floor's key").toBeNull();
        seatCustody(null);
        expect(ports.floorKey()).toBe("vessel-locked");
        await expect(landOnFloor(ports, () => { throw new Error("never reached"); })).rejects.toThrow(/floor-unavailable: vessel-locked/);
        const lent = await nodeFloorPorts({ repo, sealHome: larSealHome(), casDir: casDirForStorage(larDataDir()), floorKey: () => null });
        expect(lent.floorKey()).toBeNull();
      });
    });
  });

  test("RED: the status reads the shadow tally as its own tiddler; a corrupt tally file says so by name", async () => {
    const drifted = freshRoot("drift");
    await withLarRoot(drifted, () => foundHearthDirect({ storageDir: join(drifted, "hearth", "vessel"), genesisDir: join(drifted, "genesis") }));
    await withLarRoot(drifted, async () => {
      const { genesisFloor } = await standTheBootsDocuments(drifted);
      // A shadow tally with a mismatch reads as its own tiddler.
      writeFileSync(join(larDataDir(), "floor-shadow.json"), JSON.stringify({ current: { floor: genesisFloor, cleanBoots: 1, mismatchBoots: 2, unreadBoots: 0, firstMismatch: { manifest: genesisFloor, moved: [{ field: "engine", floor: "a", island: "b" }] } }, prior: [] }));
      const shadowed = await storeDoorDirect("floor-status", {}, { sealHome: larSealHome() });
      writeFileSync(join(larDataDir(), "floor-shadow.json"), "{ not json");
      const corrupt = await storeDoorDirect("floor-status", {}, { sealHome: larSealHome() });
      expect(corrupt["floorShadowWhy"]).toMatch(/floor-shadow\.json will not read/);
      expect((corrupt["drifts"] as Array<{ word: string; detail: string }>).find((x) => x.word === "shadow tally")!.detail).toContain("corrupt");
      expect((shadowed["drifts"] as Array<{ word: string; state: string; carriers: string[] }>).find((x) => x.word === "shadow tally")).toMatchObject({ state: "drifts", carriers: ["engine"] });
    });
  });

  test("RED: a place in no charter whose store holds the island answers the founding record beside the seed (offered), refusing only the Nexus part by name", async () => {
    const lone = freshRoot("charterless");
    await withLarRoot(lone, async () => {
      await keyPlace();
      await ownedStore(larDataDir(), async (repo) => { await loadOrMaterializeFloor(repo, join(lone, "genesis")); await repo.flush(); });
      const out = await storeDoorDirect("floor-status", {}, { sealHome: larSealHome() });
      expect(out["refusal"]).toBeUndefined();
      expect(out["nexusRefused"]).toMatchObject({ refusal: "floor-no-charter" });
      const line = String((out["genesis"] as { line?: string } | undefined)?.line);
      expect(line).toMatch(/^\[genesis\] founding record: engine \S+ · grammar \S+ · lararium \S+ · plugins \S+ · floor \S+/);
      expect(line).toContain(": same on every ratchet");
      expect(line).toContain("floor pin: none — this vessel stands in no Nexus charter");
      // THE FOUR DRIFTS, each by its own word: the seed offer reads level and names its next line, the unread ones say so, never a zero.
      const tiddlers = out["drifts"] as Array<{ word: string; state: string; next: string; detail: string }>;
      expect(tiddlers.map((x) => x.word)).toEqual(["disk lag", "working ahead", "seed offer", "shadow tally"]);
      expect(tiddlers.find((x) => x.word === "seed offer")).toMatchObject({ state: "level", next: "lares vessel floor seed" });
      expect(tiddlers.find((x) => x.word === "shadow tally")).toMatchObject({ state: "unread" });
      expect(tiddlers.some((x) => /floor moved/.test(x.detail))).toBe(false);
    });
  });

  test("CONTROL: a bare place that stands in no charter refuses floor-no-charter", async () => {
    const bare = freshRoot("bare");
    await withLarRoot(bare, async () => {
      await keyPlace();
      const out = await storeDoorDirect("floor-status", {}, { sealHome: larSealHome() });
      expect(out).toMatchObject({ verb: "floor-status", refusal: "floor-no-charter" });
    });
  });
});
