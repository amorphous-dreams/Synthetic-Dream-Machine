/**
 * floor — `lares vessel floor status|accept`: the node vessel's binding of the ONE floor accept seam (`@lararium/mesh` `floor-pin`).
 *
 * The place accepts the floor (operator rulings 2026-11-11, 2026-12-09): one accept record per (place, Nexus), resting in the
 * place's own daemon document, moved only by a person's accept along `prior`. The decisions (status, the accept, the remount)
 * live in the mesh; this module binds the node's substrate to the capability-named ports alone:
 *
 *   · `home`     — the place's daemon document (the bootstrap names it), which stands before any face and rests clear;
 *   · `floorKey` — the floor key's answer for this composition: the standing vessel lends its grant, and a direct act reads
 *                  the rest's own (a key that stands answers null); a refusal gates every write and no read;
 *   · `genesis`  — the oracle island at its deterministic address (`floorGenesisDocUrl`, the address the boot materializes it
 *                  under): no file names it, so this door reads the same source the standing vessel's composition reads;
 *   · `records`     — the Nexus's publication board, as this vessel's replica carries it (a member holding the charter reads it);
 *   · `fetchCas` — this vessel's own CAS, then a porch where the person names one (`porch=<origin>`: `<origin>/cas/<cid>`);
 *   · `stage`    — this vessel's own CAS, so the next island boot resolves the accepted floor locally;
 *   · `mount`    — the standing vessel rewrites each recipe's floor record in the floor document (`floorSwap`), and the daemon
 *                  island and every live wiki swap on that document's change; an island the floor moved code under carries
 *                  the reboot alert. A direct act holds no live island: the accepted floor mounts at the next boot.
 *
 * THE STATUS NAMES BOTH TRUTHS, CHARTER-FREE (D1, shore recommendation 8). Beside the Nexus part, `status` reads the
 * founding record (the stored genesis island) against the seed (offered) on disk and against the floor pin, ratchet by
 * ratchet (`genesis-truths`). A place in no Nexus charter still answers that part and refuses only the Nexus part, by name
 * (`nexusRefused`); a place whose store holds no island refuses whole, as before.
 *
 * THE STATUS NAMES EACH DRIFT BY ITS OWN WORD (`floor-card`): the seed offer and the shadow tally here, the lay's lag at the CLI.
 * Canon reads no drift: the vessel cuts the checkout's canon into the floor at each boot and hint, beneath every live layer.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane#/the-vessel-pin
 */
import type { DocHandle, Repo } from "@automerge/automerge-repo";
import {
  acceptFloorRelease,
  floorEngineStanceOf,
  genesisFloorCidOf,
  readFloorStatus,
  type FloorAcceptOutcome,
  type FloorPinPorts,
  type FloorMountMove,
  type FloorStatus,
} from "@lararium/mesh/floor-pin";
import type { CanonLayerAnswer } from "@lararium/mesh/canon-offer";
import { floorReleaseEntriesFromBoard } from "@lararium/mesh/floor-release";
import { floorRequiredBlobIds, readFloorOffering } from "@lararium/mesh/floor-offering";
import { materializeSharedLarDoc, publicationDocUrl } from "@lararium/mesh/deterministic-doc";
import { nexusAidOf, nexusCadenceOf } from "@lararium/mesh/nexus-seal-seed";
import { floorGenesisDocUrl } from "@lararium/mesh/genesis-doc";
import { floorRestKey } from "@lararium/mesh/held-rest-key";
import { custodyFloorKeyDoor } from "../custody-seat.js";
import type { FloorKeyRefusal } from "@lararium/mesh/floor-registry";
import { getHeads } from "@lararium/mesh/automerge";
import { readFloorManifest } from "@lararium/mesh/floor-manifest";
import { resolveBootDoc } from "@lararium/mesh/boot-resolver";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { type FloorShadowTally } from "@lararium/mesh/floor-shadow";
import { type FloorPinLike } from "@lararium/mesh/genesis-compare";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { bootDaemonUrl } from "../boot-face-planes.js";
import { readBootTiddlers } from "../vessel-private.js";
import { readNexusDoc } from "../nexus-doc.js";
import { charterHomeFor } from "../carried-set.js";
import { holdStagedFloors, houseBodyReader } from "../held-git.js";
import { vesselHeldHomes } from "../vessel-held-homes.js";
import { loadVesselVerifyingKey } from "../node-vessel-identity.js";
import { nodeNexusIsland } from "../nexus-standing.js";
import { larBootstrapPath } from "../vessel-paths.js";
import { daemonGenesisDir } from "../lares-config.js";
import { foundingRecordLine, readFoundingRecordTruths, type FoundingRecordTruths } from "../genesis-truths.js";
import { readFloorDrifts, type FloorDriftEntry } from "../floor-card.js";
import { readFloorShadowFileTold } from "../floor-shadow-file.js";

