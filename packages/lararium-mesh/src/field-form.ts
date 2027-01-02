/**
 * field-form — THE FORM EACH TIDDLER FIELD RESTS IN, read off TiddlyWiki's own field modules (pono
 * lar:///ha.ka.ba/lares/api/pono/merge-grain).
 *
 * ONE PATTERN, "rest in the VM's form": every field rests in the CRDT as the value `$tw.Tiddler` holds in memory, typed by
 * TW5's own field module, and every road converts to that form at one door and away from it at one door. TW5 5.4.1
 * registers five `tiddlerfield` modules (`boot/boot.js`), and their `parse` names four forms:
 *   - INSTANT     `created`, `modified`: `parseDate` holds a `Date`;
 *   - MEMBERS     `tags`, `list`: `parseStringArray` holds a `string[]`;
 *   - STRUCTURE   the `text` of a tiddler whose `type` TW5 reads as data (`application/json`, a dictionary): a list or a
 *                 map (`field-form-structure.ts`);
 *   - REGISTER    every other field (`color`'s module parses nothing): a string, last writer wins at the field.
 * The form reads off a DECLARATION (a field module's `parse`, probed by what it answers), never off a value's shape, so a
 * plugin that registers a list-parsing field module brings its field into members by TW5's own affordance
 * (`formsOfModules`). Where no engine runs, `BOOT_FIELD_FORMS` stands in for the live registry, and the agreement test
 * (`lararium-tw5/tests/field-form-agreement.test.ts`) pins it to a booted `$tw.Tiddler.fieldModules`.
 *
 * This module also holds the engine-free port of the boot field modules' parse and stringify (`parseDate`,
 * `stringifyDate`, `parseTitleList`, `stringifyList`), which `carrier-form.ts` reads for the carrier bytes. It imports
 * only its engine-free sibling `field-form-structure.ts`: the read door, the wiki's packed modules and every node door load it where no engine runs.
 */

import { holdsLines, textOfLines } from "./line-text.ts";
import { TW5_FILE_TYPES } from "./file-types.ts";
import { isContainer, plainText, restedText, structureKind, structureText } from "./field-form-structure.ts";
export { STRUCTURE_TYPES, isContainer, parseStructure, renderStructure, structureKind, structureText, fieldLineOf } from "./field-form-structure.ts";

/** The four forms a field rests in. */
export type FieldForm = "register" | "instant" | "members" | "structure" | "lines";

/**
 * The stamp set: the fields TW5's `getModificationFields` (`modified`, `modifier`) and `getCreationFields` (`created`,
 * `creator`) write. A conflict whose every field falls here loses no act (no global now: a clock annotates, never decides), so
 * it surfaces no draft (`parallel-drafts.ts`). `lararium-tw5/tests/field-form-agreement.test.ts` pins it to a booted `$tw.wiki`.
 */
export const STAMP_FIELDS: ReadonlySet<string> = new Set(["created", "creator", "modified", "modifier"]);

/** A record without its stamps: what two sides compare when only their words count. */
export function withoutStamps<R extends Readonly<Record<string, unknown>>>(record: R): R {
  return Object.fromEntries(Object.entries(record).filter(([field]) => !STAMP_FIELDS.has(field))) as unknown as R;
}

/**
 * A HAND'S WORDS TAKE THE DATE THEY LANDED, as TW5's navigator stamps a save: `modified` where the words moved, `created` too where
 * nothing stood. Words that held still keep the stamps they wore, and a stamp the writer names wins. The date witnesses; nothing
 * reads it to decide. Only a door that takes a hand's words calls this: words arriving by sync or from a file keep their own dates.
 */
export function datedWords<R extends Readonly<Record<string, unknown>>>(stood: Readonly<Record<string, unknown>> | null | undefined, next: R, moment: string): R {
  const held = stood ?? {};
  const says = (fields: Readonly<Record<string, unknown>>, name: string): string | undefined =>
    fields[name] === undefined ? undefined : JSON.stringify(compareValue(name, fields[name], fields));
  const moved = (name: string): boolean => says(held, name) !== says(next, name);
  if (stood && !Object.keys({ ...held, ...next }).some((name) => !STAMP_FIELDS.has(name) && moved(name))) {
    return { ...Object.fromEntries(Object.entries(held).filter(([name, value]) => STAMP_FIELDS.has(name) && value !== undefined)), ...next };
  }
  const ownDate = next["modified"] !== undefined && moved("modified");
  return {
    ...(stood ? (held["created"] !== undefined ? { created: held["created"] } : {}) : { created: moment }),
    ...next,
    ...(ownDate ? {} : { modified: moment }),
  };
}

