/**
 * floor-manifest — a CID names ONE inventory per house-canon bag, its record index, beside the engine digest and the plugins
 * offering (`lararium-floor-manifest`: `records` keyed by slug; a manifest that names any other format refuses by naming the shape it
 * lacks). Each index names every record's envelope by CID, and the envelopes rest in the CAS by that CID: one inventory, one
 * hash (collapse-survey K5). The floor lends every wiki a read-only floor face; edits copy into that wiki's working layer.
 * Kit: lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane, first slice.
 */

import { READS_IN_FLIGHT, sideBySide } from "./side-by-side.js";
import { sha256HexBytesSync } from "./crypto.js";
import { ownEntry, hasOwnEntry, isPrototypeKey } from "./stored-value.js";
import { canonText, isPlainObject, FloorEnvelopeRefusal } from "./floor-envelope.js";
import { floorBag, floorIndexEntryOf, openIndexedEnvelope, type FloorBag } from "./floor-bag.js";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import { VerbRefusal } from "./verb-refusal.js";
import { SYSTEM_CANON_SLUGS } from "./kahu-canon-reach.js";
import { bagUri } from "./lar-uris.js";
import { rootAddressOf } from "./family.js";
import { floorAdmits } from "./wiki-recipe.js";
import { TW5_DEV_SLUG, TW5_DOCS_SLUG } from "./tw5-docs-name.js";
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
 * `lararium` always stands in it. Each index blob maps every title to its envelope CID and its fields less `text`
 * (`FloorIndex`, `readFloorIndex`); a mount opens every envelope an index names (`resolveFloor`), so each bag stands whole.
 * Beside them: `engine`, the core's folded digest, and `plugins`, the CAS address (sha256 hex)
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

/** One index entry: the envelope's CID and the record's canonical fields less `text`. */
export interface FloorIndexEntry { readonly cid: string; readonly fields: Readonly<Record<string, unknown>> }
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
    const { cid, fields, envelope } = floorIndexEntryOf(entry);
    records[title] = { cid, fields };
    envelopes.push({ cid, bytes: envelope });
  }
  return { index: indexBlobOf(records), envelopes, entries: envelopes.length };
}