/** A floor door refused by name. */
export class FloorRefused extends Error {
  readonly refusal: string;
  constructor(refusal: string, message: string) { super(message); this.name = "FloorRefused"; this.refusal = refusal; }
}

/** Ask the daemon island's `canon-layer` verb: a standing vessel lends it, and a direct act holds none. */
export type CanonAsk = (args: { readonly bag: string; readonly titles?: readonly string[]; readonly after?: string; readonly heads?: readonly string[] }) => Promise<CanonLayerAnswer>;

/** What no vessel means for a canon read, said once. */
export const NO_CANON_ENGINE = "no vessel stands, so no engine reads live canon here";

/** The daemon document this vessel's bootstrap names: the one address the floor doors read off the bootstrap. */
function bootstrapDaemonUrl(): string {
  const entries = readBootTiddlers(larBootstrapPath());
  if (entries === null) throw new FloorRefused("floor-no-vessel", "this place holds no bootstrap, so no vessel pins a floor here: found the place first");
  const daemonUrl = bootDaemonUrl(entries);
  if (!daemonUrl) throw new FloorRefused("floor-no-vessel", "the bootstrap names no daemon document, so this door finds no vessel: found the place first");
  return daemonUrl;
}

/**
 * The oracle island this store holds, at its deterministic address. A store no boot has materialized it into refuses by name:
 * the founding stands the social planes, and the vessel's first boot stands the island from the genesis seed.
 */
async function storedGenesisIsland(repo: Repo): Promise<DocHandle<LarDoc>> {
  try { return await resolveBootDoc<LarDoc>(repo, floorGenesisDocUrl(), { tideline: "hearth-private", label: "floor (@floor)" }); }
  catch { throw new FloorRefused("floor-no-genesis", "this vessel's store holds no floor island yet, so no genesis floor reads here: stand the vessel once (`lares up`), and its boot materializes the island from the genesis seed"); }
}

export interface NodeFloorOptions {
  readonly repo:     Repo;
  readonly sealHome: string;
  readonly casDir:   string;
  /** The Nexus the pin keys on; absent, the charter this vessel stands in. */
  readonly aid?:     string;
  /** A porch origin to fetch floor bytes from where this vessel's CAS lacks them. */
  readonly porch?:   string;
  /** The standing vessel's floor records, answering each record it moved; absent on a direct act (no live island). */
  readonly floorSwap?: (manifest: string) => Promise<readonly FloorMountMove[]>;
  readonly fetchFn?: typeof fetch;
  /** The genesis dir whose seed reads as the offer; absent, the daemon's own resolution (`daemonGenesisDir`). */
  readonly genesisDir?: string;
  /** The vessel store dir whose floor shadow tally the shadow record reads; absent, the record reads no tally. */
  readonly storageDir?: string | undefined;
  /** The standing composition's floor key answer; absent (a direct act), the Repo's rest answers. */
  readonly floorKey?: (() => FloorKeyRefusal | null) | undefined;
}

/** The floor gate of a direct act: the floor's key derives off the standing custody, or the gate reads locked. */
function floorKeyFromCustody(): "vessel-locked" | null {
  try { floorRestKey(custodyFloorKeyDoor()).fill(0); return null; }
  catch { return "vessel-locked"; }
}

