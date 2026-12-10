/**
 * genesis-artifact — node genesis byte SOURCE + the node genesis office.
 *
 * The intake core (validate → import → verify) lives ONCE in
 * @lararium/mesh `genesis-intake`; this file
 * keeps only what genuinely belongs to node:
 *   - the fs byte source (genesis/seed.json + cas/)
 *
 * The live `lares` and `lararium` documents mint in the Kahu realm at the founding (`kahu-realm`), never here: no
 * genesis office mints a system document, and no catalog row names one.
 */

import { daemonGenesisDir } from "./lares-config.js";
import { readFileSync, existsSync }  from "fs";
import { join }                      from "path";
import type { Repo, DocHandle }      from "@automerge/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { materializeGenesisIsland, genesisCasCidsFromFloor } from "@lararium/mesh/genesis-intake";
import { genesisCasManifestFromSeed, GENESIS_SEED_FORMAT, genesisSeedCarriesAVersion, type GenesisSeed } from "@lararium/mesh/genesis-doc";
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { type GenesisCasManifest } from "@lararium/mesh/cas";
import { FLOOR_SNAPSHOT_MIME, floorSnapshotEnvelopes } from "@lararium/mesh/floor-manifest";

// ---------------------------------------------------------------------------
// Genesis bytes source
// ---------------------------------------------------------------------------

/** The genesis dir when a caller sites none — resolves through the composable genesis cap
 *  (`LAR_GENESIS` → `<root>/config/config.json` → repo-relative `<corpus>/genesis`). Genesis stays
 *  checked-in-by-default, so a no-config boot lands on the repo's tracked seed exactly as before. */
function defaultGenesisDir(): string {
  return daemonGenesisDir();
}

function genesisArtifactPaths(genesisDir?: string): {
  seed: string; casDir: string;
} {
  const root = genesisDir ?? defaultGenesisDir();
  return {
    seed:       join(root, "seed.json"),           // the PLAIN-DATA floor seed (the boot artifact)
    casDir:     join(root, "cas"),                 // the byte SOURCE: genesis/cas/<cid> files
  };
}

/**
 * The seed.json bytes the genesis build publishes: the ONE serialization of a seed. The build writes these bytes,
 * and every in-memory seed that stands for a published one serializes through here.
 */
export function genesisSeedFileBytes(seed: GenesisSeed): Uint8Array {
  return utf8Bytes(JSON.stringify(seed, null, 2) + "\n");
}

/**
 * ONE SEED, ONE CID: sha256 over the seed.json bytes AS PUBLISHED. A herm hands the bulb over under this CID
 * (`/bulb/<cid>.bin`), and a lararium's Pronaos names the same bytes `seedCid` at `/genesis/seed.json`, so a
 * traveler holding the stock seed CID finds the same coal at either door. A CID over a re-serialization of the
 * parsed seed would name the one seed twice.
 */
export function genesisSeedCid(seedBytes: Uint8Array): string {
  return sha256HexBytesSync(seedBytes);
}

