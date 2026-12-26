/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/raise-gate
type: application/javascript
module-type: library
\*/
/** raise-gate: what stands between an asked head and its rite. Each reading comes from a hand; the verdict stands here. */
import { sameRevision, shortRev } from "./raise-revision.ts";

export type Gate = { act: "answer"; fields: Record<string, string> } | { act: "hold"; why: string } | { act: "raise" };
export interface GateReading {
  readonly head: string;
  /** The revision the house stands on, or null unread. */
  readonly house: string | null;
  /** A rite running on this host, as a word, or null. */
  readonly rite: string | null;
  /** This hand began a rite for the head, and it reached no answer. */
  readonly pending?: boolean;
  readonly quiet?: boolean;
}

/** The verdict on one open raise, before any rite runs: answer it, hold it, or raise. Pure. */
export function raiseGate({ head, house, rite, pending = false, quiet = false }: GateReading): Gate {
  if (sameRevision(head, house)) return { act: "answer", fields: { breath: "answered", answer: `raised ${shortRev(house)}`, why: pending ? `the rite this hand began stood the house on ${shortRev(head)}` : "the house already stands on the head; no rite ran" } };
  if (rite) return { act: "hold", why: `a rite already runs (${rite})` };
  // ONCE PER HEAD, ACROSS KEEPERS: a raise marked `raising` whose rite runs nowhere and whose house stands short of the head
  // ended unanswered (the keeper itself stood again mid-raise); it answers refused, never a second rite.
  if (pending) return { act: "answer", fields: { breath: "answered", answer: `refused the rite begun for ${shortRev(head)} ended unanswered`, why: `the house reads ${shortRev(house) || "unread"}` } };
  if (quiet) return { act: "answer", fields: { breath: "answered", answer: `stands ${shortRev(house)}`, why: `${shortRev(head)} moves tests and cloud checks alone since ${shortRev(house)}, so no rite ran` } };
  return { act: "raise" };
}

/**
 * A QUIET LANDING LEAVES THE HOUSE STANDING (lar:///ha.ka.ba/course/a-quiet-landing-leaves-the-house-standing): git names every path
 * between the revision the house stands on and the head asked, and where all of them hold tests or cloud checks a raise would only
 * darken the doors. Any other path raises, and so does a diff that reads nothing. Pure.
 */
export const QUIET_PATH = /^(packages\/[^/]+\/tests\/|tests\/|\.github\/|tools\/[^/]+\.test\.mjs$)/;
export const quietMoves = (paths: readonly string[]): boolean => paths.length > 0 && paths.every((path) => QUIET_PATH.test(path));

/**
 * THE MARK A BEGUN RAISE LEAVES: `raising <head> · boot <word>`. The kernel names each boot afresh, so a mark from another boot says
 * the machine went and the rite reached no verdict: that raise runs again (`cut`). A mark over another head counts for neither. Pure.
 */
export const raisingMark = (head: string, boot: string | null, more = ""): string => `raising ${shortRev(head)}${more}${boot ? ` · boot ${boot}` : ""}`;
export function begunOf(answer: string | undefined, head: string, boot: string | null): { pending: boolean; cut: boolean } {
  const mark = /^raising\s+(\S+)(?:.* · boot (\S+))?/.exec(answer ?? "");
  const begun = sameRevision(mark?.[1], head), cut = begun && Boolean(boot) && mark?.[2] !== undefined && mark[2] !== boot;
  return { pending: begun && !cut, cut };
}
