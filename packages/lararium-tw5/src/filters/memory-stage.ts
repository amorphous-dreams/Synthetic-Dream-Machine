/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/memory-stage
type: application/javascript
module-type: filteroperator
\*/
/**
 * memory-stage — THE STAGE'S PROFILE READS, as filter operators in the wiki VM (lar:///ha.ka.ba/lares/docs/pono/working-memory-stage,
 * backlog wave `memory-stage-profile-roots`).
 *
 *   [lares.profile[]]                          the bound profile's faults, one `FAULT <code> · <detail> · cure: <cure>` row each
 *   [lares.profile[faults],[<profile>]]        one named profile's faults (empty: the profile stands)
 *   [lares.profile[digest]]                    the digest a preview or approval binds to
 *   [lares.profile[appointments]]              one `APPOINT <field> <name|unappointed>` row per appointment field
 *   [<previews>lares.profile[stale]]           the input previews the current profile leaves stale
 *   [<titles>lares.kind[working]]              the input titles carrying that tense (holding · working · log · unknown)
 *
 * The second operand names a profile record; absent, the wiki's binding (`$:/config/lares/memory-stage/profile`) names it, and
 * an unbound wiki reads as one fault. A view the grammar does not name THROWS: an empty answer would read as a clean profile.
 *
 * ORDINARY MODULES: a layer re-seats these operators by seating a module tiddler at this title, as it re-seats any module.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import type { TW5FilterOperator, TW5FilterSource, TW5Wiki, TW5WidgetInstance } from "../types/tiddlywiki.js";
import { appointmentRows, faultRow, stageRead, stalePreviews } from "../memory-profile.js";
import { kindIndex, kindOf } from "../memory-kinds.js";

type Fields = Readonly<Record<string, unknown>>;
const fieldsOf = (wiki: TW5Wiki, title: string): Fields | undefined => (wiki.getTiddler(title) as { fields?: Fields } | undefined)?.fields;

/** The operand at index i, resolved to trimmed text (TiddlyWiki hands strings; a spec object reads its value). */
const operandAt = (operator: TW5FilterOperator, i: number): string => {
  const raw = (operator.operands as unknown[] | undefined)?.[i];
  return (typeof raw === "string" ? raw : typeof raw === "object" && raw !== null ? String((raw as { value?: unknown; text?: unknown }).value ?? (raw as { text?: unknown }).text ?? "") : "").trim();
};

const PROFILE_VIEWS = ["faults", "digest", "appointments", "stale"] as const;

function profileOp(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const view = operandAt(operator, 0) || "faults";
  if (!(PROFILE_VIEWS as readonly string[]).includes(view)) throw new Error(`lares.profile: unknown view "${view}"; views: ${PROFILE_VIEWS.join(" · ")}`);
  const { schema, profile } = stageRead((title) => fieldsOf(options.wiki, title), operandAt(operator, 1));
  if (view === "faults") return profile.faults.map((fault) => faultRow(fault));
  if (view === "digest") return [profile.digest];
  if (view === "appointments") return appointmentRows(profile, schema);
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

export { profileOp as "lares.profile", kindOp as "lares.kind" };
