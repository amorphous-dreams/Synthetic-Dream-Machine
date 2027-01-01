/**
 * wiki-by-word: where the wiki or the bag a person names stands, by their own book.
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
import type { AutomergeUrl } from "@automerge/automerge-repo";
import { thingLayer, wikiLayers, type WikiLayers } from "./layer-address.js";
import { bagUri, wikiUri } from "./lar-uris.js";
import { comeBook, spellsId, linksOf, livingLink, nameThing, walk, type HolderLink, type PageToSave, type PlaceBook } from "./place-book.js";
import { mintCircle, mintThing, ownCircle, pageShut } from "./thing-id.js";

/** Why a word opens no wiki. The first two may heal by themselves; the rest want a person. */
export type WikiShut = "not-here-yet" | "no-such-name" | "several" | "unread-page" | "page-disagrees";
export type WikiFound = { readonly id: string; readonly circle: string | null; readonly layers: WikiLayers };

/** The secrets a reader holds: their own private name, and the address secret of each circle they joined. Each answer hands over a fresh copy. */
export interface AddressSecrets { own(): Uint8Array | null; circle(id: string): Uint8Array | null }

/**
 * ONE ANSWER TO "WHICH SECRET OPENS THIS CIRCLE", for every reader of a page: their own private name where their book calls the circle
 * their own, the secret a share brought otherwise. Two answers would open one wiki at two addresses.
 */
export const secretOfCircle = (book: PlaceBook, secrets: AddressSecrets) => (circle: string): Uint8Array | null =>
  linksOf(book).some((link) => link.id === circle && link.names === "circle" && ownCircle(link)) ? secrets.own() : secrets.circle(circle);

/** Whether the house itself names this wiki: its word reads as a role, no person renames it, and no making takes it. */
export const houseWiki = (word: string): boolean => word === DAEMON_WIKI_SLUG || isPlaceWiki(word) || isHouseCanonBag(word);

/**
 * WHAT A READER CALLS EACH WIKI THEY MADE, by its id: the words the label book draws (`derivedIslandLabels`). The vessel reads them off the
 * private book and hands them to an engine; no engine opens the book, and the labels rest in its volatile shadows alone.
 * A wiki gathered into another leaves its word to that one, and answers by its id. Asked for `bag`, it says the same of each bag they made.
 */
export function wordsOfWikis(book: PlaceBook | null, names: "wiki" | "bag" = "wiki"): ReadonlyMap<string, string> {
  const links = book === null ? [] : linksOf(book);
  return new Map(links.filter((link) => link.names === names && livingLink(links, link.id) === link).map((link) => [link.id, link.word]));
}

/** What a book of labels answers about a word: the space it leads to, and each name a shared word might mean. */
export interface WordsHeard { spaceOf(word: string): string | null; choices(word: string): readonly string[] }

/**
 * A bag's address as a person types it (`bags/garden`, `wikis/garden/working`), with the word turned into the id its wiki runs under. A
 * word that leads to no id stands as typed: the house's bags, and a bag with no wiki around it. A word two wikis wear answers both names.
 *
 * AN ADDRESS SOMETHING STANDS AT MEANS THAT THING (`stands`): a plain bag keeps its whole address though a wiki wears its word, and that
 * wiki's bag answers by the id, or under `wikis/<word>`. A bag of the person's own that wears the word (`bagsCalled`) answers ahead of a wiki.
 */
export function bagAddressByWord(uri: string, book: WordsHeard, stands = false, bagsCalled: readonly string[] = []): { readonly uri: string } | { readonly several: readonly string[] } {
  if (stands) return { uri };
  const head = [bagUri(""), wikiUri("")].find((one) => uri.startsWith(one));
  if (head === undefined) return { uri };
  if (head === bagUri("") && bagsCalled.length > 0) return bagsCalled.length === 1 ? { uri: bagUri(bagsCalled[0]!) } : { several: bagsCalled.map(bagUri) };
  const [word, ...rest] = uri.slice(head.length).split("/") as [string, ...string[]], several = book.choices(word), space = book.spaceOf(word);
  if (several.length > 1) return { several };
  return { uri: space !== null && spellsId(space) ? [head + space, ...rest].join("/") : uri };
}

