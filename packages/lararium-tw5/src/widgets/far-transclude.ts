/*\
title: lar:///ha.ka.ba/lararium/tw5/widgets/far-transclude
type: application/javascript
module-type: widget-subclass
\*/
/**
 * far-transclude — a transclusion whose title names another wiki draws that wiki's tiddler.
 *
 *   {{lar://herm/ha.ka.ba/lares/api/pono/local-first}}      the herm's page, drawn from the herm's records
 *   <$transclude $tiddler="lar://camp/#Room%204"/>          the same road, spelled as the widget
 *
 * The vendored TW5 core takes a house's own reading of a widget as a `widget-subclass` module: this one names the core's
 * `transclude` as its base and carries no name of its own, so it stands wherever the core's stood, and every transclusion
 * that names no place runs the core's code unchanged.
 *
 * Where the author's title names a place (`namesPlace`, over the house's one parser), the widget draws `<$lar-wiki>` over that
 * wiki, and inside it the same transclusion under the title that wiki holds. So the page reads, repaints and links as every
 * passage under `<$lar-wiki>` does, and a title that wiki lacks keeps the core's own missing behaviour. An address that names the
 * wiki the widget already stands in reads as the plain local title.
 *
 * A wiki whose records do not stand here yet says so in one line, and the page takes that line's place once they land. A record
 * already in that wiki's store draws whatever its port says.
 *
 * A PAGE THAT NAMES ITS BODY BY HASH draws here too (`bodies-by-cid.ts`): a picture through the image widget, and a sound, a video, a
 * document or a long text through the core's own parser for its type, handed the body this engine holds. The page keeps its fields as
 * written. A body that has not come says so in one line, and draws once it lands.
 *
 * Only a title the author gives reads so. A transclusion with no title (`{{!!caption}}`) reads the current tiddler the core's way,
 * so a list of addresses opens no wiki by being drawn.
 *
 * DAM: no clock, no listener; `<$lar-wiki>` hears the wiki's store, and the page's refresh cycle carries where each wiki stands.
 */
import { BODY_PREFIX, bodyCid, bodyLine, standingBody, type BodyWiki } from "../bodies-by-cid.js";
import { namesPlace, scopeOf, SWITCHER_STATE_TITLE, wikiStateTitle, WIKIS_OPEN_TITLE } from "../beside-scope.js";
import { placeHere, sentenceShown, sharedLine, type PageNamesWiki } from "../page-names.js";

// TW5's evalGlobal injects require as a direct function parameter.
declare const require: (id: string) => Record<string, { prototype: Transclude }>;
declare const $tw: { wiki: PageNamesWiki; lares?: { here?: string; wikis?: Door } };

interface Beside { readonly status: string; readonly why: string; readonly wiki: { tiddlerExists(title: string): boolean } }
interface Door { open(word: string): Beside | null; get(word: string): Beside | null }
type Attribute = { name: string; type: "string"; value: string };
type ParseNode = Record<string, unknown>;
type Parser = { tree: ParseNode[]; source?: string; type?: string };
type Target = { parser?: Parser; parseTreeNodes: ParseNode[]; parseAsInline: boolean; text?: string; type?: string };
interface Far { readonly word: string; readonly title: string; readonly store: unknown; readonly line: string | null }
interface Transclude {
  wiki: BodyWiki & { tiddlerExists(title: string): boolean; parseText(type: string, text: string, options: Record<string, unknown>): Parser };
  parentWidget?: unknown;
  parseTreeNode: { children?: ParseNode[]; isBlock?: boolean };
  attributes: Record<string, string>;
  legacyMode: boolean;
  transcludeTitle: string;
  transcludeField?: string;
  transcludeIndex?: string;
  transcludeSubTiddler?: string;
  transcludeOutput?: string;
  transcludeType?: string;
  far?: Far | undefined;
  /** The body the page under this title names, as this widget last drew it: its CID and its type. */
  body?: { readonly cid: string; readonly type: string } | null;
  initialise(parseTreeNode: unknown, options: unknown): void;
  hasAttribute(name: string): boolean;
  getVariable(name: string): string | undefined;
  setVariable(name: string, value: string): void;
  computeAttributes(): Record<string, unknown>;
  refreshSelf(): boolean;
  refreshChildren(changedTiddlers: Record<string, unknown>): boolean;
  collectAttributes(): void;
  parseTransclusionTarget(parseAsInline: boolean): Target;
  hasVisibleSlots(): boolean;
  parserNeedsRefresh(): boolean;
  refresh(changedTiddlers: Record<string, unknown>): boolean;
}

