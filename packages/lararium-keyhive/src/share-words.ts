/**
 * WORDS IN, IDS INSIDE, WORDS OUT. A share entry names its wiki by its maker's word, and the wiki stands under its id, so each landing
 * asks the maker's own book what the word means and answers in the words it was asked in. The file outlives a founding, which may give
 * the wiki another id. A word the maker's book gives to two wikis turns to neither: the entry stands as typed and its share waits.
 * A house canon wiki, a bag, and a word no book holds stand as typed.
 */
import { shareEntryKey, type ShareEntry } from "@lararium/mesh/share-config";
import { spellsId } from "@lararium/mesh/place-book";

/** One lit face's own words for the wikis they made, by id (`FaceBook.words`). */
export interface MakerWords { readonly key: string; readonly words: ReadonlyMap<string, string> }

/** The one wiki a maker's word names; null where their book holds none, or two. */
const idOfWord = (words: ReadonlyMap<string, string>, word: string): string | null => {
  const ids = [...words].filter(([, said]) => said.toLowerCase() === word.toLowerCase()).map(([id]) => id);
  return ids.length === 1 ? ids[0]! : null;
};

export interface SharesTurned {
  readonly entries: ShareEntry[];
  /** An entry's key or slug as a person typed it, as its turned entry reads it. */
  readonly keyOf: (typed: string) => string;
  /**
   * The household's wikis that may take the default seat for every face. UNKNOWN NEVER READS AS EVERYBODY: an id no lit book gives a word
   * stays with its maker, and so does one whose word an entry wears that turned to no id, since that entry may narrow it.
   */
  readonly household: (slugs: readonly string[]) => string[];
  /** An answer of the landing with each id, alone or under its owner's key, said as the word that was typed. */
  readonly said: <T>(answer: T) => T;
}

export function sharesById(entries: readonly ShareEntry[], makers: readonly MakerWords[]): SharesTurned {
  const wordOf = new Map(makers.flatMap((maker) => [...maker.words]));
  const keys = new Map<string, string>(), words = new Map<string, string>(wordOf);
  const turned = entries.map((entry): ShareEntry => {
    if (entry.kind !== "wiki" || spellsId(entry.slug)) return entry;
    const asked = entry.owner ? makers.filter((maker) => maker.key === entry.owner) : makers;
    const ids = [...new Set(asked.flatMap((maker) => idOfWord(maker.words, entry.slug) ?? []))];
    if (ids.length !== 1) return entry;
    const own = { ...entry, slug: ids[0]! }, [typed, runs] = [shareEntryKey(entry), shareEntryKey(own)];
    keys.set(typed, runs); words.set(runs, typed); words.set(own.slug, entry.slug);
    return own;
  });
  // A bare word leads to its entry only where one entry alone wears it.
  for (const [at, entry] of entries.entries()) if (!keys.has(entry.slug) && entries.filter((other) => other.slug === entry.slug).length === 1) keys.set(entry.slug, shareEntryKey(turned[at]!));
  const unclear = new Set(turned.flatMap((entry) => entry.kind === "wiki" && !spellsId(entry.slug) ? [entry.slug.toLowerCase()] : []));
  const household = (slugs: readonly string[]): string[] => slugs.filter((slug) => {
    if (!spellsId(slug)) return true;
    const word = wordOf.get(slug);
    return word !== undefined && !unclear.has(word.toLowerCase());
  });
  const said = (value: unknown): unknown => typeof value === "string" ? words.get(value) ?? value
    : Array.isArray(value) ? value.map(said)
    : value !== null && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, held]) => [key, said(held)])) : value;
  return { entries: turned, keyOf: (typed) => keys.get(typed) ?? typed, household, said: said as SharesTurned["said"] };
}
