/**
 * genesis-doc.ts — platform-neutral genesis island document builder.
 *
 * Accepts assembled byte inputs; returns a deterministic Automerge binary.
 * No filesystem, no network, no DOM. Pure mesh concern.
 *
 * Callers supply the blobs. buildGenesisDoc() constructs the LarDoc and runs
 * the two-pass CID injection. The output bytes write to any sink: disk, IndexedDB,
 * bundler inline, or test fixture.
 *
 * Schema: lar:///ha.ka.ba/lararium/mesh/genesis-doc
 */

import {
  init  as automergeInit,
  change as automergeChange,
  save   as automergeSave,
  load   as automergeLoad,
} from "@automerge/automerge";
import { verifyEd25519 } from "./ed25519-door.js";
import { PLUGIN_ATTESTATION_DOMAIN } from "./domains.js";
import { stringifyAutomergeUrl } from "@automerge/automerge-repo";
import { canonicalJsonBytes } from "./crypto.js";
import type { AutomergeUrl, BinaryDocumentId } from "@automerge/automerge-repo";
import { cidV1Sha256, sha256HexBytesSync, sha256BytesSync, utf8Bytes } from "./crypto.js";
import {
  GENESIS_CAS_MANIFEST_FORMAT,
  type GenesisCasManifest,
} from "./cas.js";
import {
  FLOOR_DOC_URI,
  LARARIUM_DOC_URI,
  CATALOG_DOC_URI,
  LARES_DOC_URI,
  LARES_MEMETIC_WIKITEXT_PLUGIN_URI,
  LARES_LARARIUM_PLUGIN_URI,
  bagDescriptorUri,
  recipeUri,
} from "./lar-uris.js";
import { recipeRecordFields, type WikiRecipe } from "./wiki-recipe.js";
import type { LarDoc, LarBlobEntry } from "./base-doc.js";
import { ENGINE_CORE_ID, blobDescriptorUri } from "./base-doc.js";
import { plainField, ownEntry, isPrototypeKey } from "./stored-value.js";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import { storedRecord } from "./stored-record.js";
import type { FloorManifest, FloorSnapshot } from "./floor-manifest.js";
import { FLOOR_CENSUS_MIME, FLOOR_INDEX_MIME, FLOOR_OFFERING_BLOB_ID, FLOOR_OFFERING_MIME, GENESIS_FLOOR_TIDDLER, cutFloorSnapshot, openFloorSnapshot, floorCensusBlobId, floorIndexBlobId, floorManifestBytes, floorManifestCid, floorOfferingSetDiff, floorSlugs } from "./floor-manifest.js";

// ---------------------------------------------------------------------------
// Shared attestation contract
// ---------------------------------------------------------------------------

/**
 * PluginBuildAttestation — schema written by @lararium/tw5 build-plugin-tiddler.ts.
 *
 * Promoted from a build-script local to the shared mesh contract so the genesis
 * builder and the plugin build pipeline speak the same type without coupling
 * @lararium/node to @lararium/tw5 at the type level.
 *
 * Format string: "lararium-tw5-plugin-build"
 */
export interface PluginBuildAttestation {
  readonly format:                  string;
  readonly canonicalTitle:          string;
  readonly compatibilityTitle?:     string;
  readonly moduleManifestPath:      string;
  readonly moduleManifestSha256:    string;
  readonly sourceManifestPath?:     string;
  readonly sourceManifestSha256?:   string;
  readonly packTranscriptPath?:     string;
  readonly packTranscriptSha256?:   string;
  readonly moduleCount:             number;
  readonly packedTiddlerCount:      number;
  readonly pluginJsonSha256:        string;
  /**
   * The builder's signature over the canonical bytes of every field above.
   *
   * WHY AN UNSIGNED ATTESTATION CERTIFIES NOTHING. The hashes here bind BYTES excellently and bind
   * PROVENANCE not at all — anyone who can write the file can write the digests to match whatever they
   * shipped. The signature names WHO stood behind the build, which is the only thing a reader could not
   * have recomputed for themselves.
   *
   * OPTIONAL, and the absence reads honestly rather than fatally: an unsigned attestation still carries
   * usable diff handles, and `verifyPluginAttestation` reports UNSIGNED as its own verdict rather than
   * folding it into "invalid". A reader decides what an unsigned build may seed.
   */
  readonly builder?:                { readonly signer: string; readonly sig: string };
}

/** The domain an attestation signs within. A signature means nothing without the domain it was made in. */
export { PLUGIN_ATTESTATION_DOMAIN } from "./domains.js";
/** The canonical bytes an attestation signs over — every field EXCEPT the signature that covers them. */
export function pluginAttestationBytes(a: Omit<PluginBuildAttestation, "builder">): Uint8Array {
  return canonicalJsonBytes({ domain: PLUGIN_ATTESTATION_DOMAIN, ...a });
}

/**
 * Sign an attestation. The caller supplies the signer — this module holds no key and mints no authority,
 * the same discipline `cabal-invite` keeps.
 */
export async function signPluginAttestation(
  a: Omit<PluginBuildAttestation, "builder">,
  signer: string,
  sign: (bytes: Uint8Array) => Promise<string>,
): Promise<PluginBuildAttestation> {
  return { ...a, builder: { signer, sig: await sign(pluginAttestationBytes(a)) } };
}

/** What a reader learns about who stood behind a build. UNSIGNED reads as its own answer, never as invalid. */
export type PluginAttestationRead = "unsigned" | "forged" | { readonly signer: string };

/**
 * Read an attestation's provenance OFFLINE — no reachable builder, no clock, nothing to phone.
 *
 * Returns the signer when the signature holds, `forged` when it does not, and `unsigned` when none rides.
 * It reports and never refuses: whether an unsigned or foreign-signed build may seed a hearth stays the
 * reader's policy, because a rule baked here would decide every operator's trust from one seat.
 */
export async function verifyPluginAttestation(a: PluginBuildAttestation): Promise<PluginAttestationRead> {
  const builder = a.builder;
  if (!builder) return "unsigned";
  const { builder: _covered, ...covered } = a;
  // The builder's signature reads through the house's one Ed25519 door; no caller hands in a verifier.
  return verifyEd25519(builder.sig, pluginAttestationBytes(covered), builder.signer)
    ? { signer: builder.signer }
    : "forged";
}

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

/**
 * GenesisPluginEntry — one vendored plugin blob plus its optional attestation.
 */
