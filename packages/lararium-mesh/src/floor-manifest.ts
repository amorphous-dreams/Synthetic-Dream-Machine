/**
 * floor-manifest — a CID names one history-free snapshot per house-canon bag beside the engine digest and the plugins offering
 * (`lararium-floor`: `snapshots` keyed by slug; a manifest that names any other format refuses by naming the shape it
 * lacks). The floor lends every wiki a read-only floor face; edits copy into that wiki's
 * working layer. Kit: lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane, first slice.
 */

import { getAllChanges } from "@automerge/automerge";
import { withLoaded } from "./automerge-loaded.js";
import { sha256HexBytesSync } from "./crypto.js";
import { plainRecord, ownEntry, hasOwnEntry, isPrototypeKey, type StoredLarRecord } from "./stored-value.js";
import { readFields } from "./field-form.js";
import { canonText, floorPlainForm, isPlainObject, openFloorEnvelope, FloorEnvelopeRefusal } from "./floor-envelope.js";
import type { LarTiddlerChange, LarTiddlerRecord, LarTiddlerStore } from "./tiddler-store.js";
import { docPrototypeKeyFault } from "./prototype-key-shore.js";
import { SYSTEM_CANON_SLUGS } from "./kahu-canon-reach.js";
import { bagUri } from "./lar-uris.js";
import { floorAdmits } from "./wiki-recipe.js";
import type { CapTier } from "./cap-tier.js";
import type { PluginOffering } from "./plugin-offering.js";

/** The floor manifest's shape name. It carries no counter: a shape reads by its fields, and its bytes name it (the CID). */
import { FLOOR_MANIFEST_FORMAT } from "./wire-names.js";
export { FLOOR_MANIFEST_FORMAT };
/** The seed witness row naming the genesis floor's manifest CID (sha256 hex) in its `cid` field, shaped as the region witnesses stand. */
export const GENESIS_FLOOR_TIDDLER = "lar:///ha.ka.ba/bags/floor/genesis-cid-floor";
/** The snapshots every floor carries: the system canon, house canon on every vessel. */
export const FLOOR_REQUIRED_SLUGS: readonly string[] = SYSTEM_CANON_SLUGS;

/**
 * THE FLOOR CARRIES PUBLIC BAGS ALONE. Every recipe composes the floor read-only by a public CID, a faceless browser at the
 * veil among its readers, so the floor's holder-set reads `{world}`: a bag rides it only where the bag's OWN declaration
 * (`meta.mem` `cap-tier`) names `public`. A bag declared `contract`, `personagroup` or `veil` reaches a reader through its
 * realm document and the cap that tier names, never through a snapshot. The system canon (`FLOOR_REQUIRED_SLUGS`) stands on
 * every floor. Derived from the declaration at each cut; no slug list decides.
 */
export function floorCarriesTier(tier: CapTier): boolean { return tier === "public"; }

/** The mime the plugins offering record rides in a seed's blob rows: never `application/json`, so it never loads as a boot plugin. */
export const FLOOR_OFFERING_MIME = "application/vnd.lararium.plugin-offering+json";
/** The seed blob row id the genesis floor's plugins offering record stands under. */
export const FLOOR_OFFERING_BLOB_ID = "floor-plugin-offering";
/** The mime a census blob rides in a seed's blob rows. */
export const FLOOR_CENSUS_MIME = "application/vnd.lararium.floor-census+json";
/** The seed blob row id one slug's census stands under: `floor-<slug>.census` (a slug holds no dot, so it never meets a snapshot's `floor-<slug>`). */
export function floorCensusBlobId(slug: string): string { return `floor-${slug}.census`; }
/** The mime a snapshot rides in a seed's blob rows: a stage that meets one writes its envelopes beside it (`floorSnapshotEnvelopes`). */
export const FLOOR_SNAPSHOT_MIME = "application/vnd.lararium.floor-snapshot";
/** The mime a record index rides in a seed's blob rows. */
export const FLOOR_INDEX_MIME = "application/vnd.lararium.floor-index+json";
/** The seed blob row id one slug's record index stands under: `floor-<slug>.index`. */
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
 * A floor manifest keys ONE snapshot per house-canon bag (`houseCanonSlugs`), encoded with its slugs sorted; `lares` and
 * `lararium` always stand in it. Beside them: `engine`, the core's folded digest, and `plugins`, the CAS address (sha256 hex)
 * of ONE signed PluginOffering record carrying every non-core blob a mount loads (`floor-offering.ts`), so a release's bytes
 * travel with it. The floor names no grammar: the parser's bytes ride in the offering, and the formal grammar rides canon.
 */
export interface FloorManifest {
  readonly format: typeof FLOOR_MANIFEST_FORMAT;
  readonly engine: string;
  readonly plugins: string;
  readonly snapshots: Readonly<Record<string, string>>;
  /**
   * WHAT EACH SNAPSHOT HOLDS, named without opening it: by slug, its record count and the CID of its census blob, which carries
   * one digest per body (`FloorCensus`, `readFloorCensus`). A floor cut before the floor named its bodies carries none, and a
   * slug a cut kept from such a prior carries none either; a reader that finds no entry opens the snapshot.
   */
  readonly census?: Readonly<Record<string, FloorCensus>>;
  /**
   * EACH BAG'S RECORD INDEX, by slug: the CID of one index blob mapping every title to its envelope CID and its fields less
   * `text` (`FloorIndex`, `readFloorIndex`), so an island lists, filters and plans with no body opened (floor-design §18 G3).
   * Every cut names it; the island mount refuses a manifest that names none, and no snapshot stands in for it there.
   */
  readonly records?: Readonly<Record<string, string>>;
}

