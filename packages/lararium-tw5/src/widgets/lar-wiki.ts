/*\
title: lar:///ha.ka.ba/lararium/tw5/widgets/lar-wiki
type: application/javascript
module-type: widget
\*/
/**
 * lar-wiki — a wiki that stands beside the face, opened as a scope in the face's own page.
 *
 *   <$lar-wiki address="lar://camp/"/>                        the wiki's own story river, with its own navigator
 *   <$lar-wiki address="lar://camp/">{{Room 4}}</$lar-wiki>   a passage read in that wiki: local titles resolve there
 *
 * The page runs one DreamDOM Engine, and its store belongs to the worn face's wiki. This widget asks the page for the store of
 * the wiki its `address` names (`$tw.lares.wikis.open`, which opens that wiki's record port on demand) and hands that store to
 * every widget beneath it, the core's own way (`widget.js`: a widget passes `this.wiki` to each child). So a link, a
 * transclusion, a filter and a `$:/` read under it all resolve in that wiki ("a blank reads here"), and the vendored TW5 core's view and edit
 * templates paint its pages from the face's shadows.
 *
 * A NAVIGATOR OF ITS OWN. The scope wraps what it paints in the core's `$navigator` over that store's `$:/StoryList` and
 * `$:/HistoryList` (`story=` and `history=` name others), so every act of the vendored TW5 core lands in that wiki: a link opens there, edit makes a
 * draft there, save, cancel, delete, rename, new, clone and close all work on its records, and each write leaves by that wiki's
 * own port. A link that names another wiki by full address crosses through the page's `route` door (`lar-navigate`).
 *
 * DRAWN UNDER AN ADDRESS (`drawn="lar://camp/#Room%204"`, set by the `address-tiddler` template). The face's story holds an
 * entry titled by a full address, and this scope draws the one tiddler it names. The acts that work on the RECORD stay in that
 * wiki (edit, save, cancel, delete: the core's own navigator, on that store, out through that wiki's port). The acts that work
 * on the STORY go up to the face's navigator under the address: close, close others, close all; a delete or a rename also
 * closes or re-opens the entry, since its address moved. New and clone go up too, carrying the tiddler's fields, so the copy
 * lands in the face's wiki under the title the person gives. The scope keeps a story of its own (`$:/temp/…`, page-local),
 * so the wiki's river stays as the person left it.
 *
 * REFRESH. The face's refresh cycle carries the face's changes, whose titles mean nothing here, so the scope hears its own
 * store's `change` event and refreshes its children from that. A change of the face's shadows reaches the store by itself
 * (`wiki-view.ts`).
 *
 * An address that names the face's own wiki paints its children in the face's store: unwrapped where that store already stands
 * under the widget, and as a scope over it where the widget sits inside another wiki's scope. An address no wiki answers
 * to, or a page with no wikis beside it, paints one line saying so.
 */
import { leaveTheWalk } from "../leave-the-walk.js";
import { addressIn, scopeOf, WIKIS_OPEN_TITLE, WIKI_RIVER_TITLE, type BesideScope } from "../beside-scope.js";

// TW5's evalGlobal injects require as a direct function parameter.
declare const require: (id: string) => Record<string, WidgetConstructor>;
declare const $tw: { wiki: ScopeWiki; lares?: { here?: string; wikis?: WikisBeside } };

/** The base widget class: a `require` installed on the global wins (a test's stub), else TW5's own parameter. */
const hostRequire = (globalThis as { require?: (id: string) => Record<string, WidgetConstructor> }).require ?? require;

/** The page's door to the wikis beside the face (`wikis-beside.ts`). */
interface WikisBeside {
  wordOf(address: string): string | null;
  placeOf(address: string): { word: string; title: string } | null;
  open(word: string): { readonly wiki: ScopeWiki } | null;
}
interface ScopeWiki {
  getTiddler(title: string): { fields: Record<string, unknown>; getFieldStrings(): Record<string, string> } | undefined;
  tiddlerExists(title: string): boolean;
  filterTiddlers(filter: string): string[];
  addEventListener(type: "change", listener: (changes: Record<string, unknown>) => void): void;
  removeEventListener(type: "change", listener: (changes: Record<string, unknown>) => void): void;
}
type ParseNode = Record<string, unknown>;
interface WidgetBase {
  wiki: unknown;
  parseTreeNode: { children?: ParseNode[] };
  parentDomNode: unknown;
  children: unknown[];
  initialise(parseTreeNode: unknown, options: unknown): void;
  computeAttributes(): Record<string, boolean>;
  execute(): void;
  getAttribute(name: string, fallback?: string): string;
  setVariable(name: string, value: string): void;
  makeChildWidgets(parseTreeNodes?: ParseNode[]): void;
  renderChildren(parent: unknown, nextSibling: unknown): void;
  refreshSelf(): void;
  refreshChildren(changedTiddlers: unknown): boolean;
}
type WidgetConstructor = new () => WidgetBase;
interface LarWiki extends WidgetBase {
  /** The store this widget itself reads its attributes in: the one its parent handed it. */
  outerWiki?: unknown;
  larScope?: BesideScope;
  parentWidget?: { dispatchEvent(event: Record<string, unknown>): boolean };
  hearing?: { wiki: ScopeWiki; listener: (changes: Record<string, unknown>) => void };
  unhear(): void;
  drawUnder(address: string, word: string, title: string, wiki: ScopeWiki): void;
}

