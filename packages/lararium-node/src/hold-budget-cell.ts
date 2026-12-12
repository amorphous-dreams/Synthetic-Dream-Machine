/**
 * hold-budget-cell — the hold budget the vessel last read from the herm wiki.
 *
 * One config cell ({@link makeConfigCell}) over the herm's `$:/config/lares/wiki/hold-budget` record: `now()` answers at
 * once (the activation cap's grant reads it at every hold) and `refresh()` reads the record afresh through the one
 * tiddler-get door, on recipe `herm`. A put to that record, the operator's own or a votum paid through the herm's put
 * door, moves the budget at the next refresh. A herm that cannot answer returns the budget to the default and the reading
 * carries the cause; no side path writes the cell.
 */
import { HOLD_BUDGET_TITLE, readHoldBudget, type HoldBudgetReading } from "@lararium/tw5";
import { makeConfigCell, type ConfigAsk, type ConfigCell } from "./config-cell.js";

export type HoldBudgetAsk = ConfigAsk;
export type HoldBudgetCell = ConfigCell<HoldBudgetReading>;

export function makeHoldBudgetCell(ask: HoldBudgetAsk, log: (line: string) => void = (line) => console.log(line)): HoldBudgetCell {
  return makeConfigCell(ask, {
    title: HOLD_BUDGET_TITLE,
    recipe: "herm",
    read: readHoldBudget,
    same: (a, b) => a.budget === b.budget && a.source === b.source,
    moved: (next) => log(`[hold-budget] the hold budget reads ${next.budget} from the ${next.source === "herm" ? "herm wiki" : "default"}${next.note !== null ? ` (${next.note})` : ""}`),
  });
}