const MANIFEST_KEYS = ["format", "engine", "plugins", "snapshots"] as const;
const CENSUS_KEYS = ["bodies", "rows"] as const;
const SCALAR_KEYS = ["format", "engine", "plugins"] as const;
const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const HEX64 = /^[0-9a-f]{64}$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

/** What a manifest naming another format lacks: the floor's own format name, over one snapshot per house-canon bag. */
function formatLack(format: unknown): string {
  return `Floor manifest names the format ${JSON.stringify(format)}, not ${JSON.stringify(FLOOR_MANIFEST_FORMAT)}: it lacks the floor shape, one snapshot per house-canon bag under \`snapshots\``;
}

export class FloorManifestRefusal extends Error {
  readonly code: string;
  constructor(code: string, reason: string) {
    super(reason);
    this.name = "FloorManifestRefusal";
    this.code = code;
  }
}

export class FloorWriteRefusal extends Error {
  readonly code = "floor-write" as const;
  readonly title: string;
  constructor(title: string) {
    super(`The floor takes no write for "${title}"; the edit copies up into the wiki's own working layer.`);
    this.name = "FloorWriteRefusal";
    this.title = title;
  }
}

/** The manifest's slugs, sorted: the order its bytes encode and every reader walks. */
export function floorSlugs(m: FloorManifest): string[] {
  return Object.keys(m.snapshots).sort();
}

/** Encode only the fixed fields, in their fixed order, the snapshot slugs sorted. */
export function floorManifestBytes(m: FloorManifest): Uint8Array {
  for (const key of SCALAR_KEYS) {
    const value = m?.[key];
    if (typeof value !== "string" || value.length === 0 || CONTROL.test(value)) {
      throw new FloorManifestRefusal("floor-manifest-malformed", `Invalid floor manifest field: ${key}`);
    }
  }
  if (m.format !== FLOOR_MANIFEST_FORMAT) throw new FloorManifestRefusal("floor-manifest-format", formatLack(m.format));
  if (!HEX64.test(m.plugins)) throw new FloorManifestRefusal("floor-manifest-malformed", "Invalid floor manifest field: plugins names no offering record's CAS address (sha256 hex)");
  const snaps = m.snapshots;
  if (snaps === null || typeof snaps !== "object" || Array.isArray(snaps)) {
    throw new FloorManifestRefusal("floor-manifest-malformed", "Invalid floor manifest field: snapshots");
  }
  const snapshots: Record<string, string> = {};
  for (const slug of Object.keys(snaps).sort()) {
    const cid = (snaps as Record<string, unknown>)[slug];
    if (!SLUG.test(slug) || typeof cid !== "string" || cid.length === 0 || CONTROL.test(cid)) {
      throw new FloorManifestRefusal("floor-manifest-malformed", `Invalid floor manifest snapshot: ${slug}`);
    }
    snapshots[slug] = cid;
  }
  for (const slug of FLOOR_REQUIRED_SLUGS) {
    if (!Object.hasOwn(snapshots, slug)) throw new FloorManifestRefusal("floor-manifest-malformed", `Floor manifest names no ${slug} snapshot`);
  }
  const census = m.census === undefined ? undefined : censusOf(m.census, snapshots);
  const records = m.records === undefined ? undefined : recordsOf(m.records, snapshots);
  return encoder.encode(JSON.stringify({ format: m.format, engine: m.engine, plugins: m.plugins, snapshots, ...(census ? { census } : {}), ...(records ? { records } : {}) }));
}

/** The record indexes in their canonical order (slugs sorted), refusing a slug the snapshots never name or a CID that names no blob. */
function recordsOf(raw: unknown, snapshots: Readonly<Record<string, string>>): Record<string, string> {
  const bad = (why: string) => new FloorManifestRefusal("floor-manifest-malformed", `Invalid floor manifest records: ${why}`);
  if (!isPlainObject(raw) || carriesPrototypeKey(raw)) throw bad("records must hold a map with no __proto__ key");
  const out: Record<string, string> = {};
  for (const slug of Object.keys(raw).sort()) {
    if (!Object.hasOwn(snapshots, slug)) throw bad(`${slug} names no snapshot`);
    const cid = raw[slug];
    if (typeof cid !== "string" || !HEX64.test(cid)) throw bad(`${slug} names no index blob's CID (sha256 hex)`);
    out[slug] = cid;
  }
  return out;
}