/** One bag's index as its canonical blob. */
function indexBlobOf(records: Readonly<Record<string, FloorIndexEntry>>): FloorBlob {
  const bytes = encoder.encode(canonText({ format: FLOOR_INDEX_FORMAT, records }));
  return { cid: sha256HexBytesSync(bytes), bytes };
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
      // BOTH NEEDED KEYS STAND; a mark this reader knows nothing of passes unread. The index bytes verify against their CID, and
      // the entry below copies `cid` and `fields` alone, so an older cut's mark (`boot`) reaches no record and no bag.
      if (!isPlainObject(entry) || INDEX_ENTRY_KEYS.some((k) => !Object.hasOwn(entry, k))) {
        throw new Error(`Index entry ${title} lacks its cid or its fields`);
      }
      if (typeof entry.cid !== "string" || !HEX64.test(entry.cid)) throw new Error(`Index entry ${title} names no envelope CID`);
      if (!isPlainObject(entry.fields) || entry.fields.title !== title || Object.hasOwn(entry.fields, "text")) {
        throw new Error(`Index entry ${title} fields must name its title and carry no text`);
      }
      index[title] = Object.freeze({ cid: entry.cid, fields: Object.freeze(entry.fields) });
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

/** The tag a door's card wears: the vessel reads each such meme to spell its verbs. */
export const FLOOR_DOOR_TAG = "lar:///ha.ka.ba/lares/api";

const rootOf = (title: string): string => title.split("#", 1)[0]!;
/** The root title of every meme that opens a door. */
const doorRootsOf = (index: FloorIndex): ReadonlySet<string> =>
  new Set(Object.entries(index).filter(([title, { fields }]) => title === rootOf(title) && [fields["tags"]].flat().includes(FLOOR_DOOR_TAG)).map(([title]) => title));

/**
 * The envelopes of every meme that opens a door, its slots with it, and of each meme in `calls`, which a door's card calls into itself. A
 * vessel lacking one of these stands and cannot speak that verb whole.
 */
export function floorDoorCids(index: FloorIndex, calls: ReadonlySet<string> = new Set()): ReadonlySet<string> {
  const doors = new Set([...calls, ...doorRootsOf(index)]);
  return new Set(Object.entries(index).filter(([title]) => doors.has(rootOf(title))).map(([, { cid }]) => cid));
}

/** The same floor with its doors' envelopes alone: every index and the manifest stand byte for byte, so each page left out still reads by name and CID. */
export function floorWithDoorsAlone(cut: FloorCut, calls: ReadonlySet<string> = new Set()): FloorCut {
  return { ...cut, bags: Object.fromEntries(Object.entries(cut.bags).map(([slug, bag]) => {
    const read = readFloorIndex(bag.index.bytes, bag.index.cid);
    if ("refusal" in read) throw new FloorManifestRefusal("floor-bag-malformed", `${slug}: ${read.reason}`);
    const doors = floorDoorCids(read.index, calls);
    return [slug, { ...bag, envelopes: bag.envelopes.filter(({ cid }) => doors.has(cid)) }];
  })) };
}

/**
 * A carried floor whose DOORS stand as `fresh` cuts them. A door's card holds the procedure its verb runs, so it reads as code: it moves with
 * the engine that answers it, while every other page stands as the last release cut it. Each meme that opens a door in either cut takes its
 * whole family from `fresh`, whichever bag holds it there; one that opens none any more keeps its entry and leaves its body to canon.
 * `calls` names the memes a door's card calls into itself (a take many doors share): they move with it and ship beside it.
 */
export function floorWithDoorsFrom(carried: FloorCut, fresh: FloorCut, calls: ReadonlySet<string> = new Set()): FloorCut {
  const indexOf = (slug: string, bag: FloorBagCut): FloorIndex => {
    const read = readFloorIndex(bag.index.bytes, bag.index.cid);
    if ("refusal" in read) throw new FloorManifestRefusal("floor-bag-malformed", `${slug}: ${read.reason}`);
    return read.index;
  };
  const was = Object.entries(carried.bags).map(([slug, bag]) => ({ slug, bag, index: indexOf(slug, bag) }));
  const now = Object.entries(fresh.bags).map(([slug, bag]) => ({ slug, bag, index: indexOf(slug, bag) }));
  const doors = new Set([...calls, ...[...was, ...now].flatMap(({ index }) => [...doorRootsOf(index)])]);
  const bags: Record<string, FloorBagCut> = {}, entries: Record<string, number> = {};
  for (const slug of new Set([...was, ...now].map((at) => at.slug))) {
    const old = was.find((at) => at.slug === slug), tree = now.find((at) => at.slug === slug);
    const moved = Object.entries(tree?.index ?? {}).filter(([title]) => doors.has(rootOf(title)));
    if (!old && moved.length === 0) continue;
    const lore = Object.entries(old?.index ?? {}).filter(([title]) => !doors.has(rootOf(title)));
    const records = Object.fromEntries([...lore, ...moved]);
    const carries = new Set(lore.map(([, { cid }]) => cid)), opens = tree ? floorDoorCids(tree.index, calls) : new Set<string>();
    const rests = new Map([...old?.bag.envelopes.filter(({ cid }) => carries.has(cid)) ?? [], ...tree?.bag.envelopes.filter(({ cid }) => opens.has(cid)) ?? []].map((blob) => [blob.cid, blob]));
    const cids = Object.keys(records).sort().map((title) => records[title]!.cid);
    bags[slug] = { index: indexBlobOf(records), envelopes: cids.flatMap((cid) => rests.get(cid) ?? []), entries: cids.length };
    entries[slug] = cids.length;
  }
  const manifest: FloorManifest = { ...carried.manifest, records: Object.fromEntries(Object.keys(bags).sort().map((slug) => [slug, bags[slug]!.index.cid])) };
  const manifestBytes = floorManifestBytes(manifest);
  return { manifest, manifestCid: sha256HexBytesSync(manifestBytes), manifestBytes, bags, entries };
}

/** A `__proto__` key anywhere in a parsed value. */
function carriesPrototypeKey(value: unknown, depth = 0): boolean {
  if (typeof value !== "object" || value === null || depth > 64) return false;
  if (Array.isArray(value)) return value.some((v) => carriesPrototypeKey(v, depth + 1));
  return Object.keys(value).some((k) => isPrototypeKey(k) || carriesPrototypeKey((value as Record<string, unknown>)[k], depth + 1));
}

/**
 * THE FLOOR ENTRY OF ONE LIVE RECORD: its `tiddler` fields alone, absent
 * fields left out (a tiddler's own `bag` stays: canon's envelope holds it), and null for a tombstone. One form for every reader that weighs a live record against the floor
 * (`floor-overlay`), so no two readers disagree about what a moved entry means.
 */
export function floorEntryOf(title: string, record: LarTiddlerRecord | null | undefined): LarTiddlerRecord | null {
  if (!record || record.meta?.deleted === true) return null;
  const tiddler: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record.tiddler as Record<string, unknown>)) {
    if (v === undefined || v === null) continue;
    tiddler[k] = Array.isArray(v) ? [...v] : v;
  }
  return { tiddler: { ...tiddler, title } as LarTiddlerRecord["tiddler"] };
}

