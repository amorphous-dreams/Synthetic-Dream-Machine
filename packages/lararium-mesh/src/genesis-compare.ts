/**
 * genesis-compare -- the seed (offered) beside the founding record and the floor pin, ratchet by ratchet.
 *
 * D1: the shipped seed stands as an OFFER, the stored genesis island as the house's ground (the founding record,
 * never written after founding), and the pinned floor as what the house chose. Nothing here moves any of them:
 * every function stays pure and reads only what its caller hands it, so the boot line, the charter-free status
 * read, the kūkulu and the floor shadow read (vessel-island-pool-core) all print the same per-ratchet words.
 *
 * THE FIVE RATCHETS. `engine`, `grammar`, `lararium` and `plugins` name the folded digests (on a pinned floor, grammar, lararium
 * and plugins read through its plugins offering: the floor names no grammar field) (`computeEngineCid`,
 * `computeGrammarCid`, `computeLarariumCid`, `computePluginsCid`); `floor` names the floor manifest CID. The grammar and the house
 * ride two skins with two ratchets, so a house edit moves `lararium` and leaves `grammar` standing. The founding record's folded
 * digests RECOMPUTE from its own blobs (through `regionEntriesOf`, the one mapping the mint's verify reads), never
 * from its witness tiddlers, so a record whose witness drifted from its bytes reads by its bytes. The floor has no
 * fold: it reads the record's floor witness (`GENESIS_FLOOR_TIDDLER`).
 *
 * THE READINGS. `same` where both sides name one digest, `moved` where they name two, `absent` where either side
 * names none. Absent never reads as same: a seed that carries no floor witness offers no floor.
 */

