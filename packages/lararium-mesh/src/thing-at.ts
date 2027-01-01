/**
 * thing-at: the thing an address leads to, for every door alike.
 *
 *   garden            my own book says what I call `garden`
 *   play:garden       my book says which realm I call `play`, and then which of the wikis standing there wears the word
 *   play:             the realm itself, whose home wiki goes by the same id
 *   id-…              the thing itself, in any slot and with no book at all
 *
 * ONE ROAD FROM A WORD TO AN ID. A page, a terminal, a verb and a filter each hold my book in their own way, and each asks here. Nothing
 * makes up a longer word to part two things: two things of one word answer both ids, and a person chooses.
 *
 * MY OWN THING KEEPS ITS WORD. Somebody who hands me a wiki chooses what it arrives as, so it must never draw a word of mine to itself.
 *
 * AN EARLIER WORD ANSWERS LAST, where nothing wears it now and one thing alone wore it (`lar-uri` #/naming): a link typed by word outlives
 * a rename. It opens nothing for a making, which asks the walk and hears that the word stands free.
 *
 * NOBODY TAKES AN OLD LINK BY PUBLISHING ITS WORD. Where the word leads to something that arrived under its publisher's word alone (`arrived`),
 * each thing that wore it before counts beside it, and a person chooses. A word of my own wins, so my renames part nothing.
 *
 * A PAGE SOMEBODY HANDED ME READS AS THEY WROTE IT. Ben's page says `garden` and means his, though I have a garden too (`within`).
 *
 * WHAT A REALM OFFERS stands on the list its members read (`listed`), and my own page for the same thing wins over that list's word. Where
 * that list has not come, my own pages answer, and a miss says `not-here-yet`, since the list may still name it.
 *
 * Pure: no document, no disk, no clock.
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { answersFor, comeBook, linksOf, LISTED_BOOK, livingLink, NAMES_BOOK, walk, wordKey, type PlaceBook, type ThingKind, type Walked } from "./place-book.js";
import { realmsWorn } from "./stands-in.js";
import { ownFace } from "./thing-id.js";
import { houseWiki } from "./wiki-by-word.js";

/** Where every walk begins: the reader's own book. */
export const MY_BOOK = "my-book";
/** The words an address gives, as its parser read them. A blank slot reads here. */
export interface WordsAsked { readonly realm?: string; readonly wiki?: string }
/** The list a realm's members read, by the realm's id: null where it has not reached this device, undefined where the realm keeps none. */
export type ListedOf = (realm: string) => PlaceBook | null | undefined;

/** One wiki a page's own maker handed over: its id, and the words they published it under, the present one first. */
export interface MakersWiki { readonly id: string; readonly words: readonly string[] }
/** What a reader brings beside their book. `names` says what the last word names, a wiki where it stands unsaid. */
export interface ReadWith {
  readonly listed?: ListedOf;
  readonly names?: ThingKind;
  /** The page in hand came from somebody else, and these wikis came from them too: a word typed there means what its writer meant. */
  readonly within?: readonly MakersWiki[];
  /** The ids that stand here under their publisher's word alone, with no page of the reader's own. */
  readonly arrived?: ReadonlySet<string>;
}

/** The pages of `mine` that stand in one realm, beside whatever the realm lists. */
function bookIn(mine: PlaceBook, realm: string, listed: PlaceBook | null | undefined): PlaceBook {
  const offered = new Set([...listed?.titles() ?? []].filter((title) => title.startsWith(LISTED_BOOK)));
  const here = new Set(linksOf(mine).filter((link) => realmsWorn(link).includes(realm) || offered.has(LISTED_BOOK + link.id)).map((link) => link.title));
  return { titles: () => [...offered, ...here], page: (title) => (title.startsWith(NAMES_BOOK) ? mine : listed)?.page(title) };
}

