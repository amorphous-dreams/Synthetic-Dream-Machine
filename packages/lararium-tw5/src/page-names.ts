/**
 * page-names — THE WIKI AN AUTHOR'S ADDRESS MEANS ON THIS PAGE, by the one rule (`@lararium/mesh/names-at-the-shore`).
 *
 * A person writes `lar://camp/…`, an id (`lar://camp-<ten hex>/…`) or a realm (`kitchen:lar:///…`), and the vessel runs each wiki under
 * one word. A page that opened the word as spelled would stand one wiki twice and draw an embed out of the emptier one. So every place
 * that takes an address from an author asks here, and gets the running word.
 *
 * WHAT IT READS. The reader's own names book, which this page holds as the daemon wiki (`$:/lares/names/…`), through the one reader every
 * door asks (`bookReader`): so a link here leads where the same link leads at a terminal. The switcher's tiddler (`SWITCHER_STATE_TITLE`)
 * adds the wikis this page may open and those somebody handed over. A name nothing there answers stands as spelled, so a page whose vessel
 * has not spoken yet opens what the address says. A name two wikis share opens neither, and `sharedLine` says an address for each.
 *
 * DAM: no clock, no state, no write.
 */
import { bookReader, landsOn, sharersSaid, type BookReader } from "@lararium/mesh/book-reader";
import type { HandedWiki } from "@lararium/mesh/handed-wiki";
import { NAMES_BOOK } from "@lararium/mesh/place-book";
import { qualifiedLarText, readQualifiedLar, WIKI_WORD, WIKI_WORD_SOURCE } from "@lararium/mesh/realm-prefix";
import { PLACE_WIKIS } from "@lararium/mesh/recipe-planes";
import { placeOfAddress, SWITCHER_STATE_TITLE } from "./beside-scope.js";
import { addressBy } from "./references-turned.js";

/** The page's store: the reader's names book, and the vessel's word on this page's wikis. */
export interface PageNamesWiki {
  getTiddler(title: string): { readonly fields: Readonly<Record<string, unknown>> } | undefined;
  allTitles(): string[];
  getGlobalCache<T>(name: string, make: () => T): T;
}

const textOf = (value: unknown): string => (typeof value === "string" ? value : "");

/** The reader's names, read once for each change of the store (TiddlyWiki's own global cache forgets them at the next one). */
const namesHere = (wiki: PageNamesWiki): BookReader => wiki.getGlobalCache("lares-names-here", () => {
  const said = wiki.getTiddler(SWITCHER_STATE_TITLE)?.fields ?? {}, list = said["list"];
  let handed: unknown = null;
  try { handed = JSON.parse(textOf(said["handed"])); } catch { /* none said */ }
  const titles = wiki.allTitles().filter((title) => title.startsWith(NAMES_BOOK));
  return bookReader({
    mine: titles.length === 0 ? null : { titles: () => titles, page: (title) => wiki.getTiddler(title)?.fields },
    handed: (Array.isArray(handed) ? handed : []).filter((one): one is HandedWiki => typeof one?.slug === "string" && typeof one?.maker === "string"),
    house: [...PLACE_WIKIS, ...(Array.isArray(list) ? list.map(String) : textOf(list).split(" ")).filter((word) => WIKI_WORD.test(word))],
  });
});

/** What an author's address says of a place: the realm and the wiki, either blank; null where it reads as no address. */
function asked(address: string): { readonly realm: string; readonly wiki: string } | null {
  const said = address.trim();
  if (WIKI_WORD.test(said.toLowerCase())) return { realm: "", wiki: said };
  const read = readQualifiedLar(said);
  return read.ok ? { realm: read.lar.owner ?? "", wiki: read.lar.slug ?? "" } : null;
}

/** One sentence for a word several wikis share, or null. */
export function sharedLine(address: string, wiki: PageNamesWiki): string | null {
  const word = asked(address), several = word === null ? [] : namesHere(wiki).shared(word);
  return several.length === 0 ? null : `${several.length} wikis share the name in ${address}; say the one you mean: ${sharersSaid(several)}.`;
}

/** The running word and the title inside that wiki an author's address names, or null where it names no wiki of this page. */
export function placeHere(address: string, wiki: PageNamesWiki): { readonly word: string; readonly title: string } | null {
  const word = asked(address);
  if (word === null || (word.realm === "" && word.wiki === "")) return null;
  const got = namesHere(wiki).lead(word), runs = landsOn(got);
  if (runs === null && (word.realm !== "" || ("stopped" in got && got.stopped === "several"))) return null;
  const at = runs ?? word.wiki.toLowerCase(), read = readQualifiedLar(address.trim());
  return read.ok ? placeOfAddress(qualifiedLarText({ ...read.lar, owner: null, slug: at })) : { word: at, title: "" };
}

/** The bare name this reader sees for a running word, or the running word where no bare name leads back to it. */
export function wikiNameHere(word: string, wiki: PageNamesWiki): string {
  const named = namesHere(wiki).wordOf(word);
  return named !== null && named.owner === null ? named.slug : word;
}

/** An address with the reader's own names turned into the word its wiki runs by (`addressBy`), by the page's own names. */
export function addressSaved(address: string, wiki: PageNamesWiki): string {
  const placeOf = (place: string): string | null => placeHere(place, wiki)?.word ?? null;
  return addressBy(address, (island) => {
    const [owner, word] = island.split(":") as [string, string | undefined];
    return placeOf(word === undefined ? `lar://${owner}/` : `${owner}:lar://${word}/`);
  }, placeOf);
}

const IN_A_WIKI = new RegExp(`^lar://(${WIKI_WORD_SOURCE})/`);
/** An address as this reader names its wiki: the running word drawn as the name they know it by. */
export function addressShown(address: string, wiki: PageNamesWiki): string {
  const at = IN_A_WIKI.exec(address);
  return at === null ? address : `lar://${wikiNameHere(at[1]!, wiki)}/${address.slice(at[0].length)}`;
}

const ID_IN_WORDS = /\bid-[a-z2-7]{26}\b/g;
/**
 * A sentence of the house as this reader hears it: each wiki it names by id goes by the reader's own word for it. A word two wikis share
 * names neither alone, so each goes by its address with its realm; an id the reader has no word for stays as said.
 */
export function sentenceShown(said: string, wiki: PageNamesWiki): string {
  return said.replace(ID_IN_WORDS, (id) => {
    const named = namesHere(wiki).wordOf(id);
    return named === null ? id : named.owner === null ? named.slug : `${named.owner}:lar://${named.slug}/`;
  });
}
