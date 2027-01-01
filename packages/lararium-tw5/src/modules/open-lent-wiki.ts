/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/open-lent-wiki
type: application/javascript
module-type: startup
\*/
/**
 * open-lent-wiki — ONE PRESS OPENS A WIKI ANOTHER NEXUS LENDS. `tm-lares-open-lent` (`bag`, `nexus`) asks the house for a wiki, lays
 * the lent book in it, and opens it beside the face. The book goes in only once the wiki stands in the switcher, since the house
 * refuses a book for a wiki it holds no recipe for. A refusal of either press stands as the page's own notice, and nothing follows.
 * The wait leaves through `hearChanges`, so a later listener still hears the change the opener leaves on.
 */
import { hearChanges } from "../leave-the-walk.js";

interface Fields { readonly fields: Readonly<Record<string, unknown>> }
interface Wiki {
  addTiddler(tiddler: unknown): void;
  getTiddler(title: string): Fields | undefined;
  getTiddlerList(title: string): string[];
  filterTiddlers(filter: string): string[];
  addEventListener(type: "change", hear: (changes: unknown) => void): void;
  removeEventListener(type: "change", hear: (changes: unknown) => void): void;
}
interface Engine {
  readonly wiki: Wiki;
  readonly Tiddler: new (fields: Record<string, unknown>) => unknown;
  readonly rootWidget?: {
    addEventListener(type: string, hear: (event: { paramObject?: Record<string, string> }) => boolean): void;
    dispatchEvent(event: { type: string; param: string }): boolean;
  };
}
declare const $tw: Engine;

const VERB = "lar:///lararium.local.vm/verb/", SWITCHER = "$:/temp/lares/switcher", WAYS = "$:/temp/lares/nexuses";

/** The wiki's word for a lent book: the book's own name would stand the guest's wiki on the lent book's address, so it takes `-shore`. */
export function lentSlug(wiki: Pick<Wiki, "getTiddlerList" | "getTiddler">, bag: string, nexus: string): string {
  const name = (bag.split("/").pop() ?? "").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 48) || "lent";
  const lending = wiki.getTiddlerList(WAYS).filter((way) =>
    wiki.getTiddlerList(way).some((book) => String(wiki.getTiddler(book)?.fields["bag"] ?? "").split("/").pop() === bag.split("/").pop()));
  const at = lending.indexOf(`${WAYS}/${nexus}`);
  return at > 0 ? `${name}-shore-${at + 1}` : `${name}-shore`;
}

/** Each slug's wait for its wiki, so a second press replaces the first and never lays the book twice. */
const waiting = new WeakMap<Wiki, Map<string, () => void>>();

export function openLent(tw: Engine, { bag, nexus }: { readonly bag: string; readonly nexus: string }, open: (word: string) => void): void {
  const { wiki } = tw, slug = lentSlug(wiki, bag, nexus);
  const press = (verb: string, args: Record<string, string>): void => {
    wiki.addTiddler(new tw.Tiddler({ title: `${VERB}${verb}`, verb, "lares-dispatch": "1", ...Object.fromEntries(Object.entries(args).map(([name, value]) => [`arg-${name}`, value])) }));
  };
  const held = waiting.get(wiki) ?? new Map<string, () => void>();
  waiting.set(wiki, held);
  held.get(slug)?.();
  let quiet: (() => void) | undefined;
  const lay = (): void => {
    if (!wiki.getTiddlerList(SWITCHER).includes(slug)) return;
    quiet?.(); held.delete(slug);
    press("add-bag", { slug, bagUrl: bag });
    open(slug);
  };
  quiet = hearChanges(wiki, lay);
  held.set(slug, quiet);
  press("init-wiki", { slug, "new-realm": slug });
  lay();
}

export const name = "lararium-open-lent-wiki";
export const after = ["load-modules"];
export const synchronous = true;

export function startup(): void {
  const root = $tw.rootWidget;
  root?.addEventListener("tm-lares-open-lent", (event) => {
    const { bag, nexus } = event.paramObject ?? {};
    if (bag && nexus) openLent($tw, { bag, nexus }, (word) => { root.dispatchEvent({ type: "tm-lar-wiki-open", param: word }); });
    return false;
  });
}