/** The census in its canonical order (slugs sorted), refusing a slug the snapshots never name, a census CID that names no blob, or a count no record could hold. */
function censusOf(raw: unknown, snapshots: Readonly<Record<string, string>>): Record<string, FloorCensus> {
  const bad = (why: string) => new FloorManifestRefusal("floor-manifest-malformed", `Invalid floor manifest census: ${why}`);
  if (!isPlainObject(raw) || carriesPrototypeKey(raw)) throw bad("census must hold a map with no __proto__ key");
  const out: Record<string, FloorCensus> = {};
  for (const slug of Object.keys(raw).sort()) {
    if (!Object.hasOwn(snapshots, slug)) throw bad(`${slug} names no snapshot`);
    const entry = raw[slug];
    if (!isPlainObject(entry) || Object.keys(entry).length !== CENSUS_KEYS.length || CENSUS_KEYS.some((k) => !Object.hasOwn(entry, k))) {
      throw bad(`${slug} holds other fields than bodies and rows`);
    }
    if (typeof entry.bodies !== "string" || !HEX64.test(entry.bodies)) throw bad(`${slug} bodies names no census blob's CID (sha256 hex)`);
    if (!Number.isSafeInteger(entry.rows) || (entry.rows as number) < 0) throw bad(`${slug} counts ${String(entry.rows)} rows`);
    out[slug] = { bodies: entry.bodies, rows: entry.rows as number };
  }
  return out;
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
    // EVERY OTHER FORMAT REFUSES BY THE SHAPE IT LACKS: a floor names its format `lararium-floor` and keys one snapshot per
    // house-canon bag, and no reader folds a manifest named or keyed any other way.
    if (raw.format !== FLOOR_MANIFEST_FORMAT && typeof raw.format === "string") {
      return { refusal: "floor-manifest-format", reason: formatLack(raw.format) };
    }
    if (Object.hasOwn(raw, "grammar")) {
      throw new Error("Manifest names a grammar field: a floor carries none, and the parser's bytes ride in the plugins offering");
    }
    const fields = MANIFEST_KEYS.length + (Object.hasOwn(raw, "census") ? 1 : 0) + (Object.hasOwn(raw, "records") ? 1 : 0);
    if (Object.keys(raw).length !== fields || MANIFEST_KEYS.some((key) => !Object.hasOwn(raw, key))) {
      throw new Error("Manifest fields differ from the fixed format");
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

/** What a snapshot holds, named without opening it: its record count, and `bodies`, the CID of its census blob (one digest per body by title). */
export interface FloorCensus {
  readonly rows: number;
  readonly bodies: string;
}

/** A snapshot's census blob: its canonical bytes (`{"bodies":{title:digest…},"format":"lararium-floor-census"}`), their CID, and the count it names. */
export interface FloorCensusBlob { readonly cid: string; readonly bytes: Uint8Array; readonly rows: number }

export interface FloorSnapshot { readonly cid: string; readonly bytes: Uint8Array; readonly census?: FloorCensusBlob; readonly index?: FloorBlob }

/** One content-addressed member: bytes and the sha256 hex that names them. */
export interface FloorBlob { readonly cid: string; readonly bytes: Uint8Array }

/** What a cut hands back for one bag: the snapshot, its census and record index, and every record's envelope (titles sorted). */
export interface FloorSnapshotCut extends FloorSnapshot {
  readonly census: FloorCensusBlob;
  readonly index: FloorBlob;
  readonly envelopes: readonly FloorBlob[];
}

/** One index entry: the envelope's CID and the record's canonical fields less `text`. */
export interface FloorIndexEntry { readonly cid: string; readonly fields: Readonly<Record<string, unknown>> }
/** A bag's record index by title. */
export type FloorIndex = Readonly<Record<string, FloorIndexEntry>>;

/** The format a snapshot's plain bytes name in their own `format` field (`cutFloorSnapshot`). */
export const FLOOR_SNAPSHOT_FORMAT = "lararium-floor-snapshot" as const;
/** The format a census blob's bytes name in their own `format` field. */
export const FLOOR_CENSUS_FORMAT = "lararium-floor-census" as const;
const SNAPSHOT_KEYS = ["format", "rows"] as const;
const CENSUS_BLOB_KEYS = ["bodies", "format"] as const;
/** The format a record index's bytes name in their own `format` field. */
export const FLOOR_INDEX_FORMAT = "lararium-floor-index" as const;
const INDEX_BLOB_KEYS = ["format", "records"] as const;
const INDEX_ENTRY_KEYS = ["cid", "fields"] as const;
const OPEN_BRACE = 0x7b;

/**
 * CUT A SNAPSHOT AS WHAT ITS BODIES ARE: one canonical plain encoding, `{"format":"lararium-floor-snapshot","rows":{…}}`,
 * titles sorted and every row's fields sorted, and the CID names those bytes. No engine save stands in it, so two engine
 * versions or two field orders cut one CID (lar:///ha.ka.ba/memory/forge/island-hunt/research-floor-lazy-read/web, lean 2).
 */
export function cutFloorSnapshot(rows: Readonly<Record<string, LarTiddlerRecord>>): FloorSnapshotCut {
  const parts: string[] = [];
  const bodies: Record<string, string> = {};
  const records: Record<string, FloorIndexEntry> = {};
  const envelopes: FloorBlob[] = [];
  for (const title of Object.keys(rows).sort()) {
    const row = ownEntry(rows, title);
    if (!row || row.tiddler?.title !== title) {
      throw new FloorManifestRefusal("floor-snapshot-malformed", `Snapshot title differs from row: ${title}`);
    }
    const plain = floorPlainForm(row);
    const body = canonText(plain);
    const envelope = encoder.encode(body);
    const cid = sha256HexBytesSync(envelope);
    bodies[title] = cid;
    // THE INDEX CARRIES EVERY FIELD BUT THE BODY: titles, tags, types and plugin markers read with no envelope opened.
    const { text: _body, ...fields } = plain.tiddler as Record<string, unknown>;
    records[title] = { cid, fields };
    envelopes.push({ cid, bytes: envelope });
    parts.push(`${JSON.stringify(title)}:${body}`);
  }
  const bytes = encoder.encode(`{"format":${JSON.stringify(FLOOR_SNAPSHOT_FORMAT)},"rows":{${parts.join(",")}}}`);
  // THE CENSUS AND THE INDEX RIDE THEIR OWN BLOBS, in the same canonical encoding: the manifest names each by CID, never inline.
  const censusBytes = encoder.encode(canonText({ format: FLOOR_CENSUS_FORMAT, bodies }));
  const indexBytes = encoder.encode(canonText({ format: FLOOR_INDEX_FORMAT, records }));
  return {
    cid: sha256HexBytesSync(bytes), bytes,
    census: { cid: sha256HexBytesSync(censusBytes), bytes: censusBytes, rows: parts.length },
    index: { cid: sha256HexBytesSync(indexBytes), bytes: indexBytes },
    envelopes,
  };
}

/**
 * A record index's bytes to its entries by title, refusing bytes that fail their CID or any shape `cutFloorSnapshot` never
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
      if (!isPlainObject(entry) || Object.keys(entry).length !== INDEX_ENTRY_KEYS.length || INDEX_ENTRY_KEYS.some((k) => !Object.hasOwn(entry, k))) {
        throw new Error(`Index entry ${title} holds other fields than cid and fields`);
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

/** A whole floor cut: the manifest (its bytes and CID), each bag's cut by slug, and each bag's record count. */
export interface FloorCut {
  readonly manifest: FloorManifest;
  readonly manifestCid: string;
  readonly manifestBytes: Uint8Array;
  readonly snapshots: Readonly<Record<string, FloorSnapshotCut>>;
  readonly rows: Readonly<Record<string, number>>;
}

/**
 * THE ONE FLOOR ASSEMBLY (floor-design §18 G1): rows by slug to one manifest naming each bag's snapshot, census and record
 * index beside the code fields the caller supplies. The release bake, the develop carry and the house's checkout cut all
 * assemble here, so identical records cut identical envelopes and identical code fields over identical bags cut one manifest.
 * Pure: the caller rests the members (`floorCutMembers`).
 */
export function cutFloor(args: {
  readonly bags: Readonly<Record<string, Readonly<Record<string, LarTiddlerRecord>>>>;
  readonly engine: string;
  readonly plugins: string;
}): FloorCut {
  const slugs = Object.keys(args.bags).sort();
  const snapshots: Record<string, FloorSnapshotCut> = {};
  const rows: Record<string, number> = {};
  for (const slug of slugs) {
    if (!SLUG.test(slug)) throw new FloorManifestRefusal("floor-manifest-malformed", `Invalid floor manifest snapshot: ${slug}`);
    snapshots[slug] = cutFloorSnapshot(args.bags[slug]!);
    rows[slug] = snapshots[slug]!.census.rows;
  }
  const manifest: FloorManifest = {
    format: FLOOR_MANIFEST_FORMAT, engine: args.engine, plugins: args.plugins,
    snapshots: Object.fromEntries(slugs.map((slug) => [slug, snapshots[slug]!.cid])),
    census: Object.fromEntries(slugs.map((slug) => [slug, { bodies: snapshots[slug]!.census.cid, rows: snapshots[slug]!.census.rows }])),
    records: Object.fromEntries(slugs.map((slug) => [slug, snapshots[slug]!.index.cid])),
  };
  const manifestBytes = floorManifestBytes(manifest);
  return { manifest, manifestCid: sha256HexBytesSync(manifestBytes), manifestBytes, snapshots, rows };
}

/**
 * A cut's members: `mount`, what a mount reads whole (the manifest, then each slug's snapshot, census and index, slugs sorted),
 * and `envelopes`, every record's envelope (each CID once).
 */
export function floorCutMembers(cut: FloorCut): { readonly mount: readonly FloorBlob[]; readonly envelopes: readonly FloorBlob[] } {
  const mount: FloorBlob[] = [{ cid: cut.manifestCid, bytes: cut.manifestBytes }];
  const envelopes: FloorBlob[] = [];
  const seen = new Set<string>();
  for (const slug of Object.keys(cut.snapshots).sort()) {
    const snap = cut.snapshots[slug]!;
    mount.push({ cid: snap.cid, bytes: snap.bytes }, { cid: snap.census.cid, bytes: snap.census.bytes }, snap.index);
    for (const envelope of snap.envelopes) if (!seen.has(envelope.cid)) { seen.add(envelope.cid); envelopes.push(envelope); }
  }
  return { mount, envelopes };
}

/** A census blob's bytes to its body digests by title, refusing bytes that fail their CID or any shape `cutFloorSnapshot` never writes. */
export function readFloorCensus(bytes: Uint8Array, cid: string):
  | { readonly bodies: Readonly<Record<string, string>> }
  | { readonly refusal: "floor-census-cid-mismatch" | "floor-census-malformed"; readonly reason: string } {
  if (!HEX64.test(cid) || sha256HexBytesSync(bytes) !== cid) return { refusal: "floor-census-cid-mismatch", reason: "Census bytes differ from their CID" };
  try {
    const text = decoder.decode(bytes);
    const value: unknown = JSON.parse(text);
    if (carriesPrototypeKey(value)) throw new Error("prototype-key: a census carries a __proto__ key");
    if (!isPlainObject(value) || Object.keys(value).length !== CENSUS_BLOB_KEYS.length || CENSUS_BLOB_KEYS.some((k) => !Object.hasOwn(value, k))) {
      throw new Error("Census must hold its format and bodies alone");
    }
    if (value.format !== FLOOR_CENSUS_FORMAT) throw new Error(`Census names the format ${JSON.stringify(value.format)}, not ${FLOOR_CENSUS_FORMAT}`);
    if (canonText(value) !== text) throw new Error("Census bytes differ from canonical encoding");
    const bodies = value.bodies;
    if (!isPlainObject(bodies) || Object.entries(bodies).some(([title, d]) => title.length === 0 || typeof d !== "string" || !HEX64.test(d))) {
      throw new Error("Census bodies must map each title to a sha256 hex digest");
    }
    return { bodies: bodies as Record<string, string> };
  } catch (error) {
    return { refusal: "floor-census-malformed", reason: String(error) };
  }
}

/** A `__proto__` key anywhere in a parsed value. */
function carriesPrototypeKey(value: unknown, depth = 0): boolean {
  if (typeof value !== "object" || value === null || depth > 64) return false;
  if (Array.isArray(value)) return value.some((v) => carriesPrototypeKey(v, depth + 1));
  return Object.keys(value).some((k) => isPrototypeKey(k) || carriesPrototypeKey((value as Record<string, unknown>)[k], depth + 1));
}

/** Plain snapshot bytes to rows in the VM form, refusing any shape `cutFloorSnapshot` never writes. Throws; the caller names it. */
function openPlainSnapshot(bytes: Uint8Array): Record<string, LarTiddlerRecord> {
  const text = decoder.decode(bytes);
  const value: unknown = JSON.parse(text);
  if (carriesPrototypeKey(value)) throw new Error("prototype-key: a snapshot carries a __proto__ key");
  if (!isPlainObject(value) || Object.keys(value).length !== SNAPSHOT_KEYS.length || SNAPSHOT_KEYS.some((k) => !Object.hasOwn(value, k))) {
    throw new Error("Snapshot must hold its format and rows alone");
  }
  if (value.format !== FLOOR_SNAPSHOT_FORMAT) throw new Error(`Snapshot names the format ${JSON.stringify(value.format)}, not ${FLOOR_SNAPSHOT_FORMAT}`);
  if (canonText(value) !== text) throw new Error("Snapshot bytes differ from canonical encoding");
  const raw = value.rows;
  if (!isPlainObject(raw)) throw new Error("Snapshot rows must hold a map");
  const rows: Record<string, LarTiddlerRecord> = {};
  for (const [title, row] of Object.entries(raw)) {
    if (!isPlainObject(row) || !isPlainObject(row.tiddler) || Object.keys(row).some((key) => key !== "tiddler" && key !== "meta")) {
      throw new Error(`Malformed snapshot row: ${title}`);
    }
    if (row.tiddler.title !== title || (row.meta !== undefined && !isPlainObject(row.meta))) {
      throw new Error(`Snapshot title differs from row: ${title}`);
    }
    // THE VM FORM, as the read door hands it (`plainRecord`): an instant's TW5 string reads as a Date, a members field as TW5's list.
    const tiddler = Object.freeze(readFields({ ...row.tiddler }) as LarTiddlerRecord["tiddler"]);
    rows[title] = Object.freeze(row.meta !== undefined
      ? { tiddler, meta: Object.freeze(row.meta as NonNullable<LarTiddlerRecord["meta"]>) }
      : { tiddler });
  }
  return rows;
}

export function openFloorSnapshot(bytes: Uint8Array, cid: string):
  | { readonly rows: Readonly<Record<string, LarTiddlerRecord>> }
  | { readonly refusal: "floor-snapshot-cid-mismatch" | "floor-snapshot-malformed"; readonly reason: string } {
  try {
    if (!HEX64.test(cid) || sha256HexBytesSync(bytes) !== cid) {
      return { refusal: "floor-snapshot-cid-mismatch", reason: "Snapshot bytes differ from their CID" };
    }
    // THE PLAIN FORM opens with no engine load (`cutFloorSnapshot`); an engine save opens below.
    if (bytes[0] === OPEN_BRACE) return { rows: openPlainSnapshot(bytes) };
    // A SNAPSHOT AN ENGINE SAVED, cut before the floor named its bodies: a pinned floor or a carried release still names one by
    // its CID. Freed as the rows leave it: every island opens every snapshot at each mount, and the engine's memory never shrinks.
    return withLoaded(bytes, (loaded) => {
    const doc = loaded as Record<string, unknown>;
    // A prototype key refuses ahead of every by-key read (`prototype-key-shore.ts`; KEEP: a live hostile form).
    const poisoned = docPrototypeKeyFault(doc);
    if (poisoned) throw new Error(`prototype-key: ${poisoned}`);
    if (getAllChanges(doc).length !== 1 || Object.keys(doc).length !== 1 || !Object.hasOwn(doc, "tiddlers")) {
      throw new Error("Snapshot must hold one pinned change and its tiddlers map");
    }
    const raw = doc.tiddlers;
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Snapshot tiddlers must hold a map");
    const rows: Record<string, LarTiddlerRecord> = {};
    for (const [title, value] of Object.entries(raw)) {
      if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error(`Malformed snapshot row: ${title}`);
      const fields = value as Record<string, unknown>;
      if (!Object.hasOwn(fields, "tiddler") || Object.keys(fields).some((key) => key !== "tiddler" && key !== "meta")) {
        throw new Error(`Malformed snapshot row: ${title}`);
      }
      const row = plainRecord(value as StoredLarRecord);
      if (row.tiddler.title !== title || (fields.meta !== undefined &&
        (fields.meta === null || typeof fields.meta !== "object" || Array.isArray(fields.meta)))) {
        throw new Error(`Snapshot title differs from row: ${title}`);
      }
      rows[title] = row;
    }
    // The CID binds these bytes and the load proves one pinned change over one tiddlers map, so no
    // re-cut stands here: every island pays this open at each mount.
    return { rows };
    });
  } catch (error) {
    return { refusal: "floor-snapshot-malformed", reason: String(error) };
  }
}

/**
 * THE ROW A FLOOR CUTS FROM ONE LIVE CANON RECORD: its `tiddler` fields alone, the residency stamps (`bag`, `$origin-bag`) and
 * absent fields left out, and null for a tombstone. One form for the cut (`cutCanonFloor`) and every reader that weighs live
 * canon against a snapshot (`readFloorDrift`), so the two never disagree about what a moved row means.
 */
export function floorRowOf(title: string, record: LarTiddlerRecord | null | undefined): LarTiddlerRecord | null {
  if (!record || record.meta?.deleted === true) return null;
  const tiddler: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record.tiddler as Record<string, unknown>)) {
    if (k === "bag" || k === "$origin-bag" || v === undefined || v === null) continue;
    tiddler[k] = Array.isArray(v) ? [...v] : v;
  }
  return { tiddler: { ...tiddler, title } as LarTiddlerRecord["tiddler"] };
}