/** Bind the node's substrate to the floor pin ports. */
export async function nodeFloorPorts(opts: NodeFloorOptions): Promise<FloorPinPorts & { readonly swapped: FloorMountMove[] }> {
  let home = opts.sealHome;
  if (opts.aid !== undefined) {
    const held = charterHomeFor(opts.sealHome, opts.aid.trim().toLowerCase());
    if (held === null) throw new FloorRefused("floor-no-charter", `this vessel holds no charter for ${opts.aid.slice(0, 18)}…, so it reads no board for that Nexus`);
    home = held;
  }
  const charter = readNexusDoc(home);
  const nexus = nexusAidOf(charter);
  if (nexus === null) throw new FloorRefused("floor-no-charter", "this vessel stands in no Nexus charter, so it holds no floor pin past genesis");
  // A place with no bootstrap holds no vessel to accept a floor: it refuses `floor-no-vessel` before any read.
  const daemonUrl = bootstrapDaemonUrl();
  const island = (await storedGenesisIsland(opts.repo)).doc();
  const genesisManifest = genesisFloorCidOf(island);
  if (genesisManifest === null) throw new FloorRefused("floor-no-genesis", "this vessel's genesis seed names no floor");
  let daemon: DocHandle<LarDoc>;
  try { daemon = await resolveBootDoc<LarDoc>(opts.repo, daemonUrl as never, { tideline: "hearth-private", label: "floor (daemon)" }); }
  catch (e) { throw new FloorRefused("floor-daemon-unread", `the place's daemon document reads unread: ${e instanceof Error ? e.message : String(e)}`); }
  const board = await materializeSharedLarDoc(opts.repo, publicationDocUrl(nodeNexusIsland({ ownVesselKey: await loadVesselVerifyingKey(), sealHome: home })), "board:publication");
  const doFetch = opts.fetchFn ?? globalThis.fetch.bind(globalThis);
  const swapped: FloorMountMove[] = [];
  const homes = vesselHeldHomes(opts.casDir, { genesisDir: opts.genesisDir }), body = houseBodyReader(homes);
  const swap = opts.floorSwap;
  return {
    swapped,
    home: daemon, nexus, genesisManifest,
    // The cadence its charter's genesis cites: none (a household seed) lets the engine follow the image's seed.
    cadence: nexusCadenceOf(charter),
    floorKey: opts.floorKey ?? floorKeyFromCustody,
    requiredBlobIds: floorRequiredBlobIds(island?.blobs),
    entries: async () => floorReleaseEntriesFromBoard(board.doc()),
    boardHeads: () => { const d = board.doc(); return d ? getHeads(d as never) : []; },
    fetchCas: async (cid) => {
      const local = body(cid);
      if (local) return local;
      if (opts.porch === undefined) return null;
      const res = await doFetch(`${opts.porch.replace(/\/+$/, "")}/cas/${cid}`).catch(() => null);
      if (!res?.ok) return null;
      const bytes = new Uint8Array(await res.arrayBuffer());
      return sha256HexBytesSync(bytes) === cid ? bytes : null;
    },
    // Each floor the stage carries holds its whole closure under `refs/held/staging/<manifest>` beside the cache until the floor collect reads its pin (held-git.ts).
    stage: async (blobs) => { holdStagedFloors(blobs.map((b) => ({ cid: b.cid, bytes: b.bytes })), homes); },
    mount: {
      floorSwap: swap !== undefined,
      ...(swap ? { swap: async (manifest: string) => { swapped.push(...await swap(manifest)); } } : {}),
      // A direct act holds no live island: the accepted floor mounts at the next boot, which the answer's remount names.
      alert: () => {},
    },
  };
}

/** What `lares vessel floor status` answers: the Nexus part where a charter stands, and both truths always. */
export type FloorStatusRead = Partial<FloorStatus> & {
  /** The founding record beside the seed (offered) and the floor pin, ratchet by ratchet, and its one line. */
  readonly genesis: FoundingRecordTruths & { readonly line: string };
  /** The Nexus part's refusal, by name, where this place stands in no charter. */
  readonly nexusRefused?: { readonly refusal: string; readonly message: string };
  /** The four drifts, each by its own word (`floor-card`): the lay's lag records read at the CLI, which holds the disk. */
  readonly drifts: readonly FloorDriftEntry[];
  /** The floor shadow tally the vessel's boots kept; null where none stands. */
  readonly floorShadow: FloorShadowTally | null;
  /** Why the tally reads nowhere where its file stands corrupt; absent where it reads or no file stands. */
  readonly floorShadowWhy?: string;
};

