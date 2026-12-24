/**
 * page-call — A PRESS TAKES THE ROAD A TERMINAL TAKES (lar:///ha.ka.ba/kina/every-lares-button-on-a-page-refuses). A page asks its call of
 * the wiki it shows; the vessel takes it here and hands it to the daemon's `call`, which finds the command in the herm and runs it in its
 * wiki under the worn face's own grant. `here` names the wiki the button stands in, so an address with a blank wiki still reads there.
 */
import { askIslandVerb, IslandVerbRefused, type PlaceIslandVerb } from "@lararium/mesh/island-verb-ask";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import { mkPortAnswer, readPortVesselMsg, type PortMsg_Answer, type PortMsg_Ask } from "@lararium/mesh/record-port";

/** The call a page's message carries, or null for every other message. */
export function pageCallOf(raw: unknown): PortMsg_Ask | null {
  const msg = readPortVesselMsg(raw);
  return msg?.type === "port:ask" && msg.kind === "call" ? msg : null;
}

export interface PageCallRoad {
  readonly answers: Pick<CompositeStore, "get" | "subscribe">;
  readonly placeVerb: PlaceIslandVerb;
  readonly guardAsk: <T>(ask: { answer: Promise<T>; abandon: () => void }) => { answer: Promise<T> };
  /** The worn face's key, or the place's own where none is worn. */
  readonly requestedBy: string;
}

/** Run one page's call and answer it. `here` stays null for the daemon's own wiki, whose blank address the daemon reads already. */
export async function answerPageCall(ask: PortMsg_Ask, here: string | null, road: PageCallRoad): Promise<PortMsg_Answer> {
  const { portId, askId } = ask, subject = (ask.subject ?? "").trim();
  const refused = (reason: string, detail?: string, cure?: string): PortMsg_Answer =>
    mkPortAnswer({ portId, askId, status: "refused", reason, ...(detail ? { detail } : {}), ...(cure ? { cure } : {}) });
  if (subject === "") return refused("call-unnamed");
  try {
    const result = await road.guardAsk(askIslandVerb({
      answers: road.answers, placeVerb: road.placeVerb, verb: "call", requestedBy: road.requestedBy, requestId: crypto.randomUUID(),
      args: { [subject.startsWith("<<") ? "sigil" : "verb"]: subject, params: ask.args ?? {}, surface: "tw5", ...(here === null ? {} : { here }) },
    })).answer;
    return mkPortAnswer({ portId, askId, status: "answered", result });
  } catch (fault) {
    const words = fault instanceof Error ? fault.message : String(fault);
    if (!(fault instanceof IslandVerbRefused)) return refused("call-unavailable", words);
    // The refusal crosses as one line, `<code>: <words>; cure: <call>` (`CallRefusal`); the page shows the words and offers the cure apart.
    const reason = fault.reason ?? "call-refused", at = words.lastIndexOf("; cure: ");
    const said = at < 0 ? words : words.slice(0, at);
    return refused(reason, said.startsWith(`${reason}: `) ? said.slice(reason.length + 2) : said, at < 0 ? undefined : words.slice(at + 8));
  }
}
