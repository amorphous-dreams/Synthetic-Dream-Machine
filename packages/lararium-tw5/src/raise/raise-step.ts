/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/raise-step
type: application/javascript
module-type: library
\*/
/**
 * raise-step: ONE RAISE, ONE STEP AT A TIME. `raiseStep(seen)` reads what a hand has seen so far and names the next act; the hand runs
 * it, adds what came back to `seen`, and asks again until an act ends the walk (`await-rite`, `hold`, `answer`). Every decision of a
 * raise stands here and in the leaves it reads; the hand holds processes, git, docker and the door, and decides nothing.
 *
 *   await-rite   a rite still walks this raise: wait for its end, then begin the walk afresh
 *   settle       read the halves resting begun at the head and land them -> `settled` (null where none rest)
 *   hold         another rite runs: lay `held <why>` and rest
 *   raise        run the rite -> `ran`, `house`, `image`; `again` marks the one run after a clearing
 *   clear        land and set down the named debt -> `cleared` (null where nothing here clears it)
 *   land         land the halves the rite named owed -> `landed`
 *   carries      ask git whether the revision the house stands on carries the head -> `carries`
 *   answer       lay the fields; the walk ends with `outcome`
 */
import { raiseAnswer, keptOf, owedLightOf, type Ran } from "./raise-answer.ts";
import { begunOf, raiseGate, raisingMark } from "./raise-gate.ts";
import { clearingOf, owedOf, unranOf, type Clearing, type Half, type Settled } from "./raise-halves.ts";
import { sameRevision, shortRev } from "./raise-revision.ts";

export interface Seen {
  readonly head: string;
  /** What the proposal's `answer` read as the walk began. */
  readonly answer?: string | undefined;
  /** The kernel's name for this boot of the machine, or null. */
  readonly boot: string | null;
  /** The revision the house stood on as the walk began, a rite running then, and whether the head moves tests and checks alone. */
  readonly rev: string | null;
  readonly running: string | null;
  readonly quiet: boolean;
  /** What this hand can do: hear a rite's end, set a half down, land one. */
  readonly can: { readonly hear: boolean; readonly clear: boolean; readonly land: boolean };
  /** How many times the rite ran since the walk began, or since its clearing. */
  readonly runs?: number;
  readonly again?: boolean;
  readonly ran?: Ran;
  readonly house?: string | null;
  readonly image?: string | null;
  readonly cleared?: { readonly ok: boolean; readonly cleared: readonly string[]; readonly why: string } | null;
  readonly landed?: Settled;
  readonly settled?: Settled | null;
  readonly carries?: boolean;
}
type Said = { readonly say?: string };
export type Act = Said & (
  | { readonly do: "await-rite" }
  | { readonly do: "settle" }
  | { readonly do: "hold"; readonly answer: string; readonly why: string }
  | { readonly do: "raise"; readonly answer?: string; readonly again?: boolean }
  | { readonly do: "clear"; readonly clearing: Clearing | null }
  | { readonly do: "land"; readonly owed: readonly Half[] }
  | { readonly do: "carries" }
  | { readonly do: "answer"; readonly fields: Record<string, string>; readonly outcome: "answered" | "owed" | "raised" | "refused" });

/**
 * A CROWDED RAISE ASKS AGAIN (lar:///ha.ka.ba/kina/a-crowded-raise-waits-for-the-next-landing): the floor gate stopped the rite on
 * memory before anything began, so the same rite may run again; the gate itself waits for the room before a run starts. Three runs
 * in all, since a raise that empties the machine by itself would stop the same way each time.
 */
export const CROWDED_RUNS = 3;
const stoppedCrowded = (ran: Ran): boolean => !ran.ok && ran.crowded === true && ran.data?.begun === false;

const answer = (fields: Record<string, string>, outcome: "answered" | "owed" | "raised" | "refused"): Act =>
  ({ do: "answer", fields, outcome, say: outcome === "owed" ? `${fields["answer"]} (${fields["why"]})` : fields["answer"]! });
const refused = (why: string, whole: string, log?: string | null): Act => answer({ breath: "answered", answer: `refused ${why}`, why: whole, ...(log ? { log } : {}) }, "refused");

/** The next act of one raise. Pure. */
export function raiseStep(seen: Seen): Act {
  return seen.ran === undefined ? beforeRite(seen) : afterRite(seen, seen.ran);
}