type Shut = { readonly shut: WikiShut; readonly ids: readonly string[] };
const shut = (why: WikiShut, ids: readonly string[] = []): Shut => ({ shut: why, ids });
/** The page a word leads to in one book, vouched for by its own circle and seed. */
function pageByWord(book: PlaceBook | null, names: "wiki" | "bag", word: string): { readonly book: PlaceBook; readonly page: HolderLink & { readonly circle: string } } | Shut {
  if (book === null) return shut("not-here-yet");
  const got = walk(() => book, DAEMON_WIKI_SLUG, [{ names, word }]);
  if ("stopped" in got) return shut(got.stopped === "no-such-name" && comeBook(book, ownCircle) === null ? "not-here-yet" : got.stopped, got.ids);
  const page = livingLink(linksOf(book), got.route.at(-1)!), why = pageShut(page);
  return page === null || why !== null ? shut(why ?? "not-here-yet", page ? [page.id] : []) : { book, page: { ...page, circle: page.circle! } };
}

/**
 * The wiki `word` names, or an id spelled in its place. `book` holds the pages of the reader's own daemon wiki, or null while its layer
 * has not opened. With `followed`, the canon names the one that follows that document.
 */
export function wikiByWord(book: PlaceBook | null, secrets: AddressSecrets, word: string, followed?: string): WikiFound | Shut {
  if (houseWiki(word)) {
    const own = secrets.own();
    return own ? { id: word, circle: null, layers: wikiLayers(own, word, followed) } : shut("not-here-yet");
  }
  const got = pageByWord(book, "wiki", word);
  if ("shut" in got) return got;
  const { id, circle } = got.page, secret = secretOfCircle(got.book, secrets)(circle);
  return secret ? { id, circle, layers: wikiLayers(secret, id, followed) } : shut("not-here-yet", [id]);
}

/** The bag `word` names, by the same road: one layer, and no wiki around it. */
export function bagByWord(book: PlaceBook | null, secrets: AddressSecrets, word: string): { readonly id: string; readonly circle: string; readonly url: AutomergeUrl } | Shut {
  const got = pageByWord(book, "bag", word);
  if ("shut" in got) return got;
  const { id, circle } = got.page, layer = thingLayer(secretOfCircle(got.book, secrets), got.page, "canon");
  return "url" in layer ? { id, circle, url: layer.url } : shut(layer.shut, [id]);
}

/**
 * The page that opens a book: its holder's own circle, or null where the book already holds one. Whoever founds a house asks this once the
 * private folder on its disk has poured, so a book that comes back keeps the circle it had. A device that joins never asks: its book travels.
 */
export const openBook = (book: PlaceBook, word: string): PageToSave | null =>
  comeBook(book, ownCircle) !== null ? null : nameThing({ ...mintCircle("own"), word, names: "circle" });

/** What a making answers: the page to save for a fresh thing, the one the word already names, or why nothing gets made. */
export type WikiMaking = { readonly id: string; readonly page: PageToSave | null } | Shut;
/**
 * Make a wiki or a bag under `word`, once. A book that has not opened makes nothing: a folder poured ahead of its book would take a fresh id while
 * its own page waited on the disk, and one word would lead to two. A word the book already holds answers the thing it names. A wiki
 * and a bag may wear one word, and each keeps its own id.
 */
export function makeThing(book: PlaceBook | null, names: "wiki" | "bag", word: string): WikiMaking {
  if (houseWiki(word)) return { id: word, page: null };
  const held = book && comeBook(book, ownCircle);
  if (!held) return { shut: "not-here-yet", ids: [] };
  const got = walk(() => held, DAEMON_WIKI_SLUG, [{ names, word }]);
  if (!("stopped" in got)) return { id: got.route.at(-1)!, page: null };
  if (got.stopped !== "no-such-name") return { shut: got.stopped, ids: got.ids };
  // Two devices that each opened a book apart hold two circles of one holder, and one private name opens both: the first by id serves.
  const own = linksOf(held).find((link) => link.names === "circle" && ownCircle(link))!, thing = mintThing(own.id);
  return { id: thing.id, page: nameThing({ ...thing, word, names }) };
}
