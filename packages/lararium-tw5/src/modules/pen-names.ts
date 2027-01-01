/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/pen-names
type: application/javascript
module-type: startup
\*/
/**
 * pen-names: THE CHECK MARK SAVES THE BARE KEY. A person types a face's name where a reference goes (`[[Tita]]`, `{{Tita}}`,
 * `<$link to="Tita">`), and the page rests with that face's key; each reader's chrome draws its own name for it
 * (lar:///ha.ka.ba/course/names-at-the-shore).
 *
 * WHAT IT READS (`references-turned.ts`, the rule the put door shares). Only what the wikitext parser itself marks: a link's target, a transclusion's, the `tiddler` a widget names,
 * and a FILTER ATTRIBUTE (`filter=`, `{{{ }}}`, `<%if %>`). In a filter a hand step alone turns (`modifier[Tita]`,
 * `creator[Tita]`, `field:modifier[Tita]`), by the doors' own rule (`typed-names.ts`); it asks a hand, so a page of that title
 * changes nothing there. Prose, code, a tag and a plain title stand as typed.
 *
 * A WIKI'S OR A REALM'S NAME IN AN ADDRESS (`[[lar://camp/#Soup]]`, `{{kitchen:lar:///#Soup}}`) turns into the word that wiki runs
 * by, by the page's own names (`page-names.ts`): the pet name stays home, and the link draws it. A filter's address stands as typed.
 *
 * WHAT STANDS AS TYPED. A name the book lacks; a target the draft's own wiki holds a page or a shadow at; a `$:/` page; a page of
 * another type. A name several ids wear turns into the one that signs a page of the draft's own wiki; where none or two do, it stays, and an
 * alert shows each as `name (abcd)`; the editor's name list puts one. A page never takes two ids of one name: whoever reads it could join them.
 * A label a person typed stays beside the key as theirs (`[[the cook|<key>]]`); where the label says the name itself, the key
 * stands alone, so the pen writes no name beside a key.
 *
 * WHOSE BOOK. The reader's, in the engine's own wiki, also for a draft a wiki beside holds. `lar.who.keys` answers a name's keys.
 *
 * It hears `th-saving-tiddler` ahead of the section cut, so a page's sections rest with the keys.
 *
 * DAM: no clock, no state beyond the one save.
 */
import { bookOf, type BookWiki } from "../filters/lar-book.js";
import { addressSaved } from "../page-names.js";
import { referencesTurned, WIKITEXT, type ReferenceAsks } from "../references-turned.js";

interface Saved { readonly fields: Readonly<Record<string, unknown>> }
interface PenWiki extends BookWiki {
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  tiddlerExists(title: string): boolean;
  isShadowTiddler(title: string): boolean;
  parseText: ReferenceAsks["parse"];
  renderText(out: string, type: string, text: string, options: { variables: Record<string, string> }): string;
  filterTiddlers(filter: string): string[];
  getGlobalCache<T>(name: string, make: () => T): T;
  addTiddler(tiddler: Saved): void;
  deleteTiddler(title: string): void;
}
declare const $tw: {
  readonly wiki: PenWiki;
  readonly lares?: { readonly wikis?: { list(): ReadonlyArray<{ readonly wiki: PenWiki }> } };
  readonly hooks: { addHook(name: "th-saving-tiddler", hear: (next: Saved, draft?: Saved) => Saved): void };
  readonly Tiddler: new (...parts: unknown[]) => Saved;
};

const ALERT = "$:/temp/lares/alert/pen/";
const KEYS_OF = "\\import [[lar:///ha.ka.ba/lararium/functions/who]]\n<$text text={{{ [function[lar.who.keys],<name>] +[join[ ]] }}}/>";

/** Every key the book answers for `name`, by the one rule (`lar.who.keys`). */
const keysOf = (name: string): string[] =>
  $tw.wiki.renderText("text/plain", "text/vnd.tiddlywiki", KEYS_OF, { variables: { name } }).trim().split(" ").filter(Boolean);

/** The ids a name turns into in `wiki`: the one that signs a page there where the book answers several, else all the book answers. */
const idsAt = (wiki: PenWiki, name: string): string[] => {
  const ids = keysOf(name);
  if (ids.length < 2) return ids;
  const here = ids.filter((id) => wiki.filterTiddlers(`[all[tiddlers]modifier[${id}]limit[1]] ~[all[tiddlers]creator[${id}]limit[1]]`).length > 0);
  return here.length === 1 ? here : ids;
};

const quoted = (words: string): string => `<$text text="""${words.replace(/"""/g, "")}"""/>`;

export const name = "lararium-pen-names";
export const after = ["load-modules"];
export const before = ["lararium-save-cuts-sections"];
export const synchronous = true;

export function startup(): void {
  $tw.hooks.addHook("th-saving-tiddler", (next, draft) => {
    const title = String(next.fields["title"] ?? ""), text = String(next.fields["text"] ?? ""), type = String(next.fields["type"] ?? "");
    if (!draft || title.startsWith("$:/") || !WIKITEXT.includes(type)) return next;
    $tw.wiki.deleteTiddler(ALERT + title);
    const wiki = [$tw.wiki, ...($tw.lares?.wikis?.list() ?? []).map((one) => one.wiki)].find((one) => one.getTiddler(String(draft.fields["title"])) === draft) ?? $tw.wiki;
    const { text: saved, two } = referencesTurned(text, type, bookOf($tw.wiki).map((entry) => entry.name), {
      parse: (as, words) => wiki.parseText(as, words), address: (address) => addressSaved(address, $tw.wiki),
      ids: (word) => idsAt(wiki, word), stands: (word) => wiki.tiddlerExists(word) || wiki.isShadowTiddler(word),
    });
    if (two.size > 0) {
      const lines = [...two].map(([word, keys]) => `${quoted(word)} answers several: ${keys.map((key) => quoted(`${word} (${key.slice(0, 4)})`)).join(", ")}.`);
      $tw.wiki.addTiddler(new $tw.Tiddler({ title: ALERT + title, tags: ["$:/tags/Alert"], component: "lararium", modified: new Date(),
        text: `${lines.join(" ")} The page saved the name as typed; the editor's name button puts one.` }));
    }
    return saved === text ? next : new $tw.Tiddler(next, { text: saved });
  });
}