/**
 * A floor resolved whole: the manifest, each slug's verified index, each slug's bag (`floor-bag`) holding every record opened
 * from its own envelope and verified, and the same records by slug and title (`entries`).
 */
export interface ResolvedFloor {
  readonly manifest: FloorManifest;
  readonly indexes: Readonly<Record<string, FloorIndex>>;
  readonly bags: Readonly<Record<string, FloorBag>>;
  readonly entries: Readonly<Record<string, Readonly<Record<string, LarTiddlerRecord>>>>;
}

export type FloorResolveRefusal =
  | "floor-absent" | "floor-manifest-format" | "floor-manifest-malformed"
  | "floor-index-cid-mismatch" | "floor-index-malformed" | "floor-envelope-pending"
  | "floor-envelope-cid-mismatch" | "floor-envelope-malformed";

type FloorResolveFault = { readonly refusal: FloorResolveRefusal; readonly reason: string };

/** Bytes by CID, as an island's host answers them. */
export interface CidReader {
  (cid: string): Promise<Uint8Array | null>;
  /**
   * Bring every one of these the host lacks near in one ask, ahead of the reads that open them; answers the ones nobody held, so no
   * reader asks for them again one by one. A host whose store stands beside its islands carries none.
   */
  readonly gather?: (cids: readonly string[]) => Promise<ReadonlySet<string>>;
  /** Whether the house this reader asks answered to the end and left this body out. A body that lands later reads as held again. */
  readonly lacked?: (cid: string) => boolean;
  /** Hear each answer that leaves out a body no answer left out before. */
  readonly onLacked?: (fn: () => void) => void;
}

/**
 * RESOLVE A FLOOR WHOLE (an island's mount, a swap, accept, release, a porch reader): verify the manifest against its CID, then
 * for each slug read the record index the manifest names, verified by its CID, and open every envelope that index names, each
 * verified against its CID and its index entry. A BAG ARRIVES WHOLE OR THE MOUNT SAYS WHAT DID NOT ARRIVE: bytes that fail
 * their CID, or a record whose fields differ from its index entry, refuse by title; envelopes the shore holds no bytes for
 * refuse `floor-envelope-pending`, naming the bag, how many of its envelopes lack, and the first by CID and title. Never throws.
 *
 * `partial` serves an island's own mount alone: a bag that lacks bytes stands with what arrived and names the rest
 * (`FloorBag.arriving`), so one lacking page keeps no wiki dark. A meme travels as one: where any of its records lacks, the whole
 * family stays out, and no page draws with a hole. Bytes that lie refuse as ever, and so does a manifest nobody holds, since it
 * names no bag to wait for.
 *
 * EVERY INDEX OPENS AHEAD OF ANY PAGE, so a reader that gathers (`CidReader.gather`) asks once for all the floor names.
 */
