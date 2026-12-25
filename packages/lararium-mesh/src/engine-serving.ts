/**
 * engine-serving — THE ENGINE A BOOT SERVES, one road for every vessel (engine.follows.the-holder; Iris parity: node and browser
 * vessels differ in affordances alone).
 *
 * A household's seed follow stages a local floor naming the image seed's engine (`floor-pin` `adoptFloorSeed`). The founding record
 * never moves, so its core still names the older engine. The boot reads the floor its daemon mounts and serves the seed's core where
 * that floor names ITS engine and the vessel's CAS holds bytes that re-hash to it (`servedEngineCore`); else the founding record's
 * core serves. A vessel binds two ports, its seed and its CAS read, settles once per boot under the daemon's floor, and hands every
 * island the served core and the blob map with that core laid over the record's. A mount over that map reads the floor whole.
 */
import { ENGINE_CORE_ID, type LarBlobEntry } from "./base-doc.js";
import { sha256HexBytesSync } from "./crypto.js";
import { GENESIS_FLOOR_TIDDLER, readFloorManifest } from "./floor-manifest.js";
import { servedEngineCore, type ServedEngineSource } from "./floor-pin.js";
import { GENESIS_CID_ENGINE_TIDDLER, computeEngineCid, type GenesisSeed } from "./genesis-doc.js";
import { ownEntry } from "./stored-value.js";

const HEX64 = /^[0-9a-f]{64}$/;

/** A seed as the serving reads it: the genesis seed's witness tiddlers and blob map, either standing absent. */
export type ServingSeed = Partial<Pick<GenesisSeed, "blobs" | "tiddlers">>;

/**
 * The seed's core, pinned to its own engine witness: the core blob's sha256 where it folds to the seed's `genesis-cid-engine`;
 * null where the seed names no witness or a core that folds elsewhere. Pure.
 */
export function seedCoreOf(seed: ServingSeed | null | undefined): string | null {
  const witness = (ownEntry(seed?.tiddlers ?? undefined, GENESIS_CID_ENGINE_TIDDLER) as { readonly tiddler?: { readonly cid?: unknown } } | undefined)?.tiddler?.cid;
  const core = ownEntry(seed?.blobs ?? undefined, ENGINE_CORE_ID)?.sha256;
  return typeof core === "string" && HEX64.test(core) && typeof witness === "string" && computeEngineCid(core) === witness ? core : null;
}

/**
 * The floor manifest a seed's own witness names (`GENESIS_FLOOR_TIDDLER`); null where the seed names none. The seed stands as plain
 * data, so its entry reads as an own entry. ONE READER FOR EVERY VESSEL: the node's follow and the browser's both ask here. Pure.
 */
export function seedFloorCidOf(seed: ServingSeed | null | undefined): string | null {
  const cid = (ownEntry(seed?.tiddlers ?? undefined, GENESIS_FLOOR_TIDDLER) as { readonly tiddler?: { readonly cid?: unknown } } | undefined)?.tiddler?.cid;
  return typeof cid === "string" && HEX64.test(cid) ? cid : null;
}

/** The engine a boot serves: the core's sha256, where it came from, and the seed's own core entry where the engine followed. */
export interface ServedEngine { readonly core: string; readonly source: ServedEngineSource; readonly entry: LarBlobEntry | null;
  /** Why a floor the daemon names did not choose the engine; null where it chose, or where none stands named. */
  readonly fallback: string | null }

/** The two ports a vessel binds: the image seed it booted from (null where none reads) and its CAS read. Bytes re-hash here. */
export interface EngineServingPorts {
  readonly seed: () => ServingSeed | null;
  readonly readBytes: (cid: string) => Uint8Array | null | Promise<Uint8Array | null>;
}

/** Bytes by CID through the port, re-hashed: null where none read or they hash elsewhere. */
async function verified(ports: EngineServingPorts, cid: string): Promise<Uint8Array | null> {
  const bytes = await Promise.resolve(ports.readBytes(cid)).catch(() => null);
  return bytes && sha256HexBytesSync(bytes) === cid ? bytes : null;
}

