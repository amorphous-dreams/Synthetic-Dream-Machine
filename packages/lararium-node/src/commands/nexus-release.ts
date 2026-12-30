/**
 * nexus-release — the door that publishes a Nexus's FLOOR RELEASE: the one porch body that names the floor manifest
 * the Kahu cabal released, sealed by the steward, with the cabal's promotion approval over the manifest's exact bytes
 * attached, landed on the Nexus's publication board (`@lararium/mesh` `floor-release`).
 *
 * THE STEWARD IS A SEAT HELD HERE. The first seat of the charter this vessel holds a key for seals the body under the
 * release domain; the AUTHORITY is the approval, which a person opened and carried between vaults beforehand
 * (`lares nexus approve open|sign <manifest-file> purpose=floor-release surface=floor-release class=high-impact`).
 * The door verifies the whole release exactly as a reader will, and lands it only where it counts: a short approval
 * lands nothing and the door says how many seats it still wants.
 *
 * THE CHAIN. The new release names the publication board's current head as its `prior`, and a chain already
 * `unsettled` (two heads) refuses: the cabal settles a fork before another release builds on it.
 *
 * WHAT IT NEVER DOES. It signs no approval, moves no pin and accepts nothing: each vessel accepts a release by a
 * person's act (`lares vessel floor accept`, road `W26`). A herm carries the answer and signs nothing.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane#/the-slices
 */
