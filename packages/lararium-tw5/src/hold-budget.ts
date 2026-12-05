/**
 * keep-budget — the vessel's KEEP BUDGET, read from one config record in the herm wiki.
 *
 * The herm wiki holds the house's shared gauges. Its record `$:/config/lares/wiki/keep-budget` carries one whole number: how many
 * wikis the faces keep warm beside the daemon bag. The operator sets it there, and a votum sent to the herm lands through the
 * same put door as any herm write. A blank or absent record leaves the default standing; a record that names no whole number
 * falls to the default and says so, so `lares wiki status` can show where the number came from.
 *
 * Pure: the record's text in, the reading out. The vessel wires the live read of the herm wiki.
 */

/** The record the budget reads from, in the herm wiki's working layer. */
export const KEEP_BUDGET_TITLE = "$:/config/lares/wiki/keep-budget";

/** The budget a vessel grants where the herm names none. */
export const KEEP_BUDGET_DEFAULT = 10;

/** Where the standing budget came from: the herm's record, or the default. */
export type KeepBudgetSource = "herm" | "default";

export interface KeepBudgetReading {
  readonly budget: number;
  readonly source: KeepBudgetSource;
  /** Why the default stands where the herm's record could not set it; null where the herm set the budget or named nothing. */
  readonly note: string | null;
}

/**
 * Read the budget from the record's text. `unreadable` names a herm that could not answer (the cause, in words): the default
 * stands and the note carries that cause.
 */
export function readKeepBudget(text: string | undefined | null, unreadable?: string): KeepBudgetReading {
  const fallback = (note: string | null): KeepBudgetReading => ({ budget: KEEP_BUDGET_DEFAULT, source: "default", note });
  if (unreadable !== undefined) return fallback(unreadable);
  if (typeof text !== "string" || text.trim() === "") return fallback(null);
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed) || !Number.isSafeInteger(Number(trimmed))) {
    return fallback(`${KEEP_BUDGET_TITLE} holds ${JSON.stringify(text)}, which names no whole number; the default ${KEEP_BUDGET_DEFAULT} stands`);
  }
  return { budget: Number(trimmed), source: "herm", note: null };
}
