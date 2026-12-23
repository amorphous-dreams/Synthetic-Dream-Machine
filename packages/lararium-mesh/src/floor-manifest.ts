/**
 * floor-manifest — a CID names ONE inventory per house-canon bag, its record index, beside the engine digest and the plugins
 * offering (`lararium-floor-manifest`: `records` keyed by slug; a manifest that names any other format refuses by naming the shape it
 * lacks). Each index names every record's envelope by CID, and the envelopes rest in the CAS by that CID: one inventory, one
 * hash (collapse-survey K5). The floor lends every wiki a read-only floor face; edits copy into that wiki's working layer.
 * Kit: lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane, first slice.
 */

import { sha256HexBytesSync } from "./crypto.js";
import { ownEntry, hasOwnEntry, isPrototypeKey } from "./stored-value.js";
import { canonText, isPlainObject, FloorEnvelopeRefusal } from "./floor-envelope.js";
import { calledFamilyTitles, carrierFamilyTitles, floorBag, kaheaCalledTitles, floorBootRequired, floorIndexEntryOf, openIndexedEnvelope, type FloorBag } from "./floor-bag.js";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import { SYSTEM_CANON_SLUGS } from "./kahu-canon-reach.js";
import { bagUri } from "./lar-uris.js";
import { floorAdmits } from "./wiki-recipe.js";
import type { CapTier } from "./cap-tier.js";
import type { PluginOffering } from "./plugin-offering.js";

/** The floor manifest's shape name. It carries no counter: a shape reads by its fields, and its bytes name it (the CID). */
import { FLOOR_MANIFEST_FORMAT } from "./wire-names.js";
export { FLOOR_MANIFEST_FORMAT };
/** The seed witness entry naming the genesis floor's manifest CID (sha256 hex) in its `cid` field, shaped as the region witnesses stand. */
export const GENESIS_FLOOR_TIDDLER = "lar:///ha.ka.ba/bags/floor/genesis-cid-floor";
/** The bags every floor carries: the system canon, house canon on every vessel. */
export const FLOOR_REQUIRED_SLUGS: readonly string[] = SYSTEM_CANON_SLUGS;

/**
 * THE FLOOR CARRIES PUBLIC BAGS ALONE. Every recipe composes the floor read-only by a public CID, a faceless browser at the
 * veil among its readers, so the floor's holder-set reads `{world}`: a bag rides it only where the bag's OWN declaration
 * (`meta.mem` `cap-tier`) names `public`. A bag declared `contract`, `personagroup` or `veil` reaches a reader through its
 * realm document and the cap that tier names, never through the floor. The system canon (`FLOOR_REQUIRED_SLUGS`) stands on
 * every floor. Derived from the declaration at each cut; no slug list decides.
 */
export function floorCarriesTier(tier: CapTier): boolean { return tier === "public"; }

/** The seed blob entry id the floor manifest stands under, and the mime it rides: the same word its format names. */
export const FLOOR_MANIFEST_BLOB_ID = "floor-manifest";
export const FLOOR_MANIFEST_MIME = "application/vnd.lararium.floor-manifest+json";
/** The mime the plugins offering record rides in a seed's blob entries: never `application/json`, so it never loads as a boot plugin. */
export const FLOOR_OFFERING_MIME = "application/vnd.lararium.plugin-offering+json";
/** The seed blob entry id the genesis floor's plugins offering record stands under. */
export const FLOOR_OFFERING_BLOB_ID = "floor-plugin-offering";
/** The mime a record index rides in a seed's blob entries: a stage that meets one writes every envelope it names beside it (`floorIndexEnvelopeCids`). */
export const FLOOR_INDEX_MIME = "application/vnd.lararium.floor-index+json";
/** The seed blob entry id one slug's record index stands under: `floor-<slug>.index`. */
export function floorIndexBlobId(slug: string): string { return `floor-${slug}.index`; }

/** Null where `offered` names exactly the {id, sha256} pairs of `mount`, else the first id that differs. Pure. */
export function floorOfferingSetDiff(
  offered: readonly { readonly id: string; readonly sha256: string }[],
  mount: readonly { readonly id: string; readonly sha256: string }[],
): string | null {
  const want = new Map(mount.map((r) => [r.id, r.sha256]));
  const have = new Map(offered.map((r) => [r.id, r.sha256]));
  for (const [id, sha] of want) if (have.get(id) !== sha) return `${id} ${have.has(id) ? "carries other bytes" : "rides the mount but not the offering"}`;
  for (const id of have.keys()) if (!want.has(id)) return `${id} rides the offering but not the mount`;
  return null;
}