/**
 * What a vendored blob IS, DECLARED rather than guessed from where it sits.
 *
 * Three kinds rode one bucket while the collector globbed a directory: the GRAMMAR every carrier is read
 * through, the BASE seed (the lararium API/shadow tiddlers that ride beside the lares + lararium bags), and
 * an operator's own optional PLUGINS. Reading them as one composition made base-seed material overturn an
 * operator's plugin epoch and an operator's plugin overturn everybody's grammar — one bucket, three
 * unrelated rhythms. The class travels with the entry so the regions derive from a declaration.
 */
export type GenesisBlobKind =
  | "grammar"   // the memetic-wikitext grammar — REQUIRED, and kāhuli's GRAMMAR tier
  | "lararium"  // the house plugin (routes, face, engines, widgets) — REQUIRED, its own ratchet beside the grammar
  | "base"      // required base seed (API/shadow tiddlers) — ships, ratchets nothing
  | "plugin"   // an operator's own offering, layered on top of the required base
  | "stock"    // a stock TW5 plugin (the vanilla and snowwhite themes) packed from the core's own TW5 revision — ships, ratchets nothing
  | "floor";   // history-free corpus snapshots and their manifest

/**
 * THE STOCK CLASS READS FROM THE TITLE'S OWN NAMESPACE. TiddlyWiki reserves `$:/themes/tiddlywiki/`, `$:/plugins/tiddlywiki/` and
 * `$:/languages/` for the plugins its own tree ships; a blob the bake packs under one of them came from the vendored TW5 the core
 * blob renders from (`build-tw5-themes.ts`), so it rides the engine's revision and moves no operator's plugin epoch. One site holds
 * the rule, because the mint and the verify both reach it.
 */
export function isStockTw5PluginTitle(title: string): boolean {
  return title.startsWith("$:/themes/tiddlywiki/") || title.startsWith("$:/plugins/tiddlywiki/") || title.startsWith("$:/languages/");
}

export interface GenesisPluginEntry {
  readonly id:          string;
  readonly version:     string;
  readonly sha256:      string;
  readonly mimeType:    string;
  readonly blob:        Uint8Array;
  /** DECLARED class. Absent reads as `plugin` — the grammar and the house are recognised by their own URIs regardless. */
  readonly kind?:       GenesisBlobKind;
  readonly license?:    string;
  readonly author?:     string;
  readonly source?:     string;
  readonly attestation?: PluginBuildAttestation;
}

/**
 * GenesisInputs — everything buildGenesisDoc() needs to construct the artifact.
 *
 * All byte values arrive as Uint8Array. The caller owns how they obtained them
 * (readFileSync, fetch, bundler inline, test fixture). buildGenesisDoc() treats
 * them as opaque byte sequences and hashes/stores them accordingly.
 *
 * actorSeed: caller-derived hex string (e.g. sha256 of sorted input hashes).
 *   buildGenesisDoc() uses it as the Automerge actor ID for determinism.
 *
 * systemTitles: list of TW5 shadow tiddler titles from a bare core boot.
 *   Caller boots TW5Engine and passes the result. buildGenesisDoc() does not
 *   depend on @lararium/tw5.
 */
