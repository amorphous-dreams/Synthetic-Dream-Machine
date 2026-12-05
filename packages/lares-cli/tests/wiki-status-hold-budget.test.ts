/**
 * `lares wiki status` names the keep budget and where it came from.
 *
 * RED FIRST. The line carries the number, the source (the herm wiki's record, or the default) and, where the default stands for
 * a cause, that cause; where the herm set it, the line names how to move it.
 */
import { describe, test, expect } from "vitest";
import { keepBudgetLine } from "../src/commands/wiki.js";

describe("the keep budget line", () => {
  test("a budget the herm set names the herm's record and the way to move it", () => {
    const line = keepBudgetLine({ keepBudget: 6, keepBudgetSource: "herm" });
    expect(line).toContain("6");
    expect(line).toContain("herm");
    expect(line).toContain("$:/config/lares/wiki/keep-budget");
  });

  test("the default names itself as the default, and where to set it", () => {
    const line = keepBudgetLine({ keepBudget: 10, keepBudgetSource: "default" });
    expect(line).toContain("10");
    expect(line).toContain("default");
    expect(line).toContain("$:/config/lares/wiki/keep-budget");
  });

  test("CONTROL: a default that stands for a cause carries the cause", () => {
    expect(keepBudgetLine({ keepBudget: 10, keepBudgetSource: "default", keepBudgetNote: "the herm wiki did not read (wiki-unreached)" })).toContain("wiki-unreached");
  });

  test("a vessel that names no source still prints the number", () => {
    expect(keepBudgetLine({ keepBudget: 3 })).toContain("3");
    expect(keepBudgetLine({})).toContain("?");
  });
});
