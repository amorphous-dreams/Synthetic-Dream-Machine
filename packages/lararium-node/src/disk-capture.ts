/**
 * disk-capture — the island's door for a file a hand moved: its words enter the causal island before any render writes
 * over them, and the CRDT merges from there.
 *
 * THE OPERATOR'S RULINGS (2026-11-27, 2026-11-28): FIELDS MERGE, DRAFTS STAND APART. No wave waits for a hand; every field
 * syncs through the CRDT; a true conflict stands as a parallel "Draft of 'X'" tiddler beside its target. The projector
 * renders and never ingests, so where it finds a file moved since it last wrote it or last saw it captured
 * (`LarDiskProjectorOptions.capture`), it hands the file here and writes nothing. This door:
 *
 *   1. READS THE FILE as the projector's judge read it (the body, base64 where its bytes fail the utf8 round trip, and the
 *      sidecar beside it) and proves it still holds the bytes the projector hashed: a file that changed between the hash
 *      and the read refuses this once, and its next change reads afresh. The bag's grant must reach its path (the one
 *      containment wall, `confineMirrorWrite`), and a DROPped bag takes nothing (INGEST's `bag-retired`).
 *   2. PARSES IT THROUGH THE INGEST GRADE: a memetic carrier through the one congruence (`carrierLanding`), a native carrier
 *      through TW5's own deserializer with its sidecar merged over (`nativeCarrierLanding`).
 *      The compare reads each record as the house holds it, so a file equal to what the floor holds reads floor-equal and
 *      moves nothing.
 *   3. LANDS THE WORDS, for a saved file shows as every write of TiddlyWiki does. Each record lands at the heads the file was drawn
 *      from, which its base names, so Automerge merges it with whatever moved since. A record with no such place takes a plain write: a
 *      page set aside comes back, and other words it covers stand as `Draft of '<title>' by house at <hearth>`. ONE wiki act writes
 *      each record the file moved, the shape the wiki shore reads as a SAVE. A landing never deletes: a
 *      family record the file omits (a truncated save, a rename caught mid-flight) stands as a removal draft
 *      beside its record, and a deletion rides the vanished-file path alone.
 *   4. STANDS THE FILE'S WORDS AS PARALLEL DRAFTS where they cannot land: a save the cascade sends to another bag, and words the house
 *      turns down. Each record the file says differently takes
 *      `Draft of '<title>' by disk at <hearth>` in TW5's draft shape (`draft.of`, `draft.title` and the parallel-draft fields of
 *      `@lararium/mesh` parallel-drafts). The draft names the version its edit began from (`lar-conflict-base`): a hand still saving over that
 *      version edits its one draft, and an edit begun from another version stands as a draft of its own. Words the grade
 *      cannot parse, and a binary body, come inside the same way: the raw text as one draft of the carrier, no parse.
 *      The wiki shore routes a `draft.of` tiddler to the face's draft layer, which projects to disk as a layer of its own.
 *
 * Either way the house now holds the file's words, so the projector moves its base to the file's bytes and its next
 * reading renders whatever the records say. Only a body too large for a record (the skinny-handle wall) and a file
 * outside the grant refuse; the projector names such a refusal once per state of the file.
 *
 * Meme: lar:///ha.ka.ba/lararium/api/disk-projection#/write-ward
 */

import { existsSync, readFileSync } from "node:fs";
import { extname } from "node:path";
import { serialLane } from "@lararium/mesh/nalu";
import { digestsEqual } from "@lararium/mesh/agile-digest";
import { carrierHash } from "@lararium/mesh/crypto";
import { isOversizedBody, mediaTypeFromExt, ridesAsPointer } from "@lararium/mesh/content-handle";
import { handAt, parallelDraftTitle } from "@lararium/mesh/parallel-drafts";
import { structureText } from "@lararium/mesh/field-form";
import { renderedFromOf, renderedRungOf, renderedRungWarning } from "@lararium/mesh/rendered-derives";
import { carrierCasFlagged, declaredType } from "./ingest-scan.js";
import type { MovedFile, CaptureOutcome } from "./disk-projector/entries.js";

type Fields = Readonly<Record<string, unknown>>;

/** The island's wiki, as the capture writes it: TW5's own reads and writes, and its `change` dispatch. */
export interface CaptureWiki {
  get(title: string): Fields | undefined;
  titles(): string[];
  /** Run `write` (the adds and deletes) and settle once the wiki dispatched the change it caused, so the wiki shore reads the writes as one act. */
  act(write: (put: (fields: Fields) => void, del: (title: string) => void) => number): Promise<void>;
}