/**
 * CUT A FLOOR FROM LIVE CANON: a fresh snapshot for each slug whose rows the caller read off its canon document (a promotion's
 * writes among them), every other slug keeping the prior floor's snapshot, and the engine CIDs carried from the prior manifest.
 * A live row keeps its `tiddler` fields alone (meta, residency stamps and tombstones stay out), so one canon cuts one CID on
 * every vessel; the floor the release names is the floor a reader resolves. It writes nothing: the caller stages the blobs.
 */
export function cutCanonFloor(args: {
  readonly prior: FloorManifest;
  readonly canon: Readonly<Record<string, Readonly<Record<string, LarTiddlerRecord>>>>;
  /** Slugs the prior floor names that this cut leaves off (a bag whose declared tier rides no floor of this cut, `floorCarriesTier`). */
  readonly drop?: readonly string[];
  /** The engine digest this vessel's genesis names. A prior whose engine differs refuses `floor-engine-unoffered`: no cut offers an engine. */
  readonly genesisEngine?: string;
}): { readonly manifest: FloorManifest; readonly manifestCid: string; readonly manifestBytes: Uint8Array; readonly snapshots: Readonly<Record<string, FloorSnapshotCut>> } {
  if (args.genesisEngine !== undefined && args.prior.engine !== args.genesisEngine) {
    throw new FloorManifestRefusal("floor-engine-unoffered", `The prior floor names engine ${args.prior.engine}, not the ${args.genesisEngine} this genesis names; a canon cut carries the engine and never offers one`);
  }
  const snapshots: Record<string, FloorSnapshotCut> = {};
  const cids: Record<string, string> = { ...args.prior.snapshots };
  for (const slug of args.drop ?? []) delete cids[slug];
  for (const slug of Object.keys(args.canon).sort()) {
    if (!SLUG.test(slug)) throw new FloorManifestRefusal("floor-manifest-malformed", `Invalid floor manifest snapshot: ${slug}`);
    const rows: Record<string, LarTiddlerRecord> = {};
    for (const [title, record] of Object.entries(args.canon[slug]!)) {
      const row = floorRowOf(title, record);
      if (row) rows[title] = row;
    }
    snapshots[slug] = cutFloorSnapshot(rows);
    cids[slug] = snapshots[slug]!.cid;
  }
  // A slug whose snapshot MOVED names its own census; every other slug carries the prior's, where the prior named one, so a cut
  // over unmoved canon answers the prior's own manifest bytes (a replayed cut lands nothing new).
  const census: Record<string, FloorCensus> = {};
  const records: Record<string, string> = {};
  for (const slug of Object.keys(cids).sort()) {
    const moved = snapshots[slug] !== undefined && snapshots[slug]!.cid !== args.prior.snapshots[slug];
    const cut = moved ? snapshots[slug]! : undefined;
    const named = cut ? { bodies: cut.census.cid, rows: cut.census.rows } : (!moved && args.prior.census && hasOwnEntry(args.prior.census, slug) ? args.prior.census[slug] : undefined);
    if (named) census[slug] = named;
    const index = cut ? cut.index.cid : (!moved && args.prior.records && hasOwnEntry(args.prior.records, slug) ? args.prior.records[slug] : undefined);
    if (index) records[slug] = index;
  }
  const manifest: FloorManifest = {
    format: args.prior.format, engine: args.prior.engine, plugins: args.prior.plugins, snapshots: cids,
    ...(Object.keys(census).length > 0 ? { census } : {}),
    ...(Object.keys(records).length > 0 ? { records } : {}),
  };
  const manifestBytes = floorManifestBytes(manifest);
  return { manifest, manifestCid: sha256HexBytesSync(manifestBytes), manifestBytes, snapshots };
}

