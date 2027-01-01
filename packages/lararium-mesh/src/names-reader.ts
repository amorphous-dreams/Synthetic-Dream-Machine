/**
 * names-reader: one reader of names, for every door alike.
 *
 *   lead     where an address's words lead (`thing-at`), with the house's own wikis beside the reader's pages
 *   wordOf   the word an address prints for an id, which leads back to that very id
 *   near     the words a refusal lists
 *
 * A DOOR SAYS WHERE ITS PAGES COME FROM, AND NOTHING ELSE: the browser and the daemon hold the face's own book, a wiki holds the copies laid in
 * it, a terminal asks the daemon. None of them sorts words, parts twins or makes up a longer name.
 *
 * WHAT SOMEBODY HANDED ME READS AS A PAGE (`handedPages`) and rests nowhere: the catalog holds it, and a page of my own for the same wiki stands
 * ahead of it, so the word I chose wins. A WIKI MY OWN OTHER FACE HANDED ME COUNTS AS HANDED. Each face's book belongs to that face alone, so the
 * engineer's `notes` opens the engineer's, whatever the steward calls theirs.
 *
 * A WIKI THE HOUSE STANDS MAY HOLD NO ID (the herm, the manual, every wiki of a house without a face): its slug serves as its word and its id.
 *
 * WHAT THIS HOUSE'S FOLDERS SAY COMES LAST (`realms`): a face reaches `kahu:garden` though another face made the realm and its own book holds no
 * page for it. A wiki somebody handed over answers beside its maker's name too (`from`), where the folders say who made it.
 *
 * Pure: no document, no disk, no clock.
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { calledOf, type HandedWiki, type IslandWord, type RealmWord } from "./island.js";
import { answersFor, linksOf, livingLink, NAMES_BOOK, spellsId, titleList, wordKey, type Page, type PlaceBook, type Walked } from "./place-book.js";
import { OWNER_PETNAME, WIKI_WORD } from "./realm-prefix.js";
import { realmsWorn } from "./stands-in.js";
import { MY_BOOK, thingAt, type ListedOf, type MakersWiki, type WordsAsked } from "./thing-at.js";

/** Where a reader's pages come from. */
export interface NamesFrom {
  /** The reader's own pages; null where their book has not come, or where nobody wears a face. */
  readonly mine: PlaceBook | null;
  readonly handed?: Iterable<HandedWiki>;
  /** The wikis this house stands by a word alone. */
  readonly house?: Iterable<string>;
  readonly listed?: ListedOf;
  /** The realms and makers this house's folders name. */
  readonly realms?: readonly RealmWord[];
  /** The page in hand came from this maker, so a word there means what they meant. */
  readonly within?: string | null;
}
export interface NamesReader {
  lead(asked: WordsAsked): Walked;
  /** Every wiki `who` handed over that goes by this word, now or, where none does now, before. */
  from(who: string, wiki: string): readonly string[];
  wordOf(id: string): IslandWord | null;
  near(): readonly string[];
}

/** The reader's pages, with one in memory for each handed wiki they hold no page for. */
export function handedPages(mine: PlaceBook, handed: Iterable<HandedWiki>): PlaceBook {
  const laid = new Map<string, Page>(), held = new Set(mine.titles());
  for (const one of handed) {
    const title = NAMES_BOOK + one.slug;
    if (spellsId(one.slug) && !held.has(title)) laid.set(title, { title, names: "wiki", caption: calledOf(one), "found-by": one.maker, ...(one.wore?.length ? { wore: titleList(one.wore) } : {}) });
  }
  return { titles: () => [...held, ...laid.keys()], page: (title) => laid.get(title) ?? mine.page(title) };
}

