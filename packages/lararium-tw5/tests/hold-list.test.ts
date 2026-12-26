/** hold-list — the wikis a face holds, read and written as a filter of slugs, and the budget the herm's record sets over them. */
import { expect, test } from "vitest";
import { holdListFilter, holdListWith, holdListWithout, readHoldList } from "@lararium/mesh/hold-list";
import { HOLD_BUDGET_DEFAULT, readHoldBudget } from "../src/hold-budget.js";

test.each<[string | undefined, string[]]>([
  ["[[notes]] [[ember-hall]] [[notes]]", ["notes", "ember-hall"]], ["notes ember-hall", ["notes", "ember-hall"]], ["  ", []], [undefined, []],
])("a hold list of %j reads %j, and its own filter reads back the same", (text, slugs) => {
  const read = (words?: string) => readHoldList({ tiddler: { title: "t", ...(words === undefined ? {} : { text: words }) } });
  expect(read(text)).toEqual(slugs);
  expect(read(holdListFilter(slugs))).toEqual(slugs);
});

test("a slug joins once and leaves once", () => {
  expect([holdListWith(["a"], "a"), holdListWith(["a"], "b"), holdListWithout(["a", "b"], "a"), holdListWithout(["a"], "z")]).toEqual([["a"], ["a", "b"], ["b"], ["a"]]);
});

test.each<[string | undefined, number | null, boolean]>([
  ["6", 6, false], [" 12\n", 12, false], ["0", 0, false], [undefined, null, false], ["  ", null, false],
  ["many", null, true], ["-3", null, true], ["2.5", null, true], ["10 wikis", null, true], ["1e2", null, true],
])("a budget record of %j sets %j", (text, budget, complains) => {
  const read = readHoldBudget(text);
  expect([read.budget, read.source, read.note !== null]).toEqual([budget ?? HOLD_BUDGET_DEFAULT, budget === null ? "default" : "herm", complains]);
});