/**
 * A floor manifest keys ONE record index per house-canon bag (`houseCanonSlugs`) under `records`, encoded with its slugs sorted;
 * `lares` and `lararium` always stand in it. Each index blob maps every title to its envelope CID and its fields less `text`
 * (`FloorIndex`, `readFloorIndex`), so an island lists, filters and plans with no body opened (floor-design §18 G3), and opens a
 * body by the CID its index names. Beside them: `engine`, the core's folded digest, and `plugins`, the CAS address (sha256 hex)
 * of ONE signed PluginOffering record carrying every non-core blob a mount loads (`floor-offering.ts`), so a release's bytes
 * travel with it. The floor names no grammar: the parser's bytes ride in the offering, and the formal grammar rides canon.
 */
export interface FloorManifest {
  readonly format: typeof FLOOR_MANIFEST_FORMAT;
  readonly engine: string;
  readonly plugins: string;
  readonly records: Readonly<Record<string, string>>;
}

const MANIFEST_KEYS = ["format", "engine", "plugins", "records"] as const;
const SCALAR_KEYS = ["format", "engine", "plugins"] as const;
const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const HEX64 = /^[0-9a-f]{64}$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

/** What a manifest naming another format lacks: the floor's own format name, over one record index per house-canon bag. */
function formatLack(format: unknown): string {
  return `Floor manifest names the format ${JSON.stringify(format)}, not ${JSON.stringify(FLOOR_MANIFEST_FORMAT)}: it lacks the floor shape, one record index per house-canon bag under \`records\``;
}

export class FloorManifestRefusal extends Error {
  readonly code: string;
  constructor(code: string, reason: string) {
    super(reason);
    this.name = "FloorManifestRefusal";
    this.code = code;
  }
}

/** The manifest's slugs, sorted: the order its bytes encode and every reader walks. */
export function floorSlugs(m: FloorManifest): string[] {
  return Object.keys(m.records).sort();
}

/** Encode only the fixed fields in the floor family's one canonical encoding (`canonText`: keys sorted at every depth), as the index and envelope encode. */
export function floorManifestBytes(m: FloorManifest): Uint8Array {
  for (const key of SCALAR_KEYS) {
    const value = m?.[key];
    if (typeof value !== "string" || value.length === 0 || CONTROL.test(value)) {
      throw new FloorManifestRefusal("floor-manifest-malformed", `Invalid floor manifest field: ${key}`);
    }
  }
  if (m.format !== FLOOR_MANIFEST_FORMAT) throw new FloorManifestRefusal("floor-manifest-format", formatLack(m.format));
  if (!HEX64.test(m.plugins)) throw new FloorManifestRefusal("floor-manifest-malformed", "Invalid floor manifest field: plugins names no offering record's CAS address (sha256 hex)");
  const raw = m.records;
  if (!isPlainObject(raw) || carriesPrototypeKey(raw)) {
    throw new FloorManifestRefusal("floor-manifest-malformed", "Invalid floor manifest field: records must hold a map with no __proto__ key");
  }
  const records: Record<string, string> = {};
  for (const slug of Object.keys(raw).sort()) {
    const cid = raw[slug];
    if (!SLUG.test(slug) || typeof cid !== "string" || !HEX64.test(cid)) {
      throw new FloorManifestRefusal("floor-manifest-malformed", `Invalid floor manifest records: ${slug} names no index blob's CID (sha256 hex)`);
    }
    records[slug] = cid;
  }
  for (const slug of FLOOR_REQUIRED_SLUGS) {
    if (!Object.hasOwn(records, slug)) throw new FloorManifestRefusal("floor-manifest-malformed", `Floor manifest names no ${slug} record index`);
  }
  return encoder.encode(canonText({ format: m.format, engine: m.engine, plugins: m.plugins, records }));
}

export function floorManifestCid(m: FloorManifest): string {
  return sha256HexBytesSync(floorManifestBytes(m));
}

