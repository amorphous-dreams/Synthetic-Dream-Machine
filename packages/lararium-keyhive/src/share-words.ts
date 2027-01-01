/**
 * WORDS IN, IDS INSIDE, WORDS OUT. A share entry names its wiki or its bag by its maker's word, and the thing stands under its id, so each landing
 * asks the maker's own book what the word means and answers in the words it was asked in. An entry a landing read once holds the id, and
 * the id decides from there, and an id no book holds waits and never falls back to its word.
 *
 * ONE SPACE HOLDS ONE GUEST LIST. Where a maker said two of their wikis hold one space, each share of either leads to the one, and each
 * guest keeps the right they came with. A gathering the house made of a matching word moves no guest, since nobody asked the maker; an
 * entry that narrows one of those keeps the others shut with it.
 *
 * A word the maker's book gives to two wikis turns to neither: the entry stands as typed and its share waits.
 * A house canon wiki and a word no book holds stand as typed.
 */
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { parseShareFilter, shareEntryKey, shareFilterOf, type ShareEntry } from "@lararium/mesh/share-config";
import { spellsId } from "@lararium/mesh/place-book";

/** One lit face's own words for the wikis they made, by id (`FaceBook.words`). */
export interface MakerWords {
  readonly key: string;
  readonly words: ReadonlyMap<string, string>;
  /** Their own words for the bags they made, by id (`FaceBook.bags`). */
  readonly bags?: ReadonlyMap<string, string>;
  /** Each of their wikis gathered into another, with the one it goes on as (`FaceBook.joined`). */
  readonly joined?: ReadonlyMap<string, string>;
  /** Each of their wikis they said holds one space with another, with the one it goes on as (`FaceBook.oneSpace`). */
  readonly oneSpace?: ReadonlyMap<string, string>;
}

/** The one wiki a maker's word names; null where their book holds none, or two. */
export const idOfWord = (words: ReadonlyMap<string, string>, word: string): string | null => {
  const ids = [...words].filter(([, said]) => said.toLowerCase() === word.toLowerCase()).map(([id]) => id);
  return ids.length === 1 ? ids[0]! : null;
};

const both = (a: string, b: string): string => { const [x, y] = [parseShareFilter(a), parseShareFilter(b)]; return shareFilterOf(x.all || y.all, [...x.names, ...y.names]); };

export interface SharesTurned {
  readonly entries: ShareEntry[];
  /** What each entry's own record wants to hold: the id, and the word its maker uses, where either reads otherwise there. */
  readonly wikis: ReadonlyArray<{ readonly at: string; readonly wiki: string; readonly word: string }>;
  /** A turned entry as it read in each wiki that went into its one space, so an unshare ends the seats given there. */
  readonly before: (entry: ShareEntry) => ShareEntry[];
  /** An entry's key or slug as a person typed it, as its turned entry reads it. */
  readonly keyOf: (typed: string) => string;
  /**
   * The household's wikis that may take the default seat for every face. UNKNOWN NEVER READS AS EVERYBODY: an id no lit book gives a word
   * stays with its maker, and so does one whose word an entry wears that turned to no id, since that entry may narrow it. An id an entry
   * names takes no default either, whoever the entry calls its owner: that entry alone says who reads it. An entry whose id no lit book holds
   * may narrow any wiki its maker renamed, so each of theirs that no entry names stays home; where no face here is its maker, everybody's does.
   */
  readonly household: (slugs: readonly string[], ownerOf?: (word: string) => string | null) => string[];
  /** The word a wiki's maker calls it by; null where no lit book says. */
  readonly wordOf: (id: string) => string | null;
  /** An answer of the landing with each id, alone or under its owner's key, said as the word that was typed. */
  readonly said: <T>(answer: T) => T;
}

