/**
 * words-in-vessel — the word a person reads for each wiki somebody handed them, by their own names book. An address opens in the page, which
 * stands as the face's daemon wiki and holds that book (lar:///ha.ka.ba/memory/forge/design/a-wiki-asks-and-holds-no-copy).
 *
 * DAM: no clock, no state, no engine; the caller names the book and the wikis at each ask.
 */
import { bookReader } from "@lararium/mesh/book-reader";
import type { HandedWiki } from "@lararium/mesh/handed-wiki";
import type { PlaceBook } from "@lararium/mesh/place-book";

/** A face's own book (null until it came), every wiki this vessel names, and those somebody handed over. */
export interface NamesHere { readonly mine: PlaceBook | null; readonly wikis: readonly string[]; readonly handed: readonly HandedWiki[] }

/** Each handed wiki's word, by its id: a word that leads to it alone here, or the id itself. */
export function wordsInVessel({ mine, wikis, handed }: NamesHere): Record<string, string> {
  const names = bookReader({ mine, handed, house: wikis });
  return Object.fromEntries(handed.flatMap(({ slug }) => { const said = names.wordOf(slug); return said === null ? [] : [[slug, said.slug]]; }));
}
