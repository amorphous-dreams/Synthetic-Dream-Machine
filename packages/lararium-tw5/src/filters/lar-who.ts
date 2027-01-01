/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-who
type: application/javascript
module-type: filteroperator
\*/
/**
 * The reader's book of people, read by the one rule every slot reads by (`names-at-the-shore`):
 *
 *   [<word>lar.who.name[]]   -> the name this reader sees for an id; an unknown id shortens, any other word stands
 *   [<word>lar.who.ids[]]    -> the ids a typed word means: an id means itself, a name every id the book gives it
 *
 * A person signs by another id in each wiki, and the book gives them all one name, so one name may answer several ids.
 */
import { keyShaped, readSlot } from "@lararium/mesh/names-at-the-shore";
import { shortKey } from "@lararium/mesh/name-for";

const BOOK = "$:/lares/names/";
interface BookWiki { getTiddler(title: string): { fields: Record<string, unknown> } | undefined; filterTiddlers(filter: string): string[] }
type Source = (callback: (tiddler: unknown, title: string) => void) => void;

const nameOf = (id: string, wiki: BookWiki): string | null => (keyShaped(id) ? String(wiki.getTiddler(BOOK + id)?.fields["caption"] ?? "").trim() || null : null);

/** The ids a word means in this wiki's book. */
export function idsNamed(word: string, wiki: BookWiki): string[] {
  if (keyShaped(word)) return [word];
  const held = wiki.filterTiddlers(`[all[tiddlers]prefix[${BOOK}]]`).map((title) => title.slice(BOOK.length)).filter(keyShaped).sort();
  const things = held.flatMap((id) => { const petname = nameOf(id, wiki); return petname === null ? [] : [{ thing: id, petname }]; });
  const got = readSlot(word, { here: null, things, holds: () => null, idOf: (id) => id });
  return got.found === "one" ? [got.thing] : got.found === "several" ? [...got.things] : [];
}

const each = (source: Source, read: (word: string) => readonly string[]): string[] => { const out: string[] = []; source((_tiddler, title) => { out.push(...read(title)); }); return out; };
const names = (source: Source, _operator: unknown, { wiki }: { wiki: BookWiki }): string[] => each(source, (word) => [nameOf(word, wiki) ?? (keyShaped(word) ? shortKey(word) : word)]);
const ids = (source: Source, _operator: unknown, { wiki }: { wiki: BookWiki }): string[] => each(source, (word) => idsNamed(word, wiki));

export { names as "lar.who.name", ids as "lar.who.ids" };