export function readFloorManifest(bytes: Uint8Array):
  | { readonly manifest: FloorManifest }
  | { readonly refusal: "floor-manifest-format" | "floor-manifest-malformed"; readonly reason: string } {
  try {
    const value: unknown = JSON.parse(decoder.decode(bytes));
    if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error("Manifest must hold one object");
    const raw = value as Record<string, unknown>;
    // EVERY OTHER FORMAT REFUSES BY THE SHAPE IT LACKS: a floor names its format `lararium-floor-manifest` and keys one record index per
    // house-canon bag, and no reader folds a manifest named or keyed any other way.
    if (raw.format !== FLOOR_MANIFEST_FORMAT && typeof raw.format === "string") {
      return { refusal: "floor-manifest-format", reason: formatLack(raw.format) };
    }
    if (Object.hasOwn(raw, "grammar")) {
      throw new Error("Manifest names a grammar field: a floor carries none, and the parser's bytes ride in the plugins offering");
    }
    if (Object.keys(raw).length !== MANIFEST_KEYS.length || MANIFEST_KEYS.some((key) => !Object.hasOwn(raw, key))) {
      throw new Error("Manifest fields differ from the fixed format: format, engine, plugins and records alone");
    }
    const canonical = floorManifestBytes(raw as unknown as FloorManifest);
    if (canonical.length !== bytes.length || canonical.some((byte, i) => byte !== bytes[i])) {
      throw new Error("Manifest bytes differ from canonical encoding");
    }
    return { manifest: raw as unknown as FloorManifest };
  } catch (error) {
    return { refusal: "floor-manifest-malformed", reason: String(error) };
  }
}

/** One content-addressed member: bytes and the sha256 hex that names them. */
export interface FloorBlob { readonly cid: string; readonly bytes: Uint8Array }

/** What a cut hands back for one bag: its record index blob, every record's envelope (titles sorted), and its record count. */
export interface FloorBagCut {
  readonly index: FloorBlob;
  readonly envelopes: readonly FloorBlob[];
  readonly entries: number;
}

/**
 * One index entry: the envelope's CID, the record's canonical fields less `text`, and `boot` where the boot set needs the record
 * for what its body says (`bodyOpensAtBoot`): the mount opens it whole beside the records its fields mark (`floorBootRequired`).
 */
export interface FloorIndexEntry { readonly cid: string; readonly fields: Readonly<Record<string, unknown>>; readonly boot?: true }
/** A bag's record index by title. */
export type FloorIndex = Readonly<Record<string, FloorIndexEntry>>;

/** The format a record index's bytes name in their own `format` field. */
export const FLOOR_INDEX_FORMAT = "lararium-floor-index" as const;
const INDEX_BLOB_KEYS = ["format", "records"] as const;
const INDEX_ENTRY_KEYS = ["cid", "fields"] as const;

/**
 * CUT ONE BAG AS WHAT ITS BODIES ARE: every entry's canonical envelope (`floorIndexEntryOf`, the one envelope function), and one
 * index blob naming each title's envelope CID and its fields less the body, in one canonical encoding, titles sorted. No engine
 * save and no second copy of the bodies stands beside them, so two engine versions or two field orders cut one CID.
 */
export function cutFloorBag(entries: Readonly<Record<string, LarTiddlerRecord>>): FloorBagCut {
  const records: Record<string, FloorIndexEntry> = {};
  const envelopes: FloorBlob[] = [];
  for (const title of Object.keys(entries).sort()) {
    const entry = ownEntry(entries, title);
    if (!entry || entry.tiddler?.title !== title) {
      throw new FloorManifestRefusal("floor-bag-malformed", `Bag title differs from entry: ${title}`);
    }
    // THE INDEX CARRIES EVERY FIELD BUT THE BODY: titles, tags, types and plugin markers read with no envelope opened.
    const { cid, fields, boot, envelope } = floorIndexEntryOf(entry);
    records[title] = boot ? { cid, fields, boot } : { cid, fields };
    envelopes.push({ cid, bytes: envelope });
  }
  const indexBytes = encoder.encode(canonText({ format: FLOOR_INDEX_FORMAT, records }));
  return { index: { cid: sha256HexBytesSync(indexBytes), bytes: indexBytes }, envelopes, entries: envelopes.length };
}

/**
 * A record index's bytes to its entries by title, refusing bytes that fail their CID or any shape `cutFloorBag` never
 * writes: an entry names its envelope CID and fields whose `title` matches its key, and no entry carries `text`.
 */
