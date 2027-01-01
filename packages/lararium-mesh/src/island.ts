/**
 * island — THE WORDS AN ADDRESS SPEAKS ABOUT A WIKI, and what rides beside a wiki somebody handed over
 * (lar:///ha.ka.ba/memory/rulings/who-at-island#/islands).
 *
 * `lar://<island>/t1.t2.t3/…` reads "the place, as the wiki I call <island> names it". Each vessel runs a replica of that wiki as its
 * own causal island, as of its last sync. A wiki's id comes by chance at its making and never moves; the words people call it by rest in
 * each face's own names book, which `bookReader` reads. Nothing here derives a name or a key.
 */
import { WIKI_WORD } from "./realm-prefix.js";

/**
 * A WIKI ANOTHER FACE HANDED OVER, as its reader's catalog names it: the id its maker's book gave it (`slug`), alike for
 * everyone who holds it, and the maker's relation. The word the maker keeps for it stays in their own book.
 */
export interface HandedWiki {
  readonly slug: string; readonly maker: string;
  /** The name its maker published for it in the act of sharing, as they typed it. Its readers see this one. */
  readonly handle?: string;
  /** Each word this reader called it by before its maker published another. A link written then still leads here. */
  readonly wore?: readonly string[];
}

/**
 * The plain word an address spells a published name by: `Ana's Garden` reads `anas-garden`. Null where its letters grow none, so the
 * door asks for another and guesses at no alphabet.
 */
export function handleWord(handle: string): string | null {
  const plain = handle.normalize("NFKD").replace(/[\p{M}'\u2018\u2019\u02bb\u02bc]/gu, "").toLowerCase().trim();
  if (/[^\p{ASCII}]/u.test(plain)) return null;
  const word = plain.replace(/[^a-z0-9_]+/g, "-").replace(/^[-_]+|-+$/g, "").slice(0, 63);
  return WIKI_WORD.test(word) ? word : null;
}
/** What a reader calls a handed wiki: the word of its published name, else its id. */
export const calledOf = (handed: Pick<HandedWiki, "slug" | "handle">): string => (handed.handle === undefined ? null : handleWord(handed.handle)) ?? handed.slug;

/** An island as an address spells it: the wiki word, and the owner prefix where one leads it. */
export interface IslandWord { readonly owner: string | null; readonly slug: string }

/** A wiki word a house names on this device: the realm or face it reads under, the word, and, where they differ, the slug it runs under. */
export interface RealmWord {
  readonly owner: string; readonly slug: string; readonly space?: string;
  /** `owner` names the face that made the wiki, never a realm that holds it. */
  readonly maker?: true;
  /** This wiki serves as its realm's starting place, whatever word it wears. Where no word says so, the wiki of the realm's own name serves. */
  readonly starts?: true;
  /** The pet names the realm wore before. They rest on this device and never travel. */
  readonly wore?: readonly string[];
}
