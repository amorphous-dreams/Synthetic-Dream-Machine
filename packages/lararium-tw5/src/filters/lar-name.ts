/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-name
type: application/javascript
module-type: filteroperator
\*/
/**
 * lar-name — the one name a page goes by, as one string.
 *
 *   [[lar:///ha.ka.ba/garden/notes/first-seed]lar.name[]]         -> first-seed
 *   [[lar:///ha.ka.ba/garden/notes/first-seed#/entry]lar.name[]]  -> first-seed#/entry
 *   [[lar:///ha.ka.ba/garden/ledger/first-frost]lar.name[]]       -> First Frost      (the page declares `lar-name`)
 *   [[Room 4]lar.name[]]                                          -> Room 4
 *   [[Draft of 'lar:///ha.ka.ba/garden/notes/first-seed']lar.name[]] -> draft of first-seed   (the `draft.of` field decides)
 *
 * The frame's headline falls down a gradient through the core's title cascade (templates/frame): a name the page declares in
 * `lar-name`, then an address's last segment as written with its fragment, then the core's own drawing of the title. This
 * operator walks the same three rungs and answers the words alone, for every place that draws a page by one string: a link
 * with no words of its own (widgets/name-link), a list, a window's title bar, a graph node's label.
 *
 * A DRAFT GOES BY WHOSE DRAFT IT HOLDS: "draft of" and the name of the page its `draft.of` field names, read one step deep.
 * The step leads the declared name, since a draft copies its page's fields and would otherwise wear its page's name whole.
 * A KEPT COPY (`lar-conflict-words`) holds words a person has yet to place, and goes by "kept copy of" its page. A draft of another
 * wiki's page names that wiki too: "draft of Soup in camp".
 *
 * Every title answers exactly one name, so a list keeps its length. A title outside the address grammar, a `$:/` title and a
 * title that holds no page each answer themselves; an address that holds no page still answers its last segment.
 *
 * A SENTENCE OF THE HOUSE (`[<words>lar.name:said[]]`) stays whole, and each wiki it names by id goes by the reader's own word.
 *
 * COST. Two field reads, a third for a draft, and one pass of the one address reader over the title. No draw scans the store or parses a text.
 *
 * DAM: no clock, no state; imports the one address reader through lar-uri.
 */
import { qualifiedLarOf } from "@lararium/mesh/realm-prefix";
import { nameOf } from "./lar-uri.js";
import { isFarPage, placeOfAddress } from "../beside-scope.js";
import { sentenceShown, wikiNameHere, type PageNamesWiki } from "../page-names.js";
import type { TW5FilterOperator, TW5FilterSource } from "../types/tiddlywiki.js";

/** What a wiki must answer for a name: one tiddler's fields, and the page's book of wikis for a page that stands elsewhere. */
export interface NamingWiki extends PageNamesWiki { getTiddler(title: string): { fields: Record<string, unknown> } | undefined }

/** The words that lead a draft's name. */
export const DRAFT_LEAD = "draft of ";

/** The words that lead a kept copy's name. */
export const KEPT_LEAD = "kept copy of ";

/** The name of one title: a draft's or kept copy's lead and its page's name, else the name the page itself goes by. */
export function nameOfTitle(wiki: NamingWiki, title: string): string {
  const fields = wiki.getTiddler(title)?.fields, began = fields?.["draft.of"];
  if (typeof began !== "string" || began === "") return ownName(wiki, title);
  return `${fields?.["lar-conflict-words"] === undefined ? DRAFT_LEAD : KEPT_LEAD}${isFarPage(began) ? farName(wiki, began) : ownName(wiki, began)}`;
}

/** A page of another wiki: its own name there, and that wiki's. */
function farName(wiki: NamingWiki, address: string): string {
  const place = placeOfAddress(address);
  if (place === null || place.title === "") return ownName(wiki, address);
  return `${ownName({ getTiddler: () => wiki.getTiddler(address) }, place.title)} in ${wikiNameHere(place.word, wiki)}`;
}

/** A page's own name: the declared name, the address's last segment and fragment, or the title itself. */
function ownName(wiki: Pick<NamingWiki, "getTiddler">, title: string): string {
  const declared = wiki.getTiddler(title)?.fields["lar-name"];
  if (typeof declared === "string" && declared !== "") return declared;
  const lar = qualifiedLarOf(title);
  if (lar === null) return title;
  const name = nameOf(lar);
  return name === "" ? title : `${name}${lar.fragment ? `#${lar.fragment}` : ""}`;
}

export function larName(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: NamingWiki }): string[] {
  const results: string[] = [];
  const read = operator.suffix === "said" ? sentenceShown : (title: string, wiki: NamingWiki): string => nameOfTitle(wiki, title);
  source((_tiddler, title: string) => { results.push(read(title, options.wiki)); });
  return results;
}

// The operator's name is its EXPORTED name (lar-uri states the law); a dot needs the string form.
export { larName as "lar.name" };
