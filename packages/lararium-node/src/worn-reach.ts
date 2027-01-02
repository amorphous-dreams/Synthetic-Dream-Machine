/**
 * worn-reach — WHOSE ACT A CALL SPEAKS. A call runs as the face it names; naming none, it runs as the worn face, and the door writes
 * that face into it. A short list runs as the house, and touches no face's words. Nothing falls to a face that happens to stand first:
 * an act whose face cannot carry it refuses by name.
 *
 * DAM: pure; no clock, no IO.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { callInnerVerbOf } from "@lararium/mesh/call-inner-verb";
import { CROSS_FACE_READ_VERBS } from "@lararium/mesh/cross-face-reach";
import { qualifiedLarOf } from "@lararium/mesh/realm-prefix";
import { isPlaceAct } from "./chore-face.js";

/** The readings of the house itself: the calendar, the realm's lease clock, and the vessel's own standing. */
const OF_THE_HOUSE: ReadonlySet<string> = new Set(["ddate", "realm-clock", "echo", "status", "residency", "vessel-end"]);
/** The params whose value may name another place. */
const NAMES_A_PLACE = ["title", "to", "uri"] as const;

/** Whether an act runs as the house: a reading of the vessel, or an entry of the place. */
export function runsAsHouse(verb: string, args: Readonly<Record<string, unknown>> | undefined): boolean {
  const inner = callInnerVerbOf(verb, args);
  return OF_THE_HOUSE.has(inner) || isPlaceAct(inner);
}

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