export interface GenesisInputs {
  /** Deterministic actor seed — hex string. */
  readonly actorSeed:     string;
  /** TW5 core JavaScript blob. */
  readonly coreBlob:      Uint8Array;
  /** TW5 version string for the core blob. */
  readonly coreVersion:   string;
  /** TW5 core sha256 hex (caller-computed or buildGenesisDoc computes it). */
  readonly coreSha256?:   string;
  /** Vendored plugin blobs. Must include the Lares memetic-wikitext plugin. */
  readonly plugins:       readonly GenesisPluginEntry[];
  /**
   * The genesis floor: its manifest, one snapshot per slug the manifest keys (`floor-<slug>` blobs), and the plugins offering
   * record the manifest's `plugins` names (`genesisFloorOffering`, the `floor-plugin-offering` blob), over the whole boot set.
   * Named censuses, indexes and every indexed record envelope join the seed inventory and CAS plane.
   */
  readonly floor?: {
    readonly manifest:  FloorManifest;
    readonly snapshots: Readonly<Record<string, FloorSnapshot>>;
    readonly offering:  { readonly bytes: Uint8Array; readonly cid: string };
  };
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

/**
 * GenesisArtifact — output of buildGenesisDoc().
 *
 * bytes: the deterministic Automerge verification witness (never a shipped boot file).
 * sha256: hex hash of the final bytes (forward integrity over the finished doc).
 * cid: CIDv1 raw-sha256 of the final bytes (forward integrity).
 * engineCid: content-CID of the engine region (TW5 core digest), the SLOW ratchet. A pure function of inputs, never of doc bytes.
 * grammarCid: content-CID of the grammar region — the REQUIRED memetic-wikitext grammar ALONE.
 *   kāhuli's FAST ratchet: an overturn the mesh takes together, leaving engineCid stable.
 * pluginsCid: content-CID of the plugins region (sorted plugin id/version/sha256) — THIS operator's
 *   own collection. A region, never a kāhuli tier: any operator offers their own on top of the
 *   required blobs, and plugin drift is not grammar drift.
 *
 * The three region CIDs are INPUTS (content functions), not derived from the saved
 * bytes — so the witness tiddlers carry them in a SINGLE write pass. No self-referential
 * fixpoint: no witness strips itself out to re-hash the rest.
 */
export interface GenesisArtifact {
  readonly bytes:      Uint8Array;
  readonly sha256:     string;
  readonly cid:        string;
  readonly engineCid:  string;
  /** The GRAMMAR region — kāhuli's fast ratchet over the required memetic-wikitext grammar alone. */
  readonly grammarCid: string;
  /** The PLUGINS region — this operator's OWN collection, layered on the required base. Moves alone. */
  readonly pluginsCid: string;
  /**
   * The logical CAS inventory derived strictly from `seed`. It names every
   * `genesis/cas/<cid>` file for build, bulb, and public-wire work; it is never
   * a second genesis file.
   */
  readonly casManifest: GenesisCasManifest;
  /**
   * Every CAS-bound blob's {cid, bytes} — what the build sink writes to
   * `genesis/cas/<cid>`. Held in memory only; never embedded in the CRDT.
   */
  readonly casEntries:  readonly { readonly cid: string; readonly bytes: Uint8Array }[];
  /**
   * The PLAIN-DATA genesis seed — the oracle doc's initial state as JSON (no Automerge
   * bytes). The build sink writes it to `seed.json`; the boot MATERIALIZES
   * the oracle CRDT fresh from it under the deterministic doc id. This is
   * the boot artifact; the Automerge `bytes` serve only as a test witness.
   */
  readonly seed:        GenesisSeed;
}

// ---------------------------------------------------------------------------
// The plain-data genesis seed (genesis is data, not a baked CRDT)
// ---------------------------------------------------------------------------

import { GENESIS_SEED_FORMAT } from "./wire-names.js";
export { GENESIS_SEED_FORMAT };

/** What a seed naming another format lacks: the genesis seed's own shape name. */
export function genesisSeedFormatLack(format: unknown): string {
  return `the seed names the format ${JSON.stringify(format)}: it lacks the genesis seed shape (${JSON.stringify(GENESIS_SEED_FORMAT)})`;
}

/**
 * A SEED CARRIES NO VERSION. Its format names its shape, and its bytes name themselves (the seed CID); a version
 * counter beside them would claim an order no reader checks. A seed that carries `schemaVersion` reads as no seed.
 */
export function genesisSeedCarriesAVersion(seed: unknown): boolean {
  return typeof seed === "object" && seed !== null && Object.prototype.hasOwnProperty.call(seed, "schemaVersion");
}

/**
 * GenesisSeed — the oracle doc's initial state as PLAIN DATA (JSON-serializable).
 *
 * It carries exactly what the oracle CRDT is seeded with: the schema version, the
 * blob METADATA map (descriptors only — bytes ride the CID plane), and the system
 * tiddlers map (bag descriptors, system recipes, blob descriptors, region witnesses).
 * `actorSeed` pins the Automerge actor so `materializeGenesisDoc(seed)` is byte-stable
 * — two peers materialize byte-identical history, safe to share one deterministic id.
 */
export interface GenesisSeed {
  readonly format:        typeof GENESIS_SEED_FORMAT;
  readonly actorSeed:     string;
  readonly blobs:         Record<string, LarBlobEntry>;
  readonly tiddlers:      Record<string, unknown>;
}

const GENESIS_BLOB_CID = /^[0-9a-f]{64}$/;

/**
 * Derive the logical CAS inventory from the immutable seed.
 *
 * The inventory serves as an in-memory bulb/public-wire payload, never a
 * second boot file.  This function is deliberately strict: a seed
 * with a malformed blob row, duplicate CID, or missing region witness cannot
 * quietly turn into an empty or widened CAS set.
 */
export function genesisCasManifestFromSeed(seed: GenesisSeed): GenesisCasManifest {
  if (!seed || seed.format !== GENESIS_SEED_FORMAT) {
    throw new Error(`[genesis-derive] ${genesisSeedFormatLack(seed?.format)}`);
  }
  if (genesisSeedCarriesAVersion(seed)) throw new Error("[genesis-derive] the seed carries a version; a seed carries none");
  if (!seed.blobs || typeof seed.blobs !== "object" || Array.isArray(seed.blobs)) {
    throw new Error("[genesis-derive] seed blobs must be an object");
  }
  const rows = Object.entries(seed.blobs)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, blob]) => {
      if (!blob || typeof blob !== "object") throw new Error(`[genesis-derive] blob ${id} is not an object`);
      if (blob.id !== id) {
        throw new Error(`[genesis-derive] blob map key/id mismatch for ${id}: declared=${String(blob.id)}`);
      }
      if (typeof blob.sha256 !== "string" || !GENESIS_BLOB_CID.test(blob.sha256)) {
        throw new Error(`[genesis-derive] blob ${id} has a noncanonical SHA-256 CID`);
      }
      if (typeof blob.mimeType !== "string" || blob.mimeType.length === 0) {
        throw new Error(`[genesis-derive] blob ${id} has no MIME type`);
      }
      if (typeof blob.version !== "string" || blob.version.length === 0) {
        throw new Error(`[genesis-derive] blob ${id} has no version`);
      }
      return { cid: blob.sha256, id, mimeType: blob.mimeType, version: blob.version };
    });
  const cids = new Set<string>();
  for (const row of rows) {
    if (cids.has(row.cid)) throw new Error(`[genesis-derive] duplicate blob CID: ${row.cid}`);
    cids.add(row.cid);
  }
  const regionCid = (name: string, title: string): string => {
    const record = ownEntry(seed.tiddlers, title) as { tiddler?: { cid?: unknown } } | undefined;
    const cid = record?.tiddler?.cid;
    if (typeof cid !== "string" || cid.length === 0) {
      throw new Error(`[genesis-derive] ${name} region witness is absent or empty: ${title}`);
    }
    return cid;
  };
  return {
    format: GENESIS_CAS_MANIFEST_FORMAT,
    engineCid: regionCid("engine", GENESIS_CID_ENGINE_TIDDLER),
    grammarCid: regionCid("grammar", GENESIS_CID_GRAMMAR_TIDDLER),
    pluginsCid: regionCid("plugins", GENESIS_CID_PLUGINS_TIDDLER),
    blobs: rows,
  };
}

// ---------------------------------------------------------------------------
// Region content-CIDs (G-D2: one doc, two ratchets; engineCid names engine bytes)
// ---------------------------------------------------------------------------

/** The two genesis witness tiddlers — one per ratchet region, both in the oracle plane. */
export const GENESIS_CID_ENGINE_TIDDLER  = `${FLOOR_DOC_URI}/genesis-cid-engine`;
/** The REQUIRED grammar's own epoch — held apart from an operator's plugin collection. */
export const GENESIS_CID_GRAMMAR_TIDDLER = `${FLOOR_DOC_URI}/genesis-cid-grammar`;
export const GENESIS_CID_PLUGINS_TIDDLER = `${FLOOR_DOC_URI}/genesis-cid-plugins`;

/**
 * Validate the structural relationship between the two genesis planes.
 *
 * This is deliberately an integrity check, not an authority rule: callers compare a seed against a
 * transient logical inventory at a build or wire boundary. Matching fields prove the inventory was
 * derived from that seed; they do not confer a capability. Rich seed metadata with no CAS counterpart
 * is intentionally not compared here.
 *
 * Throws when a shared blob identity or a region witness differs. Platform-neutral and side-effect free.
 */