const Widget = hostRequire("$:/core/modules/widgets/widget.js")["widget"]!;
const text = (value: string): { type: "string"; value: string } => ({ type: "string", value });
const says = (line: string): ParseNode[] => [{ type: "element", tag: "span", attributes: { class: text("lar-wiki-shut") }, children: [{ type: "text", text: line }] }];

const LarWikiWidget = function (this: LarWiki, parseTreeNode: unknown, options: unknown): void {
  this.initialise(parseTreeNode, options);
} as unknown as { new (parseTreeNode: unknown, options: unknown): LarWiki; prototype: LarWiki & Record<string, unknown> };

LarWikiWidget.prototype = new Widget() as LarWiki & Record<string, unknown>;

LarWikiWidget.prototype["render"] = function (this: LarWiki, parent: unknown, nextSibling: unknown): void {
  this.parentDomNode = parent;
  // The widget's own attributes read the store its parent handed it; only what it paints reads the wiki beside.
  this.outerWiki ??= this.wiki;
  this.wiki = this.outerWiki;
  this.computeAttributes();
  this.execute();
  this.renderChildren(parent, nextSibling);
};

LarWikiWidget.prototype["execute"] = function (this: LarWiki): void {
  this.unhear();
  delete this.larScope;
  const address = this.getAttribute("address", "");
  const authored = this.parseTreeNode.children ?? [];
  const wikis = $tw.lares?.wikis;
  const word = wikis?.wordOf(address) ?? null;
  if (!wikis) { this.makeChildWidgets(says("No wikis stand beside this page yet.")); return; }
  if (word === null) { this.makeChildWidgets(says(`No wiki answers to ${address === "" ? "a blank address" : address}.`)); return; }
  // The face's own wiki needs no scope where its store already stands under this widget.
  const face = word === $tw.lares?.here;
  if (face && (scopeOf(this.parentWidget)?.word ?? word) === word) { this.makeChildWidgets(authored); return; }
  const beside = face ? { wiki: $tw.wiki } : wikis.open(word);
  if (!beside) { this.makeChildWidgets(says(`The wiki ${word} did not open.`)); return; }
  this.setVariable("lar-wiki", word);
  this.larScope = { word, wiki: beside.wiki, river: authored.length === 0 };
  const drawn = this.getAttribute("drawn", ""), place = drawn === "" ? null : wikis.placeOf(drawn);
  const story = this.getAttribute("story", place ? "$:/temp/lares/drawn/StoryList" : "$:/StoryList"), history = this.getAttribute("history", place ? "$:/temp/lares/drawn/HistoryList" : "$:/HistoryList");
  if (place) { this.setVariable("lar-title", place.title); this.setVariable("lar-address", addressIn(word, place.title)); }
  this.wiki = beside.wiki;
  const painted = authored.length > 0 ? authored
    : [{ type: "transclude", isBlock: true, attributes: { $tiddler: { name: "$tiddler", ...text(WIKI_RIVER_TITLE) }, $mode: { name: "$mode", ...text("block") } } }];
  // The core's own page template seats its navigator with these three settings; here they read in the scope's store.
  const setting = (name: string, textReference: string): Record<string, unknown> => ({ [name]: { name, type: "indirect", textReference } });
  this.makeChildWidgets([{ type: "navigator", children: painted, attributes: {
    story: { name: "story", ...text(story) }, history: { name: "history", ...text(history) },
    ...setting("openLinkFromInsideRiver", "$:/config/Navigation/openLinkFromInsideRiver"),
    ...setting("openLinkFromOutsideRiver", "$:/config/Navigation/openLinkFromOutsideRiver"),
    ...setting("relinkOnRename", "$:/config/RelinkOnRename"),
  } }]);
  if (place) this.drawUnder(drawn, word, place.title, beside.wiki);
  // A widget that let go may still hear one change (`leaveTheWalk`): only the listener it holds acts.
  const listener = (changes: Record<string, unknown>): void => { if (this.hearing?.listener === listener && this.children.length > 0) this.refreshChildren(changes); };
  beside.wiki.addEventListener("change", listener);
  this.hearing = { wiki: beside.wiki, listener };
};

