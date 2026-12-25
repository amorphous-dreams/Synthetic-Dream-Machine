// side-cells.test — a head's named files run alone, by exact name, and a file that did not run reads red.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { headsOf, matrixOf, readReport, runFiles, suiteOf } from "./side-cells.mjs";

const TOOL = fileURLToPath(new URL("./side-cells.mjs", import.meta.url));
const SHA = "a".repeat(40);
const head = (over = {}) => ({ branch: "bench/ferry/nets.mend.whole", sha: SHA, files: ["tools/good.test.mjs"], ...over });
const plan = (...heads) => JSON.stringify({ heads });

test("a plan's words pass a shape before anything reads them; the matrix names each head by its bearing and sha", () => {
  assert.deepEqual(matrixOf(headsOf(plan(head()))), { include: [{ cell: 0, name: "ferry/nets.mend.whole@aaaaaaaaaa" }] });
  for (const bad of [head({ branch: "develop" }), head({ branch: "bench/ferry/a\nsha=b" }), head({ sha: "abc1234" }), head({ files: [] }),
    head({ files: ["tools/$(id).test.mjs"] }), head({ files: ["../out.test.mjs"] }), head({ files: ["--config"] }), head({ files: ["tools/a.test.mjs\nx=1"] })]) {
    assert.throws(() => headsOf(plan(bad)), /side-plan-malformed/, JSON.stringify(bad));
  }
  assert.throws(() => headsOf(plan()), /side-plan-empty/);
});

test("each test file finds the suite that takes it, and a file no suite takes finds none", () => {
  assert.deepEqual(suiteOf("tools/a.test.mjs"), { node: true });
  assert.equal(suiteOf("tests/e2e/a.test.ts").config, "vitest.config.ts");
  assert.equal(suiteOf("packages/lararium-node/tests/e2e/a.test.ts").config, "vitest.e2e.config.ts");
  assert.deepEqual(suiteOf("packages/lararium-tw5/tests/a.test.ts"), { dir: "packages/lararium-tw5", config: "vitest.config.ts" });
  for (const none of ["tools/a.mjs", "README.test.md", "packages/tree-sitter-memetic-wikitext/host-ts/a.test.ts"]) assert.equal(suiteOf(none), null);
});

test("RED: a named file the report never holds, and one whose every test stood skipped, each fail by name; CONTROL: a file that ran passes", () => {
  const file = (name, ...tests) => ({ name: `/tree/${name}`, status: tests.includes("failed") ? "failed" : "passed", assertionResults: tests.map((status) => ({ status, fullName: `it ${status}` })) });
  const report = { testResults: [file("p/ok.test.ts", "passed", "skipped"), file("p/dark.test.ts", "skipped"), file("p/red.test.ts", "failed")] };
  const said = readReport(report, ["p/ok.test.ts", "p/dark.test.ts", "p/red.test.ts", "p/gone.test.ts"], "/tree");
  assert.deepEqual(said.map((f) => f.file), ["p/red.test.ts", "p/dark.test.ts", "p/gone.test.ts"]);
  assert.equal(said[0].name, "it failed");
});

test("RED: a suite that exits red with no failing test, and one that leaves no report, both read red", () => {
  const tracked = new Set(["packages/p/tests/a.test.ts"]);
  const exits = (report) => (cmd, args) => { const out = args.find((a) => a.startsWith("--outputFile.json=")).split("=")[1]; if (report) writeFileSync(out, JSON.stringify(report)); return { status: 1 }; };
  const green = { testResults: [{ name: "/tree/packages/p/tests/a.test.ts", status: "passed", assertionResults: [{ status: "passed" }] }] };
  assert.match(runFiles([...tracked], "/tree", { tracked, spawn: exits(green) })[0].name, /exited 1/);
  assert.match(runFiles([...tracked], "/tree", { tracked, spawn: exits(null) })[0].name, /ran nowhere/);
});

test("the tool runs a head's files in its tree: green exits 0; a red file and an untracked name exit 1 and print as annotations", (t) => {
  const root = mkdtempSync(join(tmpdir(), "side-cells-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "tools"));
  writeFileSync(join(root, "tools/good.test.mjs"), 'import { test } from "node:test";\ntest("stands", () => {});\n');
  writeFileSync(join(root, "tools/bad.test.mjs"), 'import { test } from "node:test";\ntest("falls", () => { throw new Error("no"); });\n');
  writeFileSync(join(root, "tools/loose.test.mjs"), "");
  execFileSync("git", ["init", "-q"], { cwd: root });
  execFileSync("git", ["add", "tools/good.test.mjs", "tools/bad.test.mjs"], { cwd: root });
  const at = join(root, "side-plan.json");
  writeFileSync(at, plan(head(), head({ files: ["tools/good.test.mjs", "tools/bad.test.mjs", "tools/loose.test.mjs"] })));
  const env = { ...process.env, GITHUB_ACTIONS: "true" };
  delete env.NODE_TEST_CONTEXT;
  const run = (...args) => spawnSync(process.execPath, [TOOL, ...args], { cwd: root, encoding: "utf8", env });
  assert.equal(run("run", at, "0").status, 0);
  const red = run("run", at, "1");
  assert.equal(red.status, 1, red.stdout + red.stderr);
  assert.match(red.stdout, /::error file=tools\/bad\.test\.mjs,.*node --test read it red/);
  assert.match(red.stdout, /::error file=tools\/loose\.test\.mjs,.*stands untracked/);
  assert.equal(run("head", at, "1").stdout, `sha=${SHA}\n`);
  assert.notEqual(run("head", at, "2").status, 0);
});

test("RED: no `run:` line of side.yml carries an expression, so no word of a plan reaches a shell line", () => {
  const lines = readFileSync(new URL("../.github/workflows/side.yml", import.meta.url), "utf8").split("\n");
  const indent = (line) => line.search(/\S/);
  const blocks = lines.flatMap((line, at) => {
    const key = /^( *)(?:- )?run: (.*)$/.exec(line);
    if (!key) return [];
    const rest = lines.slice(at + 1), end = rest.findIndex((l) => l.trim() !== "" && indent(l) <= line.indexOf("run:"));
    return [[key[2], ...(end < 0 ? rest : rest.slice(0, end))].join("\n")];
  });
  assert.ok(blocks.length >= 9, `the reader found ${blocks.length} run lines`);
  assert.ok(blocks.some((b) => b.includes("pip install -e ./mempalace")), "the reader takes a block whole");
  for (const block of blocks) assert.doesNotMatch(block, /\$\{\{/, block);
});
