/**
 * floor-cut — `lares nexus release <manifest-file> cut=true`: the node vessel's binding of the release wiring (`@lararium/mesh`
 * floor assembly). It reads checkout canon through the same reader and serializer as build and boot, writes the manifest file the
 * seats then approve (`lares nexus approve open <manifest-file> purpose=floor-release surface=floor-release`) and stages the
 * floor's blobs in this hearth's CAS, where `nexus release` and the porch read them.
 *
 * The ports, by capability (`runFloorCutOver` binds them; `runFloorCut` resolves the charter and the board first):
 *   · `prior`     — the chain head's manifest where a release counts on the publication board, else this vessel's pinned floor;
 *   · `repoRoot` — the house's checkout source; its tracked public carriers declare the complete release inventory;
 *   · `casDir`    — this hearth's CAS: it holds the prior floor and takes every member the cut stages.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/offering#/the-canon-offer
 */
import { writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { Repo } from "@automerge/automerge-repo";
import { floorCutDiff, type FloorCutDiff } from "@lararium/mesh/canon-offer";
import { floorPinOf, floorPinBase } from "@lararium/mesh/floor-pin";
import { floorReleaseEntriesFromBoard, foldFloorReleases } from "@lararium/mesh/floor-release";
import { floorCutMembers, floorSlugs, readFloorIndex, readFloorManifest, type FloorBlob, type FloorIndex } from "@lararium/mesh/floor-manifest";
import { publicationDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { daemonBagsDir } from "../lares-config.js";
import { genesisGitOf, holdStagedFloors, holdingRealm, houseBodyReader, type HeldHomes } from "../held-git.js";
import { vesselHeldHomes } from "../vessel-held-homes.js";
import { larRealmsHome } from "../vessel-paths.js";
import { loadVesselVerifyingKey } from "../node-vessel-identity.js";
import { nodeNexusIsland } from "../nexus-standing.js";
import { FloorRefused, nodeFloorPorts } from "./floor.js";
import { charterHomeFor } from "../carried-set.js";
import { cutGenesisFloor } from "../genesis-floor.js";
import { canonSourceStandsInCheckout } from "../kahu-realm.js";

export interface FloorCutResult {
  readonly nexus?:      string;
  readonly manifestCid: string;
  readonly prior:       string;
  readonly cut:         readonly string[];
  readonly moved:       readonly string[];
  /** Slugs the prior floor named that the checkout cut leaves out. */
  readonly dropped:     readonly string[];
  /** Per moved slug, each title added, changed and removed since the prior floor, with the hand its floor entry names. */
  readonly diff:        readonly FloorCutDiff[];
  readonly out:         string;
}

/**
 * THE NODE BINDING, over what the caller resolved: the prior floor's manifest CID and the checkout. It cuts, stages every member
 * in `casDir`, and writes the manifest's exact bytes to `out`. A prior this CAS cannot answer refuses `floor-cut-refused`.
 */
export async function runFloorCutOver(opts: {
  readonly casDir:      string;
  /** The holding realm (`holdingRealm`): the cut's closure holds under `refs/held/staging/<manifest>` in its git, since the
   *  checkout moves on and the accept that takes this cut keeps naming it; a member develop's history carries rests in the
   *  checkout's git, named by commit, never copied; the floor collect carries the ref to `refs/held/floor/<manifest>` once a pin names it (held-git.ts). */
  readonly realmRoot:   string;
  readonly out:         string;
  readonly prior:       () => Promise<string | null>;
  /** The engine digest this vessel's genesis floor names; a prior whose engine differs refuses `floor-engine-unoffered`. Required. */
  readonly genesisEngine: () => Promise<string | null> | string | null;
  /** The house's checkout source; its tracked public carriers declare the complete release inventory. */
  readonly repoRoot:    string;
}): Promise<FloorCutResult> {
  const homes: HeldHomes = { realmRoot: opts.realmRoot, cacheDir: opts.casDir, genesisGit: genesisGitOf(join(opts.repoRoot, "genesis")) };
  const body = houseBodyReader(homes);
  const prior = await opts.prior();
  const bytes = prior ? body(prior) : null;
  const opened = bytes ? readFloorManifest(bytes) : null;
  if (!prior || !opened || "refusal" in opened) throw new FloorRefused("floor-cut-refused", "the prior floor manifest cannot be read from this house's CAS");
  const engine = await opts.genesisEngine();
  if (!engine || opened.manifest.engine !== engine) throw new FloorRefused("floor-engine-unoffered", "the prior floor's engine differs from this house's genesis engine");
  // Release, build and boot read the same captured record forms through the same assembly.
  let cut: ReturnType<typeof cutGenesisFloor>;
  try { cut = cutGenesisFloor({ repoRoot: opts.repoRoot, engine, plugins: opened.manifest.plugins }); }
  catch (error) { throw new FloorRefused("floor-cut-refused", error instanceof Error ? error.message : String(error)); }
  // THE DIFF READS TWO INDEXES (collapse-survey K5): the prior's off this CAS, the cut's off its own bytes; no body opens.
  const indexOf = (blob: FloorBlob | null): FloorIndex => {
    if (!blob) return {};
    const read = readFloorIndex(blob.bytes, blob.cid);
    if ("refusal" in read) throw new FloorRefused("floor-cut-refused", `${read.refusal}: ${read.reason}`);
    return read.index;
  };
  const moved = floorSlugs(cut.manifest).filter((slug) => cut.manifest.records[slug] !== opened.manifest.records[slug]);
  const dropped = floorSlugs(opened.manifest).filter((slug) => !Object.hasOwn(cut.manifest.records, slug));
  const diff: FloorCutDiff[] = [];
  for (const slug of [...moved, ...dropped].sort()) {
    const priorCid = Object.hasOwn(opened.manifest.records, slug) ? opened.manifest.records[slug]! : null;
    const priorBytes = priorCid ? body(priorCid) : null;
    if (priorCid && !priorBytes) throw new FloorRefused("floor-cut-refused", `the prior floor's ${slug} index ${priorCid} rests nowhere this house reaches`);
    const before = indexOf(priorCid && priorBytes ? { cid: priorCid, bytes: priorBytes } : null);
    const after = indexOf(Object.hasOwn(cut.bags, slug) ? cut.bags[slug]!.index : null);
    diff.push(floorCutDiff(slug, before, after));
  }
  const members = floorCutMembers(cut);
  // ONE HOME PER BYTE: each member the checkout's develop history carries rests in the checkout's git, and the staging ref names
  // that commit; only the members no checkout commit carries copy into the realm (held-git.ts).
  holdStagedFloors([...members.mount, ...members.envelopes], homes);
  writeFileSync(opts.out, cut.manifestBytes);
  return { manifestCid: cut.manifestCid, prior, cut: floorSlugs(cut.manifest), moved, dropped, diff, out: opts.out };
}

/** Cut checkout canon through the shared floor assembly, stage its members, and write the manifest the seats approve. */
export async function runFloorCut(opts: {
  readonly repo: Repo; readonly sealHome: string; readonly casDir: string; readonly out: string; readonly aid?: string;
}): Promise<FloorCutResult> {
  const bagsDir = daemonBagsDir();
  if (!canonSourceStandsInCheckout(bagsDir)) throw new FloorRefused("floor-cut-refused", "release cut needs the house's checkout canon source");
  const pinPorts = await nodeFloorPorts({ repo: opts.repo, sealHome: opts.sealHome, casDir: opts.casDir, ...(opts.aid !== undefined ? { aid: opts.aid } : {}) });
  const home = opts.aid !== undefined ? (charterHomeFor(opts.sealHome, opts.aid.trim().toLowerCase()) ?? opts.sealHome) : opts.sealHome;
  const board = await materializeSharedLarDoc(opts.repo, publicationDocUrl(nodeNexusIsland({ ownVesselKey: await loadVesselVerifyingKey(), sealHome: home })), "board:publication");
  const body = houseBodyReader(vesselHeldHomes(opts.casDir)), casRead = async (cid: string) => body(cid);
  const result = await runFloorCutOver({
    casDir: opts.casDir, realmRoot: holdingRealm(larRealmsHome()), out: opts.out, repoRoot: dirname(resolve(bagsDir)),
    // The engine the genesis floor names: a cut carries the engine it stands on and never offers one.
    genesisEngine: async () => {
      const bytes = pinPorts.genesisManifest ? await casRead(pinPorts.genesisManifest) : null;
      const read = bytes ? readFloorManifest(bytes) : null;
      return read && "manifest" in read ? read.manifest.engine : null;
    },
    prior: async () => {
      const standing = await foldFloorReleases({ entries: floorReleaseEntriesFromBoard(board.doc()), nexus: pinPorts.nexus, manifestBytesOf: casRead });
      if (standing.standing === "unsettled") throw new FloorRefused("floor-fork-unsettled", `the release chain has ${standing.heads.length} heads`);
      if (standing.refused.length) throw new FloorRefused("floor-cut-refused", `the release chain refuses entries: ${standing.refused.map((r) => `${r.keyCid}: ${r.reason}`).join(", ")}`);
      return standing.standing === "released" ? standing.head.body.manifest : floorPinBase(floorPinOf(pinPorts.home.doc(), pinPorts.nexus, pinPorts.genesisManifest).pin);
    },
  });
  return { ...result, nexus: pinPorts.nexus };
}