/**
 * The pinned floor's manifest from this house's own homes (an accept stages it there), or null where it does not read, with its
 * plugins offering where that reads too (null where it does not: grammar and plugins then read absent, never same).
 */
function pinnedFloorOf(manifestCid: string, body: (cid: string) => Uint8Array | null): FloorPinLike | null {
  const bytes = body(manifestCid);
  if (!bytes) return null;
  const read = readFloorManifest(bytes);
  if (!("manifest" in read)) return null;
  const offeringBytes = body(read.manifest.plugins);
  const offering = offeringBytes ? readFloorOffering(offeringBytes, read.manifest.plugins) : null;
  return { manifestCid, manifest: read.manifest, offering: offering && "offering" in offering ? offering.offering : null };
}

/** `lares vessel floor status`: both truths for every place, and the Nexus part where a charter stands. */
export async function runFloorStatus(opts: NodeFloorOptions): Promise<FloorStatusRead> {
  let status: FloorStatus | null = null;
  let nexusRefused: FloorRefused | null = null;
  let engineFollows = false;
  try { const ports = await nodeFloorPorts(opts); engineFollows = floorEngineStanceOf(ports.cadence) === "follow"; status = await readFloorStatus(ports); }
  catch (e) { if (!(e instanceof FloorRefused && e.refusal === "floor-no-charter")) throw e; nexusRefused = e; }
  // A store with no island has no founding record to read: the Nexus refusal (where one stands) names the place first.
  let island: LarDoc | undefined;
  try { island = (await storedGenesisIsland(opts.repo)).doc(); }
  catch (e) { throw nexusRefused ?? e; }
  if (!island) throw nexusRefused ?? new FloorRefused("floor-no-genesis", "this vessel's floor island reads empty");
  const floorPin = status ? pinnedFloorOf(status.pinned.manifest, houseBodyReader(vesselHeldHomes(opts.casDir, { genesisDir: opts.genesisDir }))) : null;
  const truths = readFoundingRecordTruths({ record: island, genesisDir: opts.genesisDir ?? daemonGenesisDir(), floorPin, engineFollows });
  const pinNote = nexusRefused
    ? "none — this vessel stands in no Nexus charter, so the founding record's genesis floor serves"
    : `${status?.pinned.manifest ?? "?"} does not read from this vessel's CAS`;
  const genesis = { ...truths, line: foundingRecordLine(truths, { pinNote }) };
  const shadowRead = opts.storageDir !== undefined ? readFloorShadowFileTold(opts.storageDir) : { tally: null };
  const floorShadow = shadowRead.tally;
  const drifts = readFloorDrifts({
    seed: truths.seed, ...(truths.unread !== undefined ? { seedWhy: `the founding record reads unread here (${truths.unread})` } : {}),
    shadow: floorShadow, ...("corrupt" in shadowRead && shadowRead.corrupt ? { shadowWhy: shadowRead.corrupt } : {}), lag: undefined,
  });
  return nexusRefused
    ? { genesis, nexusRefused: { refusal: nexusRefused.refusal, message: nexusRefused.message }, drifts, floorShadow, ...("corrupt" in shadowRead && shadowRead.corrupt ? { floorShadowWhy: shadowRead.corrupt } : {}) }
    : { ...status!, genesis, drifts, floorShadow, ...("corrupt" in shadowRead && shadowRead.corrupt ? { floorShadowWhy: shadowRead.corrupt } : {}) };
}

/** `lares vessel floor accept [<release-cid>]`: the outcome, and each island floor record it moved. A shut floor key refuses by name. */
export async function runFloorAccept(opts: NodeFloorOptions & { readonly target?: string }): Promise<FloorAcceptOutcome & { readonly swapped: readonly FloorMountMove[] }> {
  const ports = await nodeFloorPorts(opts);
  const out = await acceptFloorRelease(ports, opts.target);
  return { ...out, swapped: ports.swapped };
}
