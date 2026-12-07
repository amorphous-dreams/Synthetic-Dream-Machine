/**
 * hold-budget-cell — the hold budget the vessel last read from the herm wiki.
 *
 * The cell answers `now()` at once (the activation cap's grant reads it at every hold) and `refresh()` reads the herm's
 * `$:/config/lares/wiki/hold-budget` record afresh through the one tiddler-get door, on recipe `herm`. A put to that record, the
 * operator's own or a votum paid through the herm's put door, moves the budget at the next refresh. A herm that cannot answer
 * returns the budget to the default and the reading carries the cause; no side path writes the cell.
 */
import { HOLD_BUDGET_TITLE, readHoldBudget, type HoldBudgetReading } from "@lararium/tw5";

/** The one door ask: a verb and its arguments in, the verb's answer out (a refusal throws). */
export type HoldBudgetAsk = (verb: string, args: Record<string, unknown>) => Promise<unknown>;

export interface HoldBudgetCell {
  /** The budget as last read (the default before any read). */
  now(): HoldBudgetReading;
  /** Read the herm's record afresh and hold what it says. */
  refresh(): Promise<HoldBudgetReading>;
}

export function makeHoldBudgetCell(ask: HoldBudgetAsk, log: (line: string) => void = (line) => console.log(line)): HoldBudgetCell {
  let held: HoldBudgetReading = readHoldBudget(undefined);
  return {
    now: () => held,
    async refresh() {
      let next: HoldBudgetReading;
      try {
        const answer = await ask("tiddler-get", { recipe: "herm", title: HOLD_BUDGET_TITLE, aperture: "arc" }) as { tiddler?: { fields?: { text?: unknown } } | null } | null;
        const text = answer?.tiddler?.fields?.text;
        next = readHoldBudget(typeof text === "string" ? text : undefined);
      } catch (e: unknown) {
        next = readHoldBudget(undefined, `the herm wiki's ${HOLD_BUDGET_TITLE} did not read (${e instanceof Error ? e.message : String(e)}); the default stands`);
      }
      if (next.budget !== held.budget || next.source !== held.source) {
        log(`[hold-budget] the hold budget reads ${next.budget} from the ${next.source === "herm" ? "herm wiki" : "default"}${next.note !== null ? ` (${next.note})` : ""}`);
      }
      held = next;
      return held;
    },
  };
}
