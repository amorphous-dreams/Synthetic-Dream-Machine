/*\
title: lar:///ha.ka.ba/lararium/tw5/widgets/name-link
type: application/javascript
module-type: widget-subclass
\*/
/**
 * name-link — a link that carries no words of its own draws its page's name.
 *
 *   <$link to="lar:///ha.ka.ba/garden/notes/first-seed"/>     first-seed, with the address on its hover
 *   <$link/>                                                  the current tiddler's name: the sidebar's Open list, the core's
 *                                                             list item (search results, tagging, references)
 *
 * The core's link draws its target's title where an author gave it no words. This reading of the widget names the core's
 * `link` as its base (`widget-subclass`, as far-transclude does) and draws the page's name there (`nameOfTitle`: the rungs
 * the frame's headline walks), so a list of deep addresses reads as a list of names. Where the name differs from the title,
 * the address rests on the link's hover unless the author set a tooltip.
 *
 * Words an author wrote stand as written: `<$link to=…>words</$link>`, `[[words|title]]`, and an address written out in
 * double brackets, whose parse carries the address as its words. In such an address a wiki that runs under an id draws as the name
 * this reader knows it by (`addressShown`), and the address itself rests on the hover.
 *
 * Each method reaches its base through the prototype chain, never the core's module by name, so another reading of the link
 * that changes `execute` or `render` still runs beneath this one.
 *
 * A TARGET THAT HOLDS A FACE'S KEY draws the reader's own name for it, through the house's `lar.shown`, in a link with no words
 * of its own and in one whose words are its target (`[[<key>]]`, a list's own link). A draft another face wrote says whose. A
 * wiki with no house answers the title. The link repaints when the book's entry for that key changes.
 *
 * The core's link repaints whenever its target changes, so a name declared after the link drew arrives with that repaint.
 *
 * DAM: no clock, no listener, no state beyond the one draw.
 */
import { nameOfTitle, type NamingWiki } from "../filters/lar-name.js";
import { SWITCHER_STATE_TITLE } from "../beside-scope.js";
import { addressShown } from "../page-names.js";

declare const $tw: { readonly wiki: NamingWiki };

/** A title that is a face's key, or a draft's title that ends `by <key>`. */
const HOLDS_KEY = /^([0-9a-f]{12})$| by ([0-9a-f]{12})(?: #[0-9a-f]+| \d+)?$/;
/** One key's entry in the reader's name book. */
const BOOK = "$:/lares/names/";

interface Link {
  wiki: NamingWiki;
  to: string;
  tooltip?: string;
  parseTreeNode: { children?: unknown[] };
  domNodes: Array<{ setAttribute?(name: string, value: string): void; hasAttribute?(name: string): boolean }>;
  /** The page's name, where this draw replaced the title with it. */
  larNamed?: string | undefined;
  /** The key this draw read from the book, so its entry's change repaints the link. */
  larKey?: string | undefined;
  /** The words spell another wiki's address whole, so the wiki's name draws in them. */
  larFar?: boolean;
  refresh(changedTiddlers: Record<string, unknown>): boolean;
  refreshSelf(): void;
  makeFakeWidgetWithVariables(variables: Record<string, string>): unknown;
  initialise(parseTreeNode: unknown, options: unknown): void;
  execute(): void;
  render(parent: unknown, nextSibling: unknown): void;
  makeChildWidgets(parseTreeNodes?: unknown[]): void;
  getVariable(name: string): string | undefined;
}

const NameLink = function (this: Link, parseTreeNode: unknown, options: unknown): void { this.initialise(parseTreeNode, options); };
/**
 * The reading this one stands on: the core's link, or another house reading of it (widgets/rests-link). TW5 seats it as this
 * prototype's own prototype, so each call below climbs the chain and the house's readings compose in either load order.
 */
const base = (): Link => Object.getPrototypeOf((NameLink as unknown as { prototype: object }).prototype) as Link;

/** `name` as the reader sees it, where the target holds a key: `lar.shown`, and ` by <name>` on another face's draft. */
function shownName(link: Link, name: string): string {
  const filter = link.wiki as unknown as { filterTiddlers(source: string, widget: unknown): string[] };
  const widget = link.makeFakeWidgetWithVariables({ larTo: link.to, larName: name });
  const shown = filter.filterTiddlers("[<larName>] :map[function[lar.shown],<currentTiddler>]", widget)[0] ?? name;
  const whose = filter.filterTiddlers("[[]function[lar.shown.others],<larTo>]", widget)[0] ?? "";
  return name === link.to ? shown : `${shown}${whose}`;
}

const methods: Partial<Link> & ThisType<Link> = {
  execute() {
    base().execute.call(this);
    this.larNamed = this.larKey = undefined;
    const held = HOLDS_KEY.exec(this.to), words = (this.parseTreeNode.children ?? []) as Array<{ type?: string; text?: string }>;
    const saysTarget = words.length === 1 && words[0]!.type === "text" && words[0]!.text === this.to;
    const ownWords = words.length > 0 && !(held && saysTarget);
    this.larFar = saysTarget && this.to.startsWith("lar://") && !this.to.startsWith("lar:///");
    const shown = this.larFar ? addressShown(this.to, $tw.wiki) : this.to;
    if (shown !== this.to) { this.larNamed = shown; this.makeChildWidgets([{ type: "text", text: shown }]); return; }
    if (ownWords) return;
    this.larKey = held?.[1] ?? held?.[2];
    let name = nameOfTitle(this.wiki, this.to);
    if (this.larKey) name = shownName(this, name);
    if (name === this.to) return;
    this.larNamed = name;
    this.makeChildWidgets([{ type: "text", text: name }]);
  },
  refresh(changedTiddlers) {
    if (this.larKey && Object.hasOwn(changedTiddlers, BOOK + this.larKey)) { this.refreshSelf(); return true; }
    if (this.larFar && Object.hasOwn(changedTiddlers, SWITCHER_STATE_TITLE)) { this.refreshSelf(); return true; }
    return base().refresh.call(this, changedTiddlers);
  },
  render(parent, nextSibling) {
    base().render.call(this, parent, nextSibling);
    if (this.larNamed === undefined || this.tooltip || this.getVariable("tv-wikilink-tooltip")) return;
    const drawn = this.domNodes[0];
    if (drawn?.setAttribute && !drawn.hasAttribute?.("title")) drawn.setAttribute("title", this.to);
  },
};

export const baseClass = "link";
export { NameLink as constructor, methods as prototype };