export function readFloorIndex(bytes: Uint8Array, cid: string):
  | { readonly index: FloorIndex }
  | { readonly refusal: "floor-index-cid-mismatch" | "floor-index-malformed"; readonly reason: string } {
  if (!HEX64.test(cid) || sha256HexBytesSync(bytes) !== cid) return { refusal: "floor-index-cid-mismatch", reason: "Index bytes differ from their CID" };
  try {
    const text = decoder.decode(bytes);
    const value: unknown = JSON.parse(text);
    if (carriesPrototypeKey(value)) throw new Error("prototype-key: an index carries a __proto__ key");
    if (!isPlainObject(value) || Object.keys(value).length !== INDEX_BLOB_KEYS.length || INDEX_BLOB_KEYS.some((k) => !Object.hasOwn(value, k))) {
      throw new Error("Index must hold its format and records alone");
    }
    if (value.format !== FLOOR_INDEX_FORMAT) throw new Error(`Index names the format ${JSON.stringify(value.format)}, not ${FLOOR_INDEX_FORMAT}`);
    if (canonText(value) !== text) throw new Error("Index bytes differ from canonical encoding");
    const records = value.records;
    if (!isPlainObject(records)) throw new Error("Index records must hold a map");
    const index: Record<string, FloorIndexEntry> = {};
    for (const [title, entry] of Object.entries(records)) {
      const marked = isPlainObject(entry) && Object.hasOwn(entry, "boot");
      if (!isPlainObject(entry) || Object.keys(entry).length !== INDEX_ENTRY_KEYS.length + (marked ? 1 : 0) || INDEX_ENTRY_KEYS.some((k) => !Object.hasOwn(entry, k))) {
        throw new Error(`Index entry ${title} holds other fields than cid, fields and the boot mark`);
      }
      if (marked && entry.boot !== true) throw new Error(`Index entry ${title} carries a boot mark other than true`);
      if (typeof entry.cid !== "string" || !HEX64.test(entry.cid)) throw new Error(`Index entry ${title} names no envelope CID`);
      if (!isPlainObject(entry.fields) || entry.fields.title !== title || Object.hasOwn(entry.fields, "text")) {
        throw new Error(`Index entry ${title} fields must name its title and carry no text`);
      }
      index[title] = Object.freeze({ cid: entry.cid, fields: Object.freeze(entry.fields), ...(marked ? { boot: true as const } : {}) });
    }
    return { index: Object.freeze(index) };
  } catch (error) {
    return { refusal: "floor-index-malformed", reason: String(error) };
  }
}

/** The envelope CIDs one index blob names (titles sorted), off its verified bytes; throws by name where the bytes refuse. */
export function floorIndexEnvelopeCids(bytes: Uint8Array, cid: string): string[] {
  const read = readFloorIndex(bytes, cid);
  if ("refusal" in read) throw new FloorManifestRefusal(read.refusal, read.reason);
  return Object.keys(read.index).sort().map((title) => read.index[title]!.cid);
}

/** A whole floor cut: the manifest (its bytes and CID), each bag's cut by slug, and each bag's record count. */
export interface FloorCut {
  readonly manifest: FloorManifest;
  readonly manifestCid: string;
  readonly manifestBytes: Uint8Array;
  readonly bags: Readonly<Record<string, FloorBagCut>>;
  readonly entries: Readonly<Record<string, number>>;
}

/**
 * THE ONE FLOOR ASSEMBLY (floor-design §18 G1): entries by slug to one manifest naming each bag's record index beside the code
 * fields the caller supplies. The release bake, the develop carry and the house's checkout cut all assemble here, so identical
 * records cut identical envelopes and identical code fields over identical bags cut one manifest. Pure: the caller rests the
 * members (`floorCutMembers`).
 */
export function cutFloor(args: {
  readonly bags: Readonly<Record<string, Readonly<Record<string, LarTiddlerRecord>>>>;
  readonly engine: string;
  readonly plugins: string;
}): FloorCut {
  const slugs = Object.keys(args.bags).sort();
  const bags: Record<string, FloorBagCut> = {};
  const entries: Record<string, number> = {};
  for (const slug of slugs) {
    if (!SLUG.test(slug)) throw new FloorManifestRefusal("floor-manifest-malformed", `Invalid floor manifest records: ${slug}`);
    bags[slug] = cutFloorBag(args.bags[slug]!);
    entries[slug] = bags[slug]!.entries;
  }
  const manifest: FloorManifest = {
    format: FLOOR_MANIFEST_FORMAT, engine: args.engine, plugins: args.plugins,
    records: Object.fromEntries(slugs.map((slug) => [slug, bags[slug]!.index.cid])),
  };
  const manifestBytes = floorManifestBytes(manifest);
  return { manifest, manifestCid: sha256HexBytesSync(manifestBytes), manifestBytes, bags, entries };
}

