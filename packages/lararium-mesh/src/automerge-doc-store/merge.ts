/**
 * automerge-doc-store/merge — how one record merges into the doc's copy, and how content compares (a shard of
 * `automerge-doc-store.ts`, split out as the store took the container fold).
 *
 * `contentEquals` / `sameValue` compare in the VM's form (`field-form.ts`, TW5's `isEqual`): an instant by its time, a members
 * field by its list, a structure's text (`application/json`, a dictionary) by its canonical render. `mergeRecord` writes
 * each moved field by its form (`stored-record.ts` `writeField`).
 *
 * DAM: no clock, no state; imports the field forms and the two doors alone.
 * Meme: lar:///ha.ka.ba/lararium/mesh/automerge-doc-store-merge
 */

import type { LarTiddlerRecord } from "../tiddler-store.js";
import { plainValue, hasOwnEntry, isPrototypeKey, type StoredLarRecord } from "../stored-value.js";
import { storedValue, writeField, PROTOTYPE_KEY_CODE } from "../stored-record.js";
import { compareValue } from "../field-form.js";
import { canonicalJson } from "../field-form-structure.js";
import { VerbRefusal } from "../verb-refusal.js";

export type MutableLarTiddlerRecord = {
  tiddler: Record<string, unknown> & { title: string };
  meta?: Record<string, unknown> & { deleted?: boolean };
};

/**
 * A value as content compares it, in the VM's form (`field-form.ts`, TW5's `isEqual`): an instant by its time whether it
 * arrives as TW5's string or a `Date`, a members field by its list, an immutable scalar as its string. `name` names the
 * record field (undefined for a `meta` key, compared as it stands).
 */
function _contentOf(name: string | undefined, value: unknown, fields?: Record<string, unknown>): unknown {
  const plain = plainValue(value);
  return name === undefined ? plain : compareValue(name, plain, fields);
}

function _contentValue(record: StoredLarRecord): unknown {
  const raw = record as { tiddler: Record<string, unknown>; meta?: { deleted?: unknown } };
  const fields = plainValue(raw.tiddler) as Record<string, unknown>;
  const tiddler = Object.fromEntries(Object.entries(raw.tiddler)
    .map(([key, value]) => [key, _contentOf(key, value, fields)]));
  return { tiddler, deleted: raw.meta?.deleted === true };
}

/**
 * Whether `rec` moves nothing in `cur`: its fields and liveness compare equal, and a floor base it names (`meta.floorBase`)
 * stands already. A base it leaves out compares as standing, since a merge keeps the meta a writer omits; a rebase that names a
 * new base alone lands (floor-design §18 G6).
 */
export function contentEquals(cur: StoredLarRecord, rec: LarTiddlerRecord): boolean {
  if (canonicalJson(_contentValue(cur)) !== canonicalJson(_contentValue(rec))) return false;
  if (!rec.meta || !hasOwnEntry(rec.meta, "floorBase")) return true;
  const stored = (cur as { meta?: Record<string, unknown> }).meta;
  return !!stored && hasOwnEntry(stored, "floorBase") && sameValue(undefined, stored["floorBase"], rec.meta.floorBase);
}

/** Same value in the doc's medium: the stored side unwraps first, a list or map compares by its JSON form. */
export function sameValue(name: string | undefined, stored: unknown, next: unknown, fields?: Record<string, unknown>): boolean {
  const current = _contentOf(name, stored, fields);
  const wanted = _contentOf(name, next, fields);
  if (current === wanted) return true;
  if (current === null || wanted === null || typeof current !== "object" || typeof wanted !== "object") return false;
  return canonicalJson(current) === canonicalJson(wanted);
}

/**
 * Merge a record into the doc's copy field by field. A field whose value did not move is left
 * unassigned: an assignment supersedes every concurrent op on that key, so re-sending the live value
 * would erase a concurrent value this writer never saw. Each moved field writes by its form
 * (`stored-record.ts` `writeField`, `field-form.ts`): every string rests as an immutable scalar, an
 * instant as a timestamp, and a MEMBERS field (`tags`, `list`) edits its list in place, member by
 * member, where the writer named a base (`based`), and assigns whole where it named none.
 */
export function mergeRecord(target: MutableLarTiddlerRecord, record: LarTiddlerRecord, based: boolean, lowers = true, split = false): void {
  const nextMeta = record.meta ?? {};
  // A `__proto__` KEY REFUSES BY NAME, before the merge touches the document: a parsed
  // record's own `__proto__` field or meta key would reach the change proxy, where automerge 3.5.0 throws a
  // bare RangeError (blind security read B2). KEEP: a live hostile form.
  for (const [where, map] of [["field", record.tiddler], ["meta key", nextMeta]] as const) {
    for (const key of Object.keys(map)) {
      if (isPrototypeKey(key)) {
        throw new VerbRefusal(PROTOTYPE_KEY_CODE, `${PROTOTYPE_KEY_CODE}: a record's ${where} \`${key}\` rewires the prototype chain, never names an entry — the write refuses`);
      }
    }
  }
  const t = target.tiddler;
  for (const key of Object.keys(t)) {
    if (!hasOwnEntry(record.tiddler, key)) delete t[key];
  }
  for (const [key, raw] of Object.entries(record.tiddler)) {
    if (hasOwnEntry(t, key) && sameValue(key, t[key], raw, record.tiddler)) continue;
    writeField(t, record.tiddler, key, raw, based);
  }

  // THE `meta` MAP STAYS ONCE MADE: a hand that raised the mark at an older version writes into this map, and a write that dropped an
  // emptied map would take that mark with it.
  // WHERE TWO HANDS EACH MADE ONE (`split`), a key taken off reaches the map that shows and leaves the mark standing in the other, so a
  // write that lowers it lays one map over both.
  if (lowers && split && nextMeta.deleted !== true) { const { deleted: _mark, ...kept } = JSON.parse(JSON.stringify(target.meta ?? {})) as Record<string, unknown>; target.meta = kept as NonNullable<typeof target.meta>; }
  const m = target.meta ?? ((target.meta = {}), target.meta);
  for (const [key, value] of Object.entries(nextMeta)) {
    if (key === "deleted" || value === undefined) continue;
    if (hasOwnEntry(m, key) && sameValue(undefined, m[key], value)) continue;
    m[key] = storedValue(value);
  }
  // THE MARK BELONGS TO THE HAND THAT RAISES OR LOWERS IT, never to an edit. A raise writes `true`. A write that read the raised mark
  // (or read no page at all) lowers it by taking the key off; a write made before the mark rose leaves it standing, its words beneath.
  if (nextMeta.deleted === true) { if (m.deleted !== true) m.deleted = true; }
  else if (lowers && m.deleted === true) delete m.deleted;
}
