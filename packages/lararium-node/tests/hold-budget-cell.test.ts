/**
 * hold-budget-cell — the vessel holds the hold budget it last read from the herm wiki, and reads again on each ask.
 *
 * RED FIRST. The cell stands at the default before any read; a read of the herm's record moves it; a herm that cannot answer
 * returns it to the default with the cause named.
 */
import { describe, test, expect } from "vitest";
import { HOLD_BUDGET_TITLE } from "@lararium/tw5";
import { makeHoldBudgetCell } from "../src/hold-budget-cell.js";

const answering = (text: string | null) => async (_verb: string, _args: Record<string, unknown>) =>
  ({ tiddler: text === null ? null : { fields: { title: HOLD_BUDGET_TITLE, text } } });

describe("the hold budget cell", () => {
  test("before any read, the default stands", () => {
    expect(makeHoldBudgetCell(answering("4")).now()).toEqual({ budget: 10, source: "default", note: null });
  });

  test("a refresh reads the herm's record through tiddler-get on recipe herm", async () => {
    const asked: Array<{ verb: string; args: Record<string, unknown> }> = [];
    const cell = makeHoldBudgetCell(async (verb, args) => { asked.push({ verb, args }); return { tiddler: { fields: { text: "6" } } }; });
    expect(await cell.refresh()).toEqual({ budget: 6, source: "herm", note: null });
    expect(cell.now().budget).toBe(6);
    expect(asked).toHaveLength(1);
    expect(asked[0]!.verb).toBe("tiddler-get");
    expect(asked[0]!.args).toMatchObject({ recipe: "herm", title: HOLD_BUDGET_TITLE });
  });

  test("a change in the herm re-grants on the next refresh, with no restart", async () => {
    let text = "6";
    const cell = makeHoldBudgetCell(async () => ({ tiddler: { fields: { text } } }));
    await cell.refresh();
    text = "8";
    await cell.refresh();
    expect(cell.now().budget).toBe(8);
  });

  test("a record the herm lacks returns the budget to the default", async () => {
    let text: string | null = "3";
    const cell = makeHoldBudgetCell(async () => ({ tiddler: text === null ? null : { fields: { text } } }));
    await cell.refresh();
    text = null;
    expect(await cell.refresh()).toEqual({ budget: 10, source: "default", note: null });
  });

  test("CONTROL: a herm that cannot answer leaves the default standing and names the cause", async () => {
    const cell = makeHoldBudgetCell(async () => { throw new Error("wiki-unreached: no recipe names herm"); });
    const read = await cell.refresh();
    expect(read.budget).toBe(10);
    expect(read.source).toBe("default");
    expect(read.note).toContain("wiki-unreached: no recipe names herm");
  });

  test("a non-numeric record names itself and the default stands", async () => {
    const cell = makeHoldBudgetCell(answering("lots"));
    const read = await cell.refresh();
    expect(read.budget).toBe(10);
    expect(read.note).toContain('"lots"');
  });
});
