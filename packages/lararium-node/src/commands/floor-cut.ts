/**
 * floor-cut — `lares nexus release <manifest-file> cut=true`: the node vessel's binding of the release wiring (`@lararium/mesh`
 * `cutReleaseFloor`). It cuts the floor the next release names from LIVE house canon, so a release after a promotion carries the
 * promoted rows (offering#/the-canon-offer). It seals nothing and lands nothing on any board: it writes the manifest file the
 * seats then approve (`lares nexus approve open <manifest-file> purpose=floor-release surface=floor-release`) and stages the
 * floor's blobs in this hearth's CAS, where `nexus release` and the porch read them.
 *
 * The ports, by capability (`runFloorCutOver` binds them; `runFloorCut` resolves the charter and the board first):
 *   · `prior`     — the chain head's manifest where a release counts on the publication board, else this vessel's pinned floor;
 *   · `canonTiddlers` — each house-canon slug's live layer as the daemon island mounts it (`canon-layer`); a slug with no
 *                   layer there keeps the prior snapshot, and the answer names it. With no vessel standing the cut refuses `floor-no-engine`;
 *   · `tier`      — each bag's own declared tier, read off its `meta.mem` under this vessel's canon source (`daemonBagsDir`); a
 *                   bag declared under `public` leaves the cut, and one with no declaration here keeps its standing;
 *   · `blob`      — this hearth's CAS, read for each prior snapshot the thin read weighs (`floor-cut-thin`, lifted per slug by `thin`);
 *   · `stage`     — this hearth's CAS.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/offering#/the-canon-offer
 */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Repo } from "@automerge/automerge-repo";