import type { LarBlobEntry } from "./base-doc.js";
import { ENGINE_CORE_ID } from "./base-doc.js";
import { GENESIS_FLOOR_TIDDLER, type FloorManifest } from "./floor-manifest.js";
import { computeEngineCid, computeGrammarCid, computeLarariumCid, computePluginsCid, regionEntriesOf, type GenesisSeed } from "./genesis-doc.js";
import { verifyFloorOfferingSet } from "./floor-offering.js";
import { LARES_LARARIUM_PLUGIN_URI, LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "./lar-uris.js";
import type { PluginOffering } from "./plugin-offering.js";
import { isPlainMap, ownEntry, plainValue, type StoredTiddlers } from "./stored-value.js";

/** The ratchets, in the order every line names them. */
export const GENESIS_RATCHETS = ["engine", "grammar", "lararium", "plugins", "floor"] as const;
export type GenesisRatchet = typeof GENESIS_RATCHETS[number];

/** One digest per ratchet; null where the side names none. */
export type GenesisDigests = Readonly<Record<GenesisRatchet, string | null>>;

export type RatchetReading = "same" | "moved" | "absent";

/** One ratchet's reading: the founding record's digest (`record`) beside the other side's (`other`). */
export interface RatchetDifference {
  readonly ratchet: GenesisRatchet;
  readonly record: string | null;
  readonly other: string | null;
  readonly reading: RatchetReading;
}

/** A founding record as its island document holds it: the blob map and the stored tiddlers map. */
export interface StoredGenesisRecord {
  readonly blobs?: Readonly<Record<string, LarBlobEntry>> | null | undefined;
  readonly tiddlers?: Readonly<StoredTiddlers> | null | undefined;
}

/**
 * What a founding record or a seed hands in: the island doc's stored shape, or the seed's own plain shape
 * (seed.json, `GenesisSeed`). Either way the floor witness reads through the read door (`plainValue`).
 */
export type GenesisRecordLike = StoredGenesisRecord | Partial<Pick<GenesisSeed, "blobs" | "tiddlers">>;

/**
 * The pinned floor as the comparison reads it: its manifest CID, its engine fold and plugins offering address, and the
 * offering itself where its bytes read (null or absent where they did not). The floor names no grammar: the parser's and the
 * house's bytes ride the offering, so the offering decides the grammar, lararium and plugins readings.
 */
export interface FloorPinLike {
  readonly manifestCid: string;
  readonly manifest: Pick<FloorManifest, "engine" | "plugins">;
  readonly offering?: Pick<PluginOffering, "blobs"> | null;
}

/**
 * The digests a founding record (or a seed) carries, RECOMPUTED from its blobs: the engine from the core blob's
 * sha256, grammar and plugins from the region folds, the floor from the floor witness. A record with no blob map
 * names every folded ratchet absent; a record with no core blob names the engine absent.
 */
export function foundingRecordDigests(record: GenesisRecordLike): GenesisDigests {
  const blobs = record.blobs ?? null;
  const core = blobs ? ownEntry(blobs, ENGINE_CORE_ID) : undefined;
  const entries = blobs ? regionEntriesOf(blobs) : null;
  const witness = plainValue(ownEntry<unknown>(record.tiddlers, GENESIS_FLOOR_TIDDLER));
  const fields = isPlainMap(witness) ? witness["tiddler"] : undefined;
  const floor = isPlainMap(fields) ? fields["cid"] : undefined;
  return Object.freeze({
    engine: core && typeof core.sha256 === "string" && core.sha256.length > 0 ? computeEngineCid(core.sha256) : null,
    grammar: entries ? computeGrammarCid(entries) : null,
    lararium: entries ? computeLarariumCid(entries) : null,
    plugins: entries ? computePluginsCid(entries) : null,
    floor: typeof floor === "string" && floor.length > 0 ? floor : null,
  });
}

/**
 * The digests a pinned floor names: its engine fold and the manifest CID as the floor. Grammar and plugins come from the
 * offering read against the founding record (`offeringReadings`), absent where the caller hands none: the manifest's
 * `plugins` names an offering record, never a fold, so it never stands in for one.
 */
export function floorPinDigests(
  manifestCid: string,
  manifest: FloorPinLike["manifest"],
  offered: OfferedReadings = { grammar: null, lararium: null, plugins: null },
): GenesisDigests {
  const field = (v: string): string | null => (typeof v === "string" && v.length > 0 ? v : null);
  return Object.freeze({
    engine: field(manifest.engine), grammar: offered.grammar, lararium: offered.lararium, plugins: offered.plugins,
    floor: field(manifestCid),
  });
}

/** The offering-read ratchets: what a pinned floor's plugins offering decides beside the founding record. */
export interface OfferedReadings { readonly grammar: string | null; readonly lararium: string | null; readonly plugins: string | null }

/**
 * The grammar, lararium and plugins a pinned floor's offering reads as, beside the founding record: the record's own digest where
 * the offering carries the same bytes (the parser's for grammar, the house plugin's for lararium, the operator's region for plugins),
 * else the offering's address (so it reads moved); absent where no offering read or the record holds no blobs.
 */
function offeringReadings(record: GenesisRecordLike, digests: GenesisDigests, pin: FloorPinLike): OfferedReadings {
  const blobs = record.blobs ?? null;
  if (!pin.offering || !blobs) return { grammar: null, lararium: null, plugins: null };
  const entries = Object.values(blobs).filter((b): b is LarBlobEntry => Boolean(b) && typeof b.mimeType === "string")
    .map((b) => ({ id: b.id, version: b.version ?? "", sha256: b.sha256, mimeType: b.mimeType }));
  const moved = `offering ${pin.manifest.plugins}`;
  // The ids the plugins fold leaves out, by the record's own kinds and the two skins' URIs.
  const outsideRegion = new Set<string>([LARES_MEMETIC_WIKITEXT_PLUGIN_URI, LARES_LARARIUM_PLUGIN_URI,
    ...regionEntriesOf(blobs).filter((e) => e.kind === "base" || e.kind === "floor" || e.kind === "stock" || e.kind === "grammar" || e.kind === "lararium").map((e) => e.id)]);
  const parser = ownEntry(blobs, LARES_MEMETIC_WIKITEXT_PLUGIN_URI);
  const offeredParser = pin.offering.blobs.find((b) => b.id === LARES_MEMETIC_WIKITEXT_PLUGIN_URI);
  const house = ownEntry(blobs, LARES_LARARIUM_PLUGIN_URI);
  const offeredHouse = pin.offering.blobs.find((b) => b.id === LARES_LARARIUM_PLUGIN_URI);
  return {
    grammar: digests.grammar === null ? null : parser && offeredParser && offeredParser.sha256 === parser.sha256 ? digests.grammar : moved,
    // Neither side carrying the house reads as the record's own fold (both name none); one side alone reads moved.
    lararium: digests.lararium === null ? null
      : (house === undefined && offeredHouse === undefined) || (house && offeredHouse && offeredHouse.sha256 === house.sha256) ? digests.lararium : moved,
    // THE PLUGINS RATCHET READS ONE REGION ON BOTH SIDES (floor.road.reads-whole): the record's fold (`computePluginsCid`) leaves
    // the grammar, the house, the base seed, the floor and the stock themes out, so the offering's reading leaves the same ids out;
    // read over the whole boot set, a house-only move read `plugins moved` on the pin while the seed beside it read `plugins same`.
    plugins: digests.plugins === null ? null
      : verifyFloorOfferingSet({ blobs: pin.offering.blobs.filter((b) => !outsideRegion.has(b.id)) }, entries.filter((e) => !outsideRegion.has(e.id))) === null ? digests.plugins : moved,
  };
}

/** Read each ratchet of the founding record against another side. */
export function compareGenesisDigests(record: GenesisDigests, other: GenesisDigests): readonly RatchetDifference[] {
  return Object.freeze(GENESIS_RATCHETS.map((ratchet) => {
    const a = record[ratchet]; const b = other[ratchet];
    const reading: RatchetReading = a === null || b === null ? "absent" : a === b ? "same" : "moved";
    return Object.freeze({ ratchet, record: a, other: b, reading });
  }));
}

/** The per-ratchet words every surface prints: `engine same · grammar moved · lararium same · plugins same · floor absent`. */
export function ratchetWords(differences: readonly RatchetDifference[]): string {
  return differences.map((d) => `${d.ratchet} ${d.reading}`).join(" · ");
}

/** True when any ratchet reads other than same (moved or absent). */
export function ratchetsDiffer(differences: readonly RatchetDifference[]): boolean {
  return differences.some((d) => d.reading !== "same");
}

/**
 * THE SEED'S STANCES (the follow lei, S0; operator ruling 2026-11-25 follow-lei-lands; the engine follows the holder 2026-12-18).
 * Each ratchet a newer seed moves reads one of two stances, each with the one runnable line that acts on it:
 *
 *   · `offer` ~ a skin (grammar, lararium, plugins, and the seed's floor that names them), and the engine of a HOUSEHOLD seed: the
 *     next boot of the image that carries it follows it by itself as a local floor over the accept's base (`@lararium/node`
 *     seed-follow), once per seed, forward only; the founding record never moves, and `lares vessel floor seed` reads what the image
 *     offers. A household seed cites no cadence inception, so its one holder bears its own reboots (kahu.mem #/contract): the
 *     raise that boots the image IS that holder's reboot, whichever hand runs it, and the engine follows only where its core bytes
 *     hash to the seed's own engine CID.
 *   · `held (engine)` ~ the engine of a Nexus whose charter cites a cadence inception: its cadence threshold offers the engine,
 *     never the kahu quorum and never a seed, and each device takes an offered engine by its own reboot onto it.
 *
 * Absent reads as moved: a seed that names no digest for a ratchet offers no proof it stands same. Pure.
 */
export type SeedStance = "offer" | "held (engine)";
export interface SeedRatchetStance { readonly ratchet: GenesisRatchet; readonly stance: SeedStance; readonly next: string }

/** The line that reads an offered ratchet: the seed the image offers beside the founding record; the image's next boot follows it. */
export const SEED_OFFER_NEXT = "lares vessel floor seed";
/** The line that reads the held engine: the seed entry of the floor status. */
export const SEED_HELD_NEXT = "lares vessel floor status grain=seed";

/**
 * Each ratchet the seed moves, with its stance and its line; a same ratchet leaves the list. `engineFollows` reads true for a
 * household seed (its charter cites no cadence inception); absent or false, the engine reads held behind its Nexus's cadence.
 */
export function seedRatchetStances(differences: readonly RatchetDifference[], opts: { readonly engineFollows?: boolean } = {}): readonly SeedRatchetStance[] {
  return Object.freeze(differences.filter((d) => d.reading !== "same").map((d) => Object.freeze(d.ratchet === "engine" && opts.engineFollows !== true
    ? { ratchet: d.ratchet, stance: "held (engine)" as const, next: SEED_HELD_NEXT }
    : { ratchet: d.ratchet, stance: "offer" as const, next: SEED_OFFER_NEXT })));
}

/** The stances in words: `offer: grammar, the seed's floor (\`<line>\`) · held (engine): …`; empty where none stands. */
export function seedStanceWords(stances: readonly SeedRatchetStance[]): string {
  const name = (r: GenesisRatchet): string => (r === "floor" ? "the seed's floor" : r);
  const offers = stances.filter((s) => s.stance === "offer");
  const held = stances.filter((s) => s.stance === "held (engine)");
  const engineOffered = offers.some((s) => s.ratchet === "engine");
  return [
    ...(offers.length > 0 ? [`offer: ${offers.map((s) => name(s.ratchet)).join(", ")} follow at the next boot by themselves, a local floor over the accept's base, forward only, and the founding record never moves${engineOffered ? "; the household's one holder bears its own reboots, so the engine follows where its core bytes hash to the seed's engine CID" : ""} (\`${SEED_OFFER_NEXT}\` reads them)`] : []),
    ...(held.length > 0 ? [`held (engine): this Nexus's cadence threshold offers its engine, never the kahu quorum and never a seed, and each device takes an offered engine by its own reboot (\`${SEED_HELD_NEXT}\`)`] : []),
  ].join(" · ");
}

export interface SeedToFoundingRecord {
  /** The founding record's own digests, recomputed from its blobs. */
  readonly record: GenesisDigests;
  /** The seed (offered) beside the founding record; null where no seed was handed in. */
  readonly seed: readonly RatchetDifference[] | null;
  /** The floor pin beside the founding record; null where no pin was handed in. */
  readonly floorPin: readonly RatchetDifference[] | null;
  /**
   * Whether the pin's plugins offering already carries the seed's skins (grammar, lararium, plugins), read against the SEED's own
   * bytes: true where the boot's seed follow would answer unmoved; null where no seed, no pin or no offering read.
   */
  readonly seedOnPin: boolean | null;
  /**
   * Whether the pin's floor names the seed's own engine (a household's followed engine, or a seed that never moved it): true where
   * the pinned manifest's engine fold equals the seed's; null where no seed or no pin read.
   */
  readonly engineOnPin: boolean | null;
}

/**
 * The one comparison: the founding record's recomputed digests beside the offered seed's (recomputed the same
 * way from the seed's blobs) and beside the pinned floor's fields. Pure: it reads, moves nothing, lays nothing.
 */
export function compareSeedToFoundingRecord(input: {
  readonly record: GenesisRecordLike;
  readonly seed?: GenesisRecordLike | null;
  readonly floorPin?: FloorPinLike | null;
}): SeedToFoundingRecord {
  const record = foundingRecordDigests(input.record);
  let seedOnPin: boolean | null = null;
  if (input.seed && input.floorPin?.offering) {
    const seedDigests = foundingRecordDigests(input.seed);
    const onPin = compareGenesisDigests(seedDigests, floorPinDigests(input.floorPin.manifestCid, input.floorPin.manifest, offeringReadings(input.seed, seedDigests, input.floorPin)));
    const skins = onPin.filter((d) => d.ratchet === "grammar" || d.ratchet === "lararium" || d.ratchet === "plugins");
    seedOnPin = skins.length > 0 && skins.every((d) => d.reading === "same");
  }
  let engineOnPin: boolean | null = null;
  if (input.seed && input.floorPin) {
    const seedEngine = foundingRecordDigests(input.seed).engine;
    engineOnPin = seedEngine !== null && seedEngine === input.floorPin.manifest.engine;
  }
  return Object.freeze({
    seedOnPin,
    engineOnPin,
    record,
    seed: input.seed ? compareGenesisDigests(record, foundingRecordDigests(input.seed)) : null,
    floorPin: input.floorPin
      ? compareGenesisDigests(record, floorPinDigests(input.floorPin.manifestCid, input.floorPin.manifest, offeringReadings(input.record, record, input.floorPin)))
      : null,
  });
}