export async function resolveFloor(manifestCid: string, resolveByCid: CidReader, opts: { readonly partial?: true } = {}): Promise<ResolvedFloor | FloorResolveFault> {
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
    const bags: Record<string, FloorBag> = {};
    const entries: Record<string, Readonly<Record<string, LarTiddlerRecord>>> = {};
    for (const slug of floorSlugs(manifest)) {
      const indexCid = manifest.records[slug]!;
      const indexBytes = await resolveByCid(indexCid);
      if (!indexBytes && opts.partial) {
        indexes[slug] = {};
        entries[slug] = {};
        bags[slug] = floorBag(slug, {}, {}, resolveByCid, { version: indexCid, titles: [] });
        continue;
      }
      if (!indexBytes) return { refusal: "floor-absent", reason: `Floor index ${slug} absent: ${indexCid}` };
      const read = readFloorIndex(indexBytes, indexCid);
      if ("refusal" in read) return { refusal: read.refusal, reason: `${slug}: ${read.reason}` };
      indexes[slug] = read.index;
    }
    const unheld = await resolveByCid.gather?.([...new Set(Object.values(indexes).flatMap((index) => Object.values(index).map(({ cid }) => cid)))]);
    for (const slug of floorSlugs(manifest)) {
      if (Object.hasOwn(bags, slug)) continue;
      const indexCid = manifest.records[slug]!, index = indexes[slug]!;
      const titles = Object.keys(index);
      const records = await sideBySide(titles, READS_IN_FLIGHT, async (title): Promise<LarTiddlerRecord | FloorResolveFault | null> => {
        const entry = index[title]!;
        const bytes = unheld?.has(entry.cid) ? null : await resolveByCid(entry.cid);
        if (!bytes) return null;
        try { return openIndexedEnvelope(bytes, title, entry); }
        catch (error) { const fault = envelopeFault(error); return { refusal: fault.refusal, reason: `${slug}: ${title}: ${fault.reason}` }; }
      });
      // Bytes that lie refuse first, in the index's own order; then the envelopes that never arrived, counted and named.
      const whole: Record<string, LarTiddlerRecord> = {};
      const lacking: string[] = [];
      for (const [at, record] of records.entries()) {
        if (record === null) lacking.push(titles[at]!);
        else if ("refusal" in record) return record;
        else whole[titles[at]!] = record;
      }
      if (lacking.length > 0 && !opts.partial) {
        const first = lacking[0]!;
        return { refusal: "floor-envelope-pending", reason: `${slug}: ${lacking.length} of ${titles.length} envelopes rest in no CAS this shore reaches; the first: ${index[first]!.cid} (${first})` };
      }
      const torn = new Set(lacking.map(rootAddressOf));
      const out = titles.filter((title) => torn.has(rootAddressOf(title)));
      const refused = new Set(lacking.filter((title) => resolveByCid.lacked?.(index[title]!.cid)).map(rootAddressOf));
      const lacked = out.filter((title) => refused.has(rootAddressOf(title)));
      for (const title of out) delete whole[title];
      entries[slug] = Object.freeze(whole);
      bags[slug] = floorBag(slug, index, entries[slug]!, resolveByCid, out.length > 0 ? { version: indexCid, titles: out, ...(lacked.length > 0 ? { lacked } : {}) } : undefined);
    }
    return { manifest, indexes, bags, entries };
  } catch (error) {
    return { refusal: "floor-absent", reason: String(error) };
  }
}

