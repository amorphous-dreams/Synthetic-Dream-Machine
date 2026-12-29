/**
 * stored-record — the WRITE door: a record as a document rests it.
 *
 * The door holds the title law too: a record whose title carries a userinfo refuses here by name, so a
 * registry entry, a board entry and a store write share one refusal (`title-law.ts`).
 *
 * Every string becomes an Automerge immutable scalar, never a Text object of one operation per character: an engine pays for every
 * character a text's history ever held, at every opening. A `text` of several lines rests as a list of them, one scalar a line
 * (`line-text`), so a save keeps its edit and two hands on one line surface as parallel drafts. An instant
 * (`created`, `modified`) rests as an Automerge timestamp (`field-form.ts`). `stored-value.ts` reads this back; this module
 * holds the half that needs the scalar's class, so a reader that never writes loads no CRDT engine.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/stored-value
 */

import { ImmutableString, getConflicts, getObjectId } from "@automerge/automerge";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import { mutableLarRecord, type LarDoc } from "./base-doc.js";
import { landOn, type Landing } from "./land-on.js";
import { isPlainMap, isPrototypeKey, isWrappedString, ownEntry, plainValue, type StoredLarRecord, type WrappedLarRecord } from "./stored-value.js";
import { assertStorableTitle } from "./title-law.js";
import { formOf, isContainer, parseStructure, spliceItems, spliceMembers, structureKind, vmValue, type MemberList } from "./field-form.js";
import { canonicalJson } from "./field-form-structure.js";
import { editLines, holdsLines, restingText, textOfLines } from "./line-text.js";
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
    for (let i = 0, end = value.length; i < end; i++) out.push(storedValue(value[i]));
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
  if (form === "structure") return holdsLines(raw) && parseStructure(structureKind(fields)!, textOfLines(raw)) === undefined ? textOfLines(raw) : parseStructure(structureKind(fields)!, raw) ?? (isWrappedString(raw) ? raw.val : raw);
  if (form === "lines") return holdsLines(raw) ? textOfLines(raw) : raw;
  return form === "instant" || form === "members" ? vmValue(key, isWrappedString(raw) ? raw.val : raw) : raw;
}

/** The engine's concurrent values at one place; none for a record that rests in no document yet (an entry parked for a face). */
const opsAt = (holder: object, at: string | number): Record<string, unknown> | undefined => getObjectId(holder as never) ? getConflicts(holder as never, at as never) as Record<string, unknown> | undefined : undefined;

/** Every record a document's history holds at one title: more than one where two devices each made it apart. */
export const storedSidesAt = (tiddlers: LarDoc["tiddlers"], title: string): StoredLarRecord[] => Object.values(opsAt(tiddlers, title) ?? {}) as StoredLarRecord[];

/** Does a string under this form rest as its lines: every plain field, and a structure's text that parses as no data. */
const byLines = (form: string): boolean => form === "lines" || form === "structure";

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
    const value = vmField(fields, key, raw);
    out[key] = typeof value === "string" && byLines(formOf(fields, key)) ? restingText(value) : value;
  }
  return storedValue(out);
}

/**
 * THE ONE WRITE OF A MOVED FIELD into a record standing in a change (`target`, the record's field map), by the field's form
 * (`field-form.ts`): an instant and a register assign; a MEMBERS field edits its stored list in place (`spliceMembers`), so
 * a concurrent writer's members stand beside these. The splice diffs only against the list AS AT THE WRITER'S BASE, so it
 * runs only where the writer named a base (`based`; the doc store runs the change at that base). A write with no base on a
 * standing members field steps one down the gradient: it assigns the field whole, as a register, so the engine keeps any
 * concurrent value as a conflict op and the parallel-drafts reader surfaces it, never a silent delete of a member the
 * writer never saw. A TEXT, a draft's too, rests as its lines, and a save assigns the
 * lines that moved (`line-text`).
 */
export function writeField(target: Record<string, unknown>, fields: Record<string, unknown>, key: string, raw: unknown, based: boolean): void {
  const next = vmField(fields, key, raw);
  const stored = target[key];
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
  // A TEXT edits the lines that moved, whatever base its writer named: the words it never saw stand as concurrent ops on their own lines.
  if (byLines(form) && typeof next === "string") {
    if (Object.keys(opsAt(target, key) ?? {}).length < 2 && holdsLines(stored)) editLines(stored, next, storedValue, opsAt);
    else target[key] = storedValue(restingText(next));
    return;
  }
  target[key] = storedValue(Array.isArray(next) ? [...next] : next);
}

/**
 * Set `added` on the record STANDING at `title`, inside a change, and leave every other field to whoever holds it. Storing the whole record
 * again would conflict with a device writing the same title at the same moment, and the merge would show one of the two. Answers
 * false where no record stands.
 */
export function setFields(doc: LarDoc, title: string, added: Readonly<Record<string, unknown>>): boolean {
  const target = (ownEntry(doc.tiddlers, title) as unknown as { tiddler?: Record<string, unknown> } | undefined)?.tiddler;
  if (target === undefined) return false;
  const next = { ...(plainValue(target) as Record<string, unknown>), ...added };
  for (const [key, value] of Object.entries(added)) writeField(target, next, key, value, false);
  return true;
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