/** `house`: the key of each face of this house, lit or dark. */
export function sharesById(entries: readonly ShareEntry[], makers: readonly MakerWords[], house: readonly string[] = makers.map((maker) => maker.key)): SharesTurned {
  const wordOf = new Map(makers.flatMap((maker) => [...maker.words]));
  const keys = new Map<string, string>(), words = new Map<string, string>([...wordOf, ...makers.flatMap((maker) => [...maker.bags ?? []])]);
  const wikis: Array<{ at: string; wiki: string; word: string }> = [];
  const one = new Map(makers.flatMap((maker) => [...maker.oneSpace ?? []]));
  const turned = entries.map((entry): ShareEntry => {
    if (spellsId(entry.slug)) return entry;
    // A bag's word means the maker's own bag of that word, else the bag their wiki of that word keeps its pages in.
    const wornByBag = (maker: MakerWords): boolean => entry.wiki === undefined ? [...maker.bags?.values() ?? []].some((said) => said.toLowerCase() === entry.slug.toLowerCase()) : maker.bags?.has(entry.wiki) === true;
    const wordsOf = (maker: MakerWords): ReadonlyMap<string, string> => entry.kind === "bag" && wornByBag(maker) ? maker.bags! : maker.words;
    const asked = entry.owner ? makers.filter((maker) => maker.key === entry.owner) : makers;
    const ids = entry.wiki === undefined ? [...new Set(asked.flatMap((maker) => idOfWord(wordsOf(maker), entry.slug) ?? []))] : [one.get(entry.wiki) ?? entry.wiki];
    if (ids.length !== 1) return entry;
    const word = asked.flatMap((maker) => wordsOf(maker).get(ids[0]!) ?? [])[0]?.toLowerCase() ?? entry.slug;
    if (entry.wiki !== ids[0] || word !== entry.slug) wikis.push({ at: shareEntryKey(entry), wiki: ids[0]!, word });
    const own = { ...entry, slug: ids[0]! }, [typed, runs] = [shareEntryKey(entry), shareEntryKey(own)];
    keys.set(typed, runs); words.set(runs, typed); words.set(own.slug, entry.slug);
    return own;
  });
  // A bare word leads to its entry only where one entry alone wears it.
  for (const [at, entry] of entries.entries()) if (!keys.has(entry.slug) && entries.filter((other) => other.slug === entry.slug).length === 1) keys.set(entry.slug, shareEntryKey(turned[at]!));
  const unclear = new Set(turned.flatMap((entry) => entry.kind === "wiki" && !spellsId(entry.slug) ? [entry.slug.toLowerCase()] : []));
  const on = new Map(makers.flatMap((maker) => [...maker.joined ?? []])), goesOnAs = (id: string): string => on.get(id) ?? id;
  // Two shares that lead to one space read as one guest list, in the first one's place.
  const lists = new Map<string, ShareEntry>();
  for (const entry of turned) {
    const key = `${entry.kind} ${shareEntryKey(entry)}`, held = lists.get(key);
    lists.set(key, held === undefined || !spellsId(entry.slug) ? entry : { ...held, read: both(held.read, entry.read), write: both(held.write, entry.write) });
  }
  // A wiki and the bag it keeps its pages in wear one id, and one thing takes one guest list: two would end each other's seats.
  const kinds = new Map<string, number>();
  for (const [at, entry] of turned.entries()) {
    const key = shareEntryKey(entry), first = kinds.get(key);
    if (first === undefined) { kinds.set(key, at); continue; }
    if (turned[first]!.kind !== entry.kind) throw new VerbRefusal("share-entry-twice", `share-entry-twice: "${entries[first]!.slug}" and "${entries[at]!.slug}" lead to one wiki and its own bag; sharing the wiki already opens its bag, so take out the entry that no longer holds`);
  }
  const before = (entry: ShareEntry): ShareEntry[] => [...one].filter(([, on]) => on === entry.slug).map(([id]) => ({ ...entry, slug: id })).sort((a, b) => (a.slug < b.slug ? -1 : 1));
  const named = new Set(turned.flatMap((entry) => entry.kind === "wiki" ? [goesOnAs(entry.slug)] : []));
  const holds = (maker: MakerWords, wiki: string): boolean => maker.words.has(goesOnAs(wiki));
  const strays = entries.filter((entry) => entry.kind === "wiki" && entry.wiki !== undefined && !makers.some((maker) => holds(maker, entry.wiki!)));
  const mayHold = (wiki: string): boolean => strays.some(({ owner }) => owner === undefined || !house.includes(owner) || makers.some((maker) => maker.key === owner && holds(maker, wiki)));
  // A folder's word turns to the id its maker's book gives it. Where two makers wear one word, the folder's own maker (`ownerOf`) says which.
  const idsAt = (word: string, owner: string | null): string[] => {
    if (spellsId(word)) return [word];
    const wearing = makers.filter((maker) => idOfWord(maker.words, word) !== null);
    const meant = wearing.length > 1 ? wearing.filter((maker) => maker.key === owner) : wearing;
    return wearing.length === 0 ? [word] : meant.map((maker) => idOfWord(maker.words, word)!);
  };
  const household = (slugs: readonly string[], ownerOf: (word: string) => string | null = () => null): string[] => slugs.flatMap((slug) => idsAt(slug, ownerOf(slug))).filter((slug) => {
    if (!spellsId(slug)) return true;
    const runs = goesOnAs(slug), word = wordOf.get(runs);
    if (named.has(runs) || mayHold(runs)) return false;
    return word !== undefined && !unclear.has(word.toLowerCase());
  });
  // A share the file lost has no entry to learn from, so its key speaks the word its maker's book gives the id.
  const byBook = (key: string): string => { const cut = key.lastIndexOf("/") + 1, word = cut > 0 && spellsId(key.slice(cut)) ? wordOf.get(key.slice(cut)) : undefined; return word === undefined ? key : key.slice(0, cut) + word; };
  const said = (value: unknown): unknown => typeof value === "string" ? words.get(value) ?? byBook(value)
    : Array.isArray(value) ? value.map(said)
    : value !== null && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, held]) => [key, said(held)])) : value;
  return { entries: [...lists.values()], wikis, before, keyOf: (typed) => keys.get(typed) ?? typed, household, wordOf: (id) => wordOf.get(goesOnAs(id)) ?? null, said: said as SharesTurned["said"] };
}
