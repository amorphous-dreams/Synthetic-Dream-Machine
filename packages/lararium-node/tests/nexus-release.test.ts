/**
 * nexus-release.test.ts — W26 slice 4's door: a one-seat hearth publishes its floor release. The seat opens a
 * promotion approval over the manifest file's EXACT bytes (`nexus approve open`), the door seals the release body as the
 * steward and lands it on the Nexus's publication board, and a reader folds the chain from that board.
 *
 * Proven: a release lands and reads back as the chain's head; a second release links to the first by `prior`;
 * CONTROLS: an approval over other bytes, an approval of another surface, a vessel that holds no seat, a manifest
 * already at the head and a chain left `unsettled` each refuse BEFORE a row lands.

 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { keepHouse } from "./support/kept-house.js";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Repo } from "@automerge/automerge-repo";
import { crossroadsDocUrl, publicationDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import {
  floorReleaseEntriesFromBoard,
  verifyFloorRelease,
  writeFloorRelease,
  assembleFloorRelease,
  openFloorReleaseBody,
  FLOOR_RELEASE_SURFACE,
} from "@lararium/mesh/floor-release";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { foundingRoster } from "@lararium/mesh/nexus-seal-seed";
import { readPromotionApproval } from "@lararium/mesh/promotion-approval";
import { cutFloor } from "@lararium/mesh/floor-manifest";
import { signFloorOffering } from "@lararium/mesh/floor-offering";
import { readCasBlobFromFs, writeCasEntriesFs } from "../src/node-cas.js";
import { generateOrLoadVesselIdentity, generateOrLoadPersonaGroupRoot, loadVesselVerifyingKey } from "../src/node-vessel-identity.js";
import { larDataDir, larSealHome } from "../src/vessel-paths.js";
import { readNexusDoc, writeNexusDoc } from "../src/nexus-doc.js";
import { nodeNexusIsland } from "../src/nexus-standing.js";
import { heldCharter } from "../../lararium-mesh/tests/charter-fixture.js";
import { ownedStore } from "../src/owned-store.js";
import { runFloorRelease, runFloorReleaseStanding } from "../src/commands/nexus-release.js";
import { runPromoteOpen } from "../src/commands/nexus-promote.js";
import { NexusCabalError } from "../src/commands/nexus-cabal.js";
import { chairKey, seatChairs } from "./seat-fixture.js";

let roots: string[];
let prior: string | undefined;
let work: string;

const withRoot = <T>(index: number, run: (repo: Repo) => Promise<T>): Promise<T> => {
  process.env["LAR_ROOT"] = roots[index]!;
  return ownedStore(larDataDir(), run);
};

let charter: ReturnType<typeof heldCharter>;
const steward = keepHouse("lares-release-a-", async () => {
  await generateOrLoadVesselIdentity({ placeFoundingCard: { readBack: async () => {} } });
  await generateOrLoadPersonaGroupRoot(0);
  const chair = (await seatChairs([0])).keys[0]!;
  charter = heldCharter({ keys: [chair], threshold: 1, successors: { keys: [await chairKey(0, 1)], threshold: 1 } });
  writeNexusDoc(larSealHome(), charter.doc());
});
// Root B holds the same charter and no seat key.
const observer = keepHouse("lares-release-b-", async () => {
  await generateOrLoadVesselIdentity({ placeFoundingCard: { readBack: async () => {} } });
  writeNexusDoc(larSealHome(), charter.doc());
});

beforeEach(() => {
  prior = process.env["LAR_ROOT"];
  roots = [mkdtempSync(join(tmpdir(), "lares-release-a-")), mkdtempSync(join(tmpdir(), "lares-release-b-"))];
  work = mkdtempSync(join(tmpdir(), "lares-release-files-"));
  steward.into(roots[0]!);
  observer.into(roots[1]!);
  process.env["LAR_ROOT"] = roots[1]!;
});
afterEach(async () => {
  if (prior === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = prior;
  await new Promise((resolve) => setTimeout(resolve, 200));
  for (const root of [...roots, work]) rmSync(root, { recursive: true, force: true });
});

/** The blobs every mount needs, as the shipped genesis seed declares them (grammar, house, base): every floor here offers them, so its release door passes. */
const REQUIRED_IDS = ["lar:///ha.ka.ba/lararium/plugins/lares/memetic-wikitext", "lar:///ha.ka.ba/lararium/plugins/lares/lararium", "lararium-boot-shadows"];
const PROVENANCE = { source: "https://example.test", commit: "0".repeat(40), path: "plugin.json", licence: "MIT" };
const casOf = () => join(work, "cas");

