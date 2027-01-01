/**
 * wiki-by-word: what a person's own book says of the wikis and bags they made, and the page a making writes.
 *
 * THE WORD NEVER FEEDS AN ADDRESS. A making gives a thing an id by chance, and the maker's devices compute its place from that id and the
 * face's private name (`wikiLayers`). A guest computes nothing: a share hands them the place and a seat on its lock. Where the book has
 * not come, holds two of one word, or carries a page nobody can read, a making says which and makes nothing.
 *
 * A WIKI THE HOUSE NAMES NEEDS NO PAGE (`houseWiki`). The daemon wiki's private layer holds the book itself, so a device that holds the
 * face's private name alone finds the book. The place's wikis and house canon carry one word on every vessel, given by the house and never
 * by a person.
 *
 * Pure: no document, no disk, no clock, no secret.
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { isHouseCanonBag } from "./house-canon.js";
import { DAEMON_WIKI_SLUG, isPlaceWiki } from "./wiki-recipe.js";
import { bagUri, wikiUri } from "./lar-uris.js";
import { answersFor, idsCalled, comeBook, spellsId, linksOf, livingLink, nameThing, walk, type PageToSave, type PlaceBook } from "./place-book.js";
import { realmOf, realmTag } from "./stands-in.js";
import { VerbRefusal } from "./verb-refusal.js";
import { mintFace, mintThing, ownFace } from "./thing-id.js";

/** Why a word names nothing here. The first two may heal by themselves; the rest want a person. */
export type WikiShut = "not-here-yet" | "no-such-name" | "several" | "unread-page";

/** Whether the house itself names this wiki: its word reads as a role, no person renames it, and no making takes it. */
export const houseWiki = (word: string): boolean => word === DAEMON_WIKI_SLUG || isPlaceWiki(word) || isHouseCanonBag(word);

/**
 * WHAT A READER CALLS EACH WIKI THEY MADE, by its id: the words the label book draws (`derivedIslandLabels`). The vessel reads them off the
 * private book and hands them to an engine; no engine opens the book, and the labels rest in its volatile shadows alone.
 * A wiki gathered into another leaves its word to that one, and answers by its id. Asked for `bag`, it says the same of each bag they made.
 */
export function wordsOfWikis(book: PlaceBook | null, names: "wiki" | "bag" | "realm" = "wiki"): ReadonlyMap<string, string> {
  const links = book === null ? [] : linksOf(book);
  return new Map(links.filter((link) => answersFor(link, names) && link.word !== "" && livingLink(links, link.id) === link).map((link) => [link.id, link.word]));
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

/** One wiki as `list-wikis` answers it: the id it runs under, and the word its person calls it by where that reads otherwise. */
export interface WikiListed { readonly slug: string; readonly called?: string }

/**
 * The wiki a person's own setting names (their home, their hold list), turned to the id it runs under. An id stands as it reads, so a
 * setting that holds one goes on through a rename. A word their wikis don't wear stands too, and the wiki's own opening says why nothing
 * came. A word two of theirs wear refuses and names both.
 */
export function wikiInSetting(said: string, wikis: readonly WikiListed[]): string {
  if (houseWiki(said) || wikis.some((wiki) => wiki.slug === said)) return said;
  const ids = idsCalled(wikis.flatMap(({ slug, called }) => called === undefined ? [] : [[slug, called] as const]), said);
  if (ids.length > 1) throw new VerbRefusal("address-word-shared", `address-word-shared: this face holds ${ids.length} wikis it calls ${said}; name one by its id: ${ids.join(" · ")}`);
  return ids[0] ?? said;
}

/**
 * The page that opens a book: its holder's own face, or null where the book already holds one. Whoever founds a house asks this once the
 * private folder on its disk has poured, so a book that comes back keeps the face it had. A device that joins never asks: its book travels.
 */
export const openBook = (book: PlaceBook, word: string): PageToSave | null =>
  comeBook(book, ownFace) !== null ? null : nameThing({ ...mintFace(), word, names: "face" });

/** What a making answers: the page to save for a fresh thing, the one the word already names, or why nothing gets made. */
export type WikiMaking = { readonly id: string; readonly page: PageToSave | null } | { readonly shut: WikiShut; readonly ids: readonly string[] };
/**
 * Make a wiki, a bag, a realm or a circle of people under `word`, once; `realm` names the one a wiki or a bag gets made in (`stands-in`). A book that
 * has not opened makes nothing: a folder poured ahead of its book would take a fresh id while its own page waited on the disk, and one word would
 * lead to two. A word the book already holds answers the thing it names. A wiki and a bag may wear one word, and each keeps its own id.
 */
export function makeThing(book: PlaceBook | null, names: "wiki" | "bag" | "realm" | "circle", word: string, realm?: string): WikiMaking {
  if (names !== "circle" && houseWiki(word)) return { id: word, page: null };
  const held = book && comeBook(book, ownFace);
  if (!held) return { shut: "not-here-yet", ids: [] };
  if (realm !== undefined && livingLink(linksOf(held), realm)?.names !== "realm") return { shut: "no-such-name", ids: [realm] };
  const got = walk(() => held, DAEMON_WIKI_SLUG, [{ names, word }]);
  if ("stopped" in got && got.stopped !== "no-such-name" && got.stopped !== "several") return { shut: got.stopped, ids: got.ids };
  // A REALM NAMED ASKS THERE ALONE: each realm may hold a wiki of this word, and one that stands in no realm yet gets taken in.
  const worn = "stopped" in got ? got.ids : [got.route.at(-1)!], realmsOf = (id: string): readonly string[] => { const at = realmOf(held, id); return "several" in at ? at.several : at.realm === null ? [] : [at.realm]; };
  const here = realm === undefined ? worn : worn.filter((id) => realmsOf(id).includes(realm)), meant = here.length > 0 || realm === undefined ? here : worn.filter((id) => realmsOf(id).length === 0);
  if (meant.length > 1) return { shut: "several", ids: meant };
  if (meant.length === 1) return { id: meant[0]!, page: null };
  // Two devices that each opened a book apart hold two pages of one face, and one private name opens both: the first by id serves.
  const own = linksOf(held).find((link) => link.names === "face" && ownFace(link))!, thing = mintThing(own.id);
  return { id: thing.id, page: { ...nameThing({ ...thing, word, names }), ...(realm === undefined ? {} : { tags: realmTag(realm) }) } };
}
