/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-kind
type: application/javascript
module-type: filteroperator
\*/
/**
 * lar-kind — one word naming a raw tiddler's view kind, read the way TiddlyWiki reads it.
 *
 * ── ONE WORD, BOTH DOORS ────────────────────────────────────────────────────────────────────────
 * The recipe stack routes a tiddler by its kind (recipe-layer-model#/as-routed). A stock
 * `tiddlywiki --listen` carrying this plugin and a lararium island MUST answer the same word for the
 * same tiddler, so every predicate here is TiddlyWiki's own — `isVolatileTiddler`,
 * `isTemporaryTiddler`, `Tiddler.isDraft`, `isSystemTiddler` — and the one set the core does not name
 * (the per-person view state) stands here ONCE, so the cascade and the operator read a single spelling.
 *
 * `[lar.kind[]]` emits `document`, `tool` or `record`. `[lar.kind[route]]` keeps the storage-routing
 * partition that the bag-paths cascade uses:
 *
 *   volatile   `$:/temp/volatile/…`            never leaves the process
 *   temporary  `$:/temp/…`                     lives for the session
 *   draft      the `draft.of` FIELD stands     — the operator's ruling: the field is the switch
 *   personal   view state that follows a person across devices (the face layout's story and history, folded, tabs, palette)
 *   system     any other `$:/` title
 *   content    everything else
 *
 * ── THE FIELD DECIDES DRAFT-NESS, NEVER THE TITLE ───────────────────────────────────────────────
 * TiddlyWiki mints a draft's title through a LOCALIZED string (`Draft/Title`, or `Draft/Attribution`
 * when `$:/status/UserName` stands — `Draft of 'X' by Alice`), so an English prefix names a draft on
 * one wiki and a plain tiddler on another. `Tiddler.isDraft` reads `hasField("draft.of")`, and so does
 * this: a tiddler literally titled `Draft of Beer` with no `draft.of` field reads `content`.
 *
 * A title whose tiddler is absent reads by its title alone — the only reads the title can carry.
 */
import { FACE_STORY_TITLES } from "@lararium/mesh/face-story";
import type { TW5FilterOperator, TW5FilterSource, TW5Wiki } from "../types/tiddlywiki.js";

declare const $tw: { utils: { parseStringArray(value: string): string[] | null } };

export type TiddlerKind = "volatile" | "temporary" | "draft" | "personal" | "system" | "content";
export type ViewKind = "document" | "tool" | "record";

/**
 * The view-state titles that follow a person rather than a device or a wiki. TiddlyWiki names no
 * predicate for this set; the house names it here and the bag-paths cascade reads it through this
 * operator, so the set has one spelling.
 */
export const PERSONAL_TITLE_EXACT: readonly string[] = [
  "$:/palette",
  // The FACE layout's story and history (`face-story.ts`). TW5's own `$:/StoryList` and `$:/HistoryList` belong to the LOCAL
  // layout and rest in the island's own temp layer (the cascade names them).
  ...FACE_STORY_TITLES,
];

export const PERSONAL_TITLE_PREFIXES: readonly string[] = [
  "$:/state/folded/",
  "$:/state/tab-",
  // The ewer's marks (`$:/lares/ewer/pour`): what each stream last heard outlives a seat's restart and the island's, and never
  // reaches disk (the ProjectionFilter withholds `$:/state/`).
  "$:/state/lares/ewer/",
  // The reader's own names for the people whose keys pages carry (`lar.who`): one tiddler a key, and never a shared layer's.
  "$:/lares/names/",
];

export function isPersonalTitle(title: string): boolean {
  return PERSONAL_TITLE_EXACT.includes(title) || PERSONAL_TITLE_PREFIXES.some((p) => title.startsWith(p));
}

/** The kind of one tiddler, reading TiddlyWiki's own predicates in their order of specificity. */
export function kindOf(wiki: TW5Wiki, title: string, tiddler: { isDraft?(): boolean } | undefined): TiddlerKind {
  if (wiki.isVolatileTiddler(title))  return "volatile";
  if (wiki.isTemporaryTiddler(title)) return "temporary";
  if (tiddler?.isDraft?.() === true)  return "draft";
  if (isPersonalTitle(title))         return "personal";
  if (wiki.isSystemTiddler(title))    return "system";
  return "content";
}

/** Cheap view classification: fields and tags decide tools; only core system prefixes decide records. */
export function viewKindOf(wiki: TW5Wiki, title: string, tiddler: { fields?: Record<string, unknown>; getFieldString?(field: string): string; getFieldList?(field: string): string[] } | undefined): ViewKind {
  const fields = tiddler?.fields ?? {};
  const tags = tiddler?.getFieldList?.("tags") ?? $tw.utils.parseStringArray(String(fields.tags ?? "")) ?? [];
  const declared = tiddler?.getFieldString?.("lar-kind") ?? String(fields["lar-kind"] ?? "");
  if (declared === "tool" || tags.includes("$:/MentatWindow") || tags.includes("$:/Volantis")) return "tool";
  if (declared === "record" || title.startsWith("$:/config/") || title.startsWith("$:/state/") || wiki.isTemporaryTiddler(title)) return "record";
  return "document";
}

export function larKind(
  source:    TW5FilterSource,
  operator:  TW5FilterOperator,
  options:   { wiki: TW5Wiki },
): string[] {
  const results: string[] = [];
  source(function (tiddler, title: string) {
    results.push(operator.operand === "route" ? kindOf(options.wiki, title, tiddler) : viewKindOf(options.wiki, title, tiddler));
  });
  return results;
}

// The operator's name is its EXPORTED name (lar-uri states the law); a hyphen needs the string form.
export { larKind as "lar.kind" };