/** A whole floor tagged `tag`: its manifest written to `name`, its parts (each bag's members, offering, offered blobs) listed in staging order. */
async function wholeFloor(name: string, tag: string, ids: readonly string[] = REQUIRED_IDS) {
  const blobs = ids.map((id) => ({ id, bytes: new TextEncoder().encode(`${id} bytes`) }));
  const offering = await signFloorOffering({ seed: new Uint8Array(32).fill(3), blobs: blobs.map((b) => ({ id: b.id, version: "unknown", sha256: sha256HexBytesSync(b.bytes), provenance: PROVENANCE })) });
  const cut = cutFloor({ engine: "e".repeat(64), plugins: offering.cid, bags: {
    lares: { "lar:///t/lares": { tiddler: { title: "lar:///t/lares", text: `l ${tag}` } } },
    lararium: { "lar:///t/lararium": { tiddler: { title: "lar:///t/lararium", text: `r ${tag}` } } },
  } });
  const bytes = cut.manifestBytes;
  // Each bag's parts whole: snapshot, census, record index and every envelope.
  const partsOf = (slug: string) => { const snap = cut.snapshots[slug]!; return [{ cid: snap.cid, bytes: snap.bytes }, snap.census, snap.index, ...snap.envelopes]; };
  const file = join(work, name); writeFileSync(file, bytes);
  return {
    file, bytes, cid: sha256HexBytesSync(bytes),
    snapshots: [partsOf("lares"), partsOf("lararium")],
    offering: { cid: offering.cid, bytes: offering.bytes },
    blobs: blobs.map((b) => ({ cid: sha256HexBytesSync(b.bytes), bytes: b.bytes })),
  };
}
/** A whole floor staged in this hearth's CAS, ready for its release. */
const manifestFile = async (name: string, tag: string) => {
  const f = await wholeFloor(name, tag);
  writeCasEntriesFs([...f.snapshots.flat(), f.offering, ...f.blobs], casOf());
  return f;
};
const approve = (file: string, surface = FLOOR_RELEASE_SURFACE) =>
  runPromoteOpen({ file, purpose: "floor-release", surface, actClass: "high-impact", sealHome: larSealHome() }).then((r) => r.approval);
const release = (index: number, file: string, approval: unknown) =>
  withRoot(index, (repo) => runFloorRelease({ repo, sealHome: larSealHome(), manifestFile: file, approval, casDir: casOf() }));
const standing = (index: number, known: Map<string, Uint8Array>) =>
  withRoot(index, (repo) => runFloorReleaseStanding({ repo, sealHome: larSealHome(), manifestBytesOf: (cid) => known.get(cid) ?? null }));