export function validateGenesisBundleCoherence(
  seed: GenesisSeed,
  manifest: GenesisCasManifest,
): void {
  if (seed.format !== GENESIS_SEED_FORMAT) {
    throw new Error(`[genesis-coherence] ${genesisSeedFormatLack(seed.format)}`);
  }
  if (genesisSeedCarriesAVersion(seed)) throw new Error("[genesis-coherence] the seed carries a version; a seed carries none");
  if (manifest.format !== GENESIS_CAS_MANIFEST_FORMAT) {
    throw new Error(`[genesis-coherence] the CAS manifest names the format ${JSON.stringify(manifest.format)}: it lacks the genesis CAS shape (${JSON.stringify(GENESIS_CAS_MANIFEST_FORMAT)})`);
  }

  const seedRows = Object.entries(seed.blobs)
    .map(([mapId, blob]) => ({
      id: mapId,
      declaredId: blob.id,
      cid: blob.sha256,
      mimeType: blob.mimeType,
      version: blob.version,
    }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const manifestRows = [...manifest.blobs]
    .map((blob) => ({
      id: blob.id,
      declaredId: blob.id,
      cid: blob.cid,
      mimeType: blob.mimeType,
      version: blob.version,
    }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  for (const [index, seedRow] of seedRows.entries()) {
    if (seedRow.declaredId !== seedRow.id) {
      throw new Error(
        `[genesis-coherence] seed blob map key/id mismatch for ${seedRow.id}: ` +
        `declared=${seedRow.declaredId}`,
      );
    }
    const manifestRow = manifestRows[index];
    if (!manifestRow) {
      throw new Error(`[genesis-coherence] manifest is missing seed blob ${seedRow.id}`);
    }
    for (const field of ["id", "cid", "mimeType", "version"] as const) {
      if (seedRow[field] !== manifestRow[field]) {
        throw new Error(
          `[genesis-coherence] blob identity mismatch for ${seedRow.id}: ` +
          `${field} seed=${String(seedRow[field])} manifest=${String(manifestRow[field])}`,
        );
      }
    }
  }
  if (manifestRows.length > seedRows.length) {
    const extra = manifestRows[seedRows.length]!;
    throw new Error(`[genesis-coherence] manifest has blob absent from seed: ${extra.id}`);
  }

  const seedWitness = (title: string): string => {
    const record = ownEntry(seed.tiddlers, title) as { tiddler?: { cid?: unknown } } | undefined;
    const cid = record?.tiddler?.cid;
    if (typeof cid !== "string" || cid.length === 0) {
      throw new Error(`[genesis-coherence] seed region witness is absent or empty: ${title}`);
    }
    return cid;
  };
  const regions = [
    ["engine", GENESIS_CID_ENGINE_TIDDLER, manifest.engineCid],
    ["grammar", GENESIS_CID_GRAMMAR_TIDDLER, manifest.grammarCid],
    ["plugins", GENESIS_CID_PLUGINS_TIDDLER, manifest.pluginsCid],
  ] as const;
  for (const [name, title, manifestCid] of regions) {
    const seedCid = seedWitness(title);
    if (seedCid !== manifestCid) {
      throw new Error(
        `[genesis-coherence] ${name} region witness mismatch: ` +
        `seed=${seedCid} manifest=${manifestCid}`,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// The oracle deterministic doc id (materialize-fresh, no shipped binary)
// ---------------------------------------------------------------------------

/**
 * The well-known seed for the oracle doc's deterministic DocumentId. STABLE FOREVER —
 * it derives from the oracle doc's canonical URI alone, never from the engine/plugin
 * content, so the public crossroads board keeps ONE address across every engine
 * churn and every peer (churn advances the pointer, never re-genesis). A
 * content-derived id would fork the board on each rebuild — the anti-pattern.
 */
export const FLOOR_GENESIS_DOC_SEED = `${FLOOR_DOC_URI}#genesis-doc-id` as const;

/**
 * floorGenesisDocUrl — the oracle doc's DETERMINISTIC automerge: url.
 *
 * Derived from the well-known seed: the first 16 bytes of its sha256 form the
 * BinaryDocumentId. Every vessel (this peer across reboots; future mesh peers)
 * computes the SAME url, so a freshly-materialized oracle doc re-loads under one
 * stable id (persist-across-restart) and peers materialize one shared board.
 *
 * Cross-VERSION caveat (the epoch-ratchet residual): two peers that materialize
 * fresh from DIFFERENT engine versions seed different histories under this one id.
 * In practice a peer SYNCS an existing board rather than re-materialize; the rare
 * structural shift rides the epoch boundary, far-future.
 */
export function floorGenesisDocUrl(): AutomergeUrl {
  const binId = sha256BytesSync(utf8Bytes(FLOOR_GENESIS_DOC_SEED)).slice(0, 16) as BinaryDocumentId;
  return stringifyAutomergeUrl({ documentId: binId });
}

/**
 * engineCid — content-CID of the engine region. A pure function of the
 * core BLOB's sha256; deterministic, no doc bytes. A plugin change must NEVER perturb it.
 *
 * THE VERSION LABEL RIDES NOWHERE NEAR THIS PREIMAGE, deliberately. Folding a version string in beside
 * the digest makes a pure RE-TAG — identical bytes, `5.5.0-prerelease` renamed `5.5.0` — mint a fresh
 * engine CID from an editorial act. The sha256 already binds every byte
 * the label could describe; the label adds a false difference and no true one. So the function takes
 * the digest alone: a label it cannot receive is a label it cannot fold. `coreVersion` rides the
 * blob DESCRIPTOR for a human to read, where a wrong label misleads nobody's identity.
 */
export function computeEngineCid(coreSha256: string): string {
  return cidV1Sha256(utf8Bytes(`lararium-engine\ncore-sha256:${coreSha256}`));
}

/**
 * pluginsCid — content-CID of the plugins region: the sorted {id,sha256} PAIRS, canonical-JSON, sorted
 * by id so write-order never perturbs it. Versions stay OUT for the same reason they leave the engine
 * preimage — a re-tag must not read as a different composition.
 */
type RegionEntry = { readonly id: string; readonly version: string; readonly sha256: string; readonly kind?: GenesisBlobKind };

/** Fold a region: the sorted {id, sha256} PAIRS under a DOMAIN, so two regions holding the same entries
 *  can never mint the same digest. Versions stay out — a re-tag must not read as a different composition. */
function foldRegion(domain: string, entries: readonly RegionEntry[]): string {
  const pairs = entries
    .map((p) => ({ id: p.id, sha256: p.sha256 }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return cidV1Sha256(utf8Bytes(`${domain}\n${JSON.stringify(pairs)}`));
}

const isGrammar  = (p: RegionEntry): boolean => p.id === LARES_MEMETIC_WIKITEXT_PLUGIN_URI;
// The house reads by its own URI as the grammar does: an offering's rows carry no declared kind.
const isLararium = (p: RegionEntry): boolean => p.id === LARES_LARARIUM_PLUGIN_URI;
const isBaseSeed = (p: RegionEntry): boolean => p.kind === "base";

/**
 * THE PLUGINS REGION — an OPERATOR'S OWN COLLECTION, layered on the required base.
 *
 * It folds neither the grammar nor the base seed: any operator offers their own plugins on top of the
 * required blobs and the lares/lararium bags, and doing so must overturn nothing anyone else stands on.
 * A plugin added here moves THIS operator's plugin epoch and nothing further.
 */
export function computePluginsCid(plugins: readonly RegionEntry[]): string {
  return foldRegion("lararium-plugins", plugins.filter((p) => !isGrammar(p) && !isLararium(p) && !isBaseSeed(p) && p.kind !== "floor" && p.kind !== "stock"));
}

/**
 * THE GRAMMAR REGION — kāhuli's fast ratchet, folded over the memetic-wikitext grammar ALONE.
 *
 * kāhuli overturns exactly two tiers: ENGINE (the core CID, the slow ratchet) and GRAMMAR (the
 * parser every carrier is read through). The grammar is REQUIRED — every lararium reads through it — so it
 * earns its own epoch, held apart from whatever plugins an operator happens to offer. Folding the two
 * together let one operator's extra plugin overturn EVERYBODY's grammar: the same false schism the region
 * CIDs were split to prevent, arriving through the composition instead of through a version label.
 *
 * STOCK TW5 PLUGINS SIT IN NEITHER: the vendored themes ride the core's own TW5 revision, so a bump that moves them moves the
 * engine blob (the slow ratchet) beside them, and an operator's plugin epoch never reads them.
 *
 * BASE SEED SITS IN NEITHER. `lararium-boot-shadows` is not a plugin at all — it is the API/shadow tiddler
 * seed that rides beside the lares + lararium bags. It ships as a required blob, attested by its manifest
 * sha; a change to it moves the ISLAND, never an epoch, because it binds no membership and no reading.
 *
 * Each SELECTION lives at one site, because the mint and the verify both reach it — a rule copied to two
 * call sites is a rule that drifts, and a drifted region reads as a corrupt genesis.
 */
export function computeGrammarCid(plugins: readonly RegionEntry[]): string {
  return foldRegion("lararium-grammar", plugins.filter(isGrammar));
}

/**
 * THE LARARIUM REGION — the house plugin's own ratchet, folded over `lares-lararium` ALONE.
 *
 * The house (routes, the meme face, the engines, the widgets, the house config) rides its own skin beside the grammar, so a widget
 * or route edit moves THIS ratchet and leaves the grammar's epoch standing: the grammar names a parse change, the house names a
 * house change. It folds apart from an operator's plugins for the grammar's reason: every face-daemon and domain wiki loads it.
 * The ratchet recomputes from the blobs (`foundingRecordDigests`); a founding record carrying no house blob reads its region over
 * none, so a seed offering the house reads `moved` beside it.
 */
export function computeLarariumCid(plugins: readonly RegionEntry[]): string {
  return foldRegion("lararium-house", plugins.filter(isLararium));
}

/**
 * The region entries a blob map folds over: every blob but the engine core, with its declared `kind`. The mint's
 * verify and the mount's comparison (`genesis-compare.ts`) both read this one mapping, so the two never drift.
 */
export function regionEntriesOf(blobs: Readonly<Record<string, LarBlobEntry>> | null | undefined): RegionEntry[] {
  return Object.values(blobs ?? {}).filter((b) => b.id !== ENGINE_CORE_ID)
    .map((b) => ({ id: b.id, version: b.version, sha256: b.sha256, ...(b.kind ? { kind: b.kind as GenesisBlobKind } : {}) }));
}

// ---------------------------------------------------------------------------
// Root bag catalog
// ---------------------------------------------------------------------------

/**
 * The bags GENESIS itself stands — the universal floor every vessel carries, and nothing else.
 *
 * A FACE'S PLANES ARE NOT DECLARED HERE. The persona · circles · identities · sessions · intents planes each derive their id
 * from the tag their PersonaGroup mints, so no name for them exists when this seed is built, and a genesis
 * every vessel shares can describe no plane belonging to one person. They describe themselves at founding,
 * where the knowledge lives.
 *
 * `readPolicy` LABELS WHAT GENESIS CARRIES, and no reader gates on it. For `lares` and `lararium` it names the floor every
 * vessel holds (the snapshot the floor manifest keys by CID, public to every DreamNet user), never the live document: that
 * rests in the Kahu realm at contract (`landKahuRealm`, cap-tier.mem #/house-canon), and its read-cap rides the realm
 * registration's `readTier`, never this descriptor.
 */
const ROOT_BAGS = [
  { bagId: FLOOR_DOC_URI,     label: "ha — runtime system island (Floor)",       readPolicy: "public",  writePolicy: "private" },
  { bagId: LARARIUM_DOC_URI,   label: "ha — memetic corpus (Lararium)",            readPolicy: "public",  writePolicy: "private" },
  { bagId: CATALOG_DOC_URI,    label: "ka — corpus discovery (Catalog)",            readPolicy: "public",  writePolicy: "private" },
  { bagId: LARES_DOC_URI,      label: "ba — persona & doctrine (Lares)",            readPolicy: "public",  writePolicy: "private" },
] as const;

// ---------------------------------------------------------------------------
// Core builder
// ---------------------------------------------------------------------------

/** Each slug the manifest keys paired with its snapshot, slugs sorted; a snapshot the manifest names no CID for, or one whose CID differs, refuses the build. */
function floorSnapshotsInOrder(manifest: FloorManifest, snapshots: Readonly<Record<string, FloorSnapshot>>): Array<readonly [string, FloorSnapshot]> {
  const slugs = floorSlugs(manifest);
  if (Object.keys(snapshots).length !== slugs.length) throw new Error(`[genesis] floor snapshots (${Object.keys(snapshots).sort().join(",")}) differ from the manifest's slugs (${slugs.join(",")})`);
  return slugs.map((slug) => {
    const snap = Object.hasOwn(snapshots, slug) ? snapshots[slug] : undefined;
    if (!snap || snap.cid !== manifest.snapshots[slug]) throw new Error(`[genesis] floor snapshot ${slug} differs from its manifest CID`);
    return [slug, snap] as const;
  });
}

/** Each census blob the manifest names, slugs sorted, off its snapshot; a census the snapshot carries no bytes for, or whose CID differs, refuses the build. */
function floorCensusesInOrder(manifest: FloorManifest, snapshots: Readonly<Record<string, FloorSnapshot>>): Array<readonly [string, { readonly cid: string; readonly bytes: Uint8Array }]> {
  return Object.keys(manifest.census ?? {}).sort().map((slug) => {
    const census = Object.hasOwn(snapshots, slug) ? snapshots[slug]!.census : undefined;
    if (!census || census.cid !== manifest.census![slug]!.bodies) throw new Error(`[genesis] floor census ${slug} absent, or differs from its manifest CID`);
    return [slug, census] as const;
  });
}

/** Each record index the manifest names, slugs sorted, off its snapshot; an index the snapshot carries no bytes for, or whose CID differs, refuses the build. */
function floorIndexesInOrder(manifest: FloorManifest, snapshots: Readonly<Record<string, FloorSnapshot>>): Array<readonly [string, { readonly cid: string; readonly bytes: Uint8Array }]> {
  return Object.keys(manifest.records ?? {}).sort().map((slug) => {
    const index = Object.hasOwn(snapshots, slug) ? snapshots[slug]!.index : undefined;
    if (!index || index.cid !== manifest.records![slug]) throw new Error(`[genesis] floor index ${slug} absent, or differs from its manifest CID`);
    return [slug, index] as const;
  });
}

/** Every indexed envelope rides the package's seed inventory and CAS, even when no checkout or network ever reaches it. */
function floorEnvelopesInOrder(manifest: FloorManifest, snapshots: Readonly<Record<string, FloorSnapshot>>): Array<{ readonly cid: string; readonly bytes: Uint8Array }> {
  const members = new Map<string, { readonly cid: string; readonly bytes: Uint8Array }>();
  for (const slug of Object.keys(manifest.records ?? {}).sort()) {
    const snap = snapshots[slug]!;
    const opened = openFloorSnapshot(snap.bytes, snap.cid);
    if ("refusal" in opened) throw new Error(`[genesis] floor snapshot ${slug} refuses: ${opened.reason}`);
    const cut = cutFloorSnapshot(opened.rows);
    if (cut.index.cid !== manifest.records![slug]) throw new Error(`[genesis] floor index ${slug} differs from its snapshot`);
    for (const envelope of cut.envelopes) members.set(envelope.cid, envelope);
  }
  return [...members.values()].sort((a, b) => a.cid < b.cid ? -1 : a.cid > b.cid ? 1 : 0);
}

/**
 * The floor's plugins offering record, checked against the bake: its bytes hash to the CID the manifest's `plugins` names, and
 * it offers exactly the blobs a mount loads beside the core (every `application/json` plugin row). Signature and fold stay the
 * taker's (`verifyPluginOffering`, async); the bake signs what it offers (`genesisFloorOffering`).
 */
function floorOfferingOf(floor: NonNullable<GenesisInputs["floor"]>, plugins: readonly GenesisPluginEntry[]): { readonly cid: string; readonly bytes: Uint8Array } {
  const offering = floor.offering;
  if (!offering || sha256HexBytesSync(offering.bytes) !== offering.cid) throw new Error("[genesis] floor plugins offering absent, or its bytes differ from their CID");
  if (offering.cid !== floor.manifest.plugins) throw new Error(`[genesis] floor plugins offering ${offering.cid} differs from the record the manifest names (${floor.manifest.plugins})`);
  let offered: unknown;
  try { offered = (JSON.parse(new TextDecoder().decode(offering.bytes)) as { blobs?: unknown }).blobs; } catch { offered = undefined; }
  if (!Array.isArray(offered)) throw new Error("[genesis] floor plugins offering carries no blobs");
  const diff = floorOfferingSetDiff(offered as { id: string; sha256: string }[], plugins.filter((p) => p.mimeType === "application/json"));
  if (diff) throw new Error(`[genesis] floor plugins offering differs from the boot set: ${diff}`);
  return { cid: offering.cid, bytes: offering.bytes };
}

/**
 * buildGenesisSeed() — assemble the oracle doc's initial state as PLAIN DATA.
 *
 * Platform-neutral, no Automerge: it builds the blob METADATA map (descriptors only;
 * bytes ride the CID plane) and the system tiddlers map (bag descriptors, system
 * recipes, blob descriptors, region witnesses). `materializeGenesisDoc(seed)` turns
 * it into the live oracle CRDT at boot — the genesis is data, never a baked binary.
 */
export function buildGenesisSeed(inputs: GenesisInputs, coreSha256?: string): GenesisSeed {
  const coreSha     = coreSha256 ?? inputs.coreSha256 ?? sha256HexBytesSync(inputs.coreBlob);
  const coreVersion = inputs.coreVersion;

  // Blob METADATA (core + plugins) — bytes ship as genesis/cas/<cid> files, never here.
  const blobs: Record<string, LarBlobEntry> = {};
  blobs[ENGINE_CORE_ID] = {
    id:       ENGINE_CORE_ID,
    version:  coreVersion,
    sha256:   coreSha,
    mimeType: "application/javascript",
    license:  "BSD-3-Clause",
    author:   "UnaMesa Association",
    source:   "https://tiddlywiki.com",
  };
  for (const entry of inputs.plugins) {
    blobs[entry.id] = {
      id:       entry.id,
      version:  entry.version,
      sha256:   entry.sha256,
      mimeType: entry.mimeType,
      // The declared class travels INTO the doc, so the verify classifies exactly as the mint did.
      ...(entry.kind    && { kind:    entry.kind }),
      ...(entry.license && { license: entry.license }),
      ...(entry.author  && { author:  entry.author }),
      ...(entry.source  && { source:  entry.source }),
    };
  }

  if (inputs.floor) {
    const { manifest, snapshots } = inputs.floor;
    const engine = computeEngineCid(coreSha);
    if (manifest.engine !== engine) throw new Error(`[genesis] floor engine CID mismatch: floor=${manifest.engine} artifact=${engine}`);
    const offering = floorOfferingOf(inputs.floor, inputs.plugins);
    for (const [id, snapshot, mimeType] of [
      ["floor-manifest", { cid: floorManifestCid(manifest), bytes: floorManifestBytes(manifest) }, "application/vnd.lararium.floor-manifest+json"],
      [FLOOR_OFFERING_BLOB_ID, offering, FLOOR_OFFERING_MIME],
      ...floorSnapshotsInOrder(manifest, snapshots).map(([slug, snap]) => [`floor-${slug}`, snap, "application/vnd.lararium.floor-snapshot"] as const),
      ...floorCensusesInOrder(manifest, snapshots).map(([slug, census]) => [floorCensusBlobId(slug), census, FLOOR_CENSUS_MIME] as const),
      ...floorIndexesInOrder(manifest, snapshots).map(([slug, index]) => [floorIndexBlobId(slug), index, FLOOR_INDEX_MIME] as const),
      ...floorEnvelopesInOrder(manifest, snapshots).map((envelope) => [`floor-record.${envelope.cid}`, envelope, "application/vnd.lararium.floor-envelope+json"] as const),
    ] as const) {
      // METADATA alone, as every genesis blob row: the bytes ride genesis/cas/<cid> (casEntries below).
      blobs[id] = { id, version: "1", sha256: snapshot.cid, mimeType, kind: "floor" };
    }
  }

  const tiddlers: Record<string, unknown> = {};

  // Bag descriptor tiddlers.
  for (const { bagId, label, readPolicy, writePolicy } of ROOT_BAGS) {
    tiddlers[bagDescriptorUri(bagId)] = {
      tiddler: { title: bagDescriptorUri(bagId), label, readPolicy, writePolicy, "$origin-bag": FLOOR_DOC_URI },
      meta: { authority: "genesis" },
    };
  }

  // SYSTEM wiki-recipes — the lares + lararium quine
  // wikis ride the oracle system plane, never the catalog registry (USER recipes mint into it).
  // The record spells the SAME cascade the mount lays (`recipeRecordFields` ⇆ `recipeFromRecord`):
  // the lares wiki = oracle floor + its own canon; `writable-bag` = working. THE CANON FLOOR BY PLACE (`canonFloorOf`)
  // stacks `lararium` in the herm/hearth wiki alone, so neither quine wiki names the other as a library.
  const systemRecipe = (recipe: WikiRecipe) => {
    const title = recipeUri("floor", recipe.wikiSlug);
    tiddlers[title] = {
      tiddler: { title, ...recipeRecordFields(recipe) },
      meta: { authority: "genesis" },
    };
  };
  systemRecipe({ wikiSlug: "lares" });
  systemRecipe({ wikiSlug: "lararium" });

  // Blob descriptor tiddlers (sorted by blob id — deterministic).
  for (const blobId of Object.keys(blobs).sort()) {
    const entry    = ownEntry(blobs, blobId)!;
    const isPlugin = blobId.startsWith("$:/plugins/") || blobId.startsWith("lar:///plugins/");
    const att      = inputs.plugins.find(p => p.id === blobId)?.attestation;
    tiddlers[blobDescriptorUri(blobId)] = {
      tiddler: {
        title:  blobDescriptorUri(blobId),
        text:   blobId,
        sha256:   entry.sha256,
        version:  entry.version,
        mimeType: entry.mimeType,
        ...(entry.author  && { author:  entry.author }),
        ...(entry.source  && { source:  entry.source }),
        ...(entry.license && { license: entry.license }),
        ...(isPlugin && { pluginInstallable: "true", pluginTitle: blobId }),
        ...(att && {
          buildAttestationFormat:    att.format,
          canonicalTitle:            att.canonicalTitle,
          ...(att.compatibilityTitle   && { compatibilityTitle:   att.compatibilityTitle }),
          moduleManifestPath:          att.moduleManifestPath,
          moduleManifestSha256:        att.moduleManifestSha256,
          ...(att.sourceManifestPath   && { sourceManifestPath:   att.sourceManifestPath }),
          ...(att.sourceManifestSha256 && { sourceManifestSha256: att.sourceManifestSha256 }),
          ...(att.packTranscriptPath   && { packTranscriptPath:   att.packTranscriptPath }),
          ...(att.packTranscriptSha256 && { packTranscriptSha256: att.packTranscriptSha256 }),
          moduleCount:        String(att.moduleCount),
          packedTiddlerCount: String(att.packedTiddlerCount),
          pluginJsonSha256:   att.pluginJsonSha256,
        }),
        tags: isPlugin ? "blob-descriptor plugin-descriptor" : "blob-descriptor",
        "$origin-bag": FLOOR_DOC_URI,
      },
      meta: { authority: "genesis" },
    };
  }

  // Region content-CID witnesses — THREE rhythms, never one bucket: the engine CID (slow), the
  // required grammar's epoch (kāhuli's fast ratchet), and this operator's own plugin collection.
  const engineCid  = computeEngineCid(coreSha);
  const grammarCid = computeGrammarCid(inputs.plugins);
  const pluginsCid = computePluginsCid(inputs.plugins);
  tiddlers[GENESIS_CID_ENGINE_TIDDLER] = {
    tiddler: {
      title: GENESIS_CID_ENGINE_TIDDLER, text: "", cid: engineCid,
      note:  "engine content-CID (TW5 core + version) — the hearth true-name; slow ratchet",
      "$origin-bag": FLOOR_DOC_URI,
    },
    meta: { authority: "genesis" },
  };
  tiddlers[GENESIS_CID_GRAMMAR_TIDDLER] = {
    tiddler: {
      title: GENESIS_CID_GRAMMAR_TIDDLER, text: "", cid: grammarCid,
      note:  "grammar content-CID (the required memetic-wikitext grammar alone) — kāhuli's fast ratchet",
      "$origin-bag": FLOOR_DOC_URI,
    },
    meta: { authority: "genesis" },
  };
  tiddlers[GENESIS_CID_PLUGINS_TIDDLER] = {
    tiddler: {
      title: GENESIS_CID_PLUGINS_TIDDLER, text: "", cid: pluginsCid,
      note:  "plugins content-CID — THIS operator's own collection, layered on the required base",
      "$origin-bag": FLOOR_DOC_URI,
    },
    meta: { authority: "genesis" },
  };

  if (inputs.floor) {
    const cid = ownEntry(blobs, "floor-manifest")!.sha256;
    tiddlers[GENESIS_FLOOR_TIDDLER] = { tiddler: { title: GENESIS_FLOOR_TIDDLER, text: "", cid, note: "genesis floor manifest content-CID", "$origin-bag": FLOOR_DOC_URI }, meta: { authority: "genesis" } };
  }
  return { format: GENESIS_SEED_FORMAT, actorSeed: inputs.actorSeed, blobs, tiddlers };
}

/**
 * materializeGenesisDoc() — build the oracle doc's Automerge bytes from the plain-data seed.
 *
 * Deterministic: pinned actor (`seed.actorSeed`), `time: 0`, sorted key order — two
 * peers materialize byte-identical history, so they may share one deterministic doc
 * id safely. Called at BOOT (open-node-vessel) to seed a fresh oracle doc, and by the
 * verifier. The genesis ships as `seed`, never
 * as these bytes.
 */
export function materializeGenesisDoc(seed: GenesisSeed): Uint8Array {
  let doc = automergeInit<LarDoc>({ actor: seed.actorSeed });
  doc = automergeChange(doc, { time: 0 }, d => {
    const r = d as unknown as Record<string, unknown>;
    const blobs: Record<string, unknown> = {};
    // A seed key naming the prototype chain would seat a prototype here: it refuses by name (KEEP: a live hostile form).
    for (const k of Object.keys(seed.blobs).sort()) {
      if (isPrototypeKey(k)) throw new Error(`[genesis] prototype-key: the seed's blobs name \`${k}\``);
      blobs[k] = ownEntry(seed.blobs, k);
    }
    r["blobs"] = blobs;
    // The seed stands as plain data; the document rests every record's strings as immutable scalars.
    const tiddlers: Record<string, unknown> = {};
    for (const k of Object.keys(seed.tiddlers).sort()) tiddlers[k] = storedRecord(ownEntry(seed.tiddlers, k) as LarTiddlerRecord);
    r["tiddlers"] = tiddlers;
  });
  return automergeSave(doc);
}

/**
 * buildGenesisDoc() — construct the genesis artifact: the plain-data seed (the boot
 * artifact), the deterministic Automerge bytes (verifier only),
 * the three region CIDs, and the CAS manifest + blob entries (the CID plane).
 *
 * Platform-neutral. No filesystem, no DOM. Accepts assembled byte inputs.
 */
export function buildGenesisDoc(inputs: GenesisInputs): GenesisArtifact {
  const coreSha     = inputs.coreSha256 ?? sha256HexBytesSync(inputs.coreBlob);

  const seed   = buildGenesisSeed(inputs, coreSha);
  const bytes  = materializeGenesisDoc(seed);
  const sha256 = sha256HexBytesSync(bytes);
  const cid    = cidV1Sha256(bytes);

  const engineCid  = computeEngineCid(coreSha);
  const grammarCid = computeGrammarCid(inputs.plugins);
  const pluginsCid = computePluginsCid(inputs.plugins);

  // The CAS plane: the bytes the CRDT leaves out, keyed by sha256 (the CID). EVERY vendored blob
  // ships — grammar, base seed and operator plugins alike. Which REGION a blob names is a separate
  // question from whether it travels: the base seed rides here and stands in no region at all.
  // The build sink writes each to genesis/cas/<cid>; the loader mirrors them by manifest.
  const casEntries: { cid: string; bytes: Uint8Array }[] = [
    { cid: coreSha, bytes: inputs.coreBlob },
    ...inputs.plugins.map((p) => ({ cid: p.sha256, bytes: p.blob })),
    ...(inputs.floor ? [
      { cid: floorManifestCid(inputs.floor.manifest), bytes: floorManifestBytes(inputs.floor.manifest) },
      floorOfferingOf(inputs.floor, inputs.plugins),
      ...floorSnapshotsInOrder(inputs.floor.manifest, inputs.floor.snapshots).map(([, snap]) => ({ cid: snap.cid, bytes: snap.bytes })),
      ...floorCensusesInOrder(inputs.floor.manifest, inputs.floor.snapshots).map(([, census]) => ({ cid: census.cid, bytes: census.bytes })),
      ...floorIndexesInOrder(inputs.floor.manifest, inputs.floor.snapshots).map(([, index]) => ({ cid: index.cid, bytes: index.bytes })),
      ...floorEnvelopesInOrder(inputs.floor.manifest, inputs.floor.snapshots),
    ] : []),
  ];
  const casManifest = genesisCasManifestFromSeed(seed);

  return { bytes, sha256, cid, engineCid, grammarCid, pluginsCid, casManifest, casEntries, seed };
}

// ---------------------------------------------------------------------------
// Smoke verifier
// ---------------------------------------------------------------------------

/**
 * verifyGenesisArtifact() — reload and assert the core blob + BOTH region witness
 * tiddlers present, then RECOMPUTE each region content-CID from the reloaded content
 * and assert it matches the witness AND the artifact. A content-CID is a pure function
 * of inputs, so a mismatch names a corrupt or tampered artifact — never a fixpoint wobble.
 *
 * Throws on failure. Returns tiddler/blob counts for diagnostics.
 * Platform-neutral — uses automergeLoad from mesh.
 */
export function verifyGenesisArtifact(
  artifact: GenesisArtifact,
): { blobCount: number; tiddlerCount: number } {
  // The seed and CAS manifest remain independent planes; this witness only proves their shared
  // identity fields and region pointers describe one build before the CRDT is reloaded.
  validateGenesisBundleCoherence(artifact.seed, artifact.casManifest);
  const doc = automergeLoad<LarDoc>(artifact.bytes);

  const core = ownEntry(doc.blobs, ENGINE_CORE_ID);
  if (!core) {
    throw new Error("[genesis] verify FAILED: TW5 core blob not found after reload");
  }

  const readWitness = (title: string): string => {
    const cid = plainField(ownEntry(doc.tiddlers, title), "cid");
    if (typeof cid !== "string" || cid.length < 10) {
      throw new Error(`[genesis] verify FAILED: witness tiddler ${title} absent or empty — stored=${cid}`);
    }
    return cid;
  };
  const storedEngineCid  = readWitness(GENESIS_CID_ENGINE_TIDDLER);
  const storedGrammarCid = readWitness(GENESIS_CID_GRAMMAR_TIDDLER);
  const storedPluginsCid = readWitness(GENESIS_CID_PLUGINS_TIDDLER);

  const recomputedEngineCid = computeEngineCid(core.sha256);
  if (recomputedEngineCid !== storedEngineCid || recomputedEngineCid !== artifact.engineCid) {
    throw new Error(
      `[genesis] verify FAILED: engineCid mismatch — ` +
      `recomputed=${recomputedEngineCid} stored=${storedEngineCid} artifact=${artifact.engineCid}`,
    );
  }
  // Each region recomputes from the SAME declared classes the mint folded — the blob descriptors carry
  // `kind`, so a base-seed blob lands outside BOTH FOLDED regions (grammar and plugins) here exactly as
  // it did at the mint. The engine stands apart from both — its preimage is not a region fold.
  const vendored = regionEntriesOf(doc.blobs);

  const recomputedGrammarCid = computeGrammarCid(vendored);
  if (recomputedGrammarCid !== storedGrammarCid || recomputedGrammarCid !== artifact.grammarCid) {
    throw new Error(
      `[genesis] verify FAILED: grammarCid mismatch — ` +
      `recomputed=${recomputedGrammarCid} stored=${storedGrammarCid} artifact=${artifact.grammarCid}`,
    );
  }

  const recomputedPluginsCid = computePluginsCid(vendored);
  if (recomputedPluginsCid !== storedPluginsCid || recomputedPluginsCid !== artifact.pluginsCid) {
    throw new Error(
      `[genesis] verify FAILED: pluginsCid mismatch — ` +
      `recomputed=${recomputedPluginsCid} stored=${storedPluginsCid} artifact=${artifact.pluginsCid}`,
    );
  }

  return {
    blobCount:    Object.keys(doc.blobs ?? {}).length,
    tiddlerCount: Object.keys(doc.tiddlers ?? {}).length,
  };
}