/** A `tiddlerfield` module as TW5 registers it: its `parse` names the form. */
export interface FieldModule { readonly parse?: (value: unknown) => unknown }

/** The boot field modules' forms, ported: the stand-in for `$tw.Tiddler.fieldModules` where no engine runs. */
export const BOOT_FIELD_FORMS: Readonly<Record<string, FieldForm>> = Object.freeze({
  created: "instant",
  modified: "instant",
  tags: "members",
  list: "members",
});

const isDate = (value: unknown): value is Date => Object.prototype.toString.call(value) === "[object Date]";

/**
 * The form a field module declares, read off what its `parse` answers: a list string parsing to an array declares members,
 * a TW5 date string parsing to a valid `Date` declares an instant, and anything else (or no parse) a register. The probe
 * reads across realms (a VM's own `Date` and `Array`).
 */
export function formOfModule(module: FieldModule | undefined): FieldForm {
  const parse = module?.parse;
  if (typeof parse !== "function") return "register";
  if (Array.isArray(parse("a [[b c]]"))) return "members";
  const d = parse("20261128000000000");
  return isDate(d) && !Number.isNaN(d.getTime()) ? "instant" : "register";
}

/** Every non-register form a registry declares (`$tw.Tiddler.fieldModules`), by field name. */
export function formsOfModules(modules: Readonly<Record<string, FieldModule>>): Record<string, FieldForm> {
  const out: Record<string, FieldForm> = {};
  for (const name of Object.keys(modules)) {
    const form = formOfModule(modules[name]);
    if (form !== "register") out[name] = form;
  }
  return out;
}

/**
 * The form `name` rests in on a record holding `fields`: a `text` rests as its lines (`line-text`), a draft's too
 * (`tiddler.isDraft()`: the record holds `draft.of`) whatever its `type`, since a half-typed structure parses as none; the `text` of
 * a tiddler whose `type` TW5 reads as data (`application/json`, a dictionary) takes structure, and a plugin's, or a type TiddlyWiki keeps as base64, rests whole; every other field the form its module declares, a register where none does.
 */
export function formOf(fields: { readonly [field: string]: unknown } | null | undefined, name: string, forms: Readonly<Record<string, FieldForm>> = BOOT_FIELD_FORMS): FieldForm {
  if (name === "text") {
    const has = (field: string): boolean => fields != null && Object.prototype.hasOwnProperty.call(fields, field);
    // Bytes read as no lines: a merge by line would leave neither hand's picture. TiddlyWiki's own registry says which types those are.
    const type = plainText(fields?.["type"]);
    if (has("plugin-type") || (typeof type === "string" && Object.hasOwn(TW5_FILE_TYPES, type) && TW5_FILE_TYPES[type]!.encoding === "base64")) return "register";
    return !has("draft.of") && structureKind(fields) !== undefined ? "structure" : "lines";
  }
  return Object.prototype.hasOwnProperty.call(forms, name) ? forms[name]! : "lines";
}

// ── THE PORT OF THE BOOT FIELD MODULES ───────────────────────────────────────────────────────────────────────────────

const pad = (value: number, length = 2): string => String(value).padStart(length, "0");

/** `$tw.utils.parseDate`: a UTC `YYYYMMDDHHMMSSmmm` string (or a Date) to a Date; anything else to null. */
export function parseDate(value: unknown): Date | null {
  if (typeof value === "string") {
    let negative = 1;
    let v = value;
    if (v.charAt(0) === "-") { negative = -1; v = v.slice(1); }
    const year = parseInt(v.slice(0, 4), 10) * negative;
    const d = new Date(Date.UTC(year, parseInt(v.slice(4, 6), 10) - 1, parseInt(v.slice(6, 8), 10), parseInt(v.slice(8, 10) || "00", 10), parseInt(v.slice(10, 12) || "00", 10), parseInt(v.slice(12, 14) || "00", 10), parseInt(v.slice(14, 17) || "000", 10)));
    d.setUTCFullYear(year);
    return d;
  }
  return isDate(value) ? value : null;
}

