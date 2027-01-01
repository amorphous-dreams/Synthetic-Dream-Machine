/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/open-lent-wiki
type: application/javascript
module-type: startup
\*/
/**
 * open-lent-wiki — ONE PRESS OPENS A WIKI ANOTHER NEXUS LENDS. The Join page asks its reader what to call it, and the press makes that
 * place (`lar:///engine.place.makes`), its answer landing on the page. `tm-lares-open-lent` (`bag`, `answer`) names that answer here:
 * once it lands, the lent book goes in by the id it names, and the wiki opens beside the face. A refused place takes no book, and the
 * page draws why. The wait leaves through `hearChanges`, so a later listener still hears the change the opener leaves on.
 */
import { hearChanges } from "../leave-the-walk.js";

interface Fields { readonly fields: Readonly<Record<string, unknown>> }
interface Wiki {
  addTiddler(tiddler: unknown): void;
  getTiddler(title: string): Fields | undefined;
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

const ADD_BAG = "lar:///lararium.local.vm/verb/add-bag";

/** Each answer's wait, so a second press replaces the first and never lays the book twice. */
const waiting = new WeakMap<Wiki, Map<string, () => void>>();

export function openLent(tw: Engine, { bag, answer }: { readonly bag: string; readonly answer: string }, open: (id: string) => void): void {
  const { wiki } = tw, held = waiting.get(wiki) ?? new Map<string, () => void>();
  waiting.set(wiki, held);
  held.get(answer)?.();
  let quiet: (() => void) | undefined;
  const lay = (): void => {
    const { band, answer: said } = wiki.getTiddler(answer)?.fields ?? {};
    if (band !== "answered" && band !== "void") return;
    quiet?.(); held.delete(answer);
    const slug = band === "answered" ? (JSON.parse(String(said)) as { slug?: unknown }).slug : undefined;
    if (typeof slug !== "string") return;
    wiki.addTiddler(new tw.Tiddler({ title: ADD_BAG, verb: "add-bag", "lares-dispatch": "1", "arg-slug": slug, "arg-bagUrl": bag }));
    open(slug);
  };
  quiet = hearChanges(wiki, lay);
  held.set(answer, quiet);
  lay();
}

export const name = "lararium-open-lent-wiki";
export const after = ["load-modules"];
export const synchronous = true;

export function startup(): void {
  const root = $tw.rootWidget;
  root?.addEventListener("tm-lares-open-lent", (event) => {
    const { bag, answer } = event.paramObject ?? {};
    if (bag && answer) openLent($tw, { bag, answer }, (id) => { root.dispatchEvent({ type: "tm-lar-wiki-open", param: id }); });
    return false;
  });
}
