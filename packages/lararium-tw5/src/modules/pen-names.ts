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
 * WHAT IT READS. Only what the wikitext parser itself marks: a link's target, a transclusion's, the `tiddler` a widget names,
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
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { bookOf, type BookWiki } from "../filters/lar-book.js";
import { namesPlace } from "../beside-scope.js";
import { addressSaved } from "../page-names.js";
import { namesTurned } from "../typed-names.js";

interface Saved { readonly fields: Readonly<Record<string, unknown>> }
interface Attribute { type?: string; value?: string; rawValue?: string; filter?: string; start?: number; end?: number }
interface Node { type?: string; start?: number; end?: number; text?: string; attributes?: Record<string, Attribute>; children?: Node[] }
interface PenWiki extends BookWiki {
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  tiddlerExists(title: string): boolean;
  isShadowTiddler(title: string): boolean;
  parseText(type: string, text: string): { tree: Node[] };
  renderText(out: string, type: string, text: string, options: { variables: Record<string, string> }): string;
  filterTiddlers(filter: string): string[];
  addTiddler(tiddler: Saved): void;
  deleteTiddler(title: string): void;
}
declare const $tw: {
  readonly wiki: PenWiki;
  readonly lares?: { readonly wikis?: { list(): ReadonlyArray<{ readonly wiki: PenWiki }> } };
  readonly hooks: { addHook(name: "th-saving-tiddler", hear: (next: Saved, draft?: Saved) => Saved): void };
  readonly Tiddler: new (...parts: unknown[]) => Saved;
};

const WIKITEXT = ["", "text/vnd.tiddlywiki", CARRIER_TYPE];
const ALERT = "$:/temp/lares/alert/pen/";
/** The attributes that name a page, by widget. */
const NAMES: Readonly<Record<string, readonly string[]>> = { link: ["to"], transclude: ["$tiddler", "tiddler"], tiddler: ["tiddler"] };
/** The attributes that hold an address, by widget. */
const PLACES: Readonly<Record<string, readonly string[]>> = { ...NAMES, "lar-wiki": ["address"] };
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

interface Edit { start: number; end: number; text: string }

/** A filter with each hand step's name turned; a name several keys wear stands, and `two` gathers it. */
function filterTurned(wiki: PenWiki, filter: string, names: ReadonlySet<string>, two: Map<string, string[]>): string {
  return String(namesTurned({ filter }, (word) => {
    const keys = names.has(word) ? idsAt(wiki, word) : [];
    if (keys.length > 1) two.set(word, [...keys]);
    return keys.length === 1 ? keys : [];
  })["filter"]);
}

/** The edits that turn each marked target and hand step naming one key into that key; `two` gathers the names several keys wear. */
function editsOf(wiki: PenWiki, source: string, tree: Node[], names: ReadonlySet<string>, two: Map<string, string[]>): Edit[] {
  const edits = new Map<number, Edit>();
  const walk = (node: Node): void => {
    for (const [attribute, held] of Object.entries(node.attributes ?? {})) {
      if (held.type !== "filtered" && attribute !== "filter" && attribute !== "$filter") continue;
      if (!["string", "substituted", "filtered"].includes(held.type ?? "")) continue;
      const filter = held.filter ?? held.value ?? held.rawValue ?? "", turned = filterTurned(wiki, filter, names, two);
      // An attribute with no place of its own (a `<%if %>`) stands within its node's.
      const from = held.start ?? node.start, to = held.end ?? node.end;
      if (turned === filter || from === undefined || to === undefined) continue;
      const at = source.slice(from, to).indexOf(filter);
      if (at >= 0) edits.set(from + at, { start: from + at, end: from + at + filter.length, text: turned });
    }
    for (const attribute of PLACES[node.type ?? ""] ?? []) {
      const held = node.attributes?.[attribute], address = held?.type === "string" ? held.value ?? "" : "";
      const turned = address.includes("lar://") && namesPlace(address) ? addressSaved(address, $tw.wiki) : address;
      const marked = held?.start !== undefined, from = marked ? held.start : node.start, to = marked ? held!.end : node.end;
      if (turned === address || from === undefined || to === undefined) continue;
      const span = source.slice(from, to), at = marked ? span.lastIndexOf(address) : span.indexOf(address);
      if (at < 0) continue;
      const label = node.type === "link" && source.slice(node.start!, node.start! + 2) === "[[" ? node.children?.[0]?.text : undefined;
      if (label === address && from !== node.start! + 2) edits.set(node.start!, { start: node.start!, end: node.end!, text: `[[${turned}]]` });
      else edits.set(from + at, { start: from + at, end: from + at + address.length, text: turned });
    }
    for (const attribute of NAMES[node.type ?? ""] ?? []) {
      const held = node.attributes?.[attribute], name = held?.type === "string" ? held.value ?? "" : "";
      if (!names.has(name) || wiki.tiddlerExists(name) || wiki.isShadowTiddler(name)) continue;
      // A widget marks its attribute; `{{…}}` marks the whole call, whose first words name the target.
      const marked = held!.start !== undefined, from = marked ? held!.start : node.start, to = marked ? held!.end : node.end;
      if (from === undefined || to === undefined) continue;
      const span = source.slice(from, to), at = marked ? span.lastIndexOf(name) : span.indexOf(name);
      if (at < 0) continue;
      const keys = idsAt(wiki, name);
      if (keys.length !== 1) { if (keys.length > 1) two.set(name, keys); continue; }
      const label = node.type === "link" && source.slice(node.start!, node.start! + 2) === "[[" ? node.children?.[0]?.text : undefined;
      // `[[Tita|Tita]]` says the name beside its target: the key stands alone.
      if (label === name && from !== node.start! + 2) edits.set(node.start!, { start: node.start!, end: node.end!, text: `[[${keys[0]}]]` });
      else edits.set(from + at, { start: from + at, end: from + at + name.length, text: keys[0]! });
    }
    node.children?.forEach(walk);
  };
  tree.forEach(walk);
  return [...edits.values()].sort((a, b) => b.start - a.start);
}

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
    const names = new Set(bookOf($tw.wiki).map((entry) => entry.name).filter((word) => text.includes(word)));
    if (names.size === 0 && !text.includes("lar://")) return next;
    const wiki = [$tw.wiki, ...($tw.lares?.wikis?.list() ?? []).map((one) => one.wiki)].find((one) => one.getTiddler(String(draft.fields["title"])) === draft) ?? $tw.wiki;
    const two = new Map<string, string[]>();
    const saved = editsOf(wiki, text, wiki.parseText(type || "text/vnd.tiddlywiki", text).tree, names, two)
      .reduce((words, edit) => words.slice(0, edit.start) + edit.text + words.slice(edit.end), text);
    if (two.size > 0) {
      const lines = [...two].map(([word, keys]) => `${quoted(word)} answers several: ${keys.map((key) => quoted(`${word} (${key.slice(0, 4)})`)).join(", ")}.`);
      $tw.wiki.addTiddler(new $tw.Tiddler({ title: ALERT + title, tags: ["$:/tags/Alert"], component: "lararium", modified: new Date(),
        text: `${lines.join(" ")} The page saved the name as typed; the editor's name button puts one.` }));
    }
    return saved === text ? next : new $tw.Tiddler(next, { text: saved });
  });
}
