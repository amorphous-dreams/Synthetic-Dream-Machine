/**
 * page-names — THE WIKI AN AUTHOR'S ADDRESS MEANS ON THIS PAGE, by the one rule (`@lararium/mesh/names-at-the-shore`).
 *
 * A person writes `lar://camp/…`, an id (`lar://camp-<ten hex>/…`) or a realm (`kitchen:lar:///…`), and the vessel runs each wiki under
 * one word. A page that opened the word as spelled would stand one wiki twice and draw an embed out of the emptier one. So every place
 * that takes an address from an author asks here, and gets the running word.
 *
 * WHAT IT READS. The vessel's word on this page's wikis (`SWITCHER_STATE_TITLE`): `list` names each wiki by the word it runs under,
 * `name-<word>` the name a shared one wears, `realms` the realms this device labels. A name nothing there answers stands as spelled,
 * so a page whose vessel has not spoken yet opens what the address says.
 *
 * DAM: no clock, no state, no write.
 */
import { ownNamed, readRealm, startingWord } from "@lararium/mesh/address-fold";
import type { RealmWord } from "@lararium/mesh/island";
import { HERM_WIKI_SLUG } from "@lararium/mesh/lar-uris";
import { readSlot, wordFor, type SlotBook } from "@lararium/mesh/names-at-the-shore";
import { qualifiedLarText, readQualifiedLar, WIKI_WORD, WIKI_WORD_SOURCE } from "@lararium/mesh/realm-prefix";
import { placeOfAddress, SWITCHER_STATE_TITLE } from "./beside-scope.js";
import { addressBy } from "./references-turned.js";

/** The store the vessel paints its word into. */
export interface PageNamesWiki { getTiddler(title: string): { readonly fields: Readonly<Record<string, unknown>> } | undefined }

const textOf = (value: unknown): string => (typeof value === "string" ? value : "");

/** The page's wikis as one slot's book: a shared wiki wears its maker's word, and its running word serves as its id. */
function wikisHere(wiki: PageNamesWiki): SlotBook<string> {
  const fields = wiki.getTiddler(SWITCHER_STATE_TITLE)?.fields ?? {}, list = fields["list"];
  const runs = (Array.isArray(list) ? list.map(String) : textOf(list).split(" ")).filter((word) => WIKI_WORD.test(word));
  const named = (word: string): string => textOf(fields[`name-${word}`]);
  return {
    here: null, idOf: (word) => word,
    things: runs.map((word) => (named(word) === "" ? { thing: word, petname: word } : { thing: word, handle: named(word) })),
    holds: (id) => (runs.includes(id) && named(id) !== "" ? id : null),
  };
}

/** The realms this device labels, and each wiki of the page as the realm of its own name. */
function realmsHere(wiki: PageNamesWiki, book: SlotBook<string>): RealmWord[] {
  let said: unknown = null;
  try { said = JSON.parse(textOf(wiki.getTiddler(SWITCHER_STATE_TITLE)?.fields["realms"])); } catch { /* none said */ }
  const labelled = (Array.isArray(said) ? said : []).filter((one): one is RealmWord => typeof one?.owner === "string" && typeof one?.slug === "string");
  const words = book.things.flatMap((one) => one.petname ?? one.handle ?? []);
  return [...labelled, ...words.filter((word) => !labelled.some((one) => one.owner === word)).map((word) => ({ owner: word, slug: word }))];
}

/** The running word and the title inside that wiki an author's address names, or null where it names no wiki of this page. */
export function placeHere(address: string, wiki: PageNamesWiki): { readonly word: string; readonly title: string } | null {
  const said = address.trim(), book = wikisHere(wiki);
  const runs = (word: string): string => { const read = readSlot(word, book); return read.found === "one" ? read.thing : word; };
  if (WIKI_WORD.test(said.toLowerCase())) return { word: runs(said.toLowerCase()), title: "" };
  const read = readQualifiedLar(said);
  if (!read.ok) return null;
  const { owner, slug } = read.lar;
  const within = (word: string): ReturnType<typeof placeOfAddress> => placeOfAddress(qualifiedLarText({ ...read.lar, owner: null, slug: word }));
  const realms = realmsHere(wiki, book);
  if (owner === null || owner === HERM_WIKI_SLUG) {
    if (slug === null && owner === null) return null;
    // A realm's own name opens its starting place where no wiki wears the word, as at the doors (`placeAt`).
    const start = owner === null && slug !== null && readSlot(slug, book).found !== "one" ? ownNamed(slug, null, { realms }) : null;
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
export const wikiNameHere = (word: string, wiki: PageNamesWiki): string => wordFor(word, wikisHere(wiki))?.word ?? word;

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
