/**
 * `lares wiki status` names the hold budget and where it came from.
 *
 * RED FIRST. The line carries the number, the source (the herm wiki's record, or the default) and, where the default stands for
 * a cause, that cause; where the herm set it, the line names how to move it.
 */
import { describe, test, expect } from "vitest";
import { holdBudgetLine } from "../src/commands/wiki.js";

describe("the hold budget line", () => {
  test("a budget the herm set names the herm's record and the way to move it", () => {
    const line = holdBudgetLine({ holdBudget: 6, holdBudgetSource: "herm" });
    expect(line).toContain("6");
    expect(line).toContain("herm");
    expect(line).toContain("$:/config/lares/wiki/hold-budget");
  });

  test("the default names itself as the default, and where to set it", () => {
    const line = holdBudgetLine({ holdBudget: 10, holdBudgetSource: "default" });
    expect(line).toContain("10");
    expect(line).toContain("default");
    expect(line).toContain("$:/config/lares/wiki/hold-budget");
  });

  test("CONTROL: a default that stands for a cause carries the cause", () => {
    expect(holdBudgetLine({ holdBudget: 10, holdBudgetSource: "default", holdBudgetNote: "the herm wiki did not read (wiki-unreached)" })).toContain("wiki-unreached");
  });

  test("a vessel that names no source still prints the number", () => {
    expect(holdBudgetLine({ holdBudget: 3 })).toContain("3");
    expect(holdBudgetLine({})).toContain("?");
  });
});
