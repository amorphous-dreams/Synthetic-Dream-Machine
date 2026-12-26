/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/raise-answer
type: application/javascript
module-type: library
\*/
/**
 * raise-answer: WHAT A RAISE LAYS ON ITS PROPOSAL. A rite ran, landed, refused, or stopped for the operator's light; each answer names
 * the head it answers, the stopping lines and the file that keeps the whole output, so a refusal never loses its cause.
 */
import { OWES_OPERATOR_LIGHT, RAISE_OWED_BREATH } from "@lararium/mesh/config-defaults";
import { raiseOwesLight, type Fields } from "./raise-proposal.ts";
import { sameRevision, shortRev } from "./raise-revision.ts";
import type { RiteWord, Settled } from "./raise-halves.ts";

/** One rite's end as the hand hands it over. */
export interface Ran { readonly ok: boolean; readonly why?: string; readonly data?: RiteWord | null; readonly log?: string | null; readonly stops?: readonly string[]; readonly crowded?: boolean }

/**
 * THE STOPPING LINES of a rite's whole output: the last `n` lines the shim (`lares-container:`) or the rite (`kūkulu:`) spoke, in
 * order; where neither spoke, the last `n` lines that hold no JSON answer. Pure.
 */
export function stoppingLines(text: string | null | undefined, n = 4): string[] {
  const lines = String(text ?? "").split("\n").map((l) => l.trim()).filter((l) => l !== "" && !/^\{.*\}$/.test(l));
  const own = lines.filter((l) => /^(lares-container:|kūkulu:|refused )/.test(l));
  return (own.length > 0 ? own : lines).slice(-n).map((l) => l.replace(/\s+/g, " ").slice(0, 300));
}

/** What the rite left whole: its output file and its stopping lines, as one clause for a why (empty where none). Pure. */
export const keptOf = (ran: Ran | null | undefined): string => `${ran?.stops?.length ? `; its stopping lines: ${ran.stops.join(" | ")}` : ""}${ran?.log ? `; the whole output rests at ${ran.log}` : ""}`;

export interface Outcome { readonly head: string; readonly ran: Ran; readonly house: string | null; readonly landed?: Settled | null; readonly cleared?: readonly string[] | null; readonly carries?: boolean }
/** The answer one kūkulu run lands (`landed`: the hand's landing of the halves the rite named owed, where it ran one). Pure. */
export function raiseAnswer({ head, ran, house, landed = null, cleared = null, carries = false }: Outcome): Record<string, string> {
  const at = shortRev(head), stands = shortRev(house) || "unread";
  const said = (answer: string, why: string): Record<string, string> => ({ breath: "answered", answer, why, ...(ran?.log ? { log: ran.log } : {}) });
  const first = cleared === null ? "" : ` after the hand cleared ${cleared.join(", ")} under the lei`;
  if (landed !== null && !landed.ok) return said(`refused ${landed.why}`, `lares rite kukulu for ${at} stopped at its landing${first}, and the hand's landing refused${keptOf(ran)}`);
  if (!ran.ok && landed === null) return said(`refused ${ran.why}`, `lares rite kukulu for ${at} stopped${first}${keptOf(ran)}`);
  const hand = `${cleared === null ? "" : `; the hand cleared ${cleared.join(", ")} under the lei and raised once more`}${landed === null ? "" : `; the hand landed ${landed.landed.join(", ")} by the rite's words`}`;
  if (sameRevision(head, house)) return said(`raised ${shortRev(house)}`, `the house stands on ${at}${hand}`);
  // THE RAISE ANSWERS ITS HEAD: the rite fast-forwards its checkout first, so a trunk that moved leaves the house on a newer revision
  // that carries the head; one that carries it not refuses, naming both.
  if (carries) return said(`raised ${at}`, `the house stands on ${shortRev(house)}, which carries ${at}${hand}`);
  return said(`refused the rite for ${at} ended with the house on ${stands}`, `lares rite kukulu for ${at} ran, yet the house reads ${stands}${hand}${keptOf(ran)}`);
}

/**
 * THE OWED LIGHT: a rite that ran to the pūlama's gate and stopped there for a hand this seat never holds (its answer `awaits: hand`,
 * the house unmoved) owes the operator's light. Answers the owed record's fields, the light at their head, or null where the rite
 * stopped for any other cause or the house moved. Pure.
 */
export function owedLightOf({ head, ran, house }: { head: string; ran: Ran | null; house: string | null }): Record<string, string> | null {
  if (ran?.ok !== true || ran.data?.awaits !== "hand" || sameRevision(head, house)) return null;
  const hand = `${String(ran.data.hand || "lares rite kukulu").trim()} on a terminal`;
  const own = String(ran.data.why ?? "").replace(/\s+/g, " ").trim() || stoppingLines((ran.stops ?? []).join("\n"), 1)[0] || "the rite awaits a hand";
  return {
    owes: OWES_OPERATOR_LIGHT, hand, breath: RAISE_OWED_BREATH, answer: `owes ${OWES_OPERATOR_LIGHT}: ${hand}`,
    why: `${own}; lares rite kukulu for ${shortRev(head)} stopped at the pūlama's gate with nothing spent, and every later trunk head waits on this light${ran.log ? `; the whole output rests at ${ran.log}` : ""}`,
    ...(ran.log ? { log: ran.log } : {}),
  };
}

/**
 * THE LIGHT LANDED: an owed light whose house moved off the revision it names. Answers the fields that close it (`raised` where the
 * house stands on the owed head, else `lit` naming where it stands), or null where nothing owed reads landed. Pure.
 */
export function lightLandedOf(fields: Fields | null | undefined, rev: string | null): Record<string, string> | null {
  if (fields?.["breath"] !== RAISE_OWED_BREATH || fields["owes"] !== OWES_OPERATOR_LIGHT || !rev || raiseOwesLight(fields, rev)) return null;
  const why = `the operator's light landed: the house moved off ${shortRev(fields["revision"]) || "an unnamed revision"} onto ${shortRev(rev)}`;
  return { breath: "answered", answer: sameRevision(fields["caused-by"], rev) ? `raised ${shortRev(rev)}` : `lit the house stands on ${shortRev(rev)}`, why };
}
