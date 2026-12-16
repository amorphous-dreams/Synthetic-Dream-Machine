/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/meme-grade-hand
type: application/javascript
module-type: startup
\*/
/**
 * meme-grade-hand — THE GRADING HAND kilo's `grade` pass routes to (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo #/passes
 * `grade`). Kilo's pass lays one grade msg under a composed root whose slot child moved (`../grade-pass.ts`); this hand hears that
 * msg land, awaits the grader (`../meme-grade.ts`, `gradeComposedRoot`) over the root's current render, and raises or clears the
 * one Alert rail (`surfaceMemeAlert`). Passes route; hands act: the await lives here, never inside a pass. The hand loads in every
 * wiki and acts only on a grade msg, which lands only where the wiki's kilo pointer names `grade`.
 */
import { wikiMemeSink } from "../place-meme.js";
import { armGradeHand, type GradeHandWiki } from "../meme-grade.js";

declare const $tw: { wiki?: GradeHandWiki & { allTitles(): string[] } } | undefined;

export const name = "lararium-meme-grade-hand";
export const after = ["startup"];
export const synchronous = true;

export function startup(): void {
  const wiki = typeof $tw === "undefined" ? undefined : $tw?.wiki;
  if (!wiki || typeof wiki.addEventListener !== "function") return;
  armGradeHand(wiki, wikiMemeSink(wiki as never));
}
