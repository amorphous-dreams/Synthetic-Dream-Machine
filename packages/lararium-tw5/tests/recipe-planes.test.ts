import { describe, test, expect } from "vitest";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { RECIPE_PLANES, effectiveRecipe, effectiveRecipeOf } from "../src/recipe-planes.js";
import type { CatalogAccessor } from "../src/catalog-accessor.js";
import { recipeSlugsOf } from "../src/island-book-cap.js";
import { makeListWikisReactor } from "../src/worker-data-verbs.js";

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

describe("a house founded before a place wiki existed", () => {
  const floor = { [DEFAULT]: rec(DEFAULT, "default") }, plane = (tiddlers: Record<string, LarTiddlerRecord>): CatalogAccessor =>
    ({ ...accessor(tiddlers), handle: async () => ({ doc: () => ({ tiddlers }) }), urlOf: async () => null }) as unknown as CatalogAccessor;

  test("its floor names neither the herm nor the crossroads, and both still list and read", async () => {
    expect(recipeSlugsOf(floor, "floor").sort()).toEqual(["crossroads", "herm", "lararium"]);
    expect(recipeSlugsOf({}, "catalog")).toEqual([]);
    const listed = (await makeListWikisReactor(plane({}), plane(floor))({}, {} as never))["wikis"] as { slug: string; kind: string }[];
    expect(listed.map(({ slug, kind }) => `${slug} ${kind}`).sort()).toEqual(["crossroads system", "herm system", "lararium system"]);
    for (const got of [effectiveRecipe("crossroads", planes({ floor })), await effectiveRecipeOf("crossroads", { floor: accessor(floor) })]) {
      expect(got).toMatchObject({ plane: "floor", title: recipeUri("floor", "crossroads") });
      expect(String(got?.record.tiddler["writable-bag"])).toContain("crossroads");
    }
  });

  test("the list says which wikis a share handed over: a stamp on either record tells, and a face's own wiki carries none", async () => {
    const stamped = (title: string) => ({ ...rec(title, "theirs"), meta: { shareHanded: "digest" } }) as unknown as LarTiddlerRecord;
    const entries = Object.fromEntries([rec(recipeUri("catalog", "mine"), "own"), stamped(recipeUri("catalog", "lent")), rec(recipeUri("catalog", "edited"), "own"), stamped("lar:///ha.ka.ba/bags/edited")]
      .map((r) => [String((r.tiddler as { title: string }).title), r]));
    const listed = (await makeListWikisReactor(plane(entries))({}, {} as never))["wikis"] as { slug: string; handed?: true }[];
    expect(listed.map((w) => [w.slug, w.handed ?? false]).sort()).toEqual([["edited", true], ["lent", true], ["mine", false]]);
  });

  test("its own composition still wins", () => {
    const own = recipeUri("catalog", "crossroads");
    expect(effectiveRecipe("crossroads", planes({ catalog: { [own]: rec(own, "own") }, floor }))?.title).toBe(own);
  });
});

describe("a plane nobody could read", () => {
  const shut = { recordOf: async () => { throw new Error("the face's catalog does not open here"); } } as unknown as CatalogAccessor;
  const plane = (slug?: string) => ({ recordOf: async (title: string) => (slug !== undefined && title === recipeUri("floor", slug) ? { tiddler: { title, text: "" } } : null) }) as unknown as CatalogAccessor;
  test("RED: never reads as a wiki nobody named", async () => {
    await expect(effectiveRecipeOf("garden", { catalog: shut, floor: plane() })).rejects.toThrow("does not open here");
    expect(await effectiveRecipeOf("garden", { catalog: plane(), floor: plane() }), "the control: both read, and neither names it").toBeNull();
  });
  test("holds back no plane beneath it", async () => {
    expect((await effectiveRecipeOf("garden", { catalog: shut, floor: plane("garden") }))?.plane).toBe("floor");
  });
});
