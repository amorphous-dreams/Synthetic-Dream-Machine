/**
 * stored-record — the WRITE door: a record as a document rests it.
 *
 * The door holds the title law too: a record whose title carries a userinfo refuses here by name, so a
 * registry entry, a board entry and a store write share one refusal (`title-law.ts`).
 *
 * Every string becomes an Automerge immutable scalar, one operation per field, never a Text object of
 * one operation per character, save a record's body (`text`) once a write extends or edits it, which then rests as text so each write stores its moved span; an instant (`created`, `modified`) rests as an Automerge timestamp (`field-form.ts`). `stored-value.ts` states the law and holds the read door; this module
 * holds the half that needs the scalar's class, so a reader that never writes loads no CRDT engine.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/stored-value
 */

import { ImmutableString, getConflicts, updateText } from "@automerge/automerge";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import { mutableLarRecord, type LarDoc } from "./base-doc.js";
import { landOn, type Landing } from "./land-on.js";
import { isPlainMap, isPrototypeKey, isWrappedString, plainValue, type StoredLarRecord, type WrappedLarRecord } from "./stored-value.js";
import { assertStorableTitle } from "./title-law.js";
import { formOf, isContainer, parseStructure, spliceItems, spliceMembers, structureKind, vmValue, type MemberList } from "./field-form.js";
import { canonicalJson } from "./field-form-structure.js";
import { VerbRefusal } from "./verb-refusal.js";

/** The code a `__proto__` key refuses under, wherever it arrives: a field key here, a doc's bytes at the shore. */
export const PROTOTYPE_KEY_CODE = "prototype-key";

/** A value as a document rests it: every string becomes an immutable scalar; a Date rests as an Automerge timestamp. */
export function storedValue(value: unknown): unknown {
  if (typeof value === "string") return new ImmutableString(value);
  if (value instanceof Date) return value;
  if (isWrappedString(value)) return value;
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (let i = 0; i < value.length; i++) out.push(storedValue(value[i]));
    return out;
  }
  if (isPlainMap(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      // A `__proto__` own key (a `JSON.parse`d body carries one) refuses by name: it would re-seat `out`'s
      // prototype and throw a bare RangeError inside the engine's `change()` from 3.5.0. ONE KEY SET ON EVERY
      // PATH: the shore refuses the same one key from a peer, so every write the house makes syncs, and a
      // field a person names `constructor` or `prototype` stands. KEEP: a live hostile form.
      if (isPrototypeKey(key)) {
        throw new VerbRefusal(PROTOTYPE_KEY_CODE, `${PROTOTYPE_KEY_CODE}: a stored map never carries a \`${key}\` key — it rewires the prototype chain, never names a field`);
      }
      if (inner !== undefined) out[key] = storedValue(inner);
    }
    return out;
  }
  return value;
}

/**
 * A field in the form `$tw.Tiddler` holds it (`field-form.ts`), whatever form the hand sent; a wrapped scalar unwraps first.
 * A structure's text (`application/json`, a dictionary) reads as its container where the text parses as the type's data, and
 * stays the sent string where it does not (a register, one step down the gradient).
 */
function vmField(fields: Record<string, unknown>, key: string, raw: unknown): unknown {
  const form = formOf(fields, key);
  if (form === "structure") return parseStructure(structureKind(fields)!, raw) ?? (isWrappedString(raw) ? raw.val : raw);
  return form === "instant" || form === "members" ? vmValue(key, isWrappedString(raw) ? raw.val : raw) : raw;
}

/** One stored container edited in place to read `next`: a list by its items (each compared whole), a map by its keys. */
function editStructure(stored: unknown, next: Record<string, unknown> | unknown[]): void {
  if (Array.isArray(next)) {
    spliceItems(stored as unknown as MemberList, next, (item) => canonicalJson(item), plainValue, storedValue);
    return;
  }
  const map = stored as Record<string, unknown>;
  for (const key of Object.keys(map)) if (!Object.hasOwn(next, key)) delete map[key];
  for (const [key, item] of Object.entries(next)) {
    if (Object.hasOwn(map, key) && canonicalJson(plainValue(map[key])) === canonicalJson(item)) continue;
    map[key] = storedValue(item);
  }
}

