/**
 * page-call — A PRESS TAKES THE ROAD A TERMINAL TAKES (lar:///ha.ka.ba/kina/every-lares-button-on-a-page-refuses). A page asks its call of
 * the wiki it shows, and the vessel runs it there (`wiki-call-road`): that wiki finds the command in the herm and runs it under the grant of
 * the face the page wears. `here` names the wiki the button stands in, so an address with a blank wiki still reads there.
 */
import { IslandVerbRefused } from "@lararium/mesh/island-verb-ask";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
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

/** Run one page's call by `road` and answer it. `here` stays null for the daemon's own wiki, whose blank address already reads there. */
export async function answerPageCall(ask: { readonly subject: string; readonly args: Readonly<Record<string, unknown>> }, here: string | null,
  road: (args: Readonly<Record<string, unknown>>) => Promise<Record<string, unknown>>): Promise<PageCallAnswer> {
  const subject = ask.subject.trim();
  const refused = (reason: string, detail?: string, cure?: string): PageCallAnswer =>
    ({ status: "refused", reason, ...(detail ? { detail } : {}), ...(cure ? { cure } : {}) });
  if (subject === "") return refused("call-unnamed");
  try {
    return { status: "answered", answer: await road({ [subject.startsWith("<<") ? "sigil" : "verb"]: subject, params: ask.args, surface: "tw5", ...(here === null ? {} : { here }) }) };
  } catch (fault) {
    const words = fault instanceof Error ? fault.message : String(fault);
    if (!(fault instanceof IslandVerbRefused || isVerbRefusal(fault))) return refused("call-unavailable", words);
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