export interface DiskCaptureDeps {
  readonly wiki: CaptureWiki;
  /** The tiddlers a memetic carrier's words say, through the ingest gate's own grade, or why the gate refuses them (`carrierLanding`), with the tiddlers beside it where they read well; `founds` where no base stands. */
  readonly land: (uri: string, text: string, founds: boolean) => { readonly records: readonly Fields[] } | { readonly why: string; readonly records?: readonly Fields[] };
  /** The one record a native carrier's bytes say (TW5's deserializer, the sidecar merged over), or why it lands nothing. */
  readonly landNative: (uri: string, ext: string, body: string, meta: string | undefined) => { readonly records: readonly Fields[] } | { readonly why: string; readonly records?: undefined };
  /** The record of `title` in `bagId` as it stood at `heads`: what the file was drawn from. Null where it stood nowhere; undefined where no layer answers for those heads. */
  readonly drawnAt?: (bagId: string, title: string, heads: readonly string[]) => Fields | null | undefined;
  /** Name the heads the next write of `title` builds on (`IslandAdaptor.landAt`). */
  readonly landAt?: (title: string, bagId: string, heads: readonly string[]) => void;
  /** Where a save of `title` would land (the cascade's save bag, asked as a probe), or null where no layer takes it. */
  readonly saveBag: (title: string) => string | null;
  /** The layer the standing copy of `title` rests in: a copy in another layer stays beneath the file's, covered by nothing. */
  readonly restsIn?: (title: string) => string | null;
  /** Whether the vessel's grant lets `bagId`'s mirror carry the file at `path`. */
  readonly grants: (bagId: string, path: string) => boolean;
  /** Whether `bagId` was DROPped and takes no writes. */
  readonly retired?: (bagId: string) => boolean | Promise<boolean>;
  /** This hearth's short name (`hearthName`), which every draft of the disk's words carries. */
  readonly hearth?: string;
  /** One line per capture: no silent act. */
  readonly notice?: (line: string) => void;
}

/** The draft this door stands beside a title: its writer names the disk, or the house whose words a file covered, and its hearth, and `n` numbers an edit begun from another version. */
export const captureDraftTitle = (title: string, hearth: string | undefined, n = 1, hand = "disk"): string => parallelDraftTitle(title, `${handAt(hand, hearth)}${n === 1 ? "" : ` (${n})`}`);

/** A carrier read off the disk. */
export interface DiskCarrier { readonly body: string; readonly meta?: string; readonly binary: boolean }

