/**
 * memory-profile — ONE SCHEMA, MANY PROFILES (lar:///ha.ka.ba/lares/docs/pono/working-memory-stage#/profiles, backlog wave
 * `memory-stage-profile-roots`).
 *
 * The schema record (`MEMORY_SCHEMA`, a plain line grammar shipped in the house skin) names the tenses a stage may keep and the
 * logical fields every profile carries; a profile record names one wiki's values: its fields carry the scalars, its text the
 * root, reach, outside-pointer, kind, ownership, hold and reader lines. A face profile and a realm profile differ in values and
 * share this fold. A wiki binds its profile through `MEMORY_PROFILE_BINDING`; the house skin ships no binding, so an island
 * names its own.
 *
 * FAIL CLOSED: an absent schema, an absent or unbound profile, a blank required field, a value outside its set or a line the
 * grammar never names each reads as a FAULT carrying its runnable cure, and a profile holding any fault retains every candidate.
 * The DIGEST binds previews and approvals to the exact values they read: a changed value moves the digest, and a preview naming
 * the older digest reads stale.
 *
 *   KIND <name> <tense>                                        (schema) a tense the stage may keep
 *   FIELD <name> <required|optional|appointment> [one=a,b] [list=kind|names]   (schema) a logical field
 *   ROOT <class> <filter>                                      (profile) a live root class
 *   REACH <prefix>                                             (profile) the title prefix the pin closure follows
 *   OUTSIDE <label> <field> <filter>                           (profile) in-wiki outside pointers: each result's field text
 *   SCAN <title>                                               (profile) a host-gathered outside-pointer record
 *   KINDOF <kind> <filter>                                     (profile) the kind a record carries absent `memory-kind`
 *   OWNS <prefix>                                              (profile) a lane namespace: the next segment names the owner
 *   HOLD <title> <reason>                                      (profile) an explicit keeper hold
 *   READER <name> <frontier|?>                                 (profile) a known reader and its observed frontier
 *
 * A LEAF: pure over the texts and fields a caller hands it; the filter operators (`filters/memory-stage`) read the wiki.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { sha256HexSync } from "@lararium/mesh/crypto";

/** The shared schema record, shipped in the house skin. */
export const MEMORY_SCHEMA = "lar:///ha.ka.ba/lararium/tw5/memory-stage/schema";
/** The binding a wiki writes: its text names the profile record that governs the wiki's stage. */
export const MEMORY_PROFILE_BINDING = "$:/config/lares/memory-stage/profile";
/** The starting profiles the house skin ships: proposals for keeper adoption, never appointments. */
export const FACE_PROFILE = "lar:///ha.ka.ba/lararium/tw5/memory-stage/profile/face";
export const REALM_PROFILE = "lar:///ha.ka.ba/lararium/tw5/memory-stage/profile/realm";

export type FieldRole = "required" | "optional" | "appointment";

export interface FieldRule {
  readonly name: string;
  readonly role: FieldRole;
  /** The closed value set, where the schema names one. */
  readonly one: readonly string[] | null;
  /** `kind`: each word names a schema KIND; `names`: a free word list. */
  readonly list: "kind" | "names" | null;
}

export interface MemorySchema {
  /** Each kind's tense, in schema order. */
  readonly kinds: ReadonlyMap<string, string>;
  readonly fields: readonly FieldRule[];
  /** Native row types and their required fields, in schema order. */
  readonly rows: ReadonlyMap<string, readonly string[]>;
  readonly faults: readonly Fault[];
}

export interface Fault {
  readonly code: string;
  readonly detail: string;
  readonly cure: string;
}

export interface RootLine { readonly cls: string; readonly filter: string }
export interface OutsideLine { readonly label: string; readonly field: string; readonly filter: string }
export interface KindLine { readonly kind: string; readonly filter: string }
export interface HoldLine { readonly title: string; readonly reason: string }
export interface ReaderLine { readonly name: string; readonly frontier: string | null }

export interface MemoryProfile {
  readonly title: string;
  /** Each schema field's value as the profile carries it (trimmed; blank where absent). */
  readonly values: Readonly<Record<string, string>>;
  readonly roots: readonly RootLine[];
  readonly reach: readonly string[];
  readonly outside: readonly OutsideLine[];
  readonly scans: readonly string[];
  readonly kindOf: readonly KindLine[];
  readonly owns: readonly string[];
  readonly holds: readonly HoldLine[];
  readonly readers: readonly ReaderLine[];
  /** The sha256 over the schema fields' values and the profile's line text. */
  readonly digest: string;
  readonly faults: readonly Fault[];
}

type Fields = Readonly<Record<string, unknown>>;