/**
 * A cut's members: `mount`, what a mount reads whole (the manifest, then each slug's index, slugs sorted), and `envelopes`,
 * every record's envelope (each CID once).
 */
export function floorCutMembers(cut: FloorCut): { readonly mount: readonly FloorBlob[]; readonly envelopes: readonly FloorBlob[] } {
  const mount: FloorBlob[] = [{ cid: cut.manifestCid, bytes: cut.manifestBytes }];
  const envelopes: FloorBlob[] = [];
  const seen = new Set<string>();
  for (const slug of Object.keys(cut.bags).sort()) {
    const bag = cut.bags[slug]!;
    mount.push(bag.index);
    for (const envelope of bag.envelopes) if (!seen.has(envelope.cid)) { seen.add(envelope.cid); envelopes.push(envelope); }
  }
  return { mount, envelopes };
}

/** A `__proto__` key anywhere in a parsed value. */
function carriesPrototypeKey(value: unknown, depth = 0): boolean {
  if (typeof value !== "object" || value === null || depth > 64) return false;
  if (Array.isArray(value)) return value.some((v) => carriesPrototypeKey(v, depth + 1));
  return Object.keys(value).some((k) => isPrototypeKey(k) || carriesPrototypeKey((value as Record<string, unknown>)[k], depth + 1));
}

/**
 * THE FLOOR ENTRY OF ONE LIVE RECORD: its `tiddler` fields alone, the residency stamps (`bag`, `$origin-bag`) and
 * absent fields left out, and null for a tombstone. One form for every reader that weighs a live record against the floor
 * (`floor-overlay`), so no two readers disagree about what a moved entry means.
 */
export function floorEntryOf(title: string, record: LarTiddlerRecord | null | undefined): LarTiddlerRecord | null {
  if (!record || record.meta?.deleted === true) return null;
  const tiddler: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record.tiddler as Record<string, unknown>)) {
    if (k === "bag" || k === "$origin-bag" || v === undefined || v === null) continue;
    tiddler[k] = Array.isArray(v) ? [...v] : v;
  }
  return { tiddler: { ...tiddler, title } as LarTiddlerRecord["tiddler"] };
}

/**
 * A floor mounted by its record indexes: the manifest, each slug's verified index, and each slug's bag (`floor-bag`), which opens a
 * record's envelope by CID on its first full read. Records TiddlyWiki needs before it starts (`floorBootRequired`) stand whole.
 */
export interface IndexedFloor {
  readonly manifest: FloorManifest;
  readonly indexes: Readonly<Record<string, FloorIndex>>;
  readonly bags: Readonly<Record<string, FloorBag>>;
}

/** A floor resolved whole: every record opened from its own envelope and verified (`entries`), beside the same bags. */
export interface ResolvedFloor extends IndexedFloor {
  readonly entries: Readonly<Record<string, Readonly<Record<string, LarTiddlerRecord>>>>;
}

export type FloorResolveRefusal =
  | "floor-absent" | "floor-manifest-format" | "floor-manifest-malformed"
  | "floor-index-cid-mismatch" | "floor-index-malformed" | "floor-envelope-pending"
  | "floor-envelope-cid-mismatch" | "floor-envelope-malformed";

type FloorResolveFault = { readonly refusal: FloorResolveRefusal; readonly reason: string };

/** A refusal off a thrown envelope fault, by its own code. */
function envelopeFault(error: unknown): FloorResolveFault {
  const code = error instanceof FloorEnvelopeRefusal ? error.code : "floor-envelope-malformed";
  return { refusal: code as FloorResolveRefusal, reason: error instanceof Error ? error.message : String(error) };
}

/** How many envelope reads one floor mount holds open at once. */
export const FLOOR_READS_IN_FLIGHT = 32;

/**
 * MOUNT A FLOOR BY ITS INDEXES (floor-design §18 G3): verify the manifest against its CID, then for each slug read the record
 * index the manifest names, verified by its CID. No ordinary envelope opens here: each bag opens a record on its first full read.
 * Every record TiddlyWiki needs before it starts (`floorBootRequired`, G2) opens now, so a plugin never boots partial; one whose
 * envelope the shore lacks refuses `floor-envelope-pending` by CID and title. Never throws.
 */
