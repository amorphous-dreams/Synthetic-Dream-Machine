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

describe("a write and a miss name their whole place", () => {
  const TITLE = "lar:///a.b.c/x";
  const worn = { ...reach, faces: { mara: "default" }, visits: { self: 1, lit: { wren: 0 }, dark: [] } };
  const put = { title: TITLE, recipe: "default", decision: "put", bag: "lar:///ha.ka.ba/wikis/daemon/working", face: 1 };

  test("RED — a put at home says whose home took it, and its own title and address keep their bytes", () => {
    expect(addressedAnswer(put, plan, worn)).toMatchObject({ title: TITLE, address: TITLE, stands: "mara:lar:///a.b.c/x" });
    expect(addressedAnswer({ ...put, title: "Room 4" }, plan, worn)["stands"]).toBe("mara:lar:///#Room%204");
    expect(addressedAnswer({ ...put, recipe: "library", bag: "lar:///ha.ka.ba/wikis/library/working" }, plan, worn)["stands"]).toBe("lar://library/a.b.c/x");
  });
  test("RED — a rename names both ends, and a miss says in whose wiki nothing stands", () => {
    expect(addressedAnswer({ ...put, decision: "renamed", to: "lar:///a.b.c/y" }, { address: "lar:///engine.record.renames", params: {} }, worn))
      .toMatchObject({ stands: "mara:lar:///a.b.c/x", toStands: "mara:lar:///a.b.c/y" });
    const missed = addressedAnswer({ title: TITLE, recipe: "default", tiddler: null, miss: { kind: "nothing-here", words: "" } }, plan, worn);
    expect((missed["miss"] as { words: string }).words).toBe("no meme/tiddler at mara:lar:///a.b.c/x in this copy");
    const visited = addressedAnswer({ title: TITLE, recipe: "default", tiddler: null, visit: true, face: 0, miss: { kind: "nothing-here", words: "" } }, plan, worn);
    expect((visited["miss"] as { words: string }).words).toBe("no meme/tiddler at wren:lar:///a.b.c/x in this copy");
  });
  test("CONTROL — a record read at home stays short, and a reach that names no face answers the plain title", () => {
    expect(addressedAnswer(answer("default"), plan, worn)).not.toHaveProperty("stands");
    expect(addressedAnswer(put, plan, reach)["stands"]).toBe(TITLE);
    expect(addressedAnswer(put, plan, null)).not.toHaveProperty("stands");
  });
});
