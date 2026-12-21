/**
 * route-hash — the page's address bar and a copied link speak one fragment, and the mesh's reader decides what an address means
 * (lar:///ha.ka.ba/course/the-glass-speaks-the-address). Two makers stood apart before (the door's permalink, the sink's story order)
 * and their list spellings had drifted; this one holds both, and no second address reader stands beside the mesh's.
 */
import { addressOf } from "@lararium/mesh/address-fold";
import { readQualifiedLar } from "@lararium/mesh/realm-prefix";
import { ISLAND_LABELS_FILTER, islandBookOfRecords } from "@lararium/mesh/spirit-summons";
import { wikiTitle } from "@lararium/mesh/wiki-title";

/** A title list as TiddlyWiki's story list spells it: a title with space or `]` (or none) rides double brackets. */
const stringifyList = (titles: readonly string[]): string => titles.map(t => (/[\s\]]/.test(t) || t === "" ? `[[${t}]]` : t)).join(" ");

/** The fragment a route carries: the target, and for a permaview or an offered story the whole order after a colon. */
export function routeFragment(title: string, story: readonly string[] | null): string {
  return `#${encodeURIComponent(title)}${story ? `:${encodeURIComponent(stringifyList(story))}` : ""}`;
}

/**
 * The title a location hash names. A pasted address (`#lar://notes/#Room%204`, a realm in front allowed) reads whole, its own
 * colons and fragment untouched; any other hash is the encoded target, and a colon past it opens the story order.
 */
export function routeTailOf(hash: string): string {
  const raw = hash.replace(/^#/, "");
  const read = readQualifiedLar(raw);
  if (read.ok || read.refusal !== "not-lar") return raw;
  return decodeURIComponent(raw.split(":")[0] ?? "");
}

/** Whether a link's `href` spells a house address, which the page's own act opens and the browser never does. */
export const isHouseAddress = (href: string): boolean => readQualifiedLar(href).ok;

/** The island labels a wiki's records hold, and the word under which this page stands. */
export interface SpeakingWiki { filterTiddlers(filter: string): string[]; getTiddler(title: string): { fields: Record<string, unknown> } | undefined }

/**
 * A title as a reader elsewhere reads it: the address carries the wiki this glass stands in (`addressOf`, the book's own word for it),
 * and where the book holds no word for that wiki, the wiki's own word spells it (`wikiTitle`).
 */
export function spokenTitle(wiki: SpeakingWiki, here: string, title: string): string {
  const book = islandBookOfRecords(wiki.filterTiddlers(ISLAND_LABELS_FILTER).map(t => wiki.getTiddler(t)?.fields ?? {}));
  // `here: ""` stands no wiki as the reader's own, so the answer always names a wiki.
  return addressOf(title, here, { book, here: "" }) ?? wikiTitle(here, title);
}