function beforeRite({ head, answer: stood, boot, rev, running, quiet, can, settled }: Seen): Act {
  const here = sameRevision(head, rev), { pending, cut } = begunOf(stood, head, boot);
  // A RITE STILL WALKING THIS RAISE speaks first: the vessel stands before its halves land, so the revision alone reads too early.
  if (running && can.hear && (pending || here)) return { do: "await-rite", say: `a rite still runs (${running}); the hand reads again once it ends` };
  const gate = raiseGate({ head, house: rev, rite: running, pending, quiet });
  if (gate.act === "hold") return { do: "hold", answer: `held ${gate.why}`, why: gate.why, say: `held ${gate.why}` };
  if (gate.act === "raise") return { do: "raise", answer: raisingMark(head, boot), say: cut ? "the machine restarted under its raise; the rite runs again" : "lares rite kukulu runs" };
  // RAISED MEANS LANDED: the revision says a vessel stood, never that every face's half landed.
  if (here && settled === undefined) return { do: "settle" };
  if (!settled) return answer(gate.fields, "answered");
  if (settled.ok) return answer({ ...gate.fields, why: `${gate.fields["why"]}; the hand landed ${settled.landed.join(", ")}, which rested begun` }, "answered");
  return answer({ breath: "answered", answer: `refused ${settled.why}`, why: `the house stands on ${shortRev(head)}, and a half of its raise rests unlanded` }, "answered");
}

function afterRite(seen: Seen, end: Ran): Act {
  const { head, boot, can, cleared, runs = 1, house = null, image = null } = seen;
  const crowded = stoppedCrowded(end);
  if (crowded && runs < CROWDED_RUNS) {
    const mark = raisingMark(head, boot, ` · waits for memory (run ${runs + 1} of ${CROWDED_RUNS})`);
    return { do: "raise", answer: mark, say: mark };
  }
  const ran = crowded ? { ...end, why: `the machine ran short of memory in each of ${runs} runs: ${end.why}` } : end;
  const data = ran.data;

  // BEGUN-STALE NEVER STALLS A SELF-RAISE: a debt the rite names, the hand clears under the lei, then raises ONCE more.
  if (can.clear && cleared === undefined) {
    const clearing = clearingOf(data, { house, ran: image });
    if (clearing?.why !== undefined) return { do: "clear", clearing: null, say: clearing.why };
    if (clearing !== null) return { do: "clear", clearing, say: `the rite left ${clearing.land.length + clearing.setDown.length} begun half(s) it cannot resume (${data?.refusal}); the hand clears each by the rite's words under the lei` };
  }
  if (cleared && !cleared.ok) return refused(cleared.why, `lares rite kukulu for ${shortRev(head)} stopped at a begun half it cannot resume (${data?.refusal}), and the hand's clearing refused${keptOf(ran)}`, ran.log);
  if (cleared && !seen.again) return { do: "raise", again: true, say: `cleared ${cleared.cleared.join(", ")}; lares rite kukulu runs once more` };

  // PHASE 8 LEFT HALVES OWED: the hand lands each by the rite's own words; one over an image no vessel ran lands nowhere.
  let landed: Settled | null = seen.landed ?? null;
  if (can.land && landed === null) {
    const owed = owedOf(data), unran = unranOf(data, owed);
    if (unran !== null) landed = { ok: false, landed: [], why: unran.why };
    else if (owed.length > 0) return { do: "land", owed, say: `the rite left ${owed.length} begun half(s) unlanded (${data?.refusal ?? data?.awaits ?? "owed"}); the hand lands each by its words` };
  }
  const light = landed === null && !cleared ? owedLightOf({ head, ran, house }) : null;
  if (light !== null) return answer(light, "owed");
  const here = sameRevision(head, house);
  // A RITE THAT STOPPED WITH THE VESSEL STANDING ON THE HEAD may name no half it left: the hand reads them itself.
  if (!ran.ok && landed === null && here) {
    if (seen.settled === undefined) return { do: "settle" };
    landed = seen.settled;
  }
  if (house !== null && !here && seen.carries === undefined) return { do: "carries" };
  const fields = raiseAnswer({ head, ran, house, landed, cleared: cleared ? cleared.cleared : null, carries: seen.carries === true });
  return answer(fields, fields["answer"]!.startsWith("raised") ? "raised" : "refused");
}
