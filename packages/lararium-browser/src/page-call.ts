/**
 * page-call — A PRESS TAKES THE ROAD A TERMINAL TAKES (lar:///ha.ka.ba/kina/every-lares-button-on-a-page-refuses). A page asks its call of
 * the wiki it shows; the vessel takes it here and hands it to the daemon's `call`, which finds the command in the herm and runs it in its
 * wiki under the worn face's own grant. `here` names the wiki the button stands in, so an address with a blank wiki still reads there.
 */
import { askIslandVerb, IslandVerbRefused, type PlaceIslandVerb } from "@lararium/mesh/island-verb-ask";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import { mkPortAnswer, readPortVesselMsg, type PortMsg_Answer, type PortMsg_Ask } from "@lararium/mesh/record-port";

/** The call a port message of a wiki beside the face carries, or null for every other message. */
export function portCallOf(raw: unknown): PortMsg_Ask | null {
  const msg = readPortVesselMsg(raw);
  return msg?.type === "port:ask" && msg.kind === "call" ? msg : null;
}

/** One call's answer, as the page reads it: the act's own answer, or the refusal by name with its words and its cure. */
export type PageCallAnswer =
  | { readonly status: "answered"; readonly answer: Record<string, unknown> }
  | { readonly status: "refused"; readonly reason: string; readonly detail?: string; readonly cure?: string };

export interface PageCallRoad {
  readonly answers: Pick<CompositeStore, "get" | "subscribe">;
  readonly placeVerb: PlaceIslandVerb;
  readonly guardAsk: <T>(ask: { answer: Promise<T>; abandon: () => void }) => { answer: Promise<T> };
  /** The worn face's key, or the place's own where none is worn. */
  readonly requestedBy: string;
}

/** Run one page's call and answer it. `here` stays null for the daemon's own wiki, whose blank address the daemon reads already. */
export async function answerPageCall(ask: { readonly subject: string; readonly args: Readonly<Record<string, unknown>> }, here: string | null, road: PageCallRoad): Promise<PageCallAnswer> {
  const subject = ask.subject.trim();
  const refused = (reason: string, detail?: string, cure?: string): PageCallAnswer =>
    ({ status: "refused", reason, ...(detail ? { detail } : {}), ...(cure ? { cure } : {}) });
  if (subject === "") return refused("call-unnamed");
  try {
    const answer = await road.guardAsk(askIslandVerb({
      answers: road.answers, placeVerb: road.placeVerb, verb: "call", requestedBy: road.requestedBy, requestId: crypto.randomUUID(),
      args: { [subject.startsWith("<<") ? "sigil" : "verb"]: subject, params: ask.args, surface: "tw5", ...(here === null ? {} : { here }) },
    })).answer;
    return { status: "answered", answer: answer as Record<string, unknown> };
  } catch (fault) {
    const words = fault instanceof Error ? fault.message : String(fault);
    if (!(fault instanceof IslandVerbRefused)) return refused("call-unavailable", words);
    // The refusal crosses as one line, `<code>: <words>; cure: <call>` (`CallRefusal`); the page shows the words and offers the cure apart.
    const reason = fault.reason ?? "call-refused", at = words.lastIndexOf("; cure: ");
    const said = at < 0 ? words : words.slice(0, at);
    return refused(reason, said.startsWith(`${reason}: `) ? said.slice(reason.length + 2) : said, at < 0 ? undefined : words.slice(at + 8));
  }
}

/** The same answer in a port's own words. */
export function portAnswerOf({ portId, askId }: PortMsg_Ask, said: PageCallAnswer): PortMsg_Answer {
  return mkPortAnswer(said.status === "answered" ? { portId, askId, status: "answered", result: said.answer } : { portId, askId, ...said });
}