const linesOf = (text: string): Array<{ n: number; words: string[]; rest: (k: number) => string }> => {
  const out: Array<{ n: number; words: string[]; rest: (k: number) => string }> = [];
  text.replace(/\r\n?/g, "\n").split("\n").forEach((raw, i) => {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) return;
    const words = line.split(/\s+/);
    // The words past the k-th, joined as written: a filter keeps its inner spaces.
    const rest = (k: number): string => {
      let at = 0;
      for (let w = 0; w < k; w++) { at = line.indexOf(words[w]!, at) + words[w]!.length; }
      return line.slice(at).trim();
    };
    out.push({ n: i + 1, words, rest });
  });
  return out;
};

const schemaCure = `lares get title=${MEMORY_SCHEMA} (the house skin ships it; a working-layer copy re-seats it)`;

/** The schema the record's text carries; `null` text (no record) reads as one fault. */
export function schemaOf(text: string | null): MemorySchema {
  if (text === null || text.trim() === "") {
    return { kinds: new Map(), fields: [], rows: new Map(), faults: [{ code: "schema-absent", detail: `${MEMORY_SCHEMA} answers no text`, cure: "pnpm --filter @lararium/tw5 build:plugin, then lares vessel floor status grain=seed (the house skin carries the schema)" }] };
  }
  const kinds = new Map<string, string>();
  const fields: FieldRule[] = [];
  const rows = new Map<string, readonly string[]>();
  const faults: Fault[] = [];
  for (const { n, words } of linesOf(text)) {
    const [head, name, second, ...more] = words;
    if (head === "KIND" && name && second && more.length === 0) { kinds.set(name, second); continue; }
    if (head === "ROW" && name && second && !rows.has(name)) { rows.set(name, [second, ...more]); continue; }
    if (head === "FIELD" && name && (second === "required" || second === "optional" || second === "appointment")) {
      let one: string[] | null = null;
      let list: "kind" | "names" | null = null;
      let bad = false;
      for (const word of more) {
        if (word.startsWith("one=")) one = word.slice(4).split(",").filter((v) => v !== "");
        else if (word === "list=kind" || word === "list=names") list = word.slice(5) as "kind" | "names";
        else bad = true;
      }
      if (!bad) { fields.push({ name, role: second, one, list }); continue; }
    }
    faults.push({ code: "schema-line-invalid", detail: `line ${n} of ${MEMORY_SCHEMA} reads "${words.join(" ")}"`, cure: schemaCure });
  }
  if (kinds.size === 0) faults.push({ code: "schema-kinds-absent", detail: `${MEMORY_SCHEMA} declares no KIND`, cure: schemaCure });
  return { kinds, fields, rows, faults };
}

const putCure = (profile: string, field: string, value: string): string => `lares put title=${profile} fields='{"${field}":"${value}"}'`;

/**
 * The profile a record carries, read against the schema. `fields` undefined (no record) reads as one fault; every schema fault
 * rides along, so a broken schema retains as a broken profile does.
 */