/** Read the carrier at `path` as the projector's judge reads it: the body, base64 where its bytes fail the utf8 round trip, and the sidecar beside it. */
export function readCarrierAt(path: string): DiskCarrier | null {
  try {
    const bytes = readFileSync(path);
    const text = bytes.toString("utf8");
    const binary = !Buffer.from(text, "utf8").equals(bytes);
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
  // THE VERSION THIS EDIT BEGAN FROM: the last agreed state, or the file's own bytes where none stands.
  const from = moved.base?.disk ?? `disk:${moved.disk}`;
  if (!deps.grants(bagId, path)) return refused(`${bagId}'s grant does not reach ${path}`);
  if (await deps.retired?.(bagId)) return refused(`bag-retired: a DROP retired ${bagId}, and it takes no writes`);
  const carrier = readCarrierAt(path);
  if (carrier === null) return refused(`no file stands at ${path} any more`);
  if (!digestsEqual(carrierHash(carrier.body, carrier.meta), moved.disk)) return refused(`the file at ${path} changed between the projector's hash and this read; its next change reads afresh`);
  const ext = extname(path);
  // A BODY TOO LARGE FOR A RECORD rests outside the CRDT (the skinny-handle wall): the file stays whole and nothing writes over it.
  if (isOversizedBody(Buffer.byteLength(carrier.body, carrier.binary ? "base64" : "utf8"))) return refused(`${uri} holds a body too large for a record; the file stays as the hand left it`);
  // A BINARY OR POINTER BODY, and words the grade cannot parse, come inside raw: one draft of the carrier holds the text.
  const raw = carrier.binary || pointerBodyAt(path, carrier);
  const landed = raw ? null : ext === ".mem" ? deps.land(uri, carrier.body, moved.base === null) : deps.landNative(uri, ext, carrier.body, carrier.meta);
  const heldOf = (title: string): Fields | undefined => deps.wiki.get(title);
  // WORDS THE HOUSE READS AND STILL TURNS DOWN (their title names another page) stand as drafts of this page's tiddlers, each saying why: a
  // hand takes them like any other draft. Raw text stands only for a file nobody can read as tiddlers.
  if (landed !== null && "why" in landed && landed.records !== undefined) {
    const why = landed.why.replace(`${uri}: `, "");
    const drafts = await standDrafts(deps, from, heldOf, landed.records, [], "", why);
    if (drafts.length === 0) return refused(why);
    deps.notice?.(`[capture] ${uri} (${path}) in ${bagId}: ${why}; its words stand as ${drafts.join(", ")}`);
    return { kind: "drafted", drafts };
  }
  if (landed === null || "why" in landed) {
    const fields: Record<string, unknown> = { title: uri, text: carrier.body, "lar-conflict-why": landed === null ? "the file holds bytes the house reads no words in" : landed.why.replace(`${uri}: `, ""), type: carrier.binary || ext === ".mem" ? mediaTypeFromExt(ext, carrier.binary) : declaredType(carrier.meta) ?? mediaTypeFromExt(ext, false) };
    const drafts = await standDrafts(deps, from, heldOf, [fields], [], "*");
    deps.notice?.(`[capture] ${uri} (${path}) in ${bagId}: ${landed === null ? "a binary body" : `words the ingest grade refuses (${landed.why})`} stand raw as ${drafts.join(", ")}`);
    return { kind: "drafted", drafts };
  }
  const records = landed.records.filter((r): r is Fields & { title: string } => typeof r["title"] === "string");
  // ONLY THE RENDERER WRITES A RENDER (`rendered-derives`): the file's words land nowhere, as at the pour. Where a render stands, the
  // house draws it over the file again; where none stands, the file waits for its renderer.
  const render = records.find((r) => renderedFromOf(heldOf(r.title)) !== null || renderedFromOf(r) !== null);
  if (render !== undefined) {
    const standing = renderedFromOf(heldOf(render.title)), source = standing ?? renderedFromOf(render)!;
    const word = renderedRungWarning(renderedRungOf(standing !== null, heldOf(source) !== undefined), render.title, source);
    if (standing === null) return refused(word ?? `"${render.title}" waits for its renderer`);
    deps.notice?.(`[capture] ${uri} (${path}) in ${bagId}: ${word}`);
    return { kind: "landed" };
  }
  const said = new Set(records.map((r) => r.title));
  // A file whose every record equals what the house holds reads floor-equal: no field moved, no draft stands, nothing writes
  // (kīnā capture-unlinks-floor-twins).
  // A FAMILY RECORD THE FILE OMITS never deletes through a capture: it stands as a removal draft beside its record.
  const omitted = deps.wiki.titles().filter((title) => (title === uri || title.startsWith(`${uri}#`)) && !said.has(title) && !title.startsWith("Draft of "));

  // A SAVED FILE SHOWS, as every write of TiddlyWiki does: its words land in the records with no draft to take. The file says where its
  // edit began, the heads its render was drawn from: what the hand moved reads against each record as it stood there, and lands there, so
  // AUTOMERGE MERGES it with whatever moved since. A record that names no such place takes the words as a plain write, which brings back a
  // page set aside; where that covers other words nobody can call older, those words stand beside as a draft.
  const heads = moved.behind !== true && deps.landAt && deps.drawnAt ? moved.base?.heads : undefined;
  const drawn = new Map(records.map((r) => [r.title, heads === undefined ? undefined : deps.drawnAt!(bagId, r.title, heads)]));
  const recordsUnmoved = moved.behind !== true && moved.records !== null && moved.base !== null && digestsEqual(moved.records, moved.base.disk);
  const began = (title: string): Fields | undefined => { const at = drawn.get(title); return at === undefined ? heldOf(title) : at ?? undefined; };
  const writes = records.filter((r) => movedFields(r, began(r.title)).length > 0);
  if (writes.every((w) => deps.saveBag(w.title) === bagId)) {
    const covered = recordsUnmoved ? [] : writes.filter((w) => drawn.get(w.title) === undefined).flatMap((w) => { const held = heldOf(w.title); return held === undefined || (deps.restsIn?.(w.title) ?? bagId) !== bagId ? [] : [{ ...held, title: w.title }]; });
    // The covered words stand first: a house that stops between the two keeps both.
    const drafts = await standDrafts(deps, `disk:${moved.disk}`, (title) => writes.find((w) => w.title === title), covered, [], "", undefined, "house");
    if (writes.length > 0) {
      await deps.wiki.act((put) => {
        for (const w of writes) {
          const now = began(w.title) ?? {}, next: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(now)) if (BOOKKEEPING.has(k) || k in w) next[k] = v;
          Object.assign(next, w);
          if (drawn.get(w.title) !== undefined) deps.landAt!(w.title, bagId, heads!);
          put(next);
        }
        return writes.length;
      });
    }
    const left = await standDrafts(deps, from, heldOf, [], omitted, "");
    if (writes.length > 0 || left.length > 0) deps.notice?.(`[capture] ${uri} (${path}) in ${bagId}: ${writes.length} record(s) took the file's words${drafts.length > 0 ? `; the words they cover stand as ${drafts.join(", ")}` : ""}${left.length > 0 ? `; ${left.length} record(s) the file omits stand as removal drafts` : ""}`);
    return drafts.length + left.length > 0 ? { kind: "drafted", drafts: [...drafts, ...left] } : { kind: "landed" };
  }

  // A SAVE THAT WOULD LAND IN ANOTHER BAG stands the file's words as parallel drafts, and the records stay as the CRDT holds them.
  const drafts = await standDrafts(deps, from, heldOf, records, omitted, "");
  if (drafts.length === 0) return { kind: "landed" };
  deps.notice?.(`[capture] ${uri} (${path}) in ${bagId}: the file's words stand as ${drafts.length} parallel draft(s) beside the records: ${drafts.join(", ")}`);
  return { kind: "drafted", drafts };
}

