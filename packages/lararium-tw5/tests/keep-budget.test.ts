/**
 * keep-budget — the vessel's keep budget reads from one config record in the herm wiki.
 *
 * RED FIRST. The record holds one whole number; a blank, absent or non-numeric record falls to the default and names why.
 */
import { describe, test, expect } from "vitest";
import { KEEP_BUDGET_DEFAULT, KEEP_BUDGET_TITLE, readKeepBudget } from "../src/keep-budget.js";

describe("the keep budget's reading", () => {
  test("the default stands at ten and the record lives in the herm wiki's config", () => {
    expect(KEEP_BUDGET_DEFAULT).toBe(10);
    expect(KEEP_BUDGET_TITLE).toBe("$:/config/lares/wiki/keep-budget");
  });

  test("a whole number in the record sets the budget and names the herm as its source", () => {
    expect(readKeepBudget("6")).toEqual({ budget: 6, source: "herm", note: null });
    expect(readKeepBudget(" 12\n")).toEqual({ budget: 12, source: "herm", note: null });
  });

  test("a zero budget reads as set: the herm may close every keep", () => {
    expect(readKeepBudget("0")).toEqual({ budget: 0, source: "herm", note: null });
  });

  test("no record falls to the default without complaint", () => {
    expect(readKeepBudget(undefined)).toEqual({ budget: 10, source: "default", note: null });
    expect(readKeepBudget("  ")).toEqual({ budget: 10, source: "default", note: null });
  });

  test("CONTROL: a non-numeric, negative or fractional record falls to the default and names the record", () => {
    for (const text of ["many", "-3", "2.5", "10 wikis", "1e2"]) {
      const read = readKeepBudget(text);
      expect(read.budget).toBe(10);
      expect(read.source).toBe("default");
      expect(read.note).toContain(KEEP_BUDGET_TITLE);
      expect(read.note).toContain(JSON.stringify(text));
    }
  });

  test("an unreadable herm falls to the default and names the cause", () => {
    const read = readKeepBudget(undefined, "the herm wiki answered wiki-unreached");
    expect(read).toEqual({ budget: 10, source: "default", note: "the herm wiki answered wiki-unreached" });
  });
});
