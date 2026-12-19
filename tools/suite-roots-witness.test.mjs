// suite-roots-witness.test — the scanner reads each planted spawn (a hook with no root flagged, a named root clean, git clean), the
// tracked tree names its roots, and the HEAD copies of the five suites this witness first caught read red.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { controls, envRefusal, unnamedRoots } from "./suite-roots-witness.mjs";

const ROOT = join(import.meta.dirname, "..");

test("the planted controls hold", () => assert.deepEqual(controls(), []));

test("a spawn env with no LAR_ROOT and no LARES_HOUSE refuses; a named root leads", async () => assert.deepEqual(await envRefusal(), []));

test("a multi-line spawn reaching the CLI bin with no root names itself; a git spawn beside it does not", () => {
  const src = `const a = spawnSync("git", ["status"], { cwd });\nconst r = spawn(process.execPath, [BIN, "mcp"], {\n  stdio: "pipe",\n});\n`;
  assert.deepEqual(unnamedRoots(src).map((w) => w.line), [2]);
});

test("the tree's suites each name their own root", () => {
  const r = spawnSync(process.execPath, [join(ROOT, "tools/suite-roots-witness.mjs")], { encoding: "utf8", cwd: ROOT });
  assert.equal(r.status, 0, r.stderr);
});

test("the suites this witness first caught read red in the copy before they named a root", () => {
  // Each suite's text at the commit that first named its root is the red; the scanner flags it. Skipped where history is shallow:
  // a shallow clone (CI's depth-1 checkout) grafts its boundary commit as one that ADDS every file, so `--diff-filter=A` answers
  // the boundary, which carries today's named-root text. A boundary commit the shallow list names never counts as the first one.
  const caught = ["packages/lares-cli/tests/lares-wake-hook.test.mjs", "packages/lares-cli/tests/mcp-aho.test.ts"];
  const boundary = new Set();
  try {
    const list = execFileSync("git", ["-C", ROOT, "rev-parse", "--path-format=absolute", "--git-path", "shallow"], { encoding: "utf8" }).trim();
    for (const h of readFileSync(list, "utf8").split("\n")) if (h.trim()) boundary.add(h.trim());
  } catch { /* no shallow list: the history stands whole */ }
  for (const f of caught) {
    let was;
    try { was = execFileSync("git", ["-C", ROOT, "log", "--format=%H", "-n", "1", "--diff-filter=A", "--", f], { encoding: "utf8" }).trim(); } catch { continue; }
    if (!was || boundary.has(was)) continue;
    const first = execFileSync("git", ["-C", ROOT, "show", `${was}:${f}`], { encoding: "utf8" });
    assert.ok(unnamedRoots(first).length > 0, `${f} at its first commit spawns a door with no root named`);
  }
});