export function profileOf(title: string, fields: Fields | undefined, schema: MemorySchema): MemoryProfile {
  const faults: Fault[] = [...schema.faults];
  const values: Record<string, string> = {};
  const text = fields === undefined ? "" : String(fields["text"] ?? "");
  if (fields === undefined) {
    faults.push({ code: "profile-absent", detail: `${title} names no record this wiki holds`, cure: `lares get title=${FACE_PROFILE} (copy a shipped profile to ${title}, then name your keeper)` });
  }
  for (const rule of schema.fields) {
    const raw = fields?.[rule.name];
    const value = (Array.isArray(raw) ? raw.join(" ") : typeof raw === "string" ? raw : raw === undefined ? "" : String(raw)).trim();
    values[rule.name] = value;
    if (fields === undefined) continue;
    if (value === "") {
      if (rule.role === "required") faults.push({ code: "field-missing", detail: `${title} carries no ${rule.name}`, cure: putCure(title, rule.name, rule.one?.[0] ?? "<value>") });
      continue;
    }
    if (rule.one !== null && !rule.one.includes(value)) {
      faults.push({ code: "field-invalid", detail: `${title} ${rule.name}="${value}" (one of ${rule.one.join(" · ")})`, cure: putCure(title, rule.name, rule.one[0] ?? "<value>") });
    }
    if (rule.list === "kind") {
      for (const word of value.split(/\s+/)) {
        if (!schema.kinds.has(word)) faults.push({ code: "field-invalid", detail: `${title} ${rule.name} names "${word}", no schema KIND (${[...schema.kinds.keys()].join(" · ")})`, cure: putCure(title, rule.name, [...schema.kinds.keys()].join(" ")) });
      }
    }
  }
  const roots: RootLine[] = [];
  const reach: string[] = [];
  const outside: OutsideLine[] = [];
  const scans: string[] = [];
  const kindOf: KindLine[] = [];
  const owns: string[] = [];
  const holds: HoldLine[] = [];
  const readers: ReaderLine[] = [];
  for (const { n, words, rest } of linesOf(text)) {
    const [head, a, b] = words;
    const bad = (): void => { faults.push({ code: "profile-line-invalid", detail: `line ${n} of ${title} reads "${words.join(" ")}"`, cure: `lares get title=${title} (the grammar: lares get title=${MEMORY_SCHEMA})` }); };
    if (head === "ROOT" && a && rest(2) !== "") roots.push({ cls: a, filter: rest(2) });
    else if (head === "REACH" && a && words.length === 2) reach.push(a);
    else if (head === "OUTSIDE" && a && b && rest(3) !== "") outside.push({ label: a, field: b, filter: rest(3) });
    else if (head === "SCAN" && a && words.length === 2) scans.push(a);
    else if (head === "KINDOF" && a && rest(2) !== "") {
      if (schema.kinds.has(a)) kindOf.push({ kind: a, filter: rest(2) });
      else faults.push({ code: "profile-line-invalid", detail: `line ${n} of ${title}: KINDOF names "${a}", no schema KIND`, cure: `lares get title=${MEMORY_SCHEMA}` });
    }
    else if (head === "OWNS" && a && words.length === 2) owns.push(a);
    else if (head === "HOLD" && a && rest(2) !== "") holds.push({ title: a, reason: rest(2) });
    else if (head === "READER" && a && b && words.length === 3) readers.push({ name: a, frontier: b === "?" ? null : b });
    else bad();
  }
  if (fields !== undefined) {
    if (roots.length === 0) faults.push({ code: "roots-absent", detail: `${title} declares no ROOT line: an empty inventory pins nothing and would read as nothing live`, cure: `lares get title=${FACE_PROFILE} (its ROOT lines), then lares put title=${title} append=-` });
    if (reach.length === 0) faults.push({ code: "reach-absent", detail: `${title} declares no REACH prefix: the closure would follow nothing`, cure: `lares put title=${title} append=- (a line: REACH lar:///ha.ka.ba/kahua/memory/)` });
  }
  const canonical = [
    ...schema.fields.map((rule) => `${rule.name}=${values[rule.name] ?? ""}`),
    ...linesOf(text).map(({ words }) => words.join(" ")),
  ].join("\n");
  return { title, values, roots, reach, outside, scans, kindOf, owns, holds, readers, digest: sha256HexSync(canonical), faults };
}

/** A fault as one row: `FAULT <code> · <detail> · cure: <cure>`. */
export const faultRow = (fault: Fault, head = "FAULT"): string => `${head} ${fault.code} · ${fault.detail} · cure: ${fault.cure}`;

/**
 * THE APPOINTMENTS stay visible: one row per schema field whose role reads `appointment`, naming the profile's value or
 * `unappointed` with the put that names one. A shipped profile names none; only its keeper appoints.
 */
export function appointmentRows(profile: MemoryProfile, schema: MemorySchema): string[] {
  return schema.fields.filter((rule) => rule.role === "appointment").map((rule) => {
    const value = profile.values[rule.name] ?? "";
    return value === ""
      ? `APPOINT ${rule.name} unappointed · cure: ${putCure(profile.title, rule.name, "<name>")}`
      : `APPOINT ${rule.name} ${value}`;
  });
}

/**
 * The previews a profile change leaves stale: a preview names its governing `profile` and the `profile-digest` it read; another
 * profile or another digest reads stale, and so does a preview naming neither.
 */
export function stalePreviews(profile: MemoryProfile, previews: ReadonlyArray<{ title: string; fields: Fields | undefined }>): string[] {
  return previews.filter(({ fields }) => fields === undefined
    || String(fields["profile"] ?? "").trim() !== profile.title
    || String(fields["profile-digest"] ?? "").trim() !== profile.digest).map(({ title }) => title);
}

export interface StageRead { readonly schema: MemorySchema; readonly profile: MemoryProfile }

/**
 * The schema and the profile `named` names, or the wiki's binding names where `named` reads blank; an unbound wiki reads as a
 * profile carrying one `profile-unbound` fault, so every read after it retains.
 */
