/*\
title: lar:///ha.ka.ba/lararium/tw5/widgets/image-by-cid
type: application/javascript
module-type: widget-subclass
\*/
/**
 * image-by-cid: a picture whose page names it by hash draws from this engine's own copy (`bodies-by-cid.ts`). The core's image widget
 * reads `_canonical_uri` where a tiddler holds no words, so this reading lends it the address for the length of one drawing and leaves the page
 * alone. A picture whose bytes have not come says so by name, and draws once they land.
 *
 * DAM: no clock, no listener; the body's own tiddler changes and the refresh cycle carries it.
 */
import { askBody, BODY_PREFIX, pictureCid, type BodyWiki } from "../bodies-by-cid.js";

// TW5's evalGlobal injects require as a direct function parameter.
declare const require: (id: string) => Record<string, { prototype: Image }>;
declare const $tw: { Tiddler: new (...from: unknown[]) => Tiddler };

interface Tiddler { readonly fields: Readonly<Record<string, unknown>> }
interface Wiki extends BodyWiki { getTiddler(title: string): Tiddler | undefined; isImageTiddler(title: string): boolean }
interface Image {
  wiki: Wiki;
  document: { createElement(tag: string): Element; createTextNode(text: string): Node };
  parentDomNode: unknown;
  domNodes: unknown[];
  imageSource: string;
  bodyAsked?: string | undefined;
  initialise(parseTreeNode: unknown, options: unknown): void;
  computeAttributes(): Record<string, unknown>;
  execute(): void;
  refreshSelf(): boolean;
  render(parent: { insertBefore(node: unknown, next: unknown): void }, nextSibling: unknown): void;
  refresh(changedTiddlers: Record<string, unknown>): boolean;
}

const hostRequire = (globalThis as { require?: typeof require }).require ?? require;
const core = hostRequire("$:/core/modules/widgets/image.js")["image"]!.prototype;

/** Each state a picture may rest in, as a person reads it after the picture's name. */
const SAYS: Readonly<Record<string, string>> = {
  waiting: "this picture waits for its bytes.",
  private: "this picture rests private; this page may not show it.",
  broken: "the bytes that came do not match this picture's name.",
};

const ImageByCid = function (this: Image, parseTreeNode: unknown, options: unknown): void { this.initialise(parseTreeNode, options); };

const methods: Partial<Image> & ThisType<Image> = {
  render(parent, nextSibling) {
    this.computeAttributes();
    this.execute();
    const { wiki, imageSource } = this, page = wiki.getTiddler(imageSource);
    const cid = page && wiki.isImageTiddler(imageSource) ? pictureCid(page.fields) : null;
    this.bodyAsked = cid ?? undefined;
    if (cid === null) return core.render.call(this, parent, nextSibling);
    const body = wiki.getTiddler(BODY_PREFIX + cid)?.fields;
    if (body?.["state"] !== "here") {
      askBody(wiki, cid, String(page!.fields["type"] ?? ""), imageSource);
      const line = this.document.createElement("span");
      line.setAttribute("class", "lar-picture-waits");
      line.appendChild(this.document.createTextNode(`${imageSource}: ${SAYS[String(body?.["state"])] ?? SAYS["waiting"]!}`));
      this.parentDomNode = parent;
      parent.insertBefore(line, nextSibling);
      this.domNodes.push(line);
      return;
    }
    const lent = new $tw.Tiddler(page, typeof body["text"] === "string" ? { text: body["text"] } : { _canonical_uri: body["_canonical_uri"] });
    this.wiki = Object.create(wiki, { getTiddler: { value: (title: string) => title === imageSource ? lent : wiki.getTiddler(title) } }) as Wiki;
    try { core.render.call(this, parent, nextSibling); } finally { this.wiki = wiki; }
  },
  refresh(changedTiddlers) {
    if (this.bodyAsked !== undefined && (BODY_PREFIX + this.bodyAsked) in changedTiddlers) return this.refreshSelf();
    // The waiting line holds none of the attributes the core would set in place on a picture.
    if (this.bodyAsked !== undefined && Object.keys(this.computeAttributes()).length > 0) return this.refreshSelf();
    return core.refresh.call(this, changedTiddlers);
  },
};

export const baseClass = "image";
export { ImageByCid as constructor, methods as prototype };
