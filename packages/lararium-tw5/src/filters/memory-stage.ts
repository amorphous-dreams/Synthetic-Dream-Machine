/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/memory-stage
type: application/javascript
module-type: filteroperator
\*/
/**
 * memory-stage — THE STAGE'S PROFILE READS, as filter operators in the wiki VM (lar:///ha.ka.ba/lares/docs/pono/working-memory-stage,
 * backlog wave `memory-stage-profile-roots`).
 *
 *   [lares.profile[]]                          the bound profile's faults, one `FAULT <code> · <detail> · cure: <cure>` entry each
 *   [lares.profile[faults],[<profile>]]        one named profile's faults (empty: the profile stands)
 *   [lares.profile[digest]]                    the digest a preview or approval binds to
 *   [<previews>lares.profile[stale]]           the input previews the current profile leaves stale
 *   [<titles>lares.kind[working]]              the input titles carrying that tense (holding · working · log · unknown)
 *   [lares.pins[]]                             THE PIN INVENTORY: every title the live roots and outside pointers keep live
 *   [lares.pins[reasons|roots|outside|gaps]]   each pin's first reason · the direct roots · the outside targets · gaps + cures
 *   [<candidates>lares.retain[<profile>]]      one RETAIN (with every reason and cure) or REVIEW entry per candidate
 *   [<request>lares.aftermath[preview],[<profile>]]  a JSON scoped decision ladder (no writes or approvals)
 *   [lares.memory.witness[<profile>]]          the structural witness: FAULT · GAP · KIND · UNCLASSIFIED · FORK entries, each with its cure
 *
 * The second operand names a profile record; absent, the wiki's binding (`$:/config/lares/memory-stage/profile`) names it, and
 * an unbound wiki reads as one fault. A view the grammar does not name THROWS: an empty answer would read as a clean profile.
 *
 * ORDINARY MODULES: a layer re-seats these operators by seating a module tiddler at this title, as it re-seats any module.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import type { TW5FilterOperator, TW5FilterSource, TW5Wiki, TW5WidgetInstance } from "../types/tiddlywiki.js";
import { faultLine, stageRead, stalePreviews } from "../memory-profile.js";
import { kindIndex, kindOf } from "../memory-kinds.js";
import { gapEntries, pinInventory, retainEntries, type PinRead } from "../memory-pins.js";
import { burnGate } from "../memory-burn-gate.js";
import { aftermathPreview } from "../memory-aftermath.js";
import { witnessEntries } from "../memory-witness.js";
import { entryOf, headsOf, type StreamEntry } from "../stream-entries.js";

type Fields = Readonly<Record<string, unknown>>;
const fieldsOf = (wiki: TW5Wiki, title: string): Fields | undefined => (wiki.getTiddler(title) as { fields?: Fields } | undefined)?.fields;

/** The operand at index i, resolved to trimmed text (TiddlyWiki hands strings; a spec object reads its value). */
const operandAt = (operator: TW5FilterOperator, i: number): string => {
  const raw = (operator.operands as unknown[] | undefined)?.[i];
  return (typeof raw === "string" ? raw : typeof raw === "object" && raw !== null ? String((raw as { value?: unknown; text?: unknown }).value ?? (raw as { text?: unknown }).text ?? "") : "").trim();
};

const PROFILE_VIEWS = ["faults", "digest", "stale"] as const;

function profileOp(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const view = operandAt(operator, 0) || "faults";
  if (!(PROFILE_VIEWS as readonly string[]).includes(view)) throw new Error(`lares.profile: unknown view "${view}"; views: ${PROFILE_VIEWS.join(" · ")}`);
  const { profile } = stageRead((title) => fieldsOf(options.wiki, title), operandAt(operator, 1));
  if (view === "faults") return profile.faults.map((fault) => faultLine(fault));
  if (view === "digest") return [profile.digest];
  const previews: Array<{ title: string; fields: Fields | undefined }> = [];
  source((tiddler, title) => previews.push({ title, fields: ((tiddler as { fields?: Fields } | undefined) ?? options.wiki.getTiddler(title) as { fields?: Fields } | undefined)?.fields }));
  return stalePreviews(profile, previews);
}

/**
 * THE KIND VIEW: `[<titles>lares.kind[working]]` keeps the input titles carrying that tense; `[<titles>lares.kind[unknown]]` the
 * ones carrying none (an invalid declaration, two stage claims, or no claim). A word outside the schema's kinds and `unknown`
 * throws: an empty answer would read as no record of that kind.
 */
function kindOp(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki; widget?: TW5WidgetInstance }): string[] {
  const wiki = options.wiki;
  const { schema, profile } = stageRead((title) => fieldsOf(wiki, title), operandAt(operator, 1));
  const word = operandAt(operator, 0);
  if (word !== "unknown" && !schema.kinds.has(word)) throw new Error(`lares.kind: unknown kind "${word}"; kinds: ${[...schema.kinds.keys(), "unknown"].join(" · ")}`);
  const index = kindIndex(profile, (expr) => wiki.filterTiddlers(expr, options.widget));
  const out: string[] = [];
  source((_tiddler, title) => {
    const kind = kindOf(title, fieldsOf(wiki, title), schema, index).kind;
    if ((kind ?? "unknown") === word) out.push(title);
  });
  return out;
}

/** The wiki as the pin fold reads it: the caller's widget carries the house functions a ROOT filter may name. */
const pinRead = (wiki: TW5Wiki, widget: TW5WidgetInstance | undefined): PinRead => ({
  fields: (title) => fieldsOf(wiki, title),
  filter: (expr) => wiki.filterTiddlers(expr, widget),
  titles: () => wiki.allTitles(),
});

const PIN_VIEWS = ["all", "roots", "outside", "reasons", "gaps"] as const;