export function stageRead(fieldsOf: (title: string) => Fields | undefined, named: string): StageRead {
  const schemaFields = fieldsOf(MEMORY_SCHEMA);
  const schema = schemaOf(schemaFields === undefined ? null : String(schemaFields["text"] ?? ""));
  const bound = named !== "" ? named : String(fieldsOf(MEMORY_PROFILE_BINDING)?.["text"] ?? "").trim();
  if (bound === "") {
    const profile = profileOf(MEMORY_PROFILE_BINDING, undefined, schema);
    const unbound: Fault = { code: "profile-unbound", detail: `${MEMORY_PROFILE_BINDING} names no profile`, cure: `lares put title=${MEMORY_PROFILE_BINDING} text=<profile title> (the house skin ships ${FACE_PROFILE} and ${REALM_PROFILE})` };
    return { schema, profile: { ...profile, faults: [...schema.faults, unbound] } };
  }
  const fields = fieldsOf(bound);
  // A list field marks the native format, including an empty list: never fall
  // back to interpreting wikitext as commands when a row disappears.
  if (fields !== undefined && Object.prototype.hasOwnProperty.call(fields, "list")) {
    const raw = fields["list"];
    const titles = Array.isArray(raw) ? raw.map(String)
      : String(raw ?? "").match(/\[\[[^\]]*\]\]|[^\s]+/g)?.map(item => item.startsWith("[[") && item.endsWith("]]") ? item.slice(2, -2) : item) ?? [];
    return { schema, profile: profileOfRows(bound, fields, schema, titles.map(title => ({ title, fields: fieldsOf(title) }))) };
  }
  return { schema, profile: profileOf(bound, fields, schema) };
}

/** Fold ordered, independently stored profile rows without interpreting profile wikitext as a grammar.
 * The caller supplies the list in wiki order; missing entries remain visible as faults.
 */
export function profileOfRows(title: string, fields: Fields | undefined, schema: MemorySchema,
  rows: ReadonlyArray<{ title: string; fields: Fields | undefined }>): MemoryProfile {
  const base = profileOf(title, fields === undefined ? undefined : { ...fields, text: "" }, schema);
  const faults = base.faults.filter(f => f.code !== "roots-absent" && f.code !== "reach-absent");
  const roots: RootLine[] = [], outside: OutsideLine[] = [], kindOf: KindLine[] = [], holds: HoldLine[] = [], readers: ReaderLine[] = [];
  const reach: string[] = [], scans: string[] = [], owns: string[] = [];
  const value = (row: Fields, key: string): string => String(row[key] ?? "").trim();
  for (const { title: rowTitle, fields: row } of rows) {
    const bad = (): void => { faults.push({ code: "profile-row-invalid", detail: `${rowTitle} carries a missing or invalid memory row`, cure: `lares get title=${rowTitle} (repair its memory-row fields and profile tag)` }); };
    if (!row) { bad(); continue; }
    const tags = Array.isArray(row["tags"]) ? row["tags"].map(String) : String(row["tags"] ?? "").match(/\[\[[^\]]+\]\]|\S+/g)?.map(t => t.replace(/^\[\[|\]\]$/g, "")) ?? [];
    if (!tags.includes(title)) { bad(); continue; }
    const rowRule = schema.rows.get(value(row, "memory-row"));
    if (schema.rows.size > 0 && (!rowRule || rowRule.some(key => !value(row, key)))) { bad(); continue; }
    const type = value(row, "memory-row"), name = value(row, "name"), filter = value(row, "filter"), prefix = value(row, "prefix"), target = value(row, "target");
    if (type === "root" && name && filter) roots.push({ cls: name, filter });
    else if (type === "kindof" && value(row, "kind") && filter && schema.kinds.has(value(row, "kind"))) kindOf.push({ kind: value(row, "kind"), filter });
    else if (type === "outside" && name && value(row, "field") && filter) outside.push({ label: name, field: value(row, "field"), filter });
    else if (type === "reach" && prefix) reach.push(prefix);
    else if (type === "owns" && prefix) owns.push(prefix);
    else if (type === "scan" && target) scans.push(target);
    else if (type === "hold" && target && value(row, "reason")) holds.push({ title: target, reason: value(row, "reason") });
    else if (type === "reader" && name && value(row, "frontier")) readers.push({ name, frontier: value(row, "frontier") === "?" ? null : value(row, "frontier") });
    else bad();
  }
  if (fields !== undefined && roots.length === 0) faults.push({ code: "roots-absent", detail: `${title} declares no root row`, cure: `lares get title=${title} (add a tagged root row)` });
  if (fields !== undefined && reach.length === 0) faults.push({ code: "reach-absent", detail: `${title} declares no reach row`, cure: `lares get title=${title} (add a tagged reach row)` });
  const canonicalFields = (f: Fields | undefined): unknown => f === undefined ? null : Object.keys(f).sort().map(key => [key, f[key]]);
  const digest = sha256HexSync(JSON.stringify([canonicalFields(fields), rows.map(row => [row.title, canonicalFields(row.fields)])]));
  return { ...base, roots, reach, outside, scans, kindOf, owns, holds, readers, faults, digest };
}
