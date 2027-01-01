/**
 * book-reader: one reader of names, for every door alike.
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
 * NOBODY TAKES A WORD BY PUBLISHING IT. A word the house keeps, or one a standing wiki of this house wears, stays the house's. A word something else
 * wore before counts as two things under one word, so an old link of mine never turns to somebody's newer wiki: both answer, and a person picks.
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
import { answersFor, idsCalled, linksOf, livingLink, NAMES_BOOK, spellsId, titleList, wordKey, type Page, type PlaceBook, type Walked } from "./place-book.js";
import { houseKeeps } from "./house-canon.js";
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
/** One of several things under one word. Its address may get saved, so it names no seat: `by`, who handed it over, rides beside it in words. */
export interface Sharer { readonly address: string; readonly by?: string }
/** Several things under one word, as a sentence lists them. */
export const sharersSaid = (several: readonly Sharer[]): string => several.map(({ address, by }) => (by === undefined ? address : `${address} (from ${by})`)).join(", ");
export interface BookReader {
  lead(asked: WordsAsked): Walked;
  /** Each of several wikis sharing this word, by an address that leads to it alone; empty where the word names one or none. */
  shared(asked: WordsAsked): readonly Sharer[];
  /** Every wiki `who` handed over that goes by this word, now or, where none does now, before. */
  from(who: string, wiki: string): readonly string[];
  wordOf(id: string): IslandWord | null;
  near(): readonly string[];
  /** Where this reader holds no book itself: put one word to whoever does. `reachAsking` hears it. */
  readonly ask?: ((asked: LeadAsked) => Promise<Led>) | undefined;
}

/** One word as somebody typed it, with the realm or the person it stood beside. */
export interface LeadAsked { readonly realm?: string; readonly who?: string; readonly wiki: string }
/** Where one word leads by a face's own book: one id, the several that share it, or none. `waits` says the book itself has not reached this device. */
export interface Led { readonly ids: readonly string[]; readonly several?: readonly Sharer[]; readonly waits?: true }

/** What a holder of names answers for one typed word: where that word leads, and nothing of any other. `waits` rides a miss alone. */
export function ledBy(names: BookReader, { realm = "", who = "", wiki }: LeadAsked, waits = false): Led {
  const at = who === "" ? landsOn(names.lead({ realm, wiki })) : null, ids = who === "" ? (at === null ? [] : [at]) : names.from(who, wiki), several = who === "" && at === null ? names.shared({ realm, wiki }) : [];
  return { ids, ...(several.length > 0 ? { several } : {}), ...(waits && ids.length === 0 && several.length === 0 ? { waits } : {}) };
}

/** `names` with what its holder answered so far: each word nobody asked about yet goes to `owes`. What `names` leads to by itself stands. */
export function readerHearing(names: BookReader, heard: (asked: LeadAsked) => Led | undefined, owes: (asked: LeadAsked) => void): BookReader {
  const led = (asked: LeadAsked): Led | undefined => { const got = heard(asked); if (got === undefined) owes(asked); return got; };
  const over = ({ realm = "", wiki = "" }: WordsAsked): Led | undefined => (landsOn(names.lead({ realm, wiki })) === null && (realm !== "" || wiki !== "") ? led({ ...(realm === "" ? {} : { realm }), wiki }) : undefined);
  return {
    ...names,
    lead: (asked) => {
      const got = over(asked);
      if (got?.ids.length === 1) return { route: [MY_BOOK, got.ids[0]!] };
      return got?.several === undefined ? names.lead(asked) : { stopped: "several", step: 0, route: [MY_BOOK], ids: [] };
    },
    shared: (asked) => over(asked)?.several ?? names.shared(asked),
    from: (who, wiki) => { const own = names.from(who, wiki); return own.length > 0 ? own : led({ who, wiki })?.ids ?? []; },
  };
}

/** The word a handed wiki arrives under: the one its maker published, or its id where the house keeps that word. */
const arrivesAs = (one: HandedWiki): string => { const word = calledOf(one); return houseKeeps(word) ? one.slug : word; };
const woreBefore = (one: HandedWiki): readonly string[] => (one.wore ?? []).filter((word) => !houseKeeps(wordKey(word)));

