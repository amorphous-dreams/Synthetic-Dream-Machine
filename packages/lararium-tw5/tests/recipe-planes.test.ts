import { describe, test, expect } from "vitest";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { RECIPE_PLANES, effectiveRecipe, effectiveRecipeOf } from "../src/recipe-planes.js";
import type { CatalogAccessor } from "../src/catalog-accessor.js";

const rec = (title: string, stack: string, meta?: LarTiddlerRecord["meta"]): LarTiddlerRecord =>
  ({ tiddler: { title, "bag-stack": stack }, ...(meta ? { meta } : {}) });

const planes = (tiddlers: { catalog?: Record<string, LarTiddlerRecord>; floor?: Record<string, LarTiddlerRecord> }) =>
  (plane: "catalog" | "floor", title: string) => tiddlers[plane]?.[title];

const accessor = (tiddlers: Record<string, LarTiddlerRecord>): CatalogAccessor =>
  ({ recordOf: async (t: string) => tiddlers[t] ?? null }) as unknown as CatalogAccessor;

const OWN = recipeUri("catalog", "lararium");
const DEFAULT = recipeUri("floor", "lararium");

describe("the one recipe reader", () => {
  test("the plane order spells the vessel's own composition first", () => {
    expect([...RECIPE_PLANES]).toEqual(["catalog", "floor"]);
  });

  test("both planes carry a record: the catalog's wins", () => {
    const got = effectiveRecipe("lararium", planes({ catalog: { [OWN]: rec(OWN, "own") }, floor: { [DEFAULT]: rec(DEFAULT, "default") } }));
    expect(got?.plane).toBe("catalog");
    expect(got?.title).toBe(OWN);
    expect(got?.record.tiddler["bag-stack"]).toBe("own");
  });

  test("only the floor carries one: the floor's, named as such", () => {
    const got = effectiveRecipe("lararium", planes({ floor: { [DEFAULT]: rec(DEFAULT, "default") } }));
    expect(got?.plane).toBe("floor");
    expect(got?.title).toBe(DEFAULT);
  });

  test("neither carries one: nothing", () => {
    expect(effectiveRecipe("lararium", planes({}))).toBeNull();
  });

  test("a tombstoned catalog record counts as nothing: the floor's stands", () => {
    const got = effectiveRecipe("lararium", planes({
      catalog: { [OWN]: rec(OWN, "own", { deleted: true }) },
      floor:  { [DEFAULT]: rec(DEFAULT, "default") },
    }));
    expect(got?.plane).toBe("floor");
  });

  test("the accessor walk reads the same order, and skips an absent plane", async () => {
    const both = await effectiveRecipeOf("lararium", { catalog: accessor({ [OWN]: rec(OWN, "own") }), floor: accessor({ [DEFAULT]: rec(DEFAULT, "default") }) });
    expect(both?.plane).toBe("catalog");
    const onlyFloor = await effectiveRecipeOf("lararium", { catalog: null, floor: accessor({ [DEFAULT]: rec(DEFAULT, "default") }) });
    expect(onlyFloor?.plane).toBe("floor");
    expect(await effectiveRecipeOf("lararium", {})).toBeNull();
  });
});
