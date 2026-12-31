/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/link-rests
type: application/javascript
module-type: startup
\*/
/**
 * link-rests — the house's answer to `th-link-rests`: where a link's target rests among the wikis beside the face.
 *
 * A link asks the hook as it draws (widgets/rests-link). A target that names no place passes with the core's verdict. A target
 * that names a place reads through the house's one parser (`placeHere`):
 *
 *   the wiki the link stands in          the local title's own standing, in the link's own store
 *   a wiki that stands open beside       `far` where that wiki's store holds the title (or the address names the wiki whole),
 *                                        `missing` where it lacks it
 *   a wiki shut, opening or unopened     `unread`: nobody looked, so the link claims neither
 *   a realm or speaker this page         `unread`
 *   opens no door to
 *
 * A draw opens no wiki: it reads the door's standing entry (`wikis.get`) and never `wikis.open`. The answer names the wiki's
 * state tiddler in `watch`, so the link repaints when that wiki opens or shuts. A record that lands later in an open wiki
 * repaints the link at its next draw.
 *
 * DAM: no clock, no listener; one hook, added once at startup.
 */
import { namesPlace, scopeOf, SWITCHER_STATE_TITLE, wikiStateTitle, WIKIS_OPEN_TITLE } from "../beside-scope.js";
import { placeHere, type PageNamesWiki } from "../page-names.js";
import type { LinkRests } from "../widgets/rests-link.js";

interface Store { tiddlerExists(title: string): boolean; isShadowTiddler(title: string): boolean }
interface Door { get(word: string): { readonly status: string; readonly wiki: Store } | null }
interface House { wiki: PageNamesWiki; hooks: { addHook(name: string, fn: (rests: LinkRests, widget?: { wiki: Store }) => LinkRests): void }; lares?: { here?: string; wikis?: Door } }

declare const $tw: House;

export const name = "link-rests";
export const after = ["startup"];
export const synchronous = true;

/** The standing of one title in one store, as the core's link reads it. */
const standing = (store: Store, title: string): "here" | "shadow" | "missing" =>
  store.tiddlerExists(title) ? "here" : store.isShadowTiddler(title) ? "shadow" : "missing";

export function stand(tw: House): void {
  tw.hooks.addHook("th-link-rests", (rests, widget) => {
    if (!namesPlace(rests.to)) return rests;
    const place = placeHere(rests.to, tw.wiki);
    if (place === null) return { ...rests, rests: "unread" };
    const watch = [wikiStateTitle(place.word), WIKIS_OPEN_TITLE, SWITCHER_STATE_TITLE];
    if (widget !== undefined && place.word === (scopeOf(widget)?.word ?? tw.lares?.here)) {
      return { ...rests, rests: place.title === "" ? "here" : standing(widget.wiki, place.title) };
    }
    const beside = tw.lares?.wikis?.get(place.word) ?? null;
    if (beside === null || beside.status !== "open") return { ...rests, rests: "unread", wiki: place.word, watch };
    const there = place.title === "" ? "here" : standing(beside.wiki, place.title);
    return { ...rests, rests: there === "missing" ? "missing" : "far", wiki: place.word, watch };
  });
}

export function startup(): void {
  stand($tw);
}