/** Parse seed bytes as a genesis seed, or null when they are not JSON or not a genesis seed. */
export function parseGenesisSeed(seedBytes: Uint8Array): GenesisSeed | null {
  try {
    const parsed = JSON.parse(new TextDecoder().decode(seedBytes)) as GenesisSeed;
    return parsed?.format === GENESIS_SEED_FORMAT && !genesisSeedCarriesAVersion(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** The seed.json bytes exactly as published, or null when absent or not a genesis seed. */
export function readGenesisSeedBytes(genesisDir?: string): Uint8Array | null {
  const { seed } = genesisArtifactPaths(genesisDir);
  let bytes: Uint8Array;
  try { bytes = new Uint8Array(readFileSync(seed)); } catch { return null; }
  return parseGenesisSeed(bytes) ? bytes : null;
}

/**
 * Read the plain-data genesis seed (seed.json) — the oracle doc's initial state the boot MATERIALIZES fresh.
 * Returns null when absent or malformed.
 */
export function readGenesisSeed(genesisDir?: string): GenesisSeed | null {
  const bytes = readGenesisSeedBytes(genesisDir);
  return bytes ? parseGenesisSeed(bytes) : null;
}

/** The genesis CAS dir (genesis/cas) — the content-addressed byte SOURCE. */
export function genesisCasDir(genesisDir?: string): string {
  return genesisArtifactPaths(genesisDir).casDir;
}

/** Derive the logical CAS inventory from seed.json; no manifest file is read. */
export function readGenesisCasManifest(genesisDir?: string): GenesisCasManifest | null {
  const seed = readGenesisSeed(genesisDir);
  if (!seed) return null;
  try { return genesisCasManifestFromSeed(seed); } catch { return null; }
}

/**
 * The genesis blobs the CAS sweep must NEVER delete — or `"unreadable"` when a seed STANDS at this
 * home and will not read.
 *
 * THE PROTECT SET GOVERNS A DELETION, so its empty value carries weight. An empty set does not say
 * "protection pending"; it says "nothing here needs protecting", and the sweep acts on that by deleting.
 * Folding a torn seed into an empty set therefore strips the engine and plugin blobs of the one guard
 * that keeps them, and the vessel eats its own genesis once they age past the grace.
 *
 * The ABSENT case keeps its empty set on purpose: a vessel carrying no seed holds no genesis blobs, so
 * protecting nothing states a fact rather than losing one. Only a seed that stands and refuses to read
 * answers `"unreadable"`, and a caller holding that answer must not sweep at all.
 *
 * THE STORED ISLAND JOINS THE SET. A vessel reloads its persisted oracle island under the fixed doc id at every
 * boot, so after a rebuild that declares a new seed it keeps serving its grammar and canon floor from the blobs
 * that island names, not the ones the new seed names. A caller holding that island passes it, and the set reads
 * the union: the declared seed's blobs and every blob the stored island still points at. An island whose blob
 * metadata will not read answers `"unreadable"` too, for the same reason a torn seed does.
 */
export function genesisProtectSet(genesisDir?: string, storedIsland?: LarDoc | null): ReadonlySet<string> | "unreadable" {
  const { seed } = genesisArtifactPaths(genesisDir);
  const set = new Set<string>();
  if (existsSync(seed)) {
    const read = readGenesisCasManifest(genesisDir);
    if (read === null) return "unreadable";
    for (const b of read.blobs) set.add(b.cid);
    // Each genesis snapshot's envelopes, which the CAS mirror writes out by CID (`mirrorGenesisCasFs`), stand protected beside it.
    for (const b of read.blobs) {
      if (b.mimeType !== FLOOR_SNAPSHOT_MIME) continue;
      try { for (const envelope of floorSnapshotEnvelopes(new Uint8Array(readFileSync(join(genesisCasDir(genesisDir), b.cid))), b.cid)) set.add(envelope.cid); }
      catch { return "unreadable"; }
    }
  }
  if (storedIsland) {
    let island: readonly string[];
    try { island = genesisCasCidsFromFloor(storedIsland); } catch { return "unreadable"; }
    for (const cid of island) set.add(cid);
  }
  return set;
}

// ---------------------------------------------------------------------------
// Region content-CIDs (engine, grammar, and plugin witnesses).
// ---------------------------------------------------------------------------

export function readGenesisEngineCid(genesisDir?: string): string | undefined {
  return readGenesisCasManifest(genesisDir)?.engineCid;
}
export function readGenesisPluginsCid(genesisDir?: string): string | undefined {
  return readGenesisCasManifest(genesisDir)?.pluginsCid;
}
/** The GRAMMAR region — the required memetic-wikitext grammar alone; kāhuli's fast ratchet. Held apart
 *  from `pluginsCid`, which names only THIS operator's own collection. */
export function readGenesisGrammarCid(genesisDir?: string): string | undefined {
  return readGenesisCasManifest(genesisDir)?.grammarCid;
}

/** The engine content-CID (slow ratchet). */
export function GENESIS_ENGINE_CID(genesisDir?: string): string | undefined {
  return readGenesisEngineCid(genesisDir);
}

// ---------------------------------------------------------------------------
// loadOrMaterializeFloor — the slice-2 boot path (no Automerge-binary seed)
// ---------------------------------------------------------------------------
//
// No binary import, no merge-into-stale reconcile. The oracle island is a LIVE CRDT: reload it under the
// deterministic id when persisted, else materialize it FRESH from the plain-data
// seed (seed.json). One call, no merge.

export async function loadOrMaterializeFloor(repo: Repo, genesisDir?: string): Promise<DocHandle<LarDoc>> {
  const seed = readGenesisSeed(genesisDir);
  return materializeGenesisIsland(repo, seed ?? undefined, "genesis-artifact");
}
