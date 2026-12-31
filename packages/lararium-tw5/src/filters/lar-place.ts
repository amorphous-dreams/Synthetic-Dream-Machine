/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-place
type: application/javascript
module-type: filteroperator
\*/
/**
 * What a word means in this reader's own book of things, by the one walk every vessel takes (`place-book`):
 *
 *   [<word>lar.place[wiki]]       -> the id of the thing this reader calls by that word; an id answers with the thing it leads to
 *   [<word>lar.place:why[wiki]]   -> why no single id answers: `no-such-name`, `not-here-yet`, `several` or `unread-page`
 *
 * The operand says what the word names (`realm`, `wiki`, `bag` or `circle`), a wiki where it stands blank. Two things under one word
 * answer both ids, and a hand chooses. A miss in a book whose own circle's page has not come reads `not-here-yet`, so nobody makes a
 * thing twice because a device joined a moment ago.
 *
 * DAM: no clock, no state, no document; the wiki's own pages answer.
 */
import { comeBook, walk, type Page, type PlaceBook, type ThingKind, type Walked } from "@lararium/mesh/place-book";
import { ownCircle } from "@lararium/mesh/thing-id";

interface BookWiki { allTitles(): string[]; getTiddler(title: string): { fields: Record<string, unknown> } | undefined }
type Source = (callback: (tiddler: unknown, title: string) => void) => void;

const HERE = "here";

/** Where one word leads in this wiki's book. */
export function placeOf(wiki: BookWiki, names: ThingKind, word: string): Walked {
  const book: PlaceBook = { titles: () => wiki.allTitles(), page: (title) => wiki.getTiddler(title)?.fields as Page | undefined };
  const got = walk(() => book, HERE, [{ names, word }]);
  return "stopped" in got && got.stopped === "no-such-name" && comeBook(book, ownCircle) === null ? { ...got, stopped: "not-here-yet" } : got;
}

function larPlace(source: Source, operator: { readonly operand: string; readonly suffix?: string }, { wiki }: { wiki: BookWiki }): string[] {
  const out: string[] = [], names = (operator.operand || "wiki") as ThingKind;
  source((_tiddler, word) => {
    const got = placeOf(wiki, names, word);
    if (operator.suffix === "why") { if ("stopped" in got) out.push(got.stopped); }
    else if ("route" in got && !("stopped" in got)) out.push(got.route.at(-1)!);
    else if ("stopped" in got && got.stopped === "several") out.push(...got.ids);
  });
  return out;
}

export { larPlace as "lar.place" };
