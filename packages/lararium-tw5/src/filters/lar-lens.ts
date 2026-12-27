/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-lens
type: application/javascript
module-type: filteroperator
\*/
/**
 * lar-lens — the grain a window draws one page at, read off the window the filter runs in.
 *
 *   [[lar:///ha.ka.ba/garden/notes/first-seed]lar.lens[]]         -> arc      one of the dial's five, always
 *   [[lar:///ha.ka.ba/garden/notes/first-seed]lar.lens[folded]]   -> the title, where the river folds it to a card
 *
 * THE WINDOW'S LENS. `$:/temp/lares/aperture/<story list>` holds the stop a person pressed; `$:/config/lares/aperture` holds the
 * face's default; arc where neither names a grain of the dial. The story list comes from `tv-story-list`, which the core's
 * navigator sets for every river, so each window and each river inside one reads its own.
 *
 * A RIVER RESTS AT BEAT. Where `$:/temp/lares/river/<story list>` reads `rests`, the page under reading stands at the window's
 * lens and every other page folds to a card: beat, or pulse where the window's lens itself stands at pulse. The page under
 * reading reads as the `current-tiddler` field of the window's history list (`tv-history-list`), which the core writes at every
 * navigation: so a press or a followed link moves the fold, and nothing else does.
 *
 * COST. Three field reads for each page asked.
 *
 * DAM: no clock, no state.
 */
import { APERTURE_RANKS, type ApertureRank } from "../modules/aperture.js";
import type { TW5FilterOperator, TW5FilterSource, TW5WidgetInstance } from "../types/tiddlywiki.js";

interface FieldWiki { getTiddler(title: string): { fields?: Record<string, unknown> } | undefined }

export const LENS_STATE = "$:/temp/lares/aperture/", LENS_DEFAULT = "$:/config/lares/aperture", RIVER_STATE = "$:/temp/lares/river/";

const isRank = (word: unknown): word is ApertureRank => (APERTURE_RANKS as readonly unknown[]).includes(word);

export function larLens(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: FieldWiki; widget?: TW5WidgetInstance }): string[] {
  const part = operator.operand ?? "";
  if (part !== "" && part !== "folded") throw new Error(`[lar-lens] no such part "${part}" — this operator answers a grain, or folded`);
  const field = (title: string, name: string): unknown => options.wiki.getTiddler(title)?.fields?.[name];
  const story = options.widget?.getVariable("tv-story-list") || "$:/StoryList";
  const history = options.widget?.getVariable("tv-history-list") || "$:/HistoryList";
  const pressed = field(LENS_STATE + story, "text"), standing = field(LENS_DEFAULT, "text");
  const lens: ApertureRank = isRank(pressed) ? pressed : isRank(standing) ? standing : "arc";
  const rests = field(RIVER_STATE + story, "text") === "rests";
  const reading = rests ? field(history, "current-tiddler") : undefined;
  const results: string[] = [];
  source((_tiddler, title: string) => {
    const folded = rests && title !== reading;
    if (part === "folded") { if (folded) results.push(title); return; }
    results.push(folded && lens !== "pulse" ? "beat" : lens);
  });
  return results;
}

// The operator's name is its EXPORTED name (lar-uri states the law); a dot needs the string form.
export { larLens as "lar.lens" };
