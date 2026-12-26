/** row-blur-witness: the word reads on its edges and segments, foreign spellings pass, and the tree says it nowhere. */
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { linesSaying, readTree } from "./row-blur-witness.mjs";

test("the house's own word reads wherever it stands; letters inside another word and foreign spellings pass", () => {
  for (const said of ["one row", "two rows", "catalogRow", "HAS_ROW", 'refuse("face-row-shared")', "node.rows = 4", "row-blur-witness reads each row"]) assert.deepEqual(linesSaying(said), [1], said);
  for (const passes of ["throw the browser an arrow; grow the escrow; rowan rowdy", 'el.setAttribute("rows", "4"); editRows', "flex-direction: row; grid-row: 2;",
    '<$edit-text tiddler="x" rows="6"/>', 'el("textarea", { rows: "4", spellcheck: "false" })', "conn.row_factory = sqlite3.Row", 'holder.get("rowSource")', "BARE=(row-blur-witness)"]) assert.deepEqual(linesSaying(passes), [], passes);
});

test("the tree says it nowhere", () => { assert.deepEqual(readTree(resolve(import.meta.dirname, "..")), []); });
