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
 * double brackets, whose parse carries the address as its words.
 *
 * Each method reaches its base through the prototype chain, never the core's module by name, so another reading of the link
 * that changes `execute` or `render` still runs beneath this one.
 *
 * The core's link repaints whenever its target changes, so a name declared after the link drew arrives with that repaint.
 *
 * DAM: no clock, no listener, no state beyond the one draw.
 */
import { nameOfTitle, type NamingWiki } from "../filters/lar-name.js";

interface Link {
  wiki: NamingWiki;
  to: string;
  tooltip?: string;
  parseTreeNode: { children?: unknown[] };
  domNodes: Array<{ setAttribute?(name: string, value: string): void; hasAttribute?(name: string): boolean }>;
  /** The page's name, where this draw replaced the title with it. */
  larNamed?: string | undefined;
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

const methods: Partial<Link> & ThisType<Link> = {
  execute() {
    base().execute.call(this);
    this.larNamed = undefined;
    if ((this.parseTreeNode.children?.length ?? 0) > 0) return;
    const name = nameOfTitle(this.wiki, this.to);
    if (name === this.to) return;
    this.larNamed = name;
    this.makeChildWidgets([{ type: "text", text: name }]);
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
