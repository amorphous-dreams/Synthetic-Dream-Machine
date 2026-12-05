/**
 * hold-budget — the vessel's hold budget reads from one config record in the herm wiki.
 *
 * RED FIRST. The record holds one whole number; a blank, absent or non-numeric record falls to the default and names why.
 */
import { describe, test, expect } from "vitest";
import { HOLD_BUDGET_DEFAULT, HOLD_BUDGET_TITLE, readHoldBudget } from "../src/hold-budget.js";

describe("the hold budget's reading", () => {
  test("the default stands at ten and the record lives in the herm wiki's config", () => {
    expect(HOLD_BUDGET_DEFAULT).toBe(10);
    expect(HOLD_BUDGET_TITLE).toBe("$:/config/lares/wiki/hold-budget");
  });

  test("a whole number in the record sets the budget and names the herm as its source", () => {
    expect(readHoldBudget("6")).toEqual({ budget: 6, source: "herm", note: null });
    expect(readHoldBudget(" 12\n")).toEqual({ budget: 12, source: "herm", note: null });
  });

  test("a zero budget reads as set: the herm may close every hold", () => {
    expect(readHoldBudget("0")).toEqual({ budget: 0, source: "herm", note: null });
  });

  test("no record falls to the default without complaint", () => {
    expect(readHoldBudget(undefined)).toEqual({ budget: 10, source: "default", note: null });
    expect(readHoldBudget("  ")).toEqual({ budget: 10, source: "default", note: null });
  });

  test("CONTROL: a non-numeric, negative or fractional record falls to the default and names the record", () => {
    for (const text of ["many", "-3", "2.5", "10 wikis", "1e2"]) {
      const read = readHoldBudget(text);
      expect(read.budget).toBe(10);
      expect(read.source).toBe("default");
      expect(read.note).toContain(HOLD_BUDGET_TITLE);
      expect(read.note).toContain(JSON.stringify(text));
    }
  });

  test("an unreadable herm falls to the default and names the cause", () => {
    const read = readHoldBudget(undefined, "the herm wiki answered wiki-unreached");
    expect(read).toEqual({ budget: 10, source: "default", note: "the herm wiki answered wiki-unreached" });
  });
});
