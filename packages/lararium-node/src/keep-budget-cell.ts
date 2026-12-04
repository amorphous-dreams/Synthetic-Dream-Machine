/**
 * keep-budget-cell — the keep budget the vessel last read from the herm wiki.
 *
 * The cell answers `now()` at once (the activation cap's grant reads it at every keep) and `refresh()` reads the herm's
 * `$:/config/lares/wiki/keep-budget` record afresh through the one tiddler-get door, on recipe `herm`. A put to that record, the
 * operator's own or a votum paid through the herm's put door, moves the budget at the next refresh. A herm that cannot answer
 * returns the budget to the default and the reading carries the cause; no side path writes the cell.
 */
import { KEEP_BUDGET_TITLE, readKeepBudget, type KeepBudgetReading } from "@lararium/tw5";

/** The one door ask: a verb and its arguments in, the verb's answer out (a refusal throws). */
export type KeepBudgetAsk = (verb: string, args: Record<string, unknown>) => Promise<unknown>;

export interface KeepBudgetCell {
  /** The budget as last read (the default before any read). */
  now(): KeepBudgetReading;
  /** Read the herm's record afresh and hold what it says. */
  refresh(): Promise<KeepBudgetReading>;
}

export function makeKeepBudgetCell(ask: KeepBudgetAsk, log: (line: string) => void = (line) => console.log(line)): KeepBudgetCell {
  let held: KeepBudgetReading = readKeepBudget(undefined);
  return {
    now: () => held,
    async refresh() {
      let next: KeepBudgetReading;
      try {
        const answer = await ask("tiddler-get", { recipe: "herm", title: KEEP_BUDGET_TITLE, grain: "fat" }) as { tiddler?: { fields?: { text?: unknown } } | null } | null;
        const text = answer?.tiddler?.fields?.text;
        next = readKeepBudget(typeof text === "string" ? text : undefined);
      } catch (e: unknown) {
        next = readKeepBudget(undefined, `the herm wiki's ${KEEP_BUDGET_TITLE} did not read (${e instanceof Error ? e.message : String(e)}); the default stands`);
      }
      if (next.budget !== held.budget || next.source !== held.source) {
        log(`[keep-budget] the keep budget reads ${next.budget} from the ${next.source === "herm" ? "herm wiki" : "default"}${next.note !== null ? ` (${next.note})` : ""}`);
      }
      held = next;
      return held;
    },
  };
}
