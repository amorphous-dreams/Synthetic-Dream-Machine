/**
 * CANON RESTS ONCE, IN THE HERM, BROWSER SIDE — one vector, two hosts. The mesh suite runs `CANON_FLOOR_VECTOR` in Node
 * (`packages/lararium-mesh/tests/derive-wiki-recipe.test.ts`); this file runs the same entries through the browser package's own
 * import of the mesh, the derivation the browser vessel's daemon island and wiki islands read. A fork reads red on one side.
 */
import { describe, expect, test } from "vitest";
import { recipeFloorStack } from "@lararium/mesh/wiki-recipe";
import { CANON_FLOOR_VECTOR } from "../../lararium-mesh/tests/canon-floor-vector.js";

describe("the browser derives the canon floor the node derives", () => {
  test("every entry of the one vector", () => {
    for (const entry of CANON_FLOOR_VECTOR) {
      const stack = recipeFloorStack(entry.recipe);
      expect(stack.slice(-entry.floorTail.length), entry.name).toEqual(entry.floorTail);
      for (const bag of entry.never) expect(stack, `${entry.name} never stacks ${bag}`).not.toContain(bag);
    }
  });
});
