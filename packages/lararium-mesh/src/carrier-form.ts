/**
 * carrier-form — THE ONE DEFINITION OF A RECORD'S CARRIER FORM, and the carrier identity hashed over it.
 *
 * A record's carrier identity (`carrierHash`, `crypto.ts`, tagged `sha256:<hex>`) names the bytes TW5 would write for the
 * record: the disk projector's Synced tree and the INGEST gate compare it for every carrier, and an
 * override's fork base (`override-base.ts`) names it for the canon record the copy forked from. Two computations of those
 * bytes agree today and part the day one changes, so the form has one author: this file. It stands synchronous, engine-free
 * and host-neutral (node and browser import it alike), and it ports the pure half of `$tw.Tiddler` and the filesystem
 * adaptor's type selection, the way the fork's `makeTw5FileInfo` (`@lararium/tw5`) reads them:
 *   - a `Tiddler` constructor skips an undefined or null field and parses the boot field modules (`field-form.ts`'s
 *     `moduleParse`, the one port of them); a field whose parse answers null stores null and stringifies empty;
 *   - `getFieldString` stringifies through `field-form.ts`'s `fieldString` (a date as UTC `YYYYMMDDHHMMSSmmm`, a list
 *     through `stringifyList`), anything else through `toString`;
 *   - the field block sorts the field names and writes one `name: value` line each, `text` out;
 *   - a field name holding `:` or `#`, or a non-text value holding a control character or edge whitespace, sends the record
 *     to the `.json` form (a one-element array of the field strings, four-space indent, `text` in);
 *   - a `text/vnd.tiddlywiki` or `text/vnd.tiddlywiki-multiple` record (or one holding `_canonical_uri`) rides the `.tid`
 *     form: the block, then a blank line and the text where the text holds any; every other type rides a content file with
 *     a `.meta` sidecar: the text as the body, the block as the sidecar.
 * `carrierFormOf` answers `{ body, meta? }`, the pair `carrierHash(body, meta)` folds (the meta, a blank line, the body).
 *
 * WHAT THE PORT LEAVES TO THE ENGINE, named: a `$:/config/FileSystemExtensions` filter that re-types a record (the
 * projector's file bytes ride the engine and honour it; this form reads the record's own type alone), and a field module a
 * plugin registers past the four boot ones. `packages/lararium-tw5/tests/carrier-form-agreement.test.ts` pins this form to
 * the engine's own bytes across a corpus of record shapes.
 */

import { carrierHash } from "./crypto.js";
import { fieldString, moduleParse } from "./field-form.js";

/** A record's tiddler fields, any shape a store holds. */
export type CarrierFields = { readonly [field: string]: unknown };

/** The fields as a `$tw.Tiddler` holds them, in the order it holds them: undefined and null skipped, the boot field modules parsed. */
function tiddlerFields(fields: CarrierFields): Array<[string, unknown]> {
  const out: Array<[string, unknown]> = [];
  for (const k of Object.keys(fields)) {
    const v = fields[k];
    if (v === undefined || v === null) continue;
    out.push([k, moduleParse(k, v)]);
  }
  return out;
}

/**
 * `Tiddler.getFieldStrings`, engine-free: every field a `$tw.Tiddler` would hold of the record, as the string it writes. A
 * door that reads a bag's store with no engine running names a record's fields (and hashes them) through it.
 */
export function fieldStringsOf(fields: CarrierFields): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of tiddlerFields(fields)) out[name] = fieldString(name, value);
  return out;
}

/**
 * The record's carrier form: the pair of strings `carrierHash(body, meta)` folds. A `.tid` record answers the block and
 * the text as its body alone; a content-file record answers the text as its body and the block as its `meta`; a record the
 * `.tid` and sidecar forms cannot carry safely answers the `.json` body.
 */
export function carrierFormOf(fields: CarrierFields): { readonly body: string; readonly meta?: string } {
  const stored = tiddlerFields(fields);
  const strings = stored.map(([k, v]) => [k, fieldString(k, v)] as const);
  const unsafe = strings.some(([k, s]) => (k !== "text" && (/[\x00-\x1F]/m.test(s) || s.trim() !== s)) || /:|#/m.test(k));
  if (unsafe) {
    const shown: Record<string, string> = {};
    for (const [k, s] of strings) shown[k] = s;
    return { body: JSON.stringify([shown], null, 4) };
  }
  const block = strings.filter(([k]) => k !== "text").sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, s]) => `${k}: ${s}`).join("\n");
  const type = fields["type"];
  const kind = (typeof type === "string" && type !== "" ? type : "text/vnd.tiddlywiki");
  const text = fields["text"];
  if (kind === "text/vnd.tiddlywiki" || kind === "text/vnd.tiddlywiki-multiple" || stored.some(([k]) => k === "_canonical_uri")) {
    return { body: text ? `${block}\n\n${String(text)}` : block };
  }
  return { body: text === undefined || text === null ? "" : String(text), meta: block };
}

/** One line of a `.meta`: the field it names and the value it gives, as TiddlyWiki reads them. Null for a line that names none. */
function fieldLineOf(line: string): readonly [string, string] | null {
  const at = line.indexOf(":");
  return at < 1 || line.startsWith("#") ? null : [line.slice(0, at).trim(), line.slice(at + 1).trim()];
}

/**
 * A PERSON'S `.meta` KEEPS ITS OWN LINES. The engine draws the block sorted; a file already standing says the same fields in the order
 * its person gave them. Each standing line whose value still holds stays byte for byte, a changed value takes its line's place, a
 * dropped field leaves, and a new one comes last. A file naming one field twice, or a line that reads as no field, answers the drawn block.
 */
export function metaInItsOwnOrder(standing: string, drawn: string): string {
  const block = drawn.split("\n").map((line) => [line, fieldLineOf(line)] as const);
  if (block.some(([, field]) => field === null)) return drawn;
  const owed = new Map(block.map(([line, field]) => [field![0], { line, value: field![1] }]));
  const end = standing.includes("\r\n") ? "\r\n" : "\n", kept: string[] = [], named = new Set<string>();
  const lines = standing.split(end), tail: string[] = [];
  while (lines.at(-1) === "") tail.push(lines.pop()!);
  for (const line of lines) {
    if (line === "" || line.startsWith("#")) { kept.push(line); continue; }
    const field = fieldLineOf(line);
    if (field === null || named.has(field[0])) return drawn;
    named.add(field[0]);
    const now = owed.get(field[0]);
    if (now === undefined) continue;
    kept.push(now.value === field[1] ? line : now.line);
    owed.delete(field[0]);
  }
  return [...kept, ...[...owed.values()].map(({ line }) => line), ...tail].join(end);
}

/** The carrier identity of a record: `carrierHash` over its carrier form (`sha256:<hex>`). */
export function carrierHashOf(fields: CarrierFields): string {
  const { body, meta } = carrierFormOf(fields);
  return carrierHash(body, meta);
}