/**
 * A record's fields as a document rests them: each field in the form `$tw.Tiddler` holds it (`field-form.ts`), so an instant
 * rests as a timestamp whether the hand sent TW5's string, a `Date` or (the ISO cut) an ISO string, and a members field
 * (`tags`, `list`) rests as an Automerge list from its first write, whether the hand sent TW5's list string or an array.
 */
export function storedFields(fields: Record<string, unknown>): unknown {
  const out: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(fields)) {
    if (isPrototypeKey(key)) return storedValue(fields);   // the one `__proto__` refusal below names it
    if (raw === undefined) continue;
    out[key] = vmField(fields, key, raw);
  }
  // A DRAFT'S TEXT RESTS AS CHARACTERS FROM ITS FIRST WRITE (merge-grain): two saves begun from that birth merge in the one draft.
  const body = formOf(fields, "text") === "characters" ? textBody(fields, "text", out["text"]) : undefined;
  const stored = storedValue(out) as Record<string, unknown>;
  if (body !== undefined && body.length <= EARNED_TEXT_LINE) stored["text"] = body;
  return stored;
}

/**
 * A record's BODY (island-hunt): the `text` of a register or a draft (characters). Undefined for every other field, and for
 * a structure's text (a container). A body rests as an immutable scalar, at a scalar's load cost, by default. A body a hand
 * EDITS IN PLACE (`earnsText`) below `EARNED_TEXT_LINE` earns Automerge text, and every later write lands as `updateText`'s
 * diff, so two writers' span edits both land. An APPEND-ONLY body (a stream, a ledger, a msg log, a map: each write extends
 * the last) rests as scalar writes: it pays its whole text once per version and holds no per-character history, since an
 * engine pays ~124 bytes of wasm at every load for every character a text body's history ever held, deleted ones too.
 */
function textBody(fields: Record<string, unknown>, key: string, raw: unknown): string | undefined {
  if (key !== "text") return undefined;
  const form = formOf(fields, key);
  if (form !== "register" && form !== "characters") return undefined;
  return typeof raw === "string" ? raw : isWrappedString(raw) ? raw.val : undefined;
}

/**
 * THE EARNED-TEXT LINE, in characters: a body longer than this rests as scalar writes whatever its writes do, so no body's
 * text history outgrows what one load can carry. Below it, an in-place edit earns text.
 */
export const EARNED_TEXT_LINE = 16_384;

/**
 * Whether `next` extends or edits `prior` rather than replacing it: the common head and tail it keeps cover at least half of
 * `prior`. An append, an insert or a span edit keeps most; a rewrite of the whole keeps little and stays a scalar, so a
 * concurrent rewrite still surfaces as a parallel draft.
 */
function keepsMost(prior: string, next: string): boolean {
  // An empty birth holds nothing to keep: its first body reads as a replacement and stays a scalar.
  if (prior === next || prior.length === 0) return false;
  const most = Math.min(prior.length, next.length);
  let head = 0;
  while (head < most && prior.charCodeAt(head) === next.charCodeAt(head)) head++;
  let tail = 0;
  while (tail < most - head && prior.charCodeAt(prior.length - 1 - tail) === next.charCodeAt(next.length - 1 - tail)) tail++;
  return 2 * (head + tail) >= prior.length;
}

/** Whether `next` only appends to `prior`: it keeps `prior` whole as its head and adds a tail. */
function appendsTo(prior: string, next: string): boolean {
  return next.length > prior.length && next.startsWith(prior);
}

/**
 * Whether this write lands as a text diff. A body already in text keeps taking diffs while it edits in place and stays below
 * the line (an append onto it included, so a concurrent span edit still lands beside it). A scalar body earns text only by an
 * in-place edit below the line: an append leaves it a scalar, so an append-only body never grows character history.
 */
function earnsText(prior: string, next: string, asText: boolean): boolean {
  if (next.length > EARNED_TEXT_LINE || prior.length > EARNED_TEXT_LINE || !keepsMost(prior, next)) return false;
  return asText || !appendsTo(prior, next);
}