describe("a release names a floor this hearth holds whole", () => {
  it("a floor missing a snapshot, its plugins offering or an offered blob refuses, staging nothing, before any row lands; the whole floor lands (CONTROL)", async () => {
    process.env["LAR_ROOT"] = roots[0]!;
    const cas = casOf();
    const f = await wholeFloor("floor-manifest.json", "whole");
    const approval = await approve(f.file);
    const go = () => release(0, f.file, approval);
    writeCasEntriesFs(f.snapshots[0]!, cas);                                                              // one bag alone
    await expect(go()).rejects.toThrow(/does not stand whole in this hearth's CAS/);
    expect(readCasBlobFromFs(f.cid, cas), "a refused release stages nothing").toBeNull();
    expect(await standing(0, new Map([[f.cid, f.bytes]]))).toMatchObject({ standing: "absent" });
    writeCasEntriesFs(f.snapshots[1]!, cas);                                                              // every bag
    await expect(go()).rejects.toThrow(/offering absent/);
    writeCasEntriesFs([f.offering], cas);                                                                 // the offering, not its blobs
    await expect(go()).rejects.toThrow(/Floor blob lar:\/\/\/ha\.ka\.ba\/lararium\/plugins\/lares\/\S+ absent/);
    expect(readCasBlobFromFs(f.cid, cas), "a refused release stages nothing").toBeNull();
    writeCasEntriesFs(f.blobs, cas);                                                                      // the whole floor
    const landed = await go();
    expect(landed.release.body.manifest).toBe(f.cid);
    expect(readCasBlobFromFs(landed.release.body.manifest, cas)).not.toBeNull();                          // the manifest stands in the CAS the porch serves
  });

  it("an offering that drops a blob every mount needs refuses floor-offering-incomplete, naming it, and stages nothing", async () => {
    process.env["LAR_ROOT"] = roots[0]!;
    const f = await wholeFloor("partial.json", "partial", [REQUIRED_IDS[0]!, "lar:///x/plugin"]);
    writeCasEntriesFs([...f.snapshots.flat(), f.offering, ...f.blobs], casOf());
    await expect(release(0, f.file, await approve(f.file))).rejects.toThrow(/floor-offering-incomplete.*lararium-boot-shadows/);
    expect(readCasBlobFromFs(f.cid, casOf())).toBeNull();
  });
});

describe("a one-seat hearth publishes its floor release", () => {
  it("lands a release a reader folds as the chain's head; a second links to the first by prior", async () => {
    process.env["LAR_ROOT"] = roots[0]!;
    const one = await manifestFile("m1.json", "n1");
    const two = await manifestFile("m2.json", "n2");
    const known = new Map([[one.cid, one.bytes], [two.cid, two.bytes]]);

    const first = await release(0, one.file, await approve(one.file));
    expect(first).toMatchObject({ counted: 1, threshold: 1 });
    expect(first.release.body).toMatchObject({ prior: null, manifest: one.cid, kind: expect.stringContaining("floor-release") });
    expect(await standing(0, known)).toMatchObject({ standing: "released", head: { cid: first.release.cid } });

    const second = await release(0, two.file, await approve(two.file));
    expect(second.release.body.prior).toBe(first.release.cid);
    const head = await standing(0, known);
    expect(head).toMatchObject({ standing: "released", head: { cid: second.release.cid } });
    // The row rests on the publication board under the release's own CID, and never in the mirrored crossroads document.
    await withRoot(0, async (repo) => {
      const island = nodeNexusIsland({ ownVesselKey: await loadVesselVerifyingKey(), sealHome: larSealHome() });
      const board = await materializeSharedLarDoc(repo, publicationDocUrl(island), "board:publication");
      expect(floorReleaseEntriesFromBoard(board.doc()).map((r) => r.keyCid).sort()).toEqual([first.release.cid, second.release.cid].sort());
      const crossroads = await materializeSharedLarDoc(repo, crossroadsDocUrl(island), "board:crossroads");
      expect(floorReleaseEntriesFromBoard(crossroads.doc()), "the crossroads mirror would write it to disk").toEqual([]);
    });
  });

  it("CONTROLS: other bytes, another surface, no seat and a repeated head each refuse, and no row lands", async () => {
    process.env["LAR_ROOT"] = roots[0]!;
    const one = await manifestFile("c1.json", "control-1");
    const other = await manifestFile("c2.json", "control-2");
    const known = new Map([[one.cid, one.bytes], [other.cid, other.bytes]]);
    await expect(release(0, one.file, await approve(other.file))).rejects.toThrow(/covers other bytes/);
    await expect(release(0, one.file, await approve(one.file, "promotion"))).rejects.toThrow(/takes an approval over the surface "floor-release"/);
    expect(await standing(0, known)).toMatchObject({ standing: "absent" });

    const approval = await approve(one.file);
    // root B holds the charter and no seat key: it seals nothing.
    await expect(release(1, one.file, approval)).rejects.toThrow(/holds no seat of the charter/);
    process.env["LAR_ROOT"] = roots[0]!;
    await release(0, one.file, approval);
    await expect(release(0, one.file, approval)).rejects.toThrow(/already stands as the chain's head/);
    await expect(release(0, "/no/such/manifest", approval)).rejects.toThrow(NexusCabalError);
    await expect(release(0, one.file, { kind: "nonsense" })).rejects.toThrow(/reads as no promotion approval/);
  });

  it("a fork leaves the chain unsettled and a third release refuses until the cabal settles it", async () => {
    process.env["LAR_ROOT"] = roots[0]!;
    const one = await manifestFile("f1.json", "fork-1");
    const left = await manifestFile("f2.json", "fork-2");
    const right = await manifestFile("f3.json", "fork-3");
    const next = await manifestFile("f4.json", "fork-4");
    const first = await release(0, one.file, await approve(one.file));
    // Two releases name the first as their prior: written by hand, as two cabals' replicas would merge them.
    await withRoot(0, async (repo) => {
      const board = await materializeSharedLarDoc(repo, publicationDocUrl(nodeNexusIsland({ ownVesselKey: await loadVesselVerifyingKey(), sealHome: larSealHome() })), "board:publication");
      const roster = foundingRoster(readNexusDoc(larSealHome()));
      const lineage = readNexusDoc(larSealHome())!.sealLineage!;
      const chair = (await seatChairs([0])).hands[0]!;
      for (const m of [left, right]) {
        const approval = readPromotionApproval(await approve(m.file))!;
        const made = await assembleFloorRelease({
          body: openFloorReleaseBody({ nexus: first.nexus, epoch: roster.sealEpochCid, prior: first.release.cid, manifest: m.cid }), lineage, manifestBytes: m.bytes,
          steward: chair, approvers: [], approval,
        });
        expect(verifyFloorRelease({ record: made, nexus: first.nexus, manifestBytes: m.bytes }).ok).toBe(true);
        writeCasEntriesFs([{ cid: m.cid, bytes: m.bytes }], casOf());
        board.change((d) => writeFloorRelease(d, made));
      }
    });
    const known = new Map([[one.cid, one.bytes], [left.cid, left.bytes], [right.cid, right.bytes]]);
    expect(await standing(0, known)).toMatchObject({ standing: "unsettled" });
    await expect(release(0, next.file, await approve(next.file))).rejects.toThrow(/unsettled/);
  });
});
