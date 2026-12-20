/** An answer's has line names its record by address, and the address says the wiki: no `recipe/` token rides beside it. */
import { describe, expect, test } from "vitest";
import { addressedAnswer } from "../src/answer-address.js";
import { islandBookOf } from "@lararium/mesh/island";

const plan = { address: "lar:///engine.record.reads", params: {} };
const reach = { book: islandBookOf({ labels: { library: "library", default: "default" } }) };
const answer = (recipe: string, name = "lar:///a.b.c/x") => ({ title: "lar:///a.b.c/x", recipe, has: `<<~ has name=\`${name}\` params=\`recipe/${recipe} layer/w type/t ~ a recipe/none line\`>>` });

describe("the has line says its wiki once", () => {
  test("AR1 RED — a record here reads by its own title, and the word leaves", () => {
    expect(addressedAnswer(answer("default"), plan, reach)["has"]).toBe("<<~ has name=`lar:///a.b.c/x` params=`layer/w type/t ~ a recipe/none line`>>");
    expect(addressedAnswer(answer("default"), plan, null)["has"]).not.toContain("recipe/default");
  });
  test("AR2 RED — a record in another wiki reads by that wiki's address", () => {
    expect(addressedAnswer(answer("library"), plan, reach)["has"]).toBe("<<~ has name=`lar://library/a.b.c/x` params=`layer/w type/t ~ a recipe/none line`>>");
  });
  test("AR3 — a wiki no word reaches keeps its name in the line, so nothing goes unsaid", () => {
    expect(addressedAnswer(answer("unreached"), plan, reach)["has"]).toContain("recipe/unreached");
  });
});
