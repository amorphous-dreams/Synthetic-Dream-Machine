/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-has
type: application/javascript
module-type: filteroperator
\*/
/**
 * lar-has — the slots one grain of the aperture dial names for a page, read off the page's own has-stack.
 *
 *   [[lar:///ha.ka.ba/garden/notes/first-seed]lar.has[measure]]         -> #/entry #/close          every top-level slot
 *   [[lar:///ha.ka.ba/garden/notes/first-seed]lar.has[beat]]            -> #/entry                  the first
 *   [[lar:///ha.ka.ba/garden/notes/first-seed]lar.has:first[#/entry]]   -> Entry · Seed words.      that slot's first line
 *
 * The page's grain templates (templates/grain) draw from this, and the doors' reads draw from the same stack
 * (`grain-parts.ts`), so a person's dial and a spirit's `aperture=` name the same parts.
 *
 * A page that holds no slot, or no text, answers nothing. A rank outside the dial throws, as a misspelled part of `lar.uri` does.
 *
 * THE STACK A DOOR READS. In the store a meme rests as a page record and one record per section, so the page's own text names
 * its sections by calls and holds none of their words. This operator recomposes the carrier from those records
 * (`expandMemeRefs`, the text a door's read measures) and reads the slots off that, so both roads scan the same text. A page
 * outside the carrier grammar reads by its own text.
 *
 * COST. One recomposition of one page from its records and one scan for slot marks, at a draw that would otherwise render
 * every one of those records.
 *
 * DAM: no clock, no state.
 */
import { expandMemeRefs, type TiddlerFields } from "../deserializer.js";
import { grainSlots } from "../grain-parts.js";
import { APERTURE_RANKS, type ApertureRank } from "../modules/aperture.js";
import type { TW5FilterOperator, TW5FilterSource } from "../types/tiddlywiki.js";

interface TextWiki { getTiddlerText(title: string): string | null | undefined; getTiddler(title: string): { fields?: TiddlerFields } | undefined }

export function larHas(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TextWiki }): string[] {
  const part = (operator.suffix ?? "").trim(), operand = operator.operand ?? "";
  if (part !== "" && part !== "first") throw new Error(`lar.has:${part}[] names no such part; write lar.has[${APERTURE_RANKS[2]}] or lar.has:first[#/slot]`);
  if (part === "" && !(APERTURE_RANKS as readonly string[]).includes(operand)) throw new Error(`lar.has[${operand}] names no such grain; write ${APERTURE_RANKS.map((rank) => `lar.has[${rank}]`).join(", ")}`);
  const results: string[] = [];
  source((_tiddler, title: string) => {
    const text = expandMemeRefs((at) => options.wiki.getTiddler(at)?.fields, title) ?? options.wiki.getTiddlerText(title) ?? "";
    if (text === "") return;
    if (part === "") { for (const slot of grainSlots(operand as ApertureRank, text)) results.push(slot.slot); return; }
    const first = grainSlots("arc", text).find((slot) => slot.slot === operand)?.first;
    if (first) results.push(first);
  });
  return results;
}

// The operator's name is its EXPORTED name (lar-uri states the law); a dot needs the string form.
export { larHas as "lar.has" };
