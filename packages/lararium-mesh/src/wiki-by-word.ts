/**
 * wiki-by-word: where the wiki a person names stands, by their own book.
 *
 *   word  ->  the thing it names in this reader's private book  ->  its circle's secret  ->  its layers
 *
 * THE WORD NEVER FEEDS AN ADDRESS. Where the book has not come, holds no such word, holds two, or carries a page that proves nothing,
 * the answer says which, and no address comes with it: one computed from the bare word would open an empty wiki beside the real one.
 *
 * A WIKI THE HOUSE NAMES NEEDS NO PAGE (`houseWiki`). The daemon wiki's private layer holds the book itself, so a device that holds the
 * face's private name alone finds the book, and through it every wiki a person made. The place's wikis and house canon carry one word on
 * every vessel, given by the house and never by a person, so each stands at that role under the face's private name.
 *
 * Pure: no document, no disk, no clock. Each secret arrives as a fresh copy and leaves wiped (`wikiLayers`).
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { isHouseCanonBag } from "./house-canon.js";
import { DAEMON_WIKI_SLUG, isPlaceWiki } from "./wiki-recipe.js";
import { wikiLayers, type WikiLayers } from "./layer-address.js";
import { comeBook, linksOf, livingLink, nameThing, walk, type PageToSave, type PlaceBook } from "./place-book.js";
import { mintCircle, mintThing, ownCircle, pageShut } from "./thing-id.js";

/** Why a word opens no wiki. The first two may heal by themselves; the rest want a person. */
export type WikiShut = "not-here-yet" | "no-such-name" | "several" | "unread-page" | "page-disagrees";
export type WikiFound = { readonly id: string; readonly circle: string | null; readonly layers: WikiLayers };

/** The secrets a reader holds: their own private name, and the address secret of each circle they joined. Each answer hands over a fresh copy. */
export interface AddressSecrets { own(): Uint8Array | null; circle(id: string): Uint8Array | null }

/** Whether the house itself names this wiki: its word reads as a role, no person renames it, and no making takes it. */
export const houseWiki = (word: string): boolean => word === DAEMON_WIKI_SLUG || isPlaceWiki(word) || isHouseCanonBag(word);

/**
 * The wiki `word` names, or an id spelled in its place. `book` holds the pages of the reader's own daemon wiki, or null while its layer
 * has not opened. With `followed`, the canon names the one that follows that document.
 */
export function wikiByWord(book: PlaceBook | null, secrets: AddressSecrets, word: string, followed?: string): WikiFound | { readonly shut: WikiShut; readonly ids: readonly string[] } {
  const shut = (why: WikiShut, ids: readonly string[] = []): { shut: WikiShut; ids: readonly string[] } => ({ shut: why, ids });
  if (houseWiki(word)) {
    const own = secrets.own();
    return own ? { id: word, circle: null, layers: wikiLayers(own, word, followed) } : shut("not-here-yet");
  }
  if (book === null) return shut("not-here-yet");
  const got = walk(() => book, DAEMON_WIKI_SLUG, [{ names: "wiki", word }]);
  if ("stopped" in got) return shut(got.stopped === "no-such-name" && comeBook(book, ownCircle) === null ? "not-here-yet" : got.stopped, got.ids);
  const links = linksOf(book), page = livingLink(links, got.route.at(-1)!), why = pageShut(page);
  if (page === null || why !== null) return shut(why ?? "not-here-yet", page ? [page.id] : []);
  const circle = page.circle!, mine = links.some((link) => link.id === circle && link.names === "circle" && ownCircle(link)), secret = mine ? secrets.own() : secrets.circle(circle);
  return secret ? { id: page.id, circle, layers: wikiLayers(secret, page.id, followed) } : shut("not-here-yet", [page.id]);
}

/**
 * The page that opens a book: its holder's own circle, or null where the book already holds one. Whoever founds a house asks this once the
 * private folder on its disk has poured, so a book that comes back keeps the circle it had. A device that joins never asks: its book travels.
 */
export const openBook = (book: PlaceBook, word: string): PageToSave | null =>
  comeBook(book, ownCircle) !== null ? null : nameThing({ ...mintCircle("own"), word, names: "circle" });

/** What a making answers: the page to save for a fresh wiki, the wiki the word already names, or why nothing gets made. */
export type WikiMaking = { readonly id: string; readonly page: PageToSave | null } | { readonly shut: WikiShut; readonly ids: readonly string[] };
/**
 * Make a wiki under `word`, once. A book that has not opened makes nothing: a folder poured ahead of its book would take a fresh id while
 * its own page waited on the disk, and one word would lead to two wikis. A word the book already holds answers the wiki it names.
 */
export function makeWiki(book: PlaceBook | null, word: string): WikiMaking {
  if (houseWiki(word)) return { id: word, page: null };
  const held = book && comeBook(book, ownCircle);
  if (!held) return { shut: "not-here-yet", ids: [] };
  const got = walk(() => held, DAEMON_WIKI_SLUG, [{ names: "wiki", word }]);
  if (!("stopped" in got)) return { id: got.route.at(-1)!, page: null };
  if (got.stopped !== "no-such-name") return { shut: got.stopped, ids: got.ids };
  // Two devices that each opened a book apart hold two circles of one holder, and one private name opens both: the first by id serves.
  const own = linksOf(held).find((link) => link.names === "circle" && ownCircle(link))!, thing = mintThing(own.id);
  return { id: thing.id, page: nameThing({ ...thing, word, names: "wiki" }) };
}
