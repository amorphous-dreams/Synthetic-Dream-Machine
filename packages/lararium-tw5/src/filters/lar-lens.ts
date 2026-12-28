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
 *   [[$:/config/garden/depth]lar.lens[drawn]]                     -> beat     the grain this page's kind draws at
 *   [[any title]lar.lens[window]]                                 -> arc      the window's own lens, whatever folds
 *
 * WHAT A KIND DRAWS (`drawn`). A document draws at every grain. A record holds a value and a tool draws its own body: each
 * knows a pulse and a card of its own (templates/grain/beat-record, beat-tool) and stands whole at every wider grain, so for
 * those two kinds measure and theme answer arc.
 *
 * THE WINDOW'S LENS. `$:/temp/lares/aperture/<story list>` holds the river dial's stop; `$:/config/lares/aperture` holds the
 * face's default; arc where neither names a grain of the dial. The story list comes from `tv-story-list`, which the core's
 * navigator sets for every river, so each window and each river inside one reads its own.
 *
 * A CARD'S OWN STOP. `$:/temp/lares/aperture-card/<story list>/<page>` holds the stop a card's own dial pressed, and it stands
 * over the window's lens for that card in that river; a draft reads its page's. The river dial clears these, so every card
 * answers the river's stop again.
 *
 * A RIVER RESTS AT BEAT. Where `$:/temp/lares/river/<story list>` reads `rests`, the page under reading stands at the window's
 * lens and every other page folds to a card: beat, or pulse where the window's lens itself stands at pulse. The page under
 * reading reads as the `current-tiddler` field of the window's history list (`tv-history-list`), which the core writes at every
 * navigation: so a press or a followed link moves the fold, and nothing else does. A draft folds or stands as the page it
 * drafts does (its `draft.of` field), since the pencil swaps a page for its draft without a navigation.
 *
 * COST. Four field reads for each page asked; `drawn` also reads the page's kind (`lar.kind`: its fields and tags).
 *
 * DAM: no clock, no state.
 */
import { APERTURE_RANKS, type ApertureRank } from "../modules/aperture.js";
import { viewKindOf } from "./lar-kind.js";
import type { TW5FilterOperator, TW5FilterSource, TW5Wiki, TW5WidgetInstance } from "../types/tiddlywiki.js";

export const LENS_STATE = "$:/temp/lares/aperture/", LENS_DEFAULT = "$:/config/lares/aperture", RIVER_STATE = "$:/temp/lares/river/", CARD_STATE = "$:/temp/lares/aperture-card/";

const isRank = (word: unknown): word is ApertureRank => (APERTURE_RANKS as readonly unknown[]).includes(word);

export function larLens(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki; widget?: TW5WidgetInstance }): string[] {
  const part = operator.operand ?? "";
  if (part !== "" && part !== "folded" && part !== "drawn" && part !== "window") throw new Error(`lar.lens[${part}] names no such part; write lar.lens[], lar.lens[folded], lar.lens[drawn] or lar.lens[window]`);
  const field = (title: string, name: string): unknown => (options.wiki.getTiddler(title)?.fields as Record<string, unknown> | undefined)?.[name];
  const story = options.widget?.getVariable("tv-story-list") || "$:/StoryList";
  const history = options.widget?.getVariable("tv-history-list") || "$:/HistoryList";
  const pressed = field(LENS_STATE + story, "text"), standing = field(LENS_DEFAULT, "text");
  const lens: ApertureRank = isRank(pressed) ? pressed : isRank(standing) ? standing : "arc";
  const rests = field(RIVER_STATE + story, "text") === "rests";
  const reading = rests ? field(history, "current-tiddler") : undefined;
  const results: string[] = [];
  source((tiddler, title: string) => {
    if (part === "window") { results.push(lens); return; }
    const drafted = (tiddler?.fields as Record<string, unknown> | undefined)?.["draft.of"];
    const page = typeof drafted === "string" && drafted !== "" ? drafted : title;
    const folded = rests && page !== reading;
    if (part === "folded") { if (folded) results.push(title); return; }
    const own = field(`${CARD_STATE}${story}/${page}`, "text"), stop = isRank(own) ? own : lens;
    const grain = folded && stop !== "pulse" ? "beat" : stop;
    if (part === "drawn" && grain !== "pulse" && grain !== "beat" && viewKindOf(options.wiki, title, tiddler ?? undefined) !== "document") { results.push("arc"); return; }
    results.push(grain);
  });
  return results;
}

// The operator goes by its EXPORTED name (lar-uri states the law); a dot needs the string form.
export { larLens as "lar.lens" };
