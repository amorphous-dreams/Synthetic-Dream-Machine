/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-book
type: application/javascript
module-type: filteroperator
\*/
/**
 * lar-book: the keys the READER's name book names, ordered by name.
 *
 *   [lar.book[]]   -> each key with a name at `$:/lares/names/<key>`
 *
 * The book stands in the face's wiki alone, so this reads the engine's own store whichever wiki asks: a wiki beside answers its
 * book entries by title and lists none (`beside-store.ts`), and the pen still offers the reader's names there. It answers keys,
 * never names; `lar.who` says each key's name.
 *
 * DAM: no clock, no state; one pass of the store's titles.
 */
import type { TW5FilterSource } from "../types/tiddlywiki.js";

/** One key's entry in the reader's name book. */
export const BOOK = "$:/lares/names/";
const KEY = /^[0-9a-f]{12}$/;

export interface BookWiki {
  allTitles(): string[];
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
}
declare const $tw: { readonly wiki: BookWiki };

/** Each key the book names, with its name. */
export function bookOf(wiki: BookWiki): Array<{ key: string; name: string }> {
  return wiki.allTitles().filter((title) => title.startsWith(BOOK) && KEY.test(title.slice(BOOK.length)))
    .map((title) => ({ key: title.slice(BOOK.length), name: String(wiki.getTiddler(title)?.fields["text"] ?? "").trim() }))
    .filter((entry) => entry.name !== "")
    .sort((a, b) => a.name.localeCompare(b.name) || a.key.localeCompare(b.key));
}

function larBook(_source: TW5FilterSource): string[] { return bookOf($tw.wiki).map((entry) => entry.key); }

export { larBook as "lar.book" };