import { BAG_MANIFEST_FILE } from "@lararium/mesh/bag-manifest";
import { FloorCutThin, cutReleaseFloor, type FloorCutDiff } from "@lararium/mesh/canon-offer";
import { floorPinOf, floorPinBase } from "@lararium/mesh/floor-pin";
import { floorReleaseEntriesFromBoard, foldFloorReleases } from "@lararium/mesh/floor-release";
import { FloorManifestRefusal, readFloorManifest } from "@lararium/mesh/floor-manifest";
import { publicationDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { type CapTier } from "@lararium/mesh/cap-tier";
import { readBagManifest } from "../bag-declare.js";
import { daemonBagsDir } from "../lares-config.js";
import { readVerifiedCasBlobFromFs, writeCasEntriesFs } from "../node-cas.js";
import { loadVesselVerifyingKey } from "../node-vessel-identity.js";
import { nodeNexusIsland } from "../nexus-standing.js";
import { FloorRefused, NO_CANON_ENGINE, canonTiddlersOf, nodeFloorPorts, type CanonAsk } from "./floor.js";
import { charterHomeFor } from "../carried-set.js";
import { bagUri } from "@lararium/mesh/lar-uris";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";

export interface FloorCutResult {
  readonly nexus?:      string;
  readonly manifestCid: string;
  readonly prior:       string;
  readonly cut:         readonly string[];
  readonly kept:        readonly string[];
  readonly moved:       readonly string[];
  /** Slugs the prior floor named that this cut leaves off: each bag declares a tier the public floor never carries. */
  readonly dropped:     readonly string[];
  /** Per moved slug, each title added, changed and removed since the prior floor, with the hand its live record names. */
  readonly diff:        readonly FloorCutDiff[];
  readonly out:         string;
}

/** A bag's own declared tier under a canon source dir (`<bags>/<slug>/meta.mem`), or null where no declaration stands there. */
export function declaredBagTier(bagsDir: string, slug: string): CapTier | null {
  const dir = join(bagsDir, slug);
  return existsSync(join(dir, BAG_MANIFEST_FILE)) ? readBagManifest(dir, slug).tier : null;
}

/**
 * THE NODE BINDING, over what the caller resolved: the prior floor's manifest CID, the canon layers by slug. It cuts, stages the
 * blobs in `casDir`, and writes the manifest's exact bytes to `out`. A prior this CAS cannot answer refuses `floor-cut-refused`.
 */
export async function runFloorCutOver(opts: {
  readonly casDir:      string;
  readonly out:         string;
  readonly prior:       () => Promise<string | null>;
  readonly canonTiddlers: (slug: string) => Promise<Readonly<Record<string, LarTiddlerRecord>> | null>;
  readonly bagTier:     (slug: string) => CapTier | null;
  /** Slugs the steward names thin on purpose: each cuts though its live rows count under half the prior snapshot's. */
  readonly thin?:       readonly string[];
  /** The engine digest this vessel's genesis floor names; a prior whose engine differs refuses `floor-engine-unoffered`. Required. */
  readonly genesisEngine: () => Promise<string | null> | string | null;
}): Promise<FloorCutResult> {
  const out = await cutReleaseFloor({
    prior: async () => {
      const cid = await opts.prior();
      const bytes = cid ? readVerifiedCasBlobFromFs(cid, opts.casDir) : null;
      return cid && bytes ? { manifestCid: cid, bytes } : null;
    },
    canonTiddlers: opts.canonTiddlers,
    tier: opts.bagTier,
    blob: async (cid) => readVerifiedCasBlobFromFs(cid, opts.casDir),
    stage: async (blobs) => { writeCasEntriesFs(blobs.map((b) => ({ cid: b.cid, bytes: b.bytes })), opts.casDir); },
    genesisEngine: opts.genesisEngine,
  }, { ...(opts.thin ? { thin: opts.thin } : {}) }).catch((e: unknown) => {
    if (e instanceof FloorCutThin) throw new FloorRefused(e.refusal, e.message);
    if (e instanceof FloorManifestRefusal && e.code === "floor-engine-unoffered") throw new FloorRefused(e.code, e.message);
    throw new FloorRefused("floor-cut-refused", e instanceof Error ? e.message : String(e));
  });
  if (sha256HexBytesSync(out.manifestBytes) !== out.manifestCid) throw new FloorRefused("floor-cut-refused", "the cut manifest's bytes differ from its CID");
  writeFileSync(opts.out, out.manifestBytes);
  return { manifestCid: out.manifestCid, prior: out.prior, cut: out.cut, kept: out.kept, moved: out.moved, dropped: out.dropped, diff: out.diff, out: opts.out };
}

/** Cut the floor from live canon, stage it, and write its manifest to `out`: the charter and the board resolved here. */
export async function runFloorCut(opts: {
  readonly repo: Repo; readonly sealHome: string; readonly casDir: string; readonly out: string; readonly aid?: string; readonly thin?: readonly string[];
  /** The daemon island's canon read; absent (no vessel stands), the cut refuses. */
  readonly canon?: CanonAsk | undefined;
}): Promise<FloorCutResult> {
  const canon = opts.canon;
  if (!canon) throw new FloorRefused("floor-no-engine", `floor-no-engine: ${NO_CANON_ENGINE}; raise the vessel, then cut`);
  const pinPorts = await nodeFloorPorts({ repo: opts.repo, sealHome: opts.sealHome, casDir: opts.casDir, ...(opts.aid !== undefined ? { aid: opts.aid } : {}) });
  const home = opts.aid !== undefined ? (charterHomeFor(opts.sealHome, opts.aid.trim().toLowerCase()) ?? opts.sealHome) : opts.sealHome;
  const board = await materializeSharedLarDoc(opts.repo, publicationDocUrl(nodeNexusIsland({ ownVesselKey: await loadVesselVerifyingKey(), sealHome: home })), "board:publication");
  const casRead = async (cid: string) => readVerifiedCasBlobFromFs(cid, opts.casDir);
  const result = await runFloorCutOver({
    casDir: opts.casDir, out: opts.out, canonTiddlers: (slug) => canonTiddlersOf(canon, bagUri(slug)),
    bagTier: (slug) => declaredBagTier(daemonBagsDir(), slug),
    ...(opts.thin ? { thin: opts.thin } : {}),
    // The engine the genesis floor names: a cut carries the engine it stands on and never offers one.
    genesisEngine: async () => {
      const bytes = pinPorts.genesisManifest ? await casRead(pinPorts.genesisManifest) : null;
      const read = bytes ? readFloorManifest(bytes) : null;
      return read && "manifest" in read ? read.manifest.engine : null;
    },
    prior: async () => {
      const standing = await foldFloorReleases({ rows: floorReleaseEntriesFromBoard(board.doc()), nexus: pinPorts.nexus, manifestBytesOf: casRead });
      return standing.standing === "released" ? standing.head.body.manifest : floorPinBase(floorPinOf(pinPorts.home.doc(), pinPorts.nexus, pinPorts.genesisManifest).pin);
    },
  });
  return { ...result, nexus: pinPorts.nexus };
}