/**
 * A floor resolved through its record indexes: the manifest, each slug's verified index, and each slug's records, every one
 * opened from its own envelope and verified against the CID its index names. No snapshot drives this read.
 */
export interface ResolvedFloor {
  readonly manifest: FloorManifest;
  readonly indexes: Readonly<Record<string, FloorIndex>>;
  readonly rows: Readonly<Record<string, Readonly<Record<string, LarTiddlerRecord>>>>;
}

export type FloorResolveRefusal =
  | "floor-absent" | "floor-manifest-format" | "floor-manifest-malformed" | "floor-index-unnamed"
  | "floor-index-cid-mismatch" | "floor-index-malformed" | "floor-census-disagrees" | "floor-envelope-pending"
  | "floor-envelope-cid-mismatch" | "floor-envelope-malformed";

/**
 * RESOLVE A FLOOR BY ITS INDEXES (floor-design §18 G3): verify the manifest against its CID, then for each slug read the record
 * index the manifest names (a manifest that names none refuses `floor-index-unnamed`; no snapshot stands in), check it against
 * the census where one stands, and open every record's envelope by its CID. An envelope the shore holds no bytes for refuses
 * `floor-envelope-pending`, naming the CID and title, never absence; bytes that fail their CID, or a record whose fields
 * differ from its index entry, refuse by name. Never throws.
 */