/**
 * THE ONE WRITE OF A MOVED FIELD into a record standing in a change (`target`, the record's field map), by the field's form
 * (`field-form.ts`): an instant and a register assign; a MEMBERS field edits its stored list in place (`spliceMembers`), so
 * a concurrent writer's members stand beside these. The splice diffs only against the list AS AT THE WRITER'S BASE, so it
 * runs only where the writer named a base (`based`; the doc store runs the change at that base). A write with no base on a
 * standing members field steps one down the gradient: it assigns the field whole, as a register, so the engine keeps any
 * concurrent value as a conflict op and the parallel-drafts reader surfaces it, never a silent delete of a member the
 * writer never saw. THE BODY (`text`, a register's or a draft's) earns text by an in-place edit below `EARNED_TEXT_LINE`
 * (`earnsText`): a body already resting as text lands as `updateText`'s diff against the body the change reads (the writer's
 * base, or the doc's heads); a scalar body this write edits in place takes the text whole, once; an append onto a scalar, a
 * body past the line and a whole rewrite assign as a register.
 */
export function writeField(target: Record<string, unknown>, fields: Record<string, unknown>, key: string, raw: unknown, based: boolean): void {
  const next = vmField(fields, key, raw);
  const stored = target[key];
  const body = textBody(fields, key, next);
  // A BODY IN CONFLICT (concurrent values standing at the key) skips the diff: `updateText` edits the winning value alone and
  // leaves the loser standing, so the write assigns whole and settles every value it saw, as a register write always has.
  const bodySettles = body !== undefined && Object.keys((getConflicts(target as never, key as never) as object | undefined) ?? {}).length > 1;
  if (body !== undefined && !bodySettles) {
    // A text body takes the diff only where this write edits it; a whole rewrite assigns a scalar, so two concurrent
    // rewrites stand as parallel drafts and never interleave into one garbled body.
    if (typeof stored === "string" && earnsText(stored, body, true)) { updateText(target as never, [key], body); return; }
    if (isWrappedString(stored) && earnsText(stored.val, body, false)) { target[key] = body; return; }
  }
  const form = formOf(fields, key);
  // A KEY STILL IN CONFLICT (a losing container the fold left standing) assigns whole: the assignment supersedes every op the
  // writer saw at its base, so a member the writer removed never returns from the loser, and a container the writer never saw
  // stays a concurrent op for the fold to take in.
  const contested = based && (form === "members" || form === "structure") && Object.keys((getConflicts(target as never, key as never) as object | undefined) ?? {}).length > 1;
  if (based && !contested && form === "members" && Array.isArray(next) && Array.isArray(stored)) {
    spliceMembers(stored as unknown as MemberList, next.map(String), plainValue, storedValue);
    return;
  }
  // A STRUCTURE edits its stored container in place, key by key or item by item, on the same terms as members: only where the
  // writer named a base, and only where the stored value and the next one are the same kind of container.
  if (based && !contested && form === "structure" && isContainer(next) && isContainer(stored) && Array.isArray(next) === Array.isArray(stored)) {
    editStructure(stored, next);
    return;
  }
  target[key] = storedValue(Array.isArray(next) ? [...next] : next);
}

/** A record as a document rests it. Assign the result into a document's `tiddlers` map. */
export function storedRecord(record: LarTiddlerRecord | StoredLarRecord): WrappedLarRecord {
  const raw = record as { tiddler: Record<string, unknown>; meta?: Record<string, unknown> };
  // THE TITLE DOOR. Every record a document rests takes this shape, whichever hand writes it: a store, a
  // registry entry, a board. A session-form URI never stands as its title (`title-law.ts`).
  const title = raw.tiddler["title"];
  if (typeof title === "string") assertStorableTitle(title);
  else if (isWrappedString(title)) assertStorableTitle(String(title));
  return {
    tiddler: storedFields(raw.tiddler),
    ...(raw.meta !== undefined ? { meta: storedValue(raw.meta) } : {}),
  } as unknown as WrappedLarRecord;
}

/** `mutableLarRecord` as a document rests it: assign the result into a document's `tiddlers` map. */
export function storedLarRecord(
  title: string,
  fields: Record<string, string>,
  authority: string,
): WrappedLarRecord {
  return storedRecord(mutableLarRecord(title, fields, authority));
}

/** Records land by title in one change; each title in `drops` leaves in it. */
export async function landRecords(doc: Landing<LarDoc>, puts: Readonly<Record<string, unknown>>, drops: readonly string[] = []): Promise<void> {
  await landOn(doc, (draft) => { for (const [title, record] of Object.entries(puts)) draft.tiddlers[title] = record as never; for (const title of drops) delete draft.tiddlers[title]; });
}