export async function resolveFloorIndexed(manifestCid: string, resolveByCid: (cid: string) => Promise<Uint8Array | null>): Promise<IndexedFloor | FloorResolveFault> {
  try {
    const manifestBytes = await resolveByCid(manifestCid);
    if (!manifestBytes) return { refusal: "floor-absent", reason: `Floor manifest absent: ${manifestCid}` };
    if (!HEX64.test(manifestCid) || sha256HexBytesSync(manifestBytes) !== manifestCid) {
      return { refusal: "floor-manifest-malformed", reason: "Floor manifest bytes differ from their CID" };
    }
    const opened = readFloorManifest(manifestBytes);
    if ("refusal" in opened) return opened;
    const { manifest } = opened;
    const indexes: Record<string, FloorIndex> = {};
    const boots: Record<string, Record<string, LarTiddlerRecord>> = {};
    // THE READS RUN SIDE BY SIDE, `FLOOR_READS_IN_FLIGHT` at most: a browser's file read costs milliseconds each, and a boot set
    // holds over a thousand. The records land in the index's own order, and the first fault in that order names the refusal.
    const openInto = async (slug: string, wanted: ReadonlyArray<readonly [string, FloorIndexEntry]>): Promise<FloorResolveFault | null> => {
      const opened: Array<LarTiddlerRecord | FloorResolveFault> = new Array(wanted.length);
      let next = 0, faulted = false;
      const lane = async (): Promise<void> => {
        while (next < wanted.length && !faulted) {
          const at = next++;
          const [title, entry] = wanted[at]!;
          const bytes = await resolveByCid(entry.cid);
          if (!bytes) opened[at] = { refusal: "floor-envelope-pending", reason: `${slug}: envelope ${entry.cid} (${title}) rests in no CAS this shore reaches` };
          else try { opened[at] = openIndexedEnvelope(bytes, title, entry); }
          catch (error) { const fault = envelopeFault(error); opened[at] = { refusal: fault.refusal, reason: `${slug}: ${title}: ${fault.reason}` }; }
          if ("refusal" in opened[at]!) faulted = true;
        }
      };
      await Promise.all(Array.from({ length: Math.min(FLOOR_READS_IN_FLIGHT, wanted.length) }, lane));
      for (let at = 0; at < wanted.length; at++) {
        const record = opened[at];
        if (record === undefined) continue;
        if ("refusal" in record) return record;
        boots[slug]![wanted[at]![0]] = record;
      }
      return null;
    };
    for (const slug of floorSlugs(manifest)) {
      const indexCid = manifest.records[slug]!;
      const indexBytes = await resolveByCid(indexCid);
      if (!indexBytes) return { refusal: "floor-absent", reason: `Floor index ${slug} absent: ${indexCid}` };
      const index = readFloorIndex(indexBytes, indexCid);
      if ("refusal" in index) return { refusal: index.refusal, reason: `${slug}: ${index.reason}` };
      // THE BOOT SET OPENS AT THE MOUNT (G2): a plugin, a module, a system record, a data tiddler, a `boot`-marked entry, and every
      // carrier family the call reader routes by (`carrierFamilyTitles`), verified whole before TiddlyWiki starts.
      boots[slug] = {};
      const carriers = carrierFamilyTitles(index.index);
      const fault = await openInto(slug, Object.entries(index.index).filter(([title, entry]) => floorBootRequired(title, entry.fields, entry.boot) || carriers.has(title)));
      if (fault) return fault;
      indexes[slug] = index.index;
    }
    // THE SHARED SLOTS THE CARRIERS CALL open too (`calledFamilyTitles`): a carrier's `#/takes` reads the affordance law's
    // `#/takes/container` by `kahea`, in whichever bag holds it, so a skinny law slot would drop `recipe`, `bag` and `face`.
    const called = new Set<string>();
    for (const boot of Object.values(boots)) for (const record of Object.values(boot)) {
      const text = record.tiddler["text"];
      if (typeof text === "string" && text.includes("kahea")) for (const title of kaheaCalledTitles(text)) called.add(title);
    }
    const bags: Record<string, FloorBag> = {};
    for (const slug of Object.keys(indexes)) {
      const fault = await openInto(slug, [...calledFamilyTitles(indexes[slug]!, called)].filter((title) => boots[slug]![title] === undefined)
        .map((title) => [title, indexes[slug]![title]!] as const));
      if (fault) return fault;
      bags[slug] = floorBag(slug, indexes[slug]!, resolveByCid, boots[slug]);
    }
    return { manifest, indexes, bags };
  } catch (error) {
    return { refusal: "floor-absent", reason: String(error) };
  }
}