import { readFileSync } from "node:fs";
import type { Repo } from "@automerge/automerge-repo";
import {
  FLOOR_RELEASE_SURFACE,
  assembleFloorRelease,
  floorReleaseEntriesFromBoard,
  foldFloorReleases,
  openFloorReleaseBody,
  verifyFloorRelease,
  landFloorRelease,
  type FloorRelease,
  type FloorReleaseStanding,
  type FloorReleaseRefusal,
} from "@lararium/mesh/floor-release";
import { publicationDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { floorRequiredBlobIds, resolveFloorWhole } from "@lararium/mesh/floor-offering";
import { readPromotionApproval } from "@lararium/mesh/promotion-approval";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { readNexusDoc } from "../nexus-doc.js";
import { readGenesisSeed } from "../genesis-artifact.js";
import { holdStagedFloors, houseBodyReader } from "../held-git.js";
import { vesselHeldHomes } from "../vessel-held-homes.js";
import { loadVesselVerifyingKey } from "../node-vessel-identity.js";
import { quorumBoards } from "../nexus-seats.js";
import { nodeNexusIsland } from "../nexus-standing.js";
import { heldSeatSigners } from "../held-quorum.js";
import { NexusCabalError, cabalCore, type CabalCore } from "./nexus-cabal.js";

/** The publication board this vessel's charter publishes on: the island the charter names, the same one the carriage board keys on.
 *  No recipe mounts it and no mirror names it, so a release never lands in the crossroads bag's mirror. */
async function publicationBoard(repo: Repo, sealHome: string, core: CabalCore, vesselKey: string | undefined, acts = false) {
  const ownVesselKey = vesselKey ?? await loadVesselVerifyingKey();
  return materializeSharedLarDoc(await quorumBoards(repo, sealHome, core.home, !acts), publicationDocUrl(nodeNexusIsland({ ownVesselKey, sealHome: core.home })), "board:publication");
}

export interface NexusReleaseResult {
  readonly nexus:     string;
  readonly release:   FloorRelease;
  readonly counted:   number;
  readonly threshold: number;
}

/** Where the Nexus's release chain stands on this vessel's replica of its publication board. */
export async function runFloorReleaseStanding(opts: {
  readonly repo: Repo; readonly sealHome: string; readonly aid?: string; readonly vesselKey?: string;
  /** The manifest's bytes by CID, from the caller's CAS; absent bytes count nothing. */
  readonly manifestBytesOf: (cid: string) => Promise<Uint8Array | null> | Uint8Array | null;
}): Promise<FloorReleaseStanding & { readonly nexus: string }> {
  const core = await cabalCore(opts.repo, opts.sealHome, opts.aid, opts.vesselKey);
  const board = await publicationBoard(opts.repo, opts.sealHome, core, opts.vesselKey);
  const standing = await foldFloorReleases({ entries: floorReleaseEntriesFromBoard(board.doc()), nexus: core.nexus, manifestBytesOf: opts.manifestBytesOf });
  return { ...standing, nexus: core.nexus };
}

/**
 * Seal and land a release of the manifest in `manifestFile`, under the approval the seats carried. Refuses by name
 * where this vessel holds no seat, the approval is unreadable or does not count over these exact bytes, or the chain
 * stands unsettled. Nothing lands on a refusal.
 */
export async function runFloorRelease(opts: {
  readonly repo: Repo; readonly sealHome: string; readonly manifestFile: string; readonly approval: unknown;
  readonly aid?: string; readonly vesselKey?: string;
  /** This hearth's CAS dir. The floor the manifest names must stand WHOLE in it (every snapshot, the plugins offering and each
   *  blob it carries, each re-hashed) before a release names it, since the porch serves what this CAS holds; the manifest stages
   *  there once the release counts. Required: no caller lands a release past the whole-floor check. */
  readonly casDir: string;
}): Promise<NexusReleaseResult> {
  let manifestBytes: Uint8Array;
  try { manifestBytes = new Uint8Array(readFileSync(opts.manifestFile)); }
  catch { throw new NexusCabalError(`cannot read ${opts.manifestFile} as a floor manifest file.`); }
  const approval = readPromotionApproval(opts.approval);
  if (approval === null) throw new NexusCabalError("the approval file reads as no promotion approval.");
  if (approval.surface !== FLOOR_RELEASE_SURFACE) {
    throw new NexusCabalError(`the approval names the surface "${approval.surface}"; a floor release takes an approval over the surface "${FLOOR_RELEASE_SURFACE}".`);
  }
  const core = await cabalCore(opts.repo, opts.sealHome, opts.aid, opts.vesselKey, true);
  const lineage = readNexusDoc(core.home)?.sealLineage;
  if (!lineage || lineage.length === 0) throw new NexusCabalError("this vessel's charter carries no epoch lineage, so a release has none to carry.");
  const [steward] = heldSeatSigners(core.roster);
  if (steward === undefined) throw new NexusCabalError("this vessel holds no seat of the charter, so it seals no release.");
  const board = await publicationBoard(opts.repo, opts.sealHome, core, opts.vesselKey, true);

  const manifest = sha256HexBytesSync(manifestBytes);
  const homes = vesselHeldHomes(opts.casDir), held = houseBodyReader(homes);
  {
    // The blobs every mount needs, as the genesis this hearth ships declares them: a release may change the plugins, never drop these.
    const required = floorRequiredBlobIds(readGenesisSeed()?.blobs);
    // RESOLVE BEFORE STAGING: the manifest answers from these bytes, everything else from this house's one reader; the manifest stages only once
    // the release counts, beside the entry. A refused release writes nothing.
    const whole = await resolveFloorWhole(manifest, async (cid) => (cid === manifest ? manifestBytes : held(cid)), { required });
    if ("refusal" in whole) throw new NexusCabalError(`the floor this manifest names does not stand whole in this hearth, so no release names it: ${whole.refusal} (${whole.reason}).`);
  }
  // The same verified prior chain serves publisher and reader; an unverified entry cannot choose a release's parent.
  const standing = await foldFloorReleases({ entries: floorReleaseEntriesFromBoard(board.doc()), nexus: core.nexus,
    manifestBytesOf: (cid) => cid === manifest ? manifestBytes : held(cid) });
  if (standing.standing === "unsettled") throw new NexusCabalError(`the release chain stands unsettled (${standing.heads.length} heads); the cabal settles the fork before another release builds on it.`);
  // An unread prior cannot silently turn a continuing chain into a new genesis.
  if (standing.refused.length) throw new NexusCabalError(`the release chain refuses entries: ${standing.refused.map((r) => `${r.keyCid}: ${r.reason}`).join(", ")}`);
  const head = standing.standing === "released" ? standing.head : null;
  if (head?.body.manifest === manifest) throw new NexusCabalError("this manifest already stands as the chain's head release.");
  const prior = head?.cid ?? null;

  const body = openFloorReleaseBody({ nexus: core.nexus, epoch: core.roster.sealEpochCid, prior, manifest });
  const release = await assembleFloorRelease({
    body, lineage, manifestBytes, approvers: [], approval,
    steward: { signer: steward.verifyingKey, sign: steward.sign },
  });
  const verdict = verifyFloorRelease({ record: release, nexus: core.nexus, manifestBytes, keySet: core.roster });
  if (!verdict.ok) {
    throw new NexusCabalError(`the release counts nothing here: ${describe(verdict.reason)}`);
  }
  // The released manifest holds its floor's closure under `refs/held/staging/<manifest>`, read from this CAS, until the floor collect reads the board entry below (held-git.ts).
  holdStagedFloors([{ cid: manifest, bytes: manifestBytes }], homes);
  await landFloorRelease(board, release);
  return { nexus: core.nexus, release, counted: verdict.counted, threshold: verdict.threshold };
}

function describe(reason: FloorReleaseRefusal): string {
  switch (reason) {
    case "approval-below-class-threshold": return "the approval is short of the seats the high-impact bar takes; carry it to the next vault (`lares nexus approve sign`).";
    case "approval-bytes-differ":          return "the approval covers other bytes than this manifest file.";
    case "approval-class-below-surface":   return "the approval stands below the high-impact bar a release takes (the chartered classes hold the surface there).";
    case "approval-wrong-charter-epoch":   return "the approval was signed at another charter epoch than this vessel's head; open a fresh one.";
    default:                               return reason;
  }
}
