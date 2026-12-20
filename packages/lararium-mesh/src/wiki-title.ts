/**
 * wiki-title — ONE RECORD IN ONE WIKI, SPELLED AS THE ADDRESS A DOOR READS (lar:///ha.ka.ba/lares/api/pono/lar-uri). A hand that holds
 * a wiki's word and a title writes one argument: `lar://<wiki>/<root>/<path>` for a bearing title, `lar://<wiki>/#<title>` for any
 * other, and `lar://<wiki>/` for the wiki whole, beside `filter=` or `meme=true`. The worn face's daemon wiki (`default`) reads
 * hostless, its title untouched.
 *
 * The word rides as given: a wiki whose word another label claims answers under its owner, which the vessel's own book spells
 * (`addressOf`). This module imports nothing, so a host script loads it beside the source tree.
 */

/** A title on a three-term bearing root, which an address carries as its path. */
const BEARING_TITLE = /^lar:\/\/\/[^/.#@]+\.[^/.#@]+\.[^/.#@]+(?:[/#@]|$)/;

/** A plain title as an address's fragment: percent-encoded, `/` and `$` left readable, every shell-active mark encoded. */
export const titleFragment = (title: string): string => encodeURIComponent(title).replace(/%2F/g, "/").replace(/%24/g, "$")
  .replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** The address of `title` in the wiki `word` names, or of that wiki whole where no title rides. */
export function wikiTitle(word: string | null | undefined, title = ""): string {
  if (word === null || word === undefined || word === "" || word === "default") return title === "" ? "lar:///" : title;
  if (title === "") return `lar://${word}/`;
  return BEARING_TITLE.test(title) ? `lar://${word}/${title.slice("lar:///".length)}` : `lar://${word}/#${titleFragment(title)}`;
}

/** Whether a title names a wiki whole: an address with an empty path and no fragment (`lar://notes/`, `forge:lar:///`, `lar:///`). */
export const namesWholeWiki = (title: unknown): boolean => typeof title === "string" && /^(?:[a-z][a-z0-9-]*:)*lar:\/\/[^/#]*\/$/.test(title.trim());