/** A refusal off a thrown envelope fault, by its own code. */
function envelopeFault(error: unknown): FloorResolveFault {
  const code = error instanceof FloorEnvelopeRefusal ? error.code : "floor-envelope-malformed";
  return { refusal: code as FloorResolveRefusal, reason: error instanceof Error ? error.message : String(error) };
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

/** The slugs the placement table seats: one of them lays only where the table admits it. */
const PLACED: ReadonlySet<string> = new Set([...SYSTEM_CANON_SLUGS, TW5_DOCS_SLUG, TW5_DEV_SLUG]);

/**
 * THE BAGS ONE WIKI'S FLOOR LAYS, in slug order: THE CANON FLOOR BY PLACE (`floorAdmits`, `wiki-recipe.ts`)
 * decides each placed bag (`lararium` and TiddlyWiki's own manual, on the herm alone),
 * and every other house-canon bag rides as the floor carries it. THE FLOOR STANDS BENEATH EVERY LIVE DOCUMENT
 * (floor-design §1): a bag the stack also composes live keeps its floor records beneath, so the live document carries only what
 * someone changed and a read falls through it to the floor. Both vessels' islands lay their oracle read-face through this one call.
 */
export function floorBagsFor(floor: Pick<ResolvedFloor, "bags">, wikiSlug: string): FloorBag[] {
  return Object.keys(floor.bags).sort()
    .filter((slug) => laidOn(wikiSlug, slug))
    .map((slug) => floor.bags[slug]!);
}

/** Does `wikiSlug`'s floor lay the bag `slug`? */
const laidOn = (wikiSlug: string, slug: string): boolean => !PLACED.has(slug) || floorAdmits(wikiSlug, bagUri(slug));

/**
 * WHAT A FLOOR NAMED FOR ONE WIKI, BY TITLE, with no page opened: the envelope CID `manifestCid` gives a title in the bags `wikiSlug`
 * lays (`floorBagsFor`), null where they carry none. Null whole where the manifest or an index rests in no CAS this shore reaches: nobody can say what that floor held.
 */
export async function floorCidsAt(manifestCid: string, wikiSlug: string, resolveByCid: (cid: string) => Promise<Uint8Array | null>): Promise<((title: string) => string | null) | null> {
  const bytes = await resolveByCid(manifestCid);
  if (!bytes || sha256HexBytesSync(bytes) !== manifestCid) return null;
  const opened = readFloorManifest(bytes);
  if ("refusal" in opened) return null;
  const indexes: FloorIndex[] = [];
  for (const slug of floorSlugs(opened.manifest).filter((one) => laidOn(wikiSlug, one))) {
    const cid = opened.manifest.records[slug]!, held = await resolveByCid(cid);
    const read = held ? readFloorIndex(held, cid) : null;
    if (!read || "refusal" in read) return null;
    indexes.push(read.index);
  }
  return (title) => { for (const index of indexes) if (hasOwnEntry(index, title)) return ownEntry(index, title)!.cid; return null; };
}

/**
 * ONE BAG OF A FLOOR, READ A PAGE AT A TIME, for a host that mounts none: it opens the bag's index and then each page asked for, every
 * byte verified. Null where the floor carries none of the bag. A manifest, an index or a page nobody holds throws by name, since a page
 * whose bytes never came differs from one canon lacks.
 */
export async function floorPagesOf(manifestCid: string, resolveByCid: (cid: string) => Promise<Uint8Array | null>, bag: string): Promise<{ get(title: string): Promise<LarTiddlerRecord | null> } | null> {
  const bytesOf = async (cid: string, what: string): Promise<Uint8Array> => {
    const bytes = await resolveByCid(cid);
    if (bytes === null) throw new VerbRefusal("floor-absent", `floor-absent: ${what} rests nowhere this vessel reads (${cid.slice(0, 12)}…); ask again once it came`);
    if (sha256HexBytesSync(bytes) !== cid) throw new VerbRefusal("floor-manifest-malformed", `floor-manifest-malformed: ${what} differs from its CID`);
    return bytes;
  };
  const opened = readFloorManifest(await bytesOf(manifestCid, "the floor's manifest"));
  if ("refusal" in opened) throw new VerbRefusal(opened.refusal, `${opened.refusal}: ${opened.reason}`);
  const prefix = bagUri(""), slug = bag.startsWith(prefix) ? bag.slice(prefix.length) : "";
  const cid = slug === "" ? undefined : ownEntry(opened.manifest.records, slug);
  if (cid === undefined) return null;
  const read = readFloorIndex(await bytesOf(cid, `the index of ${bag}`), cid);
  if ("refusal" in read) throw new VerbRefusal(read.refusal, `${read.refusal}: ${read.reason}`);
  return { get: async (title) => { const entry = ownEntry(read.index, title); return entry === undefined ? null : openIndexedEnvelope(await bytesOf(entry.cid, title), title, entry); } };
}

/**
 * A BAG OFF A MOUNTED FLOOR, by bag uri (`lar:///ha.ka.ba/bags/<slug>`): the bag of the one slug the manifest names, or null
 * where the floor carries none of it. A door that reads ONE house canon bag from the floor (a face that holds no read on the
 * live document) asks here.
 */
export function floorCanonReader(floor: Pick<ResolvedFloor, "bags">): (bag: string) => FloorBag | null {
  const prefix = bagUri("");
  return (bag) => {
    const slug = bag.startsWith(prefix) ? bag.slice(prefix.length) : "";
    return slug.length > 0 && hasOwnEntry(floor.bags, slug) ? floor.bags[slug]! : null;
  };
}
