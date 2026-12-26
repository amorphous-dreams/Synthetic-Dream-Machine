/**
 * row-blur-witness.test.mjs — the word "row" burns out of the house's own words by a ratchet that only lowers.
 *
 * The reader lives in `tools/row-blur-witness.mjs` (its header carries the law). This suite holds it:
 *   · RED: a count over its floor, a count under its floor, a new persisted name and a name the tree dropped each read;
 *   · CONTROL: `throw`, `browser`, `arrow`, `grow`, `escrow` never count; the foreign spellings (a textarea's `rows`
 *     attribute, `flex-direction: row`, `grid-row`, `row_factory`) and the exception paths (genesis, offerings,
 *     fixtures, plugin bundles, the game-fiction bags) never count; camelCase and SCREAMING segments do;
 *   · LIVE: the tree reads exactly at its floor, so every slice lowers the floor in the commit that burns.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { judge, readText, readTree } from "./row-blur-witness.mjs";

const ROOT = resolve(import.meta.dirname, "..");

function scratch(files) {
  const root = mkdtempSync(join(tmpdir(), "row-blur-witness-"));
  for (const [p, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, p)), { recursive: true });
    writeFileSync(join(root, p), body);
  }
  spawnSync("git", ["-C", root, "init", "-q"]);
  spawnSync("git", ["-C", root, "add", "-A"]);
  return root;
}

test("CONTROL: the edge rule counts the word and its segments, never a word that merely holds the letters", () => {
  assert.equal(readText("throw the browser an arrow; grow the escrow; narrow crowds").tokens, 0);
  assert.equal(readText("one row, two rows, a Row").tokens, 3);
  assert.equal(readText("catalogRow parseHasRows HAS_ROW ROWS").tokens, 4);
  assert.equal(readText("rowan rowdy").tokens, 0);
});

test("CONTROL: foreign spellings pass through uncounted", () => {
  assert.equal(readText(`el.setAttribute("rows", "4"); editRows`).tokens, 0);
  assert.equal(readText("display: flex; flex-direction: row; grid-row: 2;").tokens, 0);
  assert.equal(readText(`<$edit-text tiddler="x" rows="6"/>`).tokens, 0);
  assert.equal(readText("conn.row_factory = sqlite3.Row").tokens, 0);
  assert.equal(readText('if holder.get("rowSource") == "harness":').tokens, 0);
  assert.equal(readText(`node.rows = 4`).tokens, 1, "a bare rows= outside an edit element still counts");
  assert.equal(readText(`el("textarea", { rows: "4", spellcheck: "false" })`).tokens, 0, "a textarea built by a helper keeps its DOM rows attribute");
});

test("RED: persisted names read by shape — a kebab name anywhere, a snake name only as a quoted key, a fragment", () => {
  const r = readText(`throw refuse("face-row-shared"); stats["eligible_rows"] = 1; local_rows = 2; see lar:///x#/row-census-node`);
  assert.deepEqual([...r.names].sort(), ["#/row-census-node", "eligible_rows", "face-row-shared", "row-census-node"]);
});

test("RED and CONTROL: the tree walk judges a rise, a stale floor, a new name and a dropped name", () => {
  const root = scratch({
    "packages/a/src/x.ts": "// each row lands\nconst catalogRow = 1;\n",
    "packages/a/src/clean.ts": "throw new Error('browser arrow');\n",
    "bags/lararium/law.mem": "a not-a-row code\n",
    "genesis/seed.mem": "row row row\n",
    "packages/lararium-tw5/offerings/relink/p.json": "list-row-macro\n",
    "packages/lararium-sensorium/fixtures/t.jsonl": "row\n",
    "packages/lararium-tw5/plugins/lares.json": "rows\n",
    "bags/elyncia-referee/table.mem": "roll on the table row\n",
    "bags/sdm/book.mem": "row\n",
    "tools/row-blur-floor.json": "{}",
  });
  try {
    const walk = readTree(root);
    assert.deepEqual(walk.areas, { "packages/a": 2, "bags/lararium": 1 });
    assert.deepEqual([...walk.names].sort(), ["not-a-row"]);
    const at = judge(walk, { floors: { "packages/a": 2, "bags/lararium": 1 }, persisted: ["not-a-row"] });
    assert.deepEqual(at, { rises: [], stale: [], newNames: [], goneNames: [] }, "a walk at its floor reads clean");
    const v = judge(walk, { floors: { "packages/a": 1, "bags/lararium": 3 }, persisted: ["face-row"] });
    assert.deepEqual(v.rises, ["packages/a: 2 over floor 1"]);
    assert.deepEqual(v.stale, ["bags/lararium: 1 under floor 3"]);
    assert.deepEqual(v.newNames, ["not-a-row"]);
    assert.deepEqual(v.goneNames, ["face-row"]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("RED: a tracked path carrying the word reads as a persisted name", () => {
  const root = scratch({ "packages/a/src/affordance-rows.ts": "export {};\n" });
  try {
    assert.deepEqual([...readTree(root).names], ["packages/a/src/affordance-rows.ts"]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("LIVE: the tree reads exactly at its floor", () => {
  const r = spawnSync(process.execPath, [join(ROOT, "tools/row-blur-witness.mjs")], { cwd: ROOT, encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test("a roster may list this witness by name; the bare word beside it still counts", () => {
  assert.equal(readText("BARE=(row-blur-witness)").tokens, 0);
  assert.equal(readText("row-blur-witness reads each row").tokens, 1);
});