/**
 * Turn the scope's navigator (the core's own, just made) for a tiddler drawn under an address: story acts go up to the face's
 * navigator under the address, record acts stay on this store. Each handler below replaces the core's on this one instance.
 */
LarWikiWidget.prototype["drawUnder"] = function (this: LarWiki, address: string, word: string, title: string, wiki: ScopeWiki): void {
  type Event = Record<string, unknown> & { param?: unknown; tiddlerTitle?: string; paramObject?: Record<string, unknown> };
  const navigator = this.children[0] as Record<string, (event: Event) => boolean>;
  const core = (name: string) => { const own = navigator[name]!; return (event: Event): boolean => own.call(navigator, event); };
  const up = (event: Event): void => { this.parentWidget?.dispatchEvent(event); };
  const close = (): void => up({ type: "tm-close-tiddler", param: address, tiddlerTitle: address });
  const stands = (): boolean => wiki.tiddlerExists(title) || wiki.filterTiddlers(`[all[tiddlers]field:draft.of[${title}]limit[1]]`).length > 0;
  navigator["handleCloseTiddlerEvent"] = () => { close(); return false; };
  navigator["handleCloseOtherTiddlersEvent"] = () => { up({ type: "tm-close-other-tiddlers", param: address, tiddlerTitle: address }); return false; };
  navigator["handleCloseAllTiddlersEvent"] = (event) => { up(event); return false; };
  const del = core("handleDeleteTiddlerEvent"), save = core("handleSaveTiddlerEvent");
  navigator["handleDeleteTiddlerEvent"] = (event) => { const answer = del(event); if (!stands()) close(); return answer; };
  navigator["handleSaveTiddlerEvent"] = (event) => {
    const draft = wiki.getTiddler(String(event.param ?? event.tiddlerTitle ?? ""));
    const named = String(draft?.fields["draft.title"] ?? title);
    const answer = save(event);
    // A save under another title moved the tiddler's address: the face's story follows it, past the forwarder a ticked rename leaves.
    if (named !== title && (!stands() || wiki.getTiddler(title)?.fields["forward-to"] === named) && wiki.tiddlerExists(named)) { up({ type: "tm-navigate", navigateTo: addressIn(word, named), navigateFromTitle: address }); close(); }
    return answer;
  };
  navigator["handleNewTiddlerEvent"] = (event) => {
    // A clone names its template by title, and that title lives here: its fields go up, and the face's navigator makes the draft.
    const template = typeof event.param === "string" ? wiki.getTiddler(event.param) : undefined;
    const fields = template ? Object.fromEntries(Object.entries(template.getFieldStrings()).filter(([name]) => name !== "created" && name !== "modified" && !name.startsWith("draft."))) : {};
    const said = typeof event.paramObject === "object" && event.paramObject !== null ? event.paramObject : typeof event.param === "object" && event.param !== null ? event.param as Record<string, unknown> : {};
    up({ type: "tm-new-tiddler", paramObject: { ...fields, ...said }, navigateFromTitle: address });
    return false;
  };
};

/** Let go of the store's change event (a re-render, or the widget leaving the tree). */
LarWikiWidget.prototype["unhear"] = function (this: LarWiki): void {
  if (this.hearing) leaveTheWalk(this.hearing.wiki, this.hearing.listener);
  delete this.hearing;
};
LarWikiWidget.prototype["onDestroy"] = function (this: LarWiki): void { this.unhear(); };

LarWikiWidget.prototype["refresh"] = function (this: LarWiki, changedTiddlers: Record<string, unknown>): boolean {
  const inner = this.wiki;
  this.wiki = this.outerWiki ?? inner;
  const changed = this.computeAttributes();
  this.wiki = inner;
  if (Object.keys(changed).length > 0 || (!this.larScope && WIKIS_OPEN_TITLE in changedTiddlers)) { this.refreshSelf(); return true; }
  if (!this.larScope) return this.refreshChildren(changedTiddlers);
  // Under a scope the store's own change event refreshes the children; the face's titles mean nothing there, save where each wiki
  // stands (`$:/temp/lares/wikis/<word>`), which a transclusion quoting a third wiki waits on.
  const stands = Object.entries(changedTiddlers).filter(([title]) => title.startsWith(`${WIKIS_OPEN_TITLE}/`));
  return stands.length > 0 && this.refreshChildren(Object.fromEntries(stands));
};

export { LarWikiWidget as "lar-wiki" };
