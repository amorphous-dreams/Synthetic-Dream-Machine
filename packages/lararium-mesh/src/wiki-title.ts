/**
 * wiki-title — ONE RECORD IN ONE WIKI, SPELLED AS THE ADDRESS A DOOR READS (lar:///ha.ka.ba/lares/api/pono/lar-uri). A hand that holds
 * a wiki's word and a title writes one argument: `lar://<wiki>/<root>/<path>` for a title on a path root, `lar://<wiki>/#<title>` for any
 * other, and `lar://<wiki>/` for the wiki whole, beside `filter=` or `meme=true`. The worn face's daemon wiki (`default`) reads
 * hostless, its title untouched.
 *
 * The word rides as given: a wiki whose word another label claims answers under its owner, which the vessel's own book spells
 * (`addressOf`). This module imports nothing, so a host script loads it beside the source tree.
 */

/** A title on a path root, which an address carries as its path: the parser's own root pattern, written again since this module imports nothing. */
const ROOTED_TITLE = /^lar:\/\/\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*(?:[/#@]|$)/;

/** A plain title as an address's fragment: percent-encoded, `/` and `$` left readable, every shell-active mark encoded. */
export const titleFragment = (title: string): string => encodeURIComponent(title).replace(/%2F/g, "/").replace(/%24/g, "$")
  .replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** The address of `title` under a wiki's whole one, `place`, which ends in `/` and may lead with a realm or a face (`birch:lar:///`). */
export const titleUnder = (place: string, title: string): string =>
  title === "" ? place : ROOTED_TITLE.test(title) ? `${place}${title.slice("lar:///".length)}` : `${place}#${titleFragment(title)}`;

/** The address of `title` in the wiki `word` names, or of that wiki whole where no title rides. */
export function wikiTitle(word: string | null | undefined, title = ""): string {
  if (word === null || word === undefined || word === "" || word === "default") return title === "" ? "lar:///" : title;
  if (title === "") return `lar://${word}/`;
  return titleUnder(`lar://${word}/`, title);
}

/** The herm's address for a title, from any wiki: a rooted title rides the path, a plain one the fragment. */
export const hermTitle = (title: string): string => titleUnder("herm:lar:///", title);

/** The refusal of a rename no herm answered for, and the one line that says it: `lacks` names why the herm's answer falls short. */
export const HERM_UNANSWERED = "herm-unanswered";
export const hermUnansweredWords = (title: string, lacks: string): string => `${lacks}, so nobody knows whether canon links "${title}"; ask again`;

/** What a read answers where no meme or tiddler stands: its kind, the next path segments beneath (counted, the first ones named) and what stands near. */
export interface Miss {
  readonly kind: "nothing-here" | "beneath-only";
  readonly beneath?: { readonly count: number; readonly names: readonly string[] };
  readonly near?: readonly string[];
  /** The herm gave no answer, so its canon may still hold the address. */
  readonly hermSilent?: true;
  /** The herm's address for this title, where a page saved in the shared herm holds it. */
  readonly hermHolds?: string;
  /** A delete asked: what it moves in the herm, it moves for every face of the house. */
  readonly forEveryFace?: true;
  /** The plugin that ships this title, where a delete found no copy of the wiki's own to take. */
  readonly shipped?: string;
  /** The bag whose copy of this title still travels to the wiki that answered. */
  readonly arriving?: string;
  /** The miss said to a person, spelled once for every surface. */
  readonly words?: string;
}

/** How many segments beneath the words name before a mark says the list runs on. */
const SAID = 8;

/** A miss in words, at the address its reader spoke. */
export function missWords(address: string, miss: Omit<Miss, "kind"> = {}): string {
  const { beneath, near, hermSilent, hermHolds, forEveryFace, shipped, arriving } = miss;
  const names = beneath === undefined ? [] : [...beneath.names.slice(0, SAID), ...(beneath.count > SAID ? ["…"] : [])];
  return [arriving === undefined ? `no meme/tiddler at ${address} in this copy` : `${address} has not arrived yet; ${arriving} carries it, and this copy still waits for it`,
    ...(beneath === undefined ? [] : [`${beneath.count} ${beneath.count === 1 ? "meme/tiddler" : "memes/tiddlers"} beneath: ${names.join(" · ")}`]),
    ...(near === undefined ? [] : [`near it: ${near.join(" · ")}`]),
    ...(hermHolds === undefined ? [] : [`the herm holds one: ${hermHolds}${forEveryFace ? " (a delete there reaches every face in this house)" : ""}`]),
    ...(shipped === undefined ? [] : [`the plugin ${shipped} ships one, and no delete takes it; a page saved here by that name covers it`]),
    ...(hermSilent ? ["the herm gave no answer, and its canon may hold this"] : [])].join("; ");
}

/** A page that stands while its bag still carries a newer one here, said once for every surface. */
export const newerArrivesWords = (bag: string): string => `a newer version of this page has not arrived yet; ${bag} carries it`;

/** The miss an answer carries, as the vessel says it, or the bare words where it carries none. */
export const missSaid = (answer: Readonly<Record<string, unknown>>, address: string): string => (answer["miss"] as Miss | undefined)?.words ?? missWords(address);

/** Where a renamed meme or tiddler went: its new title, the address this reader asks it by, and the same in words. */
export interface MovedTo { readonly title: string; readonly address?: string; readonly words: string }

/** A rename's forwarder in words, at the address its reader asks next. */
export const movedWords = (address: string): string => `this meme/tiddler moved to ${address}`;

/** The memes and tiddlers whose text still names a title that leaves: how many, the first few of this wiki's and of the herm's (each at its herm address), and the same in words. */
export interface Mentions { readonly count: number; readonly named: readonly string[]; readonly herm?: readonly string[]; readonly words: string }

export const mentionsOf = (count: number, named: readonly string[], herm: readonly string[] = []): Mentions =>
  ({ count, named, ...(herm.length > 0 ? { herm } : {}), words: `still named by ${count} ${count === 1 ? "meme/tiddler" : "memes/tiddlers"}: ${[...named, ...herm, ...(count > named.length + herm.length ? ["…"] : [])].join(" · ")}` });