const hostRequire = (globalThis as { require?: typeof require }).require ?? require;
const core = hostRequire("$:/core/modules/widgets/transclude.js")["transclude"]!.prototype;
/** How a vessel opens its word for a wiki whose words or seat still travel (`activationRefusal`). */
const LATE = "not-here-yet: ";
const NO_DOOR = "No wikis stand beside this page yet.";
const text = (name: string, value: string): Attribute => ({ name, type: "string", value });

/** Why a wiki's page cannot draw yet, or null where its own store answers for it. */
function waits(word: string, title: string, beside: Beside): string | null {
  if (beside.status === "open" || beside.wiki.tiddlerExists(title)) return null;
  if (beside.status !== "shut") return sentenceShown(`The wiki ${word} opens now; this page draws once its records land.`, $tw.wiki);
  const why = beside.why.replace(/\.$/, ""), late = why.startsWith(LATE);
  return sentenceShown(late ? `The wiki ${word} has not reached this device yet: ${why.slice(LATE.length)}.` : `The wiki ${word} stays shut: ${why}.`, $tw.wiki);
}

/** Where an address leads: another wiki's page, or the plain title under `local` where it names the wiki the widget stands in. */
function farOf(widget: Transclude, address: string): Far | { readonly local: string } {
  const say = (line: string): Far => ({ word: "", title: "", store: null, line });
  const place = placeHere(address, $tw.wiki), here = $tw.lares?.here;
  if (place === null) return say(sharedLine(address, $tw.wiki) ?? `No wiki answers to ${address}.`);
  if (place.title === "") return say(`${address} names a whole wiki; a transclusion draws one page of it.`);
  if (place.word === (scopeOf(widget.parentWidget)?.word ?? here)) return { local: place.title };
  const door = $tw.lares?.wikis;
  if (!door) return say(NO_DOOR);
  if (place.word === here) return { ...place, store: null, line: null };
  const beside = door.open(place.word);
  return beside ? { ...place, store: beside.wiki, line: waits(place.word, place.title, beside) } : say(`The wiki ${place.word} did not open.`);
}

/** The body a widget draws by hash: its page's words alone, never another field, an index or a variable. */
function bodyOf(widget: Transclude): { readonly cid: string; readonly type: string } | null {
  if (widget.far || widget.hasAttribute("$variable") || (widget.transcludeField && widget.transcludeField !== "text") || widget.transcludeIndex || widget.transcludeSubTiddler) return null;
  const fields = widget.wiki.getTiddler(widget.transcludeTitle)?.fields, cid = fields ? bodyCid(fields) : null;
  return cid === null ? null : { cid, type: String(fields!["type"] ?? "") };
}
const isPicture = (type: string): boolean => type.startsWith("image/");

/** What the widget draws for a far page: the one line, or the same transclusion inside that wiki's scope. */
function drawn(widget: Transclude, far: Far): ParseNode[] {
  if (far.line !== null) return [{ type: "element", tag: "span", attributes: { class: text("class", "lar-wiki-shut") }, children: [{ type: "text", text: far.line }] }];
  const titled = widget.legacyMode ? "tiddler" : "$tiddler";
  // The attributes ride as the values they hold here: an indirect one spelled again would read the other wiki.
  const attributes = Object.fromEntries(Object.entries(widget.attributes).map(([name, value]) => [name, text(name, name === titled ? far.title : value)]));
  const page: ParseNode = { type: "transclude", attributes, children: widget.parseTreeNode.children ?? [], ...(widget.parseTreeNode.isBlock ? { isBlock: true } : {}) };
  // `{{address}}` seats the address as the current tiddler; inside that wiki the page's own title takes its place.
  const seated = widget.getVariable("currentTiddler") === widget.transcludeTitle;
  return [{ type: "lar-wiki", attributes: { address: text("address", `lar://${far.word}/`) }, children: [seated ? { type: "tiddler", attributes: { tiddler: text("tiddler", far.title) }, children: [page] } : page] }];
}

