import type { IntentView } from "./intent-read.js";
import { readIntentEntry } from "./intent-entry.js";

export interface IntentPaneModel {
  readonly delegations: IntentView["delegations"];
  readonly entries: readonly { readonly id: string; readonly verb: string; readonly status: string; readonly winner: string | null;
    readonly admissions: IntentView["intents"][number]["admissions"]; readonly admissionCount: number;
    readonly agent: string | null; readonly delegationStatus: string | null;
    readonly winners: readonly string[]; readonly duplicates: readonly string[]; readonly unknownOutcomes: readonly string[]; readonly voidAfterAct: readonly string[];
    readonly unknown: boolean; readonly unknownReason: string | null; readonly outcomeCount: number | "unknown" }[];
  readonly refusedCount: number;
  readonly strayAnswerCount: number;
  readonly refused: readonly string[];
  /** Each refusal with the entry it concerns, so the pane names which copy collided. */
  readonly refusals: readonly { readonly refusal: string; readonly cid: string | null }[];
  readonly strayAnswers: readonly string[];
}
export function intentPaneModel(view: IntentView): IntentPaneModel {
  return { entries: view.intents.map((i) => ({ id: i.id, verb: i.verb, status: i.status,
    admissions: i.admissions, admissionCount: i.admissions.length, agent: i.agent ? i.issuer : null, delegationStatus: i.agent?.status ?? null,
    winner: i.slots.find((s) => s.winner)?.winner?.cid ?? null,
    winners: i.slots.flatMap((s) => s.winner ? [s.winner.cid] : []),
    duplicates: i.slots.flatMap((s) => s.unknownFrontier ? [] : s.duplicates.map((o) => o.cid)),
    unknownOutcomes: i.slots.flatMap((s) => s.unknownFrontier ? s.duplicates.map((o) => o.cid) : []),
    voidAfterAct: i.voidAfterAct.map((o) => o.cid),
    unknown: i.status === "unknown-frontier" || i.slots.some((s) => s.unknownFrontier),
    unknownReason: i.status === "unknown-frontier" || i.slots.some((s) => s.unknownFrontier)
      ? (i.agent?.status === "awaiting" ? "delegation frontier missing" : view.standing(i.issuer) === "unknown" && !i.agent ? "issuer standing missing" : "outcome signer standing missing") : null,
    outcomeCount: i.status === "unknown-frontier" || i.slots.some((s) => s.unknownFrontier) ? "unknown" : i.slots.filter((s) => s.winner).length,
  })), delegations: view.delegations, refusedCount: view.refused.length, strayAnswerCount: view.strayAnswers.length,
    refused: view.refused.map((r) => r.refusal), refusals: view.refused.map((r) => ({ refusal: r.refusal, cid: r.cid ?? null })), strayAnswers: view.strayAnswers.map((r) => r.cid) };
}

/** What one signed intent holds: its arguments, read back whole. A save the house refused keeps its words here alone. */
export function intentHolds(records: readonly unknown[], group: string, cid: string): unknown {
  for (const raw of records) {
    const read = readIntentEntry(raw, { group, authorize: () => true });
    if (read.ok && read.cid === cid) return read.entry.body["args"] ?? null;
  }
  return null;
}

/**
 * THE WHOLE `intent show` ANSWER, one fold for every door: the pane's entries (a `target` narrows to one id, and that one carries
 * its arguments), each outcome, the strays and refusals, the asking atom's standing, the delegations and the face's device count.
 */
export function intentShowModel(input: { readonly view: IntentView; readonly records: readonly unknown[]; readonly group: string;
  readonly standing: string; readonly devices: number; readonly target?: string }): Record<string, unknown> {
  const { view, records, group, target } = input, pane = intentPaneModel(view);
  return { entries: target ? pane.entries.filter((r) => r.id === target).map((r) => ({ ...r, args: intentHolds(records, group, view.intents.find((state) => state.id === r.id)!.cid) })) : pane.entries,
    outcomes: view.intents.flatMap((state) => state.slots.flatMap((slot) => [slot.winner, ...slot.duplicates].filter((r) => r !== null)
      .map((r) => ({ cause: state.id, signer: r!.entry.signer, winner: slot.winner === r, result: r!.entry.body["result"] })))),
    strayAnswers: view.strayAnswers.map((r) => r.cid), refused: view.refused,
    standing: input.standing, delegations: view.delegations,
    // THE FACE'S DEVICE COUNT, off its signed admission fold: the keeper tally's commit carries it (a vest fails closed past one).
    devices: input.devices };
}
