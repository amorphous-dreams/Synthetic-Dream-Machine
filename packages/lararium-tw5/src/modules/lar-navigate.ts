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

export const name = "lar-navigate";
export const after = ["startup"];
export const synchronous = true;

interface ServiceDoor { ask(kind: string, args: Record<string, string>, settle: (status: string) => void): void }

/** Stand the hook on a TiddlyWiki instance. */
export function stand(tw: { wiki: NavWiki; hooks: { addHook(name: string, fn: (event: Record<string, unknown>) => Record<string, unknown>): void }; lares?: { here?: string; serviceDoor?: ServiceDoor } }): void {
  tw.hooks.addHook("th-navigating", (event) => {
    const asked = event["navigateTo"];
    if (typeof asked !== "string" || asked === "") return event;
    const landing = landingOf(tw.wiki, asked, tw.lares?.here);
    if ("to" in landing) return landing.to === asked ? event : { ...event, navigateTo: landing.to };
    const alert = (text: string): void => tw.wiki.addTiddler({ title: "$:/temp/lares/alert/refused/navigate", text, tags: ["$:/tags/Alert"] });
    // THE LINK WALKS THERE: the page shows that wiki at that title, and nothing gets copied into this one.
    const door = tw.lares?.serviceDoor;
    if ("elsewhere" in landing && door !== undefined) door.ask("route", { action: "open", address: landing.elsewhere }, (status) => { if (status !== "ok") alert(`${asked}: ${status}`); });
    else if ("elsewhere" in landing) alert(`navigate-other-wiki: ${asked} names a record in another wiki, and no page stands here to walk there`);
    else alert(`${landing.refused}: ${landing.detail}`);
    return { ...event, navigateTo: "" };
  });
}

export function startup(): void {
  stand($tw as never);
}

declare const $tw: unknown;