/**
 * Stand the disk's drafts in one wiki act: a draft of each record whose words differ from the record's (`fields: "*"` marks a
 * raw draft whose every field differs by kind), and a removal draft for each record the file omits. ONE VERSION, ONE DRAFT: a later
 * save over the version `from` names edits the draft that began there, and its earlier words stand in the document's history.
 * Nothing here weighs two texts against each other. Answers every draft title standing for these.
 */
async function standDrafts(deps: DiskCaptureDeps, from: string, heldOf: (title: string) => Fields | undefined, records: readonly Fields[], omitted: readonly string[], whole: "" | "*", why?: string, hand = "disk"): Promise<string[]> {
  const drafts: string[] = [];
  const writes: Array<Record<string, unknown>> = [];
  const stand = (title: string, draft: Record<string, unknown>): void => {
    const words = { ...draft, "draft.of": title, "draft.title": title, "lar-conflict-actor": handAt(hand, deps.hearth), "lar-conflict-base": from, ...(deps.hearth ? { "lar-conflict-hearth": deps.hearth } : {}), "lar-conflict-live": "" };
    const first = captureDraftTitle(title, deps.hearth, 1, hand);
    const standing = deps.wiki.titles().filter((t) => t === first || t.startsWith(`${first} (`));
    let at = standing.find((t) => deps.wiki.get(t)?.["lar-conflict-base"] === from);
    for (let n = 1; at === undefined; n++) if (!standing.includes(captureDraftTitle(title, deps.hearth, n, hand))) at = captureDraftTitle(title, deps.hearth, n, hand);
    drafts.push(at);
    if (movedFields(deps.wiki.get(at), words).length > 0) writes.push({ ...words, title: at });
  };
  for (const r of records) {
    const title = String(r["title"]);
    const moves = whole === "*" ? ["*"] : movedFields(r, heldOf(title));
    if (moves.length === 0) continue;
    const draft: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(r)) if (!BOOKKEEPING.has(k)) draft[k] = v;
    stand(title, { ...draft, "lar-conflict-fields": moves.join(" "), ...(why === undefined ? {} : { "lar-conflict-why": why }) });
  }
  for (const title of omitted) stand(title, { text: "", "lar-conflict-fields": "*", "lar-conflict-removed": "*" });
  if (writes.length > 0) await deps.wiki.act((put) => { for (const d of writes) put(d); return writes.length; });
  return drafts;
}

/** The TW5 wiki surface the capture reads and writes. */
export interface Tw5WikiLike {
  readonly Tiddler: new (...fields: Array<Record<string, unknown>>) => unknown;
  readonly wiki: {
    getTiddler(title: string): { readonly fields: Record<string, unknown> } | undefined;
    allTitles(): string[];
    addTiddler(tiddler: unknown): void;
    deleteTiddler(title: string): void;
    addEventListener(type: string, listener: (changes: Record<string, unknown>) => void): void;
    removeEventListener(type: string, listener: (changes: Record<string, unknown>) => void): void;
  };
}

/**
 * THE CAPTURE'S WIKI OVER A BOOTED TW5: each act's writes land in one turn, and the act settles on the wiki's own `change`
 * dispatch (armed before the writes), so the wiki shore reads them as one act and no span of time stands in for it.
 */
export function captureWikiOf($tw: Tw5WikiLike): CaptureWiki {
  return {
    get: (title) => $tw.wiki.getTiddler(title)?.fields,
    titles: () => $tw.wiki.allTitles(),
    act: async (write) => {
      let seen!: () => void;
      const dispatched = new Promise<void>((resolve) => { seen = resolve; });
      const listener = (): void => { seen(); };
      $tw.wiki.addEventListener("change", listener);
      try {
        const n = write((fields) => { $tw.wiki.addTiddler(new $tw.Tiddler(fields as Record<string, unknown>)); }, (title) => { $tw.wiki.deleteTiddler(title); });
        if (n > 0) await dispatched;
      } finally {
        $tw.wiki.removeEventListener("change", listener);
      }
    },
  };
}
