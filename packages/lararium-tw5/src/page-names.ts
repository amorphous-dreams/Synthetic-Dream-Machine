/**
 * page-names — THE WIKI AN AUTHOR'S ADDRESS MEANS ON THIS PAGE, by the one rule (`@lararium/mesh/names-at-the-shore`).
 *
 * A person writes `lar://camp/…`, an id (`lar://camp-<ten hex>/…`) or a realm (`kitchen:lar:///…`), and the vessel runs each wiki under
 * one word. A page that opened the word as spelled would stand one wiki twice and draw an embed out of the emptier one. So every place
 * that takes an address from an author asks here, and gets the running word.
 *
 * WHAT IT READS. The one island book, out of the label records this wiki holds (`island-book-cap.ts`), as every door reads it: so a link
 * here leads where the same link leads at a terminal. The switcher's list (`SWITCHER_STATE_TITLE`) adds which wikis this page may open, and
 * `realms` the realms this device labels. A name nothing there answers stands as spelled, so a page whose vessel has not spoken yet opens
 * what the address says. A name two wikis share opens neither, and `sharedHere` says each one's own word.
 *
 * DAM: no clock, no state, no write.
 */
import { ownNamed, readRealm, startingWord } from "@lararium/mesh/address-fold";
import { ISLAND_LABELS_FILTER, islandBookOfRecords } from "@lararium/mesh/spirit-summons";
import type { IslandBook, RealmWord } from "@lararium/mesh/island";
import { HERM_WIKI_SLUG } from "@lararium/mesh/lar-uris";
import { qualifiedLarText, readQualifiedLar, WIKI_WORD, WIKI_WORD_SOURCE } from "@lararium/mesh/realm-prefix";
import { placeOfAddress, SWITCHER_STATE_TITLE } from "./beside-scope.js";
import { addressBy } from "./references-turned.js";

/** The page's store: the book's label records, and the vessel's word on this page's wikis. */
export interface PageNamesWiki {
  getTiddler(title: string): { readonly fields: Readonly<Record<string, unknown>> } | undefined;
  filterTiddlers(filter: string): string[];
  getGlobalCache<T>(name: string, make: () => T): T;
}

const textOf = (value: unknown): string => (typeof value === "string" ? value : "");

interface NamesHere { readonly book: IslandBook; readonly realms: readonly RealmWord[] }

/** The book and the realms, read once for each change of the store (TiddlyWiki's own global cache forgets them at the next one). */
const namesHere = (wiki: PageNamesWiki): NamesHere => wiki.getGlobalCache("lares-names-here", () => {
  const said = wiki.getTiddler(SWITCHER_STATE_TITLE)?.fields ?? {}, list = said["list"];
  let realms: unknown = null;
  try { realms = JSON.parse(textOf(said["realms"])); } catch { /* none said */ }
  const labelled = (Array.isArray(realms) ? realms : []).filter((one): one is RealmWord => typeof one?.owner === "string" && typeof one?.slug === "string");
  const book = islandBookOfRecords(wiki.filterTiddlers(ISLAND_LABELS_FILTER).map((title) => wiki.getTiddler(title)?.fields ?? {}), { realms: labelled });
  // Each wiki of this page reads as the realm of its own name too.
  const words = (Array.isArray(list) ? list.map(String) : textOf(list).split(" ")).filter((word) => WIKI_WORD.test(word)).map((word) => nameIn(book, word));
  return { book, realms: [...labelled, ...words.filter((word) => !labelled.some((one) => one.owner === word)).map((word) => ({ owner: word, slug: word }))] };
});

/** The bare word this reader knows a running word by, or the running word where no bare word reads back to it. */
function nameIn(book: IslandBook, space: string): string {
  const word = book.wordOf(space);
  return word !== null && word.owner === null ? word.slug : space;
}

/** The words that each name one of several wikis an address's word is shared by; empty where it names one wiki or none. */
export function sharedHere(address: string, wiki: PageNamesWiki): readonly string[] {
  const said = address.trim().toLowerCase(), read = readQualifiedLar(address.trim());
  const word = WIKI_WORD.test(said) ? said : read.ok && read.lar.owner === null ? read.lar.slug : null;
  return word === null ? [] : namesHere(wiki).book.choices(word);
}
/** One sentence for a word several wikis share, or null. */
export function sharedLine(address: string, wiki: PageNamesWiki): string | null {
  const several = sharedHere(address, wiki);
  return several.length === 0 ? null : `${several.length} wikis share the name in ${address}; say the one you mean: ${several.map((word) => `lar://${word}/`).join(", ")}.`;
}

/** The running word and the title inside that wiki an author's address names, or null where it names no wiki of this page. */
export function placeHere(address: string, wiki: PageNamesWiki): { readonly word: string; readonly title: string } | null {
  const said = address.trim(), { book, realms } = namesHere(wiki);
  if (sharedHere(said, wiki).length > 0) return null;
  const runs = (word: string): string => book.spaceOf(word) ?? word;
  if (WIKI_WORD.test(said.toLowerCase())) return { word: runs(said.toLowerCase()), title: "" };
  const read = readQualifiedLar(said);
  if (!read.ok) return null;
  const { owner, slug } = read.lar;
  const within = (word: string): ReturnType<typeof placeOfAddress> => placeOfAddress(qualifiedLarText({ ...read.lar, owner: null, slug: word }));
  if (owner === null || owner === HERM_WIKI_SLUG) {
    if (slug === null && owner === null) return null;
    // A realm's own name opens its starting place where no wiki wears the word, as at the doors (`placeAt`).
    const start = owner === null && slug !== null && book.spaceOf(slug) === null ? ownNamed(slug, null, { realms }) : null;
    return within(start === null ? runs(slug ?? HERM_WIKI_SLUG) : realms.find((one) => one.owner === start.owner && one.slug === start.slug)?.space ?? runs(start.slug));
  }
  const realm = readRealm(owner, { realms });
  if (realm.found !== "one") return null;
  const holds = realms.filter((one) => one.owner === realm.thing), start = startingWord(realm.thing, { realms });
  const word = slug === null ? start : holds.find((one) => one.slug === slug)?.slug ?? (slug === owner || slug === realm.thing ? start : null);
  if (word === null) return null;
  return within(holds.find((one) => one.slug === word)?.space ?? runs(word));
}

/** The name this reader sees for a running word. */
export const wikiNameHere = (word: string, wiki: PageNamesWiki): string => nameIn(namesHere(wiki).book, word);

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
