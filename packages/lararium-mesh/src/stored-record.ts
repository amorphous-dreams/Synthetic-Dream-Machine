/**
 * stored-record — the WRITE door: a record as a document rests it.
 *
 * The door holds the title law too: a record whose title carries a userinfo refuses here by name, so a
 * registry row, a board row and a store write share one refusal (`title-law.ts`).
 *
 * Every string becomes an Automerge immutable scalar, one operation per field, never a Text object of
 * one operation per character; an instant (`created`, `modified`) rests as an Automerge timestamp (`field-form.ts`). `stored-value.ts` states the law and holds the read door; this module
 * holds the half that needs the scalar's class, so a reader that never writes loads no CRDT engine.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/stored-value
 */

import { ImmutableString } from "@automerge/automerge";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import { mutableLarRecord } from "./base-doc.js";
import { isPlainMap, isPrototypeKey, isWrappedString, type StoredLarRecord, type WrappedLarRecord } from "./stored-value.js";
import { assertStorableTitle } from "./title-law.js";
import { formOf, vmValue } from "./field-form.js";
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
 * A record's fields as a document rests them: each field in the form `$tw.Tiddler` holds it (`field-form.ts`), so an instant
 * rests as a timestamp whether the hand sent TW5's string, a `Date` or (the ISO cut) an ISO string.
 */
export function storedFields(fields: Record<string, unknown>): unknown {
  const out: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(fields)) {
    if (isPrototypeKey(key)) return storedValue(fields);   // the one `__proto__` refusal below names it
    if (raw === undefined) continue;
    out[key] = formOf(fields, key) === "instant" ? vmValue(key, isWrappedString(raw) ? raw.val : raw) : raw;
  }
  return storedValue(out);
}

/** A record as a document rests it. Assign the result into a document's `tiddlers` map. */
export function storedRecord(record: LarTiddlerRecord | StoredLarRecord): WrappedLarRecord {
  const raw = record as { tiddler: Record<string, unknown>; meta?: Record<string, unknown> };
  // THE TITLE DOOR. Every record a document rests takes this shape, whichever hand writes it: a store, a
  // registry row, a board. A session-form URI never stands as its title (`title-law.ts`).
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