/**
 * THE PIN INVENTORY: `all` (the default) the pinned titles, sorted; `roots` and `outside` the titles a ROOT line or an outside
 * pointer pinned directly; `reasons` one `<title> · <reason>` entry each; `gaps` the profile's faults and the inventory's gaps,
 * each with its cure. A faulted profile THROWS on a title view: an empty inventory would read as nothing live.
 */
function pinsOp(_source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki; widget?: TW5WidgetInstance }): string[] {
  const view = operandAt(operator, 0) || "all";
  if (!(PIN_VIEWS as readonly string[]).includes(view)) throw new Error(`lares.pins: unknown view "${view}"; views: ${PIN_VIEWS.join(" · ")}`);
  const { profile } = stageRead((title) => fieldsOf(options.wiki, title), operandAt(operator, 1));
  if (profile.faults.length > 0) {
    if (view === "gaps") return gapEntries(profile, null);
    throw new Error(`lares.pins: ${profile.title} stands faulted, so no inventory reads (an empty one would read as nothing live): ${profile.faults.map((fault) => faultLine(fault)).join(" | ")}`);
  }
  const inventory = pinInventory(pinRead(options.wiki, options.widget), profile);
  if (view === "gaps") return gapEntries(profile, inventory);
  const entries = [...inventory.pins].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  if (view === "reasons") return entries.map(([title, reason]) => `${title} · ${reason}`);
  if (view === "roots") return entries.filter(([, reason]) => reason.startsWith("root:")).map(([title]) => title);
  if (view === "outside") return entries.filter(([, reason]) => reason.startsWith("outside:")).map(([title]) => title);
  return entries.map(([title]) => title);
}

/** A log or working record's prose answers to ghosts: a burn leaves one, so a pointer in such prose pins nothing (kapae#/ash-sense). */
const proseGhostable = (read: PinRead, schema: Parameters<typeof kindOf>[2], index: Parameters<typeof kindOf>[3]) => (title: string): boolean => {
  const kind = kindOf(title, read.fields(title), schema, index).kind;
  return kind === "log" || kind === "working";
};

/**
 * THE RETAIN VERDICT: `[<candidates>lares.retain[<profile>]]` answers one entry per input title, `RETAIN <title> · <reasons>` or
 * `REVIEW <title> · kind=<k> · owner=<o>`. REVIEW invites the decision ladder; no entry here grants disposal.
 */
function retainOp(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki; widget?: TW5WidgetInstance }): string[] {
  const candidates: string[] = [];
  source((_tiddler, title) => candidates.push(title));
  const { schema, profile } = stageRead((title) => fieldsOf(options.wiki, title), operandAt(operator, 0));
  const read = pinRead(options.wiki, options.widget);
  if (profile.faults.length > 0) return retainEntries(read, profile, schema, candidates, { pins: new Map(), gaps: [] }, new Map());
  const index = kindIndex(profile, read.filter);
  return retainEntries(read, profile, schema, candidates, pinInventory(read, profile, proseGhostable(read, schema, index)), index);
}

/** One gate verdict over the same island's retain entries; the host only transports this result. */
function burnGateOp(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki; widget?: TW5WidgetInstance }): string[] {
  const candidates: string[] = [];
  source((_tiddler, title) => candidates.push(title));
  const replay: TW5FilterSource = (callback) => { for (const title of candidates) callback(options.wiki.getTiddler(title), title); };
  return [JSON.stringify(burnGate(candidates, retainOp(replay, operator, options)))];
}

/**
 * THE STRUCTURAL WITNESS: `[lares.memory.witness[<profile>]]` answers one entry per failure (FAULT, GAP, KIND, UNCLASSIFIED,
 * FORK), each naming its cure; an empty answer reads as structurally whole, never as semantically complete.
 */
function witnessOp(_source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki; widget?: TW5WidgetInstance }): string[] {
  const { schema, profile } = stageRead((title) => fieldsOf(options.wiki, title), operandAt(operator, 0));
  const read = pinRead(options.wiki, options.widget);
  if (profile.faults.length > 0) return witnessEntries(read, profile, schema, null, new Map(), []);
  const entries: StreamEntry[] = [];
  options.wiki.each((tiddler, title) => { const entry = entryOf(title, tiddler.fields as Fields); if (entry !== null) entries.push(entry); });
  return witnessEntries(read, profile, schema, pinInventory(read, profile), kindIndex(profile, read.filter), headsOf(entries, entries));
}

/** A JSON preview through the same wiki read that runs the structural gates. Input titles name review requests. */
function aftermathOp(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki; widget?: TW5WidgetInstance }): string[] {
  if (operandAt(operator, 0) && operandAt(operator, 0) !== "preview") throw new Error("lares.aftermath: view must name preview");
  const { schema, profile } = stageRead(title => fieldsOf(options.wiki, title), operandAt(operator, 1));
  const read = pinRead(options.wiki, options.widget);
  const index = kindIndex(profile, read.filter);
  const inventory = profile.faults.length ? { pins: new Map<string, string>(), gaps: [] } : pinInventory(read, profile, proseGhostable(read, schema, index));
  const out: string[] = [];
  source((_tiddler, title) => out.push(JSON.stringify(aftermathPreview({
    fields: read.fields, titles: read.titles,
    retain: titles => retainEntries(read, profile, schema, titles, inventory, index),
    gaps: () => gapEntries(profile, inventory),
    face: () => profile.values["wiki"] ?? "",
  }, profile, title))));
  return out;
}

export { burnGateOp as "lares.burn-gate", aftermathOp as "lares.aftermath", profileOp as "lares.profile", kindOp as "lares.kind", pinsOp as "lares.pins", retainOp as "lares.retain", witnessOp as "lares.memory.witness" };
