/**
 * disk-capture — the island's door for a file a hand moved: its words enter the wiki as a put before any render writes over them.
 *
 * A FILE LANDS AS A WHOLE TIDDLER (lar:///ha.ka.ba/memory/rulings/burn-back-to-the-minimal-model). The projector renders and never
 * ingests, so where it finds a file moved since it last wrote it or last saw it captured (`LarDiskProjectorOptions.capture`), it hands
 * the file here and writes nothing. This door:
 *
 *   1. READS THE FILE as the projector's judge read it (the body, base64 where its bytes fail the utf8 round trip, and the
 *      sidecar beside it) and proves it still holds the bytes the projector hashed: a file that changed between the hash
 *      and the read refuses this once, and its next change reads afresh. The bag's grant must reach its path (the one
 *      containment wall, `confineMirrorWrite`), and a DROPped bag takes nothing (INGEST's `bag-retired`).
 *   2. PARSES IT THROUGH THE INGEST GRADE: a memetic carrier through the one congruence (`carrierLanding`), a native carrier
 *      through TW5's own deserializer with its sidecar merged over (`nativeCarrierLanding`).
 *   3. POURS IT AS A WAVE OF ONE into the bag whose folder holds it (`carrierPour`). A file that names where it was drawn from lands there,
 *      and the document's CRDT merges whatever moved since; a draft stands only where that merge fails. A file that names no beginning
 *      replaces the page.
 *
 * WHAT THE HOUSE CANNOT TAKE STAYS AS THE HAND LEFT IT: bytes nobody can read as tiddlers, a body that rides a pointer, a title that names
 * another page, a body too large for a record, a file outside the grant. Each refuses with its reason, nothing writes over the file, and
 * the projector names the refusal once per state of the file.
 *
 * Meme: lar:///ha.ka.ba/lararium/api/disk-projection#/write-ward
 */

import { existsSync, readFileSync } from "node:fs";
import { extname } from "node:path";
import { serialLane } from "@lararium/mesh/nalu";
import { digestsEqual } from "@lararium/mesh/agile-digest";
import { carrierHash } from "@lararium/mesh/crypto";
import { isOversizedBody, mediaTypeFromExt, ridesAsPointer } from "@lararium/mesh/content-handle";
import { structureText } from "@lararium/mesh/field-form";
import type { CarrierPour } from "@lararium/tw5";
import { damagedAt, readsAsText, SPLIT_LETTERS, splitsLetters } from "./file-stands.js";
import { carrierCasFlagged, declaredType } from "./ingest-scan.js";
import type { MovedFile, CaptureOutcome } from "./disk-projector/entries.js";

type Fields = Readonly<Record<string, unknown>>;

export interface DiskCaptureDeps {
  /** What the wiki shows under a title. */
  readonly held: (title: string) => Fields | undefined;
  /** The tiddlers a memetic carrier's words say, through the ingest gate's own grade, or why the gate refuses them (`carrierLanding`), with the tiddlers beside it where they read well; `founds` where no base stands. */
  readonly land: (uri: string, text: string, founds: boolean) => { readonly records: readonly Fields[] } | { readonly why: string; readonly records?: readonly Fields[] };
  /** The one record a native carrier's bytes say (TW5's deserializer, the sidecar merged over), or why it lands nothing. */
  readonly landNative: (uri: string, ext: string, body: string, meta: string | undefined) => { readonly records: readonly Fields[] } | { readonly why: string; readonly records?: undefined };
  /** The pour of one file into one layer: its decision, merge and landing (`carrierPour`). */
  readonly pours: CarrierPour;
  /** The layer the standing copy of `title` rests in. */
  readonly restsIn?: (title: string) => string | null;
  /** Whether the vessel's grant lets `bagId`'s mirror carry the file at `path`. */
  readonly grants: (bagId: string, path: string) => boolean;
  /** Whether `bagId` was DROPped and takes no writes. */
  readonly retired?: (bagId: string) => boolean | Promise<boolean>;
  /** One line per capture: no silent act. */
  readonly notice?: (line: string) => void;
}

/** A carrier read off the disk. */
export interface DiskCarrier { readonly body: string; readonly meta?: string; readonly binary: boolean }

/** Read the carrier at `path` as the projector's judge reads it: the body, base64 where its bytes fail the utf8 round trip, and the sidecar beside it. */
export function readCarrierAt(path: string): DiskCarrier | null {
  try {
    const bytes = readFileSync(path);
    const text = bytes.toString("utf8");
    const binary = !readsAsText(bytes);
    const meta = existsSync(`${path}.meta`) ? readFileSync(`${path}.meta`, "utf8") : undefined;
    return { body: binary ? bytes.toString("base64") : text, ...(meta !== undefined ? { meta } : {}), binary };
  } catch { return null; }
}

/** THE BLOB LAW at the capture: a body that rides a pointer to its bytes lands through `lares ingest` alone. */
export function pointerBodyAt(path: string, carrier: DiskCarrier): boolean {
  return ridesAsPointer(declaredType(carrier.meta) ?? mediaTypeFromExt(extname(path), carrier.binary)) || carrierCasFlagged(carrier.body, carrier.meta);
}