/** The engine served under `floorCid` (the floor the daemon mounts; null, genesis). Never throws. */
export async function servedEngineUnder(ports: EngineServingPorts, recordCore: string, floorCid: string | null): Promise<ServedEngine> {
  const bytes = floorCid ? await verified(ports, floorCid) : null;
  let floorEngine: string | null = null;
  try { const read = bytes ? readFloorManifest(bytes) : null; floorEngine = read && "manifest" in read ? read.manifest.engine : null; } catch { floorEngine = null; }
  let seed: ServingSeed | null = null;
  try { seed = ports.seed(); } catch { seed = null; }
  const seedCore = seedCoreOf(seed);
  const holds = seedCore !== null && (await verified(ports, seedCore)) !== null;
  // A NAMED FLOOR THAT CHOOSES NOTHING SAYS WHY: read as no floor at all, it would hand the house its founding engine and plugins in silence.
  const fallback = !floorCid ? null
    : !bytes ? `its manifest bytes stand absent or hash elsewhere`
    : floorEngine === null ? `its manifest does not read`
    : floorEngine === computeEngineCid(recordCore) ? null
    : seedCore === null || computeEngineCid(seedCore) !== floorEngine ? `it names engine ${floorEngine.slice(0, 12)}…, which neither the image seed nor the founding record holds`
    : !holds ? `the bytes of its engine ${floorEngine.slice(0, 12)}… stand absent from this vessel's store`
    : null;
  const served = servedEngineCore({ floorEngine, recordCore, seedCore, holds: (core) => core === seedCore && holds });
  return served.source === "followed" ? { ...served, fallback, entry: ownEntry(seed?.blobs ?? undefined, ENGINE_CORE_ID) ?? null } : { ...served, fallback, entry: null };
}

/** The island blob map with the served core laid over the founding record's: unchanged unless the engine followed. Pure. */
export function servedIslandBlobs(blobs: Record<string, LarBlobEntry> | undefined, served: ServedEngine | null): Record<string, LarBlobEntry> | undefined {
  if (!blobs || served?.source !== "followed") return blobs;
  return { ...blobs, [ENGINE_CORE_ID]: { ...(ownEntry(blobs, ENGINE_CORE_ID) ?? {}), ...(served.entry ?? {}), id: ENGINE_CORE_ID, sha256: served.core } as LarBlobEntry };
}

/** One boot's serving: settled once under the daemon's floor; every island after reads the same core and blob map. */
export interface EngineServing {
  /** Settle the served engine under the daemon's floor (the first call decides; later calls answer it). */
  settle(recordCore: string, floorCid: string | null): Promise<ServedEngine>;
  /** The settled engine, or null before the daemon's floor settles it. */
  served(): ServedEngine | null;
  /** The core an island boots: the settled one, else the founding record's. */
  coreHash(recordCore: string): string;
  /** The blob map an island's mount reads: the settled core over the record's. */
  blobs(record: Record<string, LarBlobEntry> | undefined): Record<string, LarBlobEntry> | undefined;
}

/** A vessel's serving over its two ports. `onFollowed` hears once where the settle served the seed's core. */
export function engineServing(ports: EngineServingPorts, onFollowed?: (served: ServedEngine, recordCore: string, floorCid: string | null) => void): EngineServing {
  let settled: ServedEngine | null = null;
  let settling: Promise<ServedEngine> | null = null;
  return {
    settle(recordCore, floorCid) {
      settling ??= servedEngineUnder(ports, recordCore, floorCid).then((s) => {
        settled = s;
        if (s.fallback !== null) console.warn(`[engine] the floor ${floorCid?.slice(0, 12)}… chose no engine (${s.fallback}): this boot serves the founding record's core ${s.core.slice(0, 12)}…, so its wikis may stand on older plugins until a start reads that floor`);
        if (s.source === "followed") onFollowed?.(s, recordCore, floorCid);
        return s;
      });
      return settling;
    },
    served: () => settled,
    coreHash: (recordCore) => settled?.core ?? recordCore,
    blobs: (record) => servedIslandBlobs(record, settled),
  };
}