/** The reader's pages, with one in memory for each handed wiki they hold no page for. */
export function handedPages(mine: PlaceBook, handed: Iterable<HandedWiki>): PlaceBook {
  const laid = new Map<string, Page>(), held = new Set(mine.titles());
  for (const one of handed) {
    const title = NAMES_BOOK + one.slug;
    if (spellsId(one.slug) && !held.has(title)) laid.set(title, { title, names: "wiki", caption: arrivesAs(one), "found-by": one.maker, ...(woreBefore(one).length > 0 ? { wore: titleList(woreBefore(one)) } : {}) });
  }
  return { titles: () => [...held, ...laid.keys()], page: (title) => laid.get(title) ?? mine.page(title) };
}

/** A wiki as the house lists it: `called` reads my own word for it, `word` the one its maker published. */
export interface ListedWiki { readonly slug: string; readonly called?: string; readonly word?: string }
/** The list, where each of several wikis under one word says so (`twin`), whoever made it, so a page shows every one by its full address. */
export function twinsSaid<W extends ListedWiki>(wikis: readonly W[]): readonly (W & { readonly twin?: true })[] {
  const said = (one: W): string => one.called ?? one.word ?? one.slug, words = wikis.map((one) => [one.slug, said(one)] as const);
  return wikis.map((one) => (idsCalled(words, said(one)).length > 1 ? { ...one, twin: true as const } : one));
}

/** The word a door reads for the wiki it stands at; no realm wears it. */
const DOOR_WORD = "default";
/** The one thing some words lead to, or null where they lead to none or to several. */
export const landsOn = (got: Walked): string | null => ("stopped" in got ? null : got.route.at(-1) ?? null);

/**
 * WHERE A WORD LEADS, the one answer for a word that opens a wiki and a word that leaves with a page. `word` reads `<wiki>`, `<realm>:<wiki>` or
 * `<who>@<wiki>`; null says nothing here wears it, or several things do. A realm's own name opens its starting place where no wiki wears the word.
 */
export function placeAt(word: string, names: BookReader): string | null {
  const cut = word.indexOf(":"), realm = cut < 0 ? "" : word.slice(0, cut), rest = word.slice(cut + 1), at = rest.indexOf("@");
  return at < 0 ? landsOn(names.lead({ realm, wiki: rest })) : handedBy(rest.slice(0, at), rest.slice(at + 1), names);
}
/** The one wiki somebody handed over under a word, or null where they handed none or several. */
export const handedBy = (who: string, wiki: string, names: BookReader): string | null => { const ids = names.from(who, wiki); return ids.length === 1 ? ids[0]! : null; };