/** `$tw.utils.stringifyDate`. */
export function stringifyDate(d: Date): string {
  const year = d.getUTCFullYear();
  return `${year < 0 ? "-" : ""}${pad(Math.abs(year), 4)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}${pad(d.getUTCMilliseconds(), 3)}`;
}

/**
 * `$tw.utils.parseStringArray` (duplicates dropped): a bracketed list string to an array; an array stays; anything else
 * null. The carrier's meta render (`@lararium/tw5` deserializer) reads a members field through it too, so a record's `tags`
 * writes one TOML array whether it arrives as a string or an array.
 */
export function parseTitleList(value: unknown): readonly string[] | null {
  if (typeof value === "string") {
    const memberRegExp = /(?:^|[^\S\xA0])(?:\[\[(.*?)\]\])(?=[^\S\xA0]|$)|([\S\xA0]+)/mg;
    const results: string[] = [];
    const names = new Set<string>();
    for (let match = memberRegExp.exec(value); match; match = memberRegExp.exec(value)) {
      const item = match[1] || match[2];
      if (item !== undefined && !names.has(item)) { results.push(item); names.add(item); }
    }
    return results;
  }
  return Array.isArray(value) ? (value as readonly string[]) : null;
}

/** `$tw.utils.stringifyList`. */
export function stringifyList(value: readonly unknown[]): string {
  return value.map((v) => { const entry = typeof v === "string" ? v : v ? String(v) : ""; return /[^\S\xA0]/m.test(entry) ? `[[${entry}]]` : entry; }).join(" ");
}

/** The field module's own parse, as `new $tw.Tiddler` runs it on a field's input: TW5's string, an array or a `Date`. */
export function moduleParse(name: string, raw: unknown): unknown {
  const form = BOOT_FIELD_FORMS[name];
  return form === "instant" ? parseDate(raw) : form === "members" ? parseTitleList(raw) : raw;
}

/** `Tiddler.getFieldString` over one value held in the VM's form: the disk and wire form; a shore only stringifies. */
export function fieldString(name: string, value: unknown): string {
  if (value === undefined || value === null) return "";
  const form = BOOT_FIELD_FORMS[name];
  if (form === "instant" && isDate(value)) return stringifyDate(value);
  if (form === "members" && Array.isArray(value)) return stringifyList(value);
  return String(value);
}

// ── THE VM FORM ──────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * THE ISO CUT (landing 2): before instants rested as timestamps, the write door rested a `Date` as its ISO string, and TW5's
 * `parseDate` reads ISO as an Invalid Date. The scan of the vessel's readable bag docs counted no ISO stamp resting
 * (2026-11-28, 63 docs, 8061 records); its sealed docs stayed unread, so the instant read still takes ISO here. The cut:
 * this one clause burns once a re-found or a sealed-doc scan reads zero ISO stamps.
 */
const ISO_INSTANT = /^-?\d{4,6}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/;

/**
 * A field's value in the form `$tw.Tiddler` holds it in memory, whatever form the hand sent: an instant's TW5 string (or a
 * Date) to a `Date`, a members field's list string (or array) to a `string[]`, anything else as sent. An instant that reads
 * no valid date stays as sent, one step down the gradient (a register), never an Invalid Date.
 */
export function vmValue(name: string, raw: unknown): unknown {
  const form = BOOT_FIELD_FORMS[name];
  if (form === "instant") {
    const d = typeof raw === "string" && ISO_INSTANT.test(raw) ? new Date(raw) : parseDate(raw);
    return d !== null && !Number.isNaN(d.getTime()) ? d : raw;
  }
  if (form === "members") {
    const members = parseTitleList(raw);
    return members !== null ? members.map(String) : raw;
  }
  return raw;
}

/**
 * A field's value as TW5's `isEqual` compares it: an instant by its time, a members field by its list as the read door
 * reads it (a doubled member once), anything else as is.
 */
