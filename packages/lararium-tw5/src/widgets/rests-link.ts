/*\
title: lar:///ha.ka.ba/lararium/tw5/widgets/rests-link
type: application/javascript
module-type: widget-subclass
\*/
/**
 * rests-link — a link asks where its target rests, and draws one of three states where the core draws two.
 *
 *   here       the target stands in the store the link stands in         the core's own classes
 *   far        the target rests in another wiki                          `lar-link-far`, `data-lar-wiki` naming that wiki
 *   missing    nothing answers to the target, here or in its wiki         the core's `tc-tiddlylink-missing`
 *
 * and a fourth reading that says "nobody looked": `unread`, for a wiki that stands shut or that this page never opened. Such a
 * link wears `lar-link-far lar-link-unread` and neither of the core's verdicts.
 *
 * THE HOOK. The core's link decides "missing" in one line of `execute`: `!this.wiki.tiddlerExists(this.to)`. This reading of the
 * widget names the core's `link` as its base and, as the link draws, hands the core's verdict to the hook `th-link-rests` as a
 * `LinkRests`, with the widget beside it. A handler answers the value it got, changed or not. With no handler every link draws
 * as the core draws it, so a wiki without wikis beside it pays one hook call per link and nothing else.
 *
 * A handler names in `watch` the titles whose change should repaint the link (the state tiddler of the wiki it asked), since
 * the core's link repaints only for its own target.
 *
 * WHY `renderLink`. The house's other reading of the link (widgets/name-link) calls the core's `execute` and `render` by name,
 * so the one method both readings reach through the widget itself carries this one: the two stand in either load order.
 * `tv-show-missing-links` set to `no` reads the core's verdict before this method runs, so a far link inside such a passage
 * still draws as plain words.
 *
 * DAM: no clock, no listener, no state beyond the one draw.
 */

/** Where a link's target rests. `wiki` names the other wiki's word, or stays blank for the store the link stands in. */
export interface LinkRests {
  readonly to: string;
  readonly rests: "here" | "shadow" | "missing" | "far" | "unread";
  readonly wiki: string;
  readonly watch: readonly string[];
}

declare const $tw: { hooks: { invokeHook(name: "th-link-rests", value: LinkRests, widget: unknown): LinkRests | undefined } };

interface Drawn { getAttribute?(name: string): string | null; setAttribute?(name: string, value: string): void }
interface Link {
  to: string;
  isMissing: boolean;
  isShadow: boolean;
  domNodes: Drawn[];
  larRests?: LinkRests | undefined;
  initialise(parseTreeNode: unknown, options: unknown): void;
  renderLink(parent: unknown, nextSibling: unknown): void;
  refresh(changedTiddlers: Record<string, unknown>): boolean;
  refreshSelf(): void;
}

const RestsLink = function (this: Link, parseTreeNode: unknown, options: unknown): void { this.initialise(parseTreeNode, options); };
/** The reading this one stands on: the core's link, or another house reading of it. TW5 seats it as this prototype's own prototype. */
const base = (): Link => Object.getPrototypeOf((RestsLink as unknown as { prototype: object }).prototype) as Link;

const methods: Partial<Link> & ThisType<Link> = {
  renderLink(parent, nextSibling) {
    const core: LinkRests = { to: this.to, rests: !this.isMissing ? "here" : this.isShadow ? "shadow" : "missing", wiki: "", watch: [] };
    const said = $tw.hooks.invokeHook("th-link-rests", core, this) ?? core;
    this.larRests = said;
    if (said.rests !== core.rests) {
      this.isMissing = said.rests === "missing" || said.rests === "shadow";
      this.isShadow = said.rests === "shadow";
    }
    base().renderLink.call(this, parent, nextSibling);
    if (said.wiki === "" && said.rests !== "unread") return;
    const drawn = this.domNodes[this.domNodes.length - 1];
    if (!drawn?.setAttribute) return;
    const classes = (drawn.getAttribute?.("class") ?? "").split(" ").filter((name) => name !== "" && !(said.rests === "unread" && name === "tc-tiddlylink-resolves"));
    drawn.setAttribute("class", [...classes, "lar-link-far", ...(said.rests === "unread" ? ["lar-link-unread"] : [])].join(" "));
    if (said.wiki !== "") drawn.setAttribute("data-lar-wiki", said.wiki);
  },
  refresh(changedTiddlers) {
    if (this.larRests?.watch.some((title) => Object.hasOwn(changedTiddlers, title))) { this.refreshSelf(); return true; }
    return base().refresh.call(this, changedTiddlers);
  },
};

export const baseClass = "link";
export { RestsLink as constructor, methods as prototype };