export async function resolveFloor(manifestCid: string, resolveByCid: (cid: string) => Promise<Uint8Array | null>): Promise<
  | ResolvedFloor
  | { readonly refusal: FloorResolveRefusal; readonly reason: string }> {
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
    const rows: Record<string, Readonly<Record<string, LarTiddlerRecord>>> = {};
    for (const slug of floorSlugs(manifest)) {
      const indexCid = manifest.records && hasOwnEntry(manifest.records, slug) ? manifest.records[slug]! : null;
      if (indexCid === null) return { refusal: "floor-index-unnamed", reason: `The floor names no record index for ${slug}; a fresh cut names one per bag` };
      const indexBytes = await resolveByCid(indexCid);
      if (!indexBytes) return { refusal: "floor-absent", reason: `Floor index ${slug} absent: ${indexCid}` };
      const index = readFloorIndex(indexBytes, indexCid);
      if ("refusal" in index) return { refusal: index.refusal, reason: `${slug}: ${index.reason}` };
      const named = manifest.census && hasOwnEntry(manifest.census, slug) ? manifest.census[slug]! : null;
      if (named) {
        const censusBytes = await resolveByCid(named.bodies);
        if (!censusBytes) return { refusal: "floor-absent", reason: `Floor census ${slug} absent: ${named.bodies}` };
        const census = readFloorCensus(censusBytes, named.bodies);
        if ("refusal" in census) return { refusal: "floor-census-disagrees", reason: `${slug}: ${census.reason}` };
        const titles = Object.keys(index.index);
        if (titles.length !== Object.keys(census.bodies).length || titles.some((t) => census.bodies[t] !== index.index[t]!.cid)) {
          return { refusal: "floor-census-disagrees", reason: `${slug}: the census and the record index name different envelopes` };
        }
      }
      const opened: Record<string, LarTiddlerRecord> = {};
      for (const [title, entry] of Object.entries(index.index)) {
        const bytes = await resolveByCid(entry.cid);
        if (!bytes) return { refusal: "floor-envelope-pending", reason: `${slug}: envelope ${entry.cid} (${title}) rests in no CAS this shore reaches` };
        let record: LarTiddlerRecord;
        try { record = openFloorEnvelope(bytes, entry.cid); }
        catch (error) {
          const code = error instanceof FloorEnvelopeRefusal ? error.code : "floor-envelope-malformed";
          return { refusal: code, reason: `${slug}: ${title}: ${String(error)}` };
        }
        const { text: _body, ...fields } = floorPlainForm(record).tiddler as Record<string, unknown>;
        if (record.tiddler.title !== title || canonText(fields) !== canonText(entry.fields)) {
          return { refusal: "floor-envelope-malformed", reason: `${slug}: envelope ${entry.cid} holds other fields than its index entry for ${title}` };
        }
        opened[title] = record;
      }
      indexes[slug] = index.index;
      rows[slug] = Object.freeze(opened);
    }
    return { manifest, indexes, rows };
  } catch (error) {
    return { refusal: "floor-absent", reason: String(error) };
  }
}