/** Fields that ride a record's storage or the wiki's own bookkeeping, never the words two sides compare: no file writes `file-path`, so its silence says nothing. */
const BOOKKEEPING = new Set(["file-path", "revision", "created", "modified", "creator", "modifier"]);

function fieldValue(v: unknown): string {
  if (Array.isArray(v)) return v.map((x) => { const s = String(x); return /\s/.test(s) ? `[[${s}]]` : s; }).join(" ");
  return v === undefined || v === null ? "" : String(v);
}

/** A field's words as two sides compare them: a structure text (a JSON or dictionary type) in its one canonical render. */
function comparedValue(fields: Fields | undefined, k: string): string {
  const v = fields?.[k];
  return fieldValue(k === "text" ? structureText(fields, v) : v);
}

/** The fields two records disagree on, bookkeeping aside. */
export function movedFields(a: Fields | undefined, b: Fields | undefined): string[] {
  const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  return [...keys].filter((k) => !BOOKKEEPING.has(k) && k !== "title" && comparedValue(a, k) !== comparedValue(b, k)).sort();
}

/** The capture door over an island's wiki (`LarDiskProjectorOptions.capture`). */
export function diskCapture(deps: DiskCaptureDeps): (moved: MovedFile) => Promise<CaptureOutcome> {
  // One capture at a time: each reads the wiki its predecessor left.
  const lane = serialLane();
  return (moved) => lane(() => captureNow(deps, moved));
}

async function captureNow(deps: DiskCaptureDeps, moved: MovedFile): Promise<CaptureOutcome> {
  const { bagId, uri, path } = moved;
  const refused = (why: string): CaptureOutcome => ({ kind: "refused", why });
  if (!deps.grants(bagId, path)) return refused(`${bagId}'s grant does not reach ${path}`);
  if (await deps.retired?.(bagId)) return refused(`bag-retired: a DROP retired ${bagId}, and it takes no writes`);
  const carrier = readCarrierAt(path);
  if (carrier === null) return refused(`no file stands at ${path} any more`);
  if (!digestsEqual(carrierHash(carrier.body, carrier.meta), moved.disk)) return refused(`the file at ${path} changed between the projector's hash and this read; its next change reads afresh`);
  // A page stands, and its file took damage since: the page keeps its words, and the file its bytes.
  const hurt = damagedAt(path) ?? damagedAt(`${path}.meta`);
  if (hurt !== null) return refused(hurt);
  if (!carrier.binary && splitsLetters(`${carrier.body}${carrier.meta ?? ""}`)) return refused(SPLIT_LETTERS);
  const ext = extname(path);
  // A BODY TOO LARGE FOR A RECORD rests outside the CRDT (the skinny-handle wall): the file stays whole and nothing writes over it.
  if (isOversizedBody(Buffer.byteLength(carrier.body, carrier.binary ? "base64" : "utf8"))) return refused(`${uri} holds a body too large for a record; the file stays as the hand left it`);
  if (carrier.binary || pointerBodyAt(path, carrier)) return refused(`${uri} holds a body the house keeps by its bytes; \`lares ingest\` takes it in`);
  const landed = ext === ".mem" ? deps.land(uri, carrier.body, moved.base === null) : deps.landNative(uri, ext, carrier.body, carrier.meta);
  if ("why" in landed) {
    // A COPIED FILE whose words its own page already holds in this layer brings nothing: it takes that page's title at the next reading.
    const standsHere = (r: Fields): boolean => movedFields(r, deps.held(String(r["title"]))).length === 0 && (deps.restsIn?.(String(r["title"])) ?? bagId) === bagId;
    return landed.records?.length && landed.records.every(standsHere) ? { kind: "landed" } : refused(landed.why.replace(`${uri}: `, ""));
  }
  // THE FILE POURS AS ANY FILE DOES (`carrierPour`), first with no hand behind it: the pour names a render, a file the house already holds, and
  // a page the CRDT merges from the file's beginning. Where it finds no beginning, a person saved this file, so it replaces the page.
  const base = moved.behind === true ? null : moved.base;
  const file = { uri, text: carrier.body, ext, diskHash: moved.disk, ...(carrier.meta !== undefined ? { meta: carrier.meta } : {}) };
  let entry = await deps.pours(bagId, { ...file, syncedHash: base?.disk ?? null, ...(base?.heads?.length ? { syncedHeads: base.heads } : {}) }, false);
  if (entry["decision"] === "conflict") entry = await deps.pours(bagId, { ...file, syncedHash: null }, true);
  const words = Array.isArray(entry["warnings"]) ? entry["warnings"].map(String) : [], decision = String(entry["decision"]);
  // ONLY THE RENDERER WRITES A RENDER: where one stands, the house draws it over the file again; where none stands, the file waits for its renderer.
  if (decision === "derived" && entry["rung"] === "hand-edit") { deps.notice?.(`[capture] ${uri} (${path}) in ${bagId}: ${words.join("; ")}`); return { kind: "landed" }; }
  if (decision !== "ingest" && decision !== "noop") return refused(words.join("; ") || String(entry["reason"] ?? decision));
  if (decision === "ingest") deps.notice?.([`[capture] ${uri} (${path}) in ${bagId}: the page took the file's words`, ...words].join("; "));
  return { kind: "landed" };
}