export function compareValue(name: string, raw: unknown, fields?: { readonly [field: string]: unknown }): unknown {
  if (name === "text" && fields !== undefined && (isContainer(raw) || structureKind(fields) !== undefined)) return structureText(fields, raw);
  if (holdsLines(raw)) return textOfLines(raw);
  const vm = readValue(name, vmValue(name, raw));
  return isDate(vm) ? vm.getTime() : vm;
}

/**
 * A stored field as the read door hands it on, in the VM's form: an instant reads as a `Date` (a timestamp passes through; a
 * string an older write rested parses); a members field reads through TW5's own list invariant, `parse(stringify(x))`, so a
 * member two islands both inserted stands once, at its first place, on every island alike (a string an older write rested
 * reads as its members).
 */
export function readValue(name: string, stored: unknown): unknown {
  const form = BOOT_FIELD_FORMS[name];
  if (form === "instant") return vmValue(name, stored);
  if (form === "members" && (Array.isArray(stored) || typeof stored === "string")) {
    return [...(parseTitleList(Array.isArray(stored) ? stringifyList(stored) : stored) ?? [])];
  }
  return stored;
}

/**
 * A stored record's fields as the read door hands them on, in the VM's form: each field through `readValue`, and a `text` that
 * rests as a container (the structure form) rendered back to TW5's text by the record's `type`. Edits `fields` in place.
 */
export function readFields(fields: Record<string, unknown>): Record<string, unknown> {
  for (const key of Object.keys(fields)) fields[key] = key !== "text" && holdsLines(fields[key]) ? textOfLines(fields[key]) : readValue(key, fields[key]);
  const text = fields["text"];
  if (isContainer(text)) fields["text"] = restedText(fields, text);
  return fields;
}

// ── THE MEMBERS FORM'S WRITE OP ──────────────────────────────────────────────────────────────────────────────────────

/** A list as an Automerge change proxy offers it (and a plain array, for a test). */
export interface MemberList {
  readonly length: number;
  readonly [index: number]: unknown;
  insertAt(index: number, ...values: unknown[]): unknown;
  deleteAt(index: number, count?: number): unknown;
}

/**
 * Edit `list` in place until it reads `next`: the longest common subsequence stays put, every other stored member deletes
 * and every new one inserts at its place. `read` unwraps a stored member, `wrap` stores a new one. Concurrent edits from
 * another island merge member by member: its inserts and this one's both stand. The diff runs against the list AS THE
 * WRITER SAW IT (the doc store hands it the record at the writer's base, `changeAt`); a write with no base never diffs, it
 * assigns whole (`stored-record.ts` `writeField`).
 */
export function spliceMembers(list: MemberList, next: readonly string[], read: (stored: unknown) => unknown, wrap: (member: string) => unknown): void {
  spliceItems(list, next, String, read, wrap);
}

/**
 * `spliceMembers` over items of any kind: `keyOf` spells each item's identity (a member by its string, a JSON item by its
 * canonical JSON, so an item compares whole). The longest common run stays put; every other stored item deletes and every
 * new one inserts at its place.
 * With `swap`, an item that takes another's place assigns there: two hands on one item then stand as the engine's own conflict.
 */
export function spliceItems<T>(list: MemberList, next: readonly T[], keyOf: (item: unknown) => string, read: (stored: unknown) => unknown, wrap: (item: T) => unknown, swap = false): void {
  const cur: string[] = [];
  for (let i = 0; i < list.length; i++) cur.push(keyOf(read(list[i])));
  const want = next.map(keyOf);
  const n = cur.length, m = want.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    lcs[i]![j] = cur[i] === want[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
  }
  let i = 0, j = 0, at = 0;
  while (i < n || j < m) {
    if (i < n && j < m && cur[i] === want[j]) { i++; j++; at++; }
    // One leaves and one comes, and no common item gets lost by reading them as one place.
    else if (swap && i < n && j < m && lcs[i]![j] === lcs[i + 1]![j + 1]!) { (list as unknown as unknown[])[at] = wrap(next[j]!); i++; j++; at++; }
    else if (j < m && (i === n || lcs[i]![j + 1]! >= lcs[i + 1]![j]!)) { list.insertAt(at, wrap(next[j]!)); j++; at++; }
    else { list.deleteAt(at, 1); i++; }
  }
}