/**
 * RESOLVE A FLOOR WHOLE (accept, release, a porch reader): mount it by its indexes, then open every record's envelope by CID.
 * An envelope the shore holds no bytes for refuses `floor-envelope-pending`, naming the CID and title, never absence; bytes
 * that fail their CID, or a record whose fields differ from its index entry, refuse by name. Never throws.
 */
export async function resolveFloor(manifestCid: string, resolveByCid: (cid: string) => Promise<Uint8Array | null>): Promise<ResolvedFloor | FloorResolveFault> {
  const floor = await resolveFloorIndexed(manifestCid, resolveByCid);
  if ("refusal" in floor) return floor;
  const entries: Record<string, Readonly<Record<string, LarTiddlerRecord>>> = {};
  for (const slug of floorSlugs(floor.manifest)) {
    const bag = floor.bags[slug]!;
    try { await bag.openAll(); }
    catch (error) { return envelopeFault(error); }
    const opened: Record<string, LarTiddlerRecord> = {};
    for (const title of bag.titles()) opened[title] = bag.peek(title)!;
    entries[slug] = Object.freeze(opened);
  }
  return { ...floor, entries };
}

/**
 * The CIDs a floor names: the manifest's own, each record index's (slugs sorted) and the plugins offering record's; handed the
 * offering that record holds, each blob it carries too (sorted by id, each CID once), and handed the resolved indexes, each
 * record's envelope. A caller holding no offering bytes still names the record, and a reader that resolves it widens to the blobs.
 */
export function floorBlobCids(manifestCid: string, m: FloorManifest, offering?: Pick<PluginOffering, "blobs">, indexes?: Readonly<Record<string, FloorIndex>>): string[] {
  const cids = [...new Set([manifestCid, ...floorSlugs(m).map((slug) => m.records[slug]!), m.plugins])];
  const seen = new Set(cids);
  const blobs = [...(offering?.blobs ?? [])].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const blob of blobs) if (!seen.has(blob.sha256)) { seen.add(blob.sha256); cids.push(blob.sha256); }
  // Handed the resolved indexes, every record's envelope too (slugs sorted, titles sorted, each CID once): a stage holds the floor whole.
  for (const slug of Object.keys(indexes ?? {}).sort()) {
    const index = indexes![slug]!;
    for (const title of Object.keys(index).sort()) { const cid = index[title]!.cid; if (!seen.has(cid)) { seen.add(cid); cids.push(cid); } }
  }
  return cids;
}

/**
 * THE BAGS ONE WIKI'S FLOOR LAYS, in the manifest's slug order: THE CANON FLOOR BY PLACE (`floorAdmits`, `wiki-recipe.ts`)
 * decides each system-canon bag (`lares` on every wiki, `lararium` on the herm/hearth wiki alone),
 * and every other house-canon bag rides as the floor carries it. THE FLOOR STANDS BENEATH EVERY LIVE DOCUMENT
 * (floor-design §1): a bag the stack also composes live keeps its floor records beneath, so the live document carries only what
 * someone changed and a read falls through it to the floor. Both vessels' islands lay their oracle read-face through this one call.
 */
export function floorBagsFor(floor: IndexedFloor, wikiSlug: string): FloorBag[] {
  return floorSlugs(floor.manifest)
    .filter((slug) => !SYSTEM_CANON_SLUGS.includes(slug) || floorAdmits(wikiSlug, bagUri(slug)))
    .map((slug) => floor.bags[slug]!);
}

/**
 * A BAG OFF A MOUNTED FLOOR, by bag uri (`lar:///ha.ka.ba/bags/<slug>`): the bag of the one slug the manifest names, or null
 * where the floor carries none of it. A door that reads ONE house canon bag from the floor (a face that holds no read on the
 * live document) asks here.
 */
export function floorCanonReader(floor: IndexedFloor): (bag: string) => FloorBag | null {
  const prefix = bagUri("");
  return (bag) => {
    const slug = bag.startsWith(prefix) ? bag.slice(prefix.length) : "";
    return slug.length > 0 && hasOwnEntry(floor.bags, slug) ? floor.bags[slug]! : null;
  };
}
