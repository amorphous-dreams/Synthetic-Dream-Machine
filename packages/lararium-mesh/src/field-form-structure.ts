/**
 * field-form-structure — THE STRUCTURE FORM: a tiddler whose `type` TW5 itself reads as data rests its `text` as Automerge
 * JSON, never as one string (landing 3c of research/tw5-field-forms-crdt-bindings; the amendment "TW5's own type marks choose
 * the form"). The mark lives where TW5 keeps it, the tiddler's `type`:
 *   - `application/json`                    text parses as JSON; an array rests as an Automerge list (each item compared
 *                                           whole), an object as a map (each key compared whole);
 *   - `application/x-tiddler-dictionary`    text parses as `key: value` lines (TW5's `parseFields`); it rests as a map of keys.
 * So two vessels that each add an item (`$:/HistoryList`, a face layout's trail) or set a different key both land, and no
 * draft surfaces: a trail merges as a trail.
 *
 * The writer still sends TW5's whole text; the store diffs it against the writer's base and edits the container in place
 * (`stored-record.ts` `writeField`). A text that does not parse as the type's data (or whose lines TW5's parser would lose:
 * a comment, a line with no colon, a doubled key) rests a register string, one step down the gradient: it never loses a byte.
 * The read door renders the container back to TW5's text in one canonical form (keys sorted, JSON compact), so a record read
 * and a record sent compare by one render.
 *
 * DAM: no clock, no state; imports `line-text` alone (the read door and the wiki's packed modules load it where no engine runs).
 * Meme: lar:///ha.ka.ba/lararium/mesh/field-form-structure
 */

import { holdsLines, textOfLines } from "./line-text.ts";

/** The type marks that choose the structure form, and the container each rests as. */
export const STRUCTURE_TYPES: Readonly<Record<string, "json" | "dictionary">> = Object.freeze({
  "application/json": "json",
  "application/x-tiddler-dictionary": "dictionary",
});

/** A stored string reads as its text whether Automerge wrapped it (an immutable scalar) or not. */
export function plainText(value: unknown): unknown {
  return typeof value === "object" && value !== null && typeof (value as { val?: unknown }).val === "string" ? (value as { val: string }).val : value;
}

/** The structure kind `fields.type` names, or undefined where the type marks no structure. */
export function structureKind(fields: { readonly [field: string]: unknown } | null | undefined): "json" | "dictionary" | undefined {
  if (fields == null || !Object.prototype.hasOwnProperty.call(fields, "type")) return undefined;
  // A plugin tiddler (TW5's own `plugin-type` mark) holds its text whole: its bytes are its identity, never a re-render.
  if (Object.prototype.hasOwnProperty.call(fields, "plugin-type")) return undefined;
  const type = plainText(fields["type"]);
  return typeof type === "string" && Object.prototype.hasOwnProperty.call(STRUCTURE_TYPES, type) ? STRUCTURE_TYPES[type] : undefined;
}

/** The structure a record's resting `text` reads as: a draft may stand half typed, so its text rests as lines whatever its type. */
function restKind(fields: { readonly [field: string]: unknown } | null | undefined): "json" | "dictionary" | undefined {
  return fields != null && Object.prototype.hasOwnProperty.call(fields, "draft.of") ? undefined : structureKind(fields);
}

/** A resting `text` as TW5 holds it: a container under a structure's type renders by that type, and any other list holds its lines. */
export function restedText(fields: { readonly [field: string]: unknown } | null | undefined, text: Record<string, unknown> | unknown[]): string {
  const kind = restKind(fields);
  return holdsLines(text) && (kind === undefined || parseStructure(kind, textOfLines(text)) === undefined) ? textOfLines(text) : renderStructure(kind, text);
}

/** Does a value rest as a container (a list or a map), never a scalar, a date or a wrapped string? */
export function isContainer(value: unknown): value is Record<string, unknown> | unknown[] {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.prototype.toString.call(value) === "[object Object]" && typeof (value as { val?: unknown }).val !== "string"
    : Array.isArray(value);
}

/** The key sorted JSON of a value: one spelling for one content (a doc hands its maps back key-sorted). */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v !== null && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v);
}

/** A `__proto__` key anywhere in a parsed value: it rewires a prototype, so the text rests a register string instead. */
function carriesPrototypeKey(value: unknown, depth = 0): boolean {
  if (typeof value !== "object" || value === null || depth > 64) return false;
  if (Array.isArray(value)) return value.some((v) => carriesPrototypeKey(v, depth + 1));
  return Object.keys(value).some((k) => k === "__proto__" || carriesPrototypeKey((value as Record<string, unknown>)[k], depth + 1));
}

/** One `name: value` line: the field it names and the value it gives, as TiddlyWiki reads them. Null for a line that names none. */
export function fieldLineOf(line: string): readonly [string, string] | null {
  const at = line.indexOf(":");
  return at < 1 || line.startsWith("#") ? null : [line.slice(0, at).trim(), line.slice(at + 1).trim()];
}

/** TW5's `parseFields` over `key: value` lines, accepted only where it loses nothing the render would not restore. */
function parseDictionary(text: string): Record<string, string> | undefined {
  const out: Record<string, string> = Object.create(null) as Record<string, string>;
  const lines = text.split(/\r?\n/);
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  if (lines.length === 0) return undefined;
  for (const line of lines) {
    const field = fieldLineOf(line);
    if (field === null) return undefined;
    const [key, value] = field;
    if (key === "" || key === "__proto__" || Object.prototype.hasOwnProperty.call(out, key)) return undefined;
    out[key] = value;
  }
  return { ...out };
}

/**
 * The container a tiddler's text rests as, or undefined where it rests a register string: JSON text parsing to an array or an
 * object, dictionary text whose every line TW5's parser keeps.
 */
export function parseStructure(kind: "json" | "dictionary", text: unknown): Record<string, unknown> | unknown[] | undefined {
  const raw = plainText(text);
  if (typeof raw !== "string") return undefined;
  if (kind === "dictionary") return parseDictionary(raw);
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return undefined; }
  return isContainer(parsed) && !carriesPrototypeKey(parsed) ? parsed : undefined;
}

/** A resting container as TW5's text: JSON compact with keys sorted; a dictionary as `key: value` lines, keys sorted. */
export function renderStructure(kind: "json" | "dictionary" | undefined, value: Record<string, unknown> | unknown[]): string {
  if (kind === "dictionary" && !Array.isArray(value)) {
    return Object.keys(value).sort().map((k) => `${k}: ${String(value[k])}`).join("\n");
  }
  return canonicalJson(value);
}

/**
 * A text field as the VM holds it, in one canonical render: a resting container renders back to TW5's text, and a text that
 * parses as the type's data re-renders (so a hand's spacing or key order compares unmoved); any other text stays as sent.
 */
export function structureText(fields: { readonly [field: string]: unknown } | null | undefined, text: unknown): unknown {
  const kind = restKind(fields);
  if (isContainer(text)) return restedText(fields, text);
  if (kind === undefined) return text;
  const parsed = parseStructure(kind, text);
  return parsed === undefined ? plainText(text) : renderStructure(kind, parsed);
}
