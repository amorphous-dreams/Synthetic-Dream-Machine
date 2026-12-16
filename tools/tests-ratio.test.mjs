// tests-ratio.test — the report counts non-blank code lines under src/ and tests/ (or test/) per package, skips built and
// installed trees, reads a package with no source as `-`, and exits 0 as a report never gates.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { ratios, report } from "./tests-ratio.mjs";

const TOOL = fileURLToPath(new URL("./tests-ratio.mjs", import.meta.url));

function rig() {
  const root = mkdtempSync(join(tmpdir(), "tests-ratio-"));
  const put = (rel, body) => { const at = join(root, rel); mkdirSync(join(at, ".."), { recursive: true }); writeFileSync(at, body); };
  put("packages/a/src/x.ts", "one\n\ntwo\nthree\n");
  put("packages/a/src/dist/skip.ts", "not\ncounted\n");
  put("packages/a/src/notes.md", "prose\n");
  put("packages/a/tests/x.test.ts", "t1\nt2\nt3\nt4\nt5\nt6\n");
  put("packages/b/test/only.test.mjs", "t\n");
  return root;
}

test("each package counts its non-blank source and test lines, built trees and prose aside", () => {
  assert.deepEqual(ratios(rig()), [
    { name: "a", src: 3, test: 6, ratio: 2 },
    { name: "b", src: 0, test: 1, ratio: null },
  ]);
});

test("the report prints an entry per package and the whole, and the tool exits 0", () => {
  const root = rig();
  const text = report(ratios(root));
  assert.match(text, /^a\s+3\s+6\s+2\.00$/m);
  assert.match(text, /^b\s+0\s+1\s+-$/m);
  assert.match(text, /^all\s+3\s+7\s+2\.33$/m);
  const run = spawnSync(process.execPath, [TOOL, root], { encoding: "utf8" });
  assert.equal(run.status, 0);
  assert.equal(run.stdout.trim(), text);
});