export function bookReader({ mine, handed = [], house = [], listed, realms = [], within = null }: NamesFrom): BookReader {
  const given = [...handed], stood = [...house], slugs = new Set(stood.filter((slug) => !spellsId(slug))), reached = new Set([...stood, ...given.map((one) => one.slug)]);
  const book = mine === null ? null : handedPages(mine, given), links = book === null ? [] : linksOf(book);
  const theirs: MakersWiki[] = within === null ? [] : given.filter((one) => one.maker === within).map((one) => ({ id: one.slug, words: [arrivesAs(one), ...woreBefore(one)] }));
  const missed = (got: Walked): boolean => "stopped" in got && (got.stopped === "no-such-name" || got.stopped === "not-here-yet");
  const held = new Set(mine?.titles() ?? []), arrived = new Set(given.map((one) => one.slug).filter((id) => !held.has(NAMES_BOOK + id)));
  /** The wiki a folder's realm names, where this reader reaches it. */
  const foldered = (realm: string, wiki: string): string | null => {
    const there = realm === "" ? [] : realms.filter((one) => one.maker !== true && wordKey(one.owner) === wordKey(realm));
    const named = wiki === "" ? there.find((one) => one.starts === true) ?? there.find((one) => one.slug === one.owner) : there.find((one) => wordKey(one.slug) === wordKey(wiki));
    if (named === undefined) return null;
    const runs = named.space ?? named.slug;
    return slugs.has(runs) || livingLink(links, runs) !== null ? runs : named.space === undefined ? landsOn(thingAt(book, { wiki: runs }, { within: theirs })) : null;
  };
  const from = (who: string, wiki: string): readonly string[] => {
    const made = new Set(realms.flatMap((one) => (one.maker === true && wordKey(one.owner) === wordKey(who) ? [one.space ?? one.slug] : []))), theirs = given.filter((one) => made.has(one.slug));
    const now = theirs.filter((one) => one.slug === wiki || wordKey(calledOf(one)) === wordKey(wiki) || realms.some((held) => held.maker === true && (held.space ?? held.slug) === one.slug && wordKey(held.slug) === wordKey(wiki)));
    return (now.length > 0 ? now : theirs.filter((one) => one.wore?.some((word) => wordKey(word) === wordKey(wiki)))).map((one) => one.slug).sort();
  };
  const lead = (asked: WordsAsked): Walked => {
    const realm = asked.realm ?? "", wiki = asked.wiki ?? "", home = realm !== "" && (wiki === "" || wordKey(wiki) === wordKey(realm)), lists = listed ? { listed } : {};
    const word = realm === "" ? wordKey(wiki) : home && wordKey(realm) !== DOOR_WORD ? wordKey(realm) : "", stands = slugs.has(word);
    const got = thingAt(stands ? mine : book, { realm, wiki }, { ...lists, within: theirs, arrived });
    if (!missed(got)) return got;
    // AN ID NEEDS NO BOOK: a wiki this house names or somebody handed over opens by its own id before the face's words came.
    if (mine === null && realm === "" && spellsId(wiki) && reached.has(wiki)) return { route: [MY_BOOK, wiki] };
    // A realm's own name in the wiki slot opens its home, unless a wiki standing there wears that word itself.
    const start = home && wiki !== "" ? thingAt(stands ? mine : book, { realm }, lists) : got;
    if (!missed(start)) return start;
    // A label that says where its realm starts stands ahead of the house's own wiki of that name.
    const labelled = foldered(realm, wiki);
    if (labelled !== null) return { route: [MY_BOOK, labelled] };
    if (stands) return { route: [MY_BOOK, word] };
    const folder = home ? foldered(realm, "") : realm === "" ? foldered(wiki, "") : null;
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
    if (link.names === "realm" && OWNER_PETNAME.test(word) && leadsTo(link.id, { realm: word })) return { owner: word, slug: word };
    if (word !== link.id && WIKI_WORD.test(word) && leadsTo(link.id, { wiki: word })) return { owner: null, slug: word };
    for (const at of WIKI_WORD.test(word) ? realmsWorn(link) : []) {
      const owner = wordKey(livingLink(links, at)?.word ?? "");
      if (OWNER_PETNAME.test(owner) && leadsTo(link.id, { realm: owner, wiki: word })) return { owner, slug: word };
    }
    // What this house's folders call it, where the book and its maker leave it no word.
    for (const { owner, slug } of realms.filter((one) => one.maker !== true && one.space === link.id)) {
      if (leadsTo(link.id, { wiki: slug })) return { owner: null, slug };
      if (leadsTo(link.id, { realm: owner, wiki: slug })) return { owner, slug };
    }
    return { owner: null, slug: link.id };
  };
  const near = (): readonly string[] => [...new Set([...slugs, ...links.filter((link) => answersFor(link, "wiki") && link.word !== "" && livingLink(links, link.id) === link).map((link) => link.word)])].sort();
  const makers = [...new Set(realms.flatMap((one) => (one.maker === true ? [one.owner] : [])))];
  const shared = (asked: WordsAsked): readonly Sharer[] => {
    const got = lead(asked), wiki = wordKey(asked.wiki ?? "");
    if (!("stopped" in got) || got.stopped !== "several") return [];
    return got.ids.map((id) => {
      if (asked.realm && got.step === 0) return { address: `${id}:lar://${wiki}/` };
      const word = wordOf(id), by = makers.find((name) => from(name, wiki).includes(id));
      return { address: `${word?.owner ? `${word.owner}:` : ""}lar://${word?.slug ?? id}/`, ...(by === undefined ? {} : { by }) };
    });
  };
  return { lead, shared, from, wordOf, near };
}