/** The one of these wikis whose maker calls it `word`, now or, where none wears it now, before. */
function asWritten(within: readonly MakersWiki[], word: string): string | null {
  const wears = (from: number, to?: number): readonly MakersWiki[] => within.filter((one) => one.words.slice(from, to).some((said) => wordKey(said) === wordKey(word)));
  const now = wears(0, 1), meant = now.length > 0 ? now : wears(1);
  return meant.length === 1 ? meant[0]!.id : null;
}

/** Where a bare word leads to something that arrived, or to nothing now, each thing that wore it before counts too. */
function besideEarlier(got: Walked, word: string, book: PlaceBook | null, { arrived, names = "wiki" }: ReadWith): Walked {
  if (arrived === undefined || book === null) return got;
  const now = "stopped" in got ? null : got.route.at(-1)!;
  if (now !== null ? !arrived.has(now) || now === word : !("stopped" in got) || got.stopped !== "no-such-name") return got;
  const links = linksOf(book), before = links.filter((link) => answersFor(link, names) && link.wore.some((one) => wordKey(one) === wordKey(word))).map((link) => livingLink(links, link.id)!.id);
  const ids = [...new Set([...(now === null ? [] : [now]), ...before])].sort();
  return ids.length > 1 ? { stopped: "several", step: 0, route: [MY_BOOK], ids } : got;
}

/** Where an address's words lead: the route to one id, or why no single id answers. */
export function thingAt(book: PlaceBook | null, asked: WordsAsked, reading: ReadWith = {}): Walked {
  const { realm = "", wiki = "" } = asked;
  // A word their own page types means what its writer meant, so nothing parts it.
  if (realm !== "" || wiki === "" || ((reading.names ?? "wiki") === "wiki" && asWritten(reading.within ?? [], wiki) !== null)) return walked(book, asked, reading);
  return besideEarlier(walked(book, asked, reading), wiki, book, reading);
}
function walked(book: PlaceBook | null, { realm = "", wiki = "" }: WordsAsked, reading: ReadWith): Walked {
  const { listed = () => undefined, names = "wiki", within = [] } = reading;
  if (realm === "" && names === "wiki" && houseWiki(wiki)) return { route: [MY_BOOK, wiki] };
  const written = realm === "" && names === "wiki" ? asWritten(within, wiki) : null;
  if (written !== null) return { route: [MY_BOOK, written] };
  const mine = comeBook(book, ownFace);
  const steps = [...(realm === "" ? [] : [{ names: "realm" as const, word: realm }]), ...(wiki === "" ? [] : [{ names, word: wiki }])];
  const got = walk(([, at]) => mine && (at === undefined ? mine : bookIn(mine, at, listed(at))), MY_BOOK, steps);
  if (!("stopped" in got) || mine === null) return got;
  const links = linksOf(mine), own = got.ids.filter((id) => { const by = livingLink(links, id)?.foundBy; return by !== undefined && links.some((link) => link.id === by && ownFace(link)); });
  if (got.stopped === "several" && got.step === steps.length - 1 && steps[got.step]!.names !== "realm" && own.length === 1) return { route: [...got.route, own[0]!] };
  const last = steps[got.step];
  if (got.stopped === "no-such-name" && last !== undefined) {
    const at = got.route[1], pages = at === undefined ? links : linksOf(bookIn(mine, at, undefined));
    const before = new Set(pages.filter((link) => answersFor(link, last.names) && link.wore.some((one) => wordKey(one) === wordKey(last.word))).map((link) => livingLink(links, link.id)!.id));
    if (before.size === 1) return walked(book, got.step === steps.length - 1 && last.names !== "realm" ? { realm: at ?? "", wiki: [...before][0]! } : { realm: [...before][0]!, wiki }, reading);
  }
  const waits = got.stopped === "no-such-name" && got.step === 1 && listed(got.route[1]!) === null;
  return waits ? { ...got, stopped: "not-here-yet" } : got;
}