export function namesReader({ mine, handed = [], house = [], listed, realms = [], within = null }: NamesFrom): NamesReader {
  const given = [...handed], slugs = new Set([...house].filter((slug) => !spellsId(slug)));
  const book = mine === null ? null : handedPages(mine, given), links = book === null ? [] : linksOf(book);
  const theirs: MakersWiki[] = within === null ? [] : given.filter((one) => one.maker === within).map((one) => ({ id: one.slug, words: [calledOf(one), ...one.wore ?? []] }));
  const missed = (got: Walked): boolean => "stopped" in got && (got.stopped === "no-such-name" || got.stopped === "not-here-yet");
  /** The wiki a folder's realm names, where this reader reaches it. */
  const foldered = (realm: string, wiki: string): string | null => {
    const there = realm === "" ? [] : realms.filter((one) => one.maker !== true && wordKey(one.owner) === wordKey(realm));
    const held = wiki === "" ? there.find((one) => one.starts === true) ?? there.find((one) => one.slug === one.owner) : there.find((one) => wordKey(one.slug) === wordKey(wiki));
    const runs = held === undefined ? null : held.space ?? held.slug;
    return runs !== null && (slugs.has(runs) || livingLink(links, runs) !== null) ? runs : null;
  };
  const from = (who: string, wiki: string): readonly string[] => {
    const made = new Set(realms.flatMap((one) => (one.maker === true && wordKey(one.owner) === wordKey(who) ? [one.space ?? one.slug] : []))), theirs = given.filter((one) => made.has(one.slug));
    const now = theirs.filter((one) => one.slug === wiki || wordKey(calledOf(one)) === wordKey(wiki) || realms.some((held) => held.maker === true && (held.space ?? held.slug) === one.slug && wordKey(held.slug) === wordKey(wiki)));
    return (now.length > 0 ? now : theirs.filter((one) => one.wore?.some((word) => wordKey(word) === wordKey(wiki)))).map((one) => one.slug).sort();
  };
  const lead = (asked: WordsAsked): Walked => {
    const realm = asked.realm ?? "", wiki = asked.wiki ?? "", home = realm !== "" && (wiki === "" || wordKey(wiki) === wordKey(realm));
    const got = thingAt(book, { realm, wiki }, { ...(listed ? { listed } : {}), within: theirs });
    if (!missed(got)) return got;
    // A realm's own name in the wiki slot opens its home, unless a wiki standing there wears that word itself.
    const start = home && wiki !== "" ? thingAt(book, { realm }, listed ? { listed } : {}) : got;
    if (!missed(start)) return start;
    const word = wordKey(realm === "" ? wiki : home ? realm : "");
    if (slugs.has(word)) return { route: [MY_BOOK, word] };
    const folder = foldered(realm, home ? "" : wiki);
    if (folder !== null) return { route: [MY_BOOK, folder] };
    // A wiki that came with no realm still answers as the one of its own name.
    const alone = home ? thingAt(book, { wiki: realm }, { within: theirs }) : got;
    return missed(alone) ? got : alone;
  };
  const leadsTo = (id: string, asked: WordsAsked): boolean => { const got = lead(asked); return "route" in got && !("stopped" in got) && got.route.at(-1) === id; };
  const wordOf = (id: string): IslandWord | null => {
    if (slugs.has(id)) return { owner: null, slug: id };
    const link = livingLink(links, id);
    if (link === null) return null;
    const word = wordKey(link.word);
    if (!WIKI_WORD.test(word)) return { owner: null, slug: link.id };
    if (link.names === "realm" && OWNER_PETNAME.test(word) && leadsTo(link.id, { realm: word })) return { owner: word, slug: word };
    if (leadsTo(link.id, { wiki: word })) return { owner: null, slug: word };
    for (const at of realmsWorn(link)) {
      const owner = wordKey(livingLink(links, at)?.word ?? "");
      if (OWNER_PETNAME.test(owner) && leadsTo(link.id, { realm: owner, wiki: word })) return { owner, slug: word };
    }
    return { owner: null, slug: link.id };
  };
  const near = (): readonly string[] => [...new Set([...slugs, ...links.filter((link) => answersFor(link, "wiki") && link.word !== "" && livingLink(links, link.id) === link).map((link) => link.word)])].sort();
  return { lead, from, wordOf, near };
}