/** Each record's envelope out of one plain snapshot's verified bytes (the snapshot holds each envelope's text verbatim): what a stage writes where islands read envelopes. */
export function floorSnapshotEnvelopes(bytes: Uint8Array, cid: string): readonly FloorBlob[] {
  const opened = openFloorSnapshot(bytes, cid);
  if ("refusal" in opened) throw new FloorManifestRefusal(opened.refusal, opened.reason);
  return cutFloorSnapshot(opened.rows).envelopes;
}

/**
 * The CIDs a floor names: the manifest's own, each snapshot's (slugs sorted), each census and index blob's (slugs sorted) and the plugins
 * offering record's; handed the offering that record holds, each blob it carries too (sorted by id, each CID once), and handed
 * the resolved indexes, each record's envelope. A caller
 * holding no offering bytes still names the record, and a reader that resolves it widens to the blobs.
 */
export function floorBlobCids(manifestCid: string, m: FloorManifest, offering?: Pick<PluginOffering, "blobs">, indexes?: Readonly<Record<string, FloorIndex>>): string[] {
  const censuses = m.census ? Object.keys(m.census).sort().map((slug) => m.census![slug]!.bodies) : [];
  const indexBlobs = m.records ? Object.keys(m.records).sort().map((slug) => m.records![slug]!) : [];
  const cids = [...new Set([manifestCid, ...floorSlugs(m).map((slug) => m.snapshots[slug]!), ...censuses, ...indexBlobs, m.plugins])];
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

/** Each bag's records in the manifest's slug order: the read-only layers the oracle floor stacks. */
export function floorRecordsInOrder(floor: ResolvedFloor): Readonly<Record<string, LarTiddlerRecord>>[] {
  return floorSlugs(floor.manifest).map((slug) => floor.rows[slug]!);
}

/**
 * THE BAGS ONE WIKI'S FLOOR LAYS, in the manifest's slug order: THE CANON FLOOR BY PLACE (`floorAdmits`, `wiki-recipe.ts`)
 * decides each system-canon bag (`lares` on every wiki, `lararium` on the herm/hearth wiki and its own quine wiki alone),
 * and every other house-canon bag rides as the floor carries it. THE FLOOR STANDS BENEATH EVERY LIVE DOCUMENT
 * (floor-design §1): a bag the stack also composes live keeps its floor records beneath, so the live document carries only what
 * someone changed and a read falls through it to the floor. Both vessels' islands lay their oracle read-face through this one call.
 */
export function floorRecordsFor(floor: ResolvedFloor, wikiSlug: string): Readonly<Record<string, LarTiddlerRecord>>[] {
  return floorSlugs(floor.manifest)
    .filter((slug) => !SYSTEM_CANON_SLUGS.includes(slug) || floorAdmits(wikiSlug, bagUri(slug)))
    .map((slug) => floor.rows[slug]!);
}

/**
 * A BAG'S OWN RECORDS OFF A RESOLVED FLOOR, by bag uri (`lar:///ha.ka.ba/bags/<slug>`): the rows of the one slug the manifest
 * names, or null where the floor carries none of it. The oracle's read face stacks every bag into one layer; a door
 * that reads ONE house canon bag from the floor (a face that holds no read on the live document) asks here.
 */
export function floorCanonReader(floor: ResolvedFloor): (bag: string) => Readonly<Record<string, LarTiddlerRecord>> | null {
  const prefix = bagUri("");
  return (bag) => {
    const slug = bag.startsWith(prefix) ? bag.slice(prefix.length) : "";
    return slug.length > 0 && hasOwnEntry(floor.rows, slug) ? floor.rows[slug]! : null;
  };
}

export function floorReadFace(opts: {
  readonly rows: readonly Readonly<Record<string, LarTiddlerRecord>>[];
  readonly base?: LarTiddlerStore;
}): LarTiddlerStore & { markSyncComplete(): void } {
  const rowFor = (title: string): LarTiddlerRecord | null => {
    for (const rows of opts.rows) if (hasOwnEntry(rows, title)) return ownEntry(rows, title) ?? null;
    return null;
  };
  const shadows = (title: string): boolean => opts.rows.some((rows) => hasOwnEntry(rows, title));
  const baseReader = opts.base as (LarTiddlerStore & { readNow?: (title: string) => { record: LarTiddlerRecord | null; heads?: readonly string[] } }) | undefined;
  const syncing = opts.base as (LarTiddlerStore & { markSyncComplete?: () => void }) | undefined;
  return {
    async get(title) { return shadows(title) ? rowFor(title) : (opts.base?.get(title) ?? null); },
    ...(typeof baseReader?.readNow === "function" ? {
      readNow(title: string) { return shadows(title) ? { record: rowFor(title) } : baseReader.readNow!(title); },
    } : {}),
    async listVisible() {
      const seen = new Set<string>();
      const visible: string[] = [];
      for (const rows of opts.rows) for (const [title, record] of Object.entries(rows)) {
        if (seen.has(title)) continue;
        seen.add(title);
        if (!record.meta?.deleted) visible.push(title);
      }
      for (const title of await opts.base?.listVisible() ?? []) {
        if (seen.has(title)) continue;
        seen.add(title);
        const record = await opts.base!.get(title);
        if (record && !record.meta?.deleted) visible.push(title);
      }
      return visible;
    },
    async put(record) { throw new FloorWriteRefusal(record.tiddler.title); },
    async tombstone(title) { throw new FloorWriteRefusal(title); },
    async remove(title) { throw new FloorWriteRefusal(title); },
    subscribe(fn: (change: LarTiddlerChange) => void) {
      return opts.base?.subscribe((change) => { if (!shadows(change.title)) fn(change); }) ?? (() => {});
    },
    markSyncComplete() { syncing?.markSyncComplete?.(); },
    async getHeads() { return null; },
  };
}