const FarTransclude = function (this: Transclude, parseTreeNode: unknown, options: unknown): void { this.initialise(parseTreeNode, options); };

const methods: Partial<Transclude> & ThisType<Transclude> = {
  collectAttributes() {
    core.collectAttributes.call(this);
    this.far = undefined;
    const said = this.transcludeTitle;
    if (this.hasAttribute("$variable") || !this.hasAttribute(this.legacyMode ? "tiddler" : "$tiddler") || !namesPlace(said)) return;
    // An engine with no page around it may hold a record under the whole address: that record answers.
    if (!$tw.lares?.wikis && this.wiki.tiddlerExists(said)) return;
    const far = farOf(this, said);
    if ("local" in far) {
      if (this.getVariable("currentTiddler") === said) this.setVariable("currentTiddler", far.local);
      this.transcludeTitle = far.local;
      return;
    }
    this.far = far;
    // The transclusion inside carries `$output`; this one passes its drawing through.
    this.transcludeOutput = "text/html";
  },
  parseTransclusionTarget(parseAsInline) {
    if (this.far) return { parseTreeNodes: drawn(this, this.far), parseAsInline };
    const body = this.body = bodyOf(this), { wiki, transcludeTitle: title } = this;
    if (body === null) return core.parseTransclusionTarget.call(this, parseAsInline);
    const drawing = (tree: ParseNode[]): Target => ({ parser: { tree }, parseTreeNodes: tree, parseAsInline });
    // The image widget knows the page; the core's own parser for a picture learns no title.
    if (isPicture(body.type)) return drawing([{ type: "image", attributes: { source: text("source", title) } }]);
    const here = standingBody(wiki, title, body.cid, body.type);
    if (here === null) return drawing([{ type: "element", tag: "span", attributes: { class: text("class", "lar-body-waits") },
      children: [{ type: "text", text: bodyLine(title, body.type, wiki.getTiddler(BODY_PREFIX + body.cid)?.fields["state"]) }] }]);
    const parser = wiki.parseText(body.type, String(here["text"] ?? ""), { parseAsInline, defaultType: this.transcludeType, _canonical_uri: here["_canonical_uri"] });
    return { parser, parseTreeNodes: parser.tree, parseAsInline };
  },
  // A tag on the page leaves its body drawn: a sound plays on. Another body, or words of the page's own, draw anew.
  parserNeedsRefresh() {
    const now = bodyOf(this), drew = this.body ?? null;
    return now === null || drew === null ? now !== drew || core.parserNeedsRefresh.call(this) : now.cid !== drew.cid || now.type !== drew.type;
  },
  // A slot counts the transclusion inside, never this one around it.
  hasVisibleSlots() { return !this.far && core.hasVisibleSlots.call(this); },
  refresh(changedTiddlers) {
    const far = this.far;
    if (!far) {
      const { body } = this;
      if (body && !isPicture(body.type) && (BODY_PREFIX + body.cid) in changedTiddlers) return this.refreshSelf();
      return core.refresh.call(this, changedTiddlers);
    }
    if (Object.keys(this.computeAttributes()).length > 0) return this.refreshSelf();
    // The vessel said anew which wikis stand here: an address that means another one draws from there.
    if (SWITCHER_STATE_TITLE in changedTiddlers && (placeHere(this.transcludeTitle, $tw.wiki)?.word ?? "") !== far.word) return this.refreshSelf();
    if (far.line === NO_DOOR && WIKIS_OPEN_TITLE in changedTiddlers) return this.refreshSelf();
    if (far.word !== "" && wikiStateTitle(far.word) in changedTiddlers) {
      // A wiki the person let go answers null here, and a repaint would open it again.
      const beside = $tw.lares?.wikis?.get(far.word) ?? null;
      if (beside && (beside.wiki !== far.store || waits(far.word, far.title, beside) !== far.line)) return this.refreshSelf();
    }
    return this.refreshChildren(changedTiddlers);
  },
};

export const baseClass = "transclude";
export { FarTransclude as constructor, methods as prototype };
