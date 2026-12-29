/**
 * crossing/waiting: WORDS THAT COULD NOT LAND WAIT AS A MSG IN THEIR WRITER'S OWN WIKI (lar:///ha.ka.ba/course/one-channel-between-wikis).
 *
 * A save into another wiki leaves as a call. Where that wiki refuses it, its answer goes astray, or it stands shut, the calls rest here in
 * the order their hand made them, one msg for each far page. A save that lands leaves no msg: this wiki's own store would keep the msg no
 * sooner than the far wiki keeps the words.
 *
 * IRIS-SPRITE'S DOMAIN (lar:///ha.ka.ba/shrine/sprite/iris): messages passed between causal islands, or to and from the whole causal
 * island of the Lararium.
 *
 * THE BODY RESTS AS DATA (`application/json`), so a wire or a section inside the waiting words declares nothing in the wiki that holds them.
 *
 * DAM: pure. No clock, no wiki, no wire.
 */
import type { CrossingCall } from "./call.js";
import { hash53 } from "./wires.js";

const PLACE = "lar:///ha.ka.ba/crossing/msg/save/";
/** The one msg that holds what waits for the far page at `address`. */
export const waitingTitle = (address: string): string => `${PLACE}${hash53(address)}`;
export const isWaiting = (title: string): boolean => title.startsWith(PLACE);

/** Why the first call waits: the far wiki's refusal by its code and words, or `unsent` where no answer came. */
export interface WaitsFor { readonly code: string; readonly words?: string }
export const UNSENT = "unsent";

/** Iris-Sprite's domain: the msg that holds `calls` for the page at `address` in the wiki `place` names. */
export const waitingMsg = (address: string, place: string, calls: readonly CrossingCall[], { code, words }: WaitsFor): Record<string, string> => ({
  title: waitingTitle(address), type: "application/json", text: JSON.stringify(calls), "msg-to": address, place, listenable: "save", subscribable: "put",
  "caused-by": calls[0]?.params["once"] ?? "", refused: code, ...(words === undefined ? {} : { why: words }) });

/** Iris-Sprite's domain: what a msg holds, its far page and its calls in order; null for a tiddler of another shape. */
export function waitingOf(fields: Readonly<Record<string, unknown>> | undefined): { readonly address: string; readonly place: string; readonly calls: readonly CrossingCall[]; readonly code: string } | null {
  const address = fields?.["msg-to"], place = fields?.["place"], code = fields?.["refused"];
  if (!fields || typeof address !== "string" || typeof place !== "string" || typeof code !== "string" || fields["title"] !== waitingTitle(address)) return null;
  let calls: unknown;
  try { calls = JSON.parse(String(fields["text"])); } catch { return null; }
  const whole = (one: unknown): one is CrossingCall => typeof one === "object" && one !== null && ["put", "delete"].includes((one as CrossingCall).word)
    && typeof (one as CrossingCall).params === "object" && (one as CrossingCall).params !== null && (one as CrossingCall).params["title"] === address
    && Object.values((one as CrossingCall).params).every((value) => typeof value === "string");
  return Array.isArray(calls) && calls.length > 0 && calls.every(whole) ? { address, place, calls, code } : null;
}
