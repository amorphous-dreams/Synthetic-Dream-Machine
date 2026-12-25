/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/lar-navigate
type: application/javascript
module-type: startup
\*/
/**
 * lar-navigate — a navigation that carries a full address opens the record the address names (lar:///ha.ka.ba/course/the-glass-speaks-the-address).
 *
 * TiddlyWiki's own navigator opens whatever title `tm-navigate` carries, so a link `[[lar://notes/#Room%204]]`, a search result or
 * a pasted route would open a local tiddler spelled the same way. This module hooks `th-navigating` and runs the title through the
 * mesh's one fold (`foldAddressParams`): an address that names this wiki opens its hostless title; any other address goes whole to the
 * vessel through the page's `route` door, which walks there or says on the alert rail why nothing opened; a title outside the address
 * grammar (`$:/config/x`, `Room 4`) reads as written, in the wiki the person stands in. No second reader stands in the glass.
 *
 * DAM: no clock, no state beyond the hook; the wiki's own island labels spell the book.
 */
import { landingOf, type NavWiki } from "../navigate-landing.js";
import { addressIn, scopeOf } from "../beside-scope.js";

export const name = "lar-navigate";
export const after = ["startup"];
export const synchronous = true;

interface ServiceDoor { ask(kind: string, args: Record<string, string>, settle: (status: string) => void): void }

/** Stand the hook on a TiddlyWiki instance. */
export function stand(tw: { wiki: NavWiki; hooks: { addHook(name: string, fn: (event: Record<string, unknown>) => Record<string, unknown>): void }; lares?: { here?: string; serviceDoor?: ServiceDoor } }): void {
  tw.hooks.addHook("th-navigating", (event) => {
    const asked = event["navigateTo"];
    if (typeof asked !== "string" || asked === "") return event;
    // THE LINK SPEAKS FROM ITS OWN WIKI: one that sits in a wiki beside the face (`<$lar-wiki>`) reads "here" as that wiki.
    const scope = scopeOf(event["navigateFromNode"]);
    const landing = landingOf(scope ? scope.wiki as NavWiki : tw.wiki, asked, scope ? scope.word : tw.lares?.here);
    const alert = (text: string): void => tw.wiki.addTiddler({ title: "$:/temp/lares/alert/refused/navigate", text, tags: ["$:/tags/Alert"] });
    const door = tw.lares?.serviceDoor;
    // Where the link sat in the story: the door opens the new entry beside it.
    const fromTitle = typeof event["navigateFromTitle"] === "string" && event["navigateFromTitle"] !== "" ? { fromTitle: event["navigateFromTitle"] } : {};
    const said = (status: string): void => { if (status !== "ok") alert(`${asked}: ${status}`); };
    // A passage or a tiddler drawn from a wiki beside the face holds no river of its own: its link opens in the face's story,
    // under that wiki's address.
    if ("to" in landing && scope && !scope.river && door !== undefined) { door.ask("route", { action: "open", address: addressIn(scope.word, landing.to), from: scope.word, ...fromTitle }, said); return { ...event, navigateTo: "" }; }
    if ("to" in landing) return landing.to === asked ? event : { ...event, navigateTo: landing.to };
    // THE LINK WALKS THERE: the page shows that wiki at that title, and nothing gets copied into this one.
    if ("elsewhere" in landing && door !== undefined) door.ask("route", { action: "open", address: landing.elsewhere, ...(scope ? { from: scope.word } : {}), ...fromTitle }, said);
    else if ("elsewhere" in landing) alert(`navigate-other-wiki: ${asked} names a record in another wiki, and no page stands here to walk there`);
    else alert(`${landing.refused}: ${landing.detail}`);
    return { ...event, navigateTo: "" };
  });
}

export function startup(): void {
  stand($tw as never);
}

declare const $tw: unknown;
