/**
 * worn-reach — WHO CARRIES A CALL THAT NAMES NO FACE while the worn face and the seated face differ.
 *
 * The daemon island stands seated under one hat, and every other lit hat keeps an island of its own. A wear moves the pointer alone, so
 * the worn hat may stand beside the seat. A call that names no face acts as the worn face, by one of three roads:
 *
 *   own    the worn hat answers in a wiki of its own (its daemon wiki, or another the vessel says it `carries`), as a session of that face
 *          would: nothing closes
 *   place  the call reads or tends the vessel itself and touches no face's words, so whoever sits there answers it alike
 *   seat   the act needs what the seated hat alone holds (a wiki beside the checkout, its catalog's writes, its realm's boards): the seat
 *          follows the pointer first, and only then does the act run
 *
 * A CALL NOBODY PLACED HERE TAKES THE SEAT. That road costs a turn of the hat, and it never lands one face's words in another's wiki.
 * DAM: pure; no clock, no IO.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { callInnerVerbOf } from "@lararium/mesh/call-inner-verb";
import { CROSS_FACE_READ_VERBS } from "@lararium/mesh/cross-face-reach";
import { qualifiedLarOf } from "@lararium/mesh/realm-prefix";
import { DAEMON_WIKI_SLUG, isPlaceWiki } from "@lararium/mesh/wiki-recipe";

export type WornReach = "own" | "place" | "seat";

/** The verbs that run in a lit hat's own wikis, each on its own island. */
const OWN_WIKI: ReadonlySet<string> = new Set(["tiddler-get", "tiddler-put", "tiddler-delete", "tiddler-rename", "wiki-filter", "wiki-render", "wiki-parse", "wiki-status", "oracle-cast", "msg"]);
/** The verbs any face runs alike: the calendar, the realm's lease clock and the vessel's own readings. */
const OF_THE_PLACE: ReadonlySet<string> = new Set([
  "ddate", "realm-clock", "echo", "status", "residency", "vessel-end",
]);
/** The share acts: every lit face's catalog and hive answer each, whichever face sits. */
const SHARES: ReadonlySet<string> = new Set(["share-list", "share-set", "share-apply"]);
/** The params whose value may name another place. */
const NAMES_A_PLACE = ["title", "to", "uri"] as const;

/** Whether a wiki word names the hat's own daemon wiki, one every face shares, or one the vessel says the hat carries. */
const nearbyTo = (carries: (slug: string) => boolean) => (slug: string | null): boolean => slug !== null && carries(slug) || slug === null || slug === "" || slug === "default" || slug === DAEMON_WIKI_SLUG || isPlaceWiki(slug);

/** Whether a call only reads which carrier its words name (`bind`), and runs no verb. */
export const bindsAlone = (verb: string, args: Readonly<Record<string, unknown>> | undefined): boolean => verb === "call" && args?.["bind"] === true;

/** Whether a call reads under an address that names a face or a realm: such a read moves nothing, and answers the same from any hat. */
export function readsByName(verb: string, args: Readonly<Record<string, unknown>> | undefined): boolean {
  const given = verb === "call" ? args?.["params"] : args;
  if (!CROSS_FACE_READ_VERBS.has(callInnerVerbOf(verb, args)) || given === null || typeof given !== "object") return false;
  return NAMES_A_PLACE.some((key) => {
    const said = (given as Readonly<Record<string, unknown>>)[key], lar = typeof said === "string" ? qualifiedLarOf(said) : null;
    return lar !== null && (lar.owner !== null || lar.who !== null);
  });
}

/** The road a call that names no face takes, read off its verb and the places its params name. */
export function wornReachOf(verb: string, args: Readonly<Record<string, unknown>> | undefined, carries: (slug: string) => boolean = () => false): WornReach {
  const nearby = nearbyTo(carries);
  const inner = callInnerVerbOf(verb, args);
  if (OF_THE_PLACE.has(inner)) return "place";
  // A FACE FOUNDS, LISTS, RETIRES AND SHARES ITS OWN WIKIS in its own catalog, and leaves there one shared with it; a wiki the seat's island alone runs takes the seat.
  if (inner === "leave-wiki" || (inner === "list-wikis" || SHARES.has(inner)) && verb !== "call") return "own";
  if ((inner === "init-wiki" || inner === "retire-wiki") && verb !== "call") return typeof args?.["slug"] === "string" && args["personaGroup"] === undefined && carries(args["slug"]) ? "own" : "seat";
  // A call that only binds its words to a carrier runs nothing; the ask it binds comes back and takes its own road.
  if (!OWN_WIKI.has(inner) && !bindsAlone(verb, args)) return "seat";
  const given = verb === "call" ? args?.["params"] : args;
  if (given === null || typeof given !== "object" || Array.isArray(given)) return "seat";
  const params = given as Readonly<Record<string, unknown>>;
  // A named group picks its own face, which the seat judges.
  if (params["realm"] !== undefined || params["bag"] !== undefined || params["personaGroup"] !== undefined || args?.["personaGroup"] !== undefined) return "seat";
  // A visit to a face reads the same from any hat; a walk over every wiki reads the asker's own named wikis too, which the seat holds.
  if (params["target"] !== undefined) return CROSS_FACE_READ_VERBS.has(inner) || bindsAlone(verb, args) ? "own" : "seat";
  if (typeof params["filter"] === "string" && params["filter"].includes(":visit")) return "seat";
  if (params["recipe"] !== undefined && (typeof params["recipe"] !== "string" || !nearby(params["recipe"].trim()))) return "seat";
  for (const key of NAMES_A_PLACE) {
    const lar = typeof params[key] === "string" ? qualifiedLarOf(params[key]) : null;
    // A write under another face's name leaves words from the seat.
    if (lar !== null && (!nearby(lar.slug) || (lar.owner !== null || lar.who !== null) && !readsByName(verb, args) && !bindsAlone(verb, args))) return "seat";
  }
  return "own";
}
