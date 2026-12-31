// ci-cells.test.mjs — the Test and Witnesses jobs run as cells behind one fail-closed gate each.
// The gate refuses a missing, empty, red or unexpected cell, as the e2e merge gate does; the tables in
// `ci-cells.mjs` are the one statement of the cells, and the workflow, the packages and the witness roster are held to them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { DRIVERS } from "./held-out-cells.mjs";
import {
  BROWSER_HELD, BROWSER_LIT, TEST_CELLS, WITNESS_CELLS, expectedTestReports, evaluateTestCells, evaluateWitnessCells, testReportName, cellIds, selectCells, readTestReports, readWitnessLogs,
} from "./ci-cells.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ci = () => readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");
const code = (yml) => yml.replace(/^\s*#.*$/gm, "");

const lawful = (passed = 3) => ({ numTotalTests: passed, numPassedTests: passed, numFailedTests: 0, success: true, testResults: [] });
// The node package is dealt across two cells: a toy tracked set stands in, and each part reports the files it owns.
const NODE = "packages/lararium-node";
const TRACKED = { [NODE]: { files: ["tests/a.test.ts", "tests/b.test.ts", "tests/h.test.ts"], heavy: ["tests/h.test.ts"] } };
const ownFiles = { "node-a": ["tests/a.test.ts", "tests/b.test.ts"], "node-b": ["tests/h.test.ts"] };
const withFiles = (cell, rep) => (ownFiles[cell] ? { ...rep, testResults: ownFiles[cell].map((f) => ({ name: `/r/${NODE}/${f}`, startTime: 0, endTime: 1 })) } : rep);
const allReports = () => new Map(expectedTestReports().map((r) => [r.file, { cell: r.cell, report: withFiles(r.cell, lawful()) }]));
const verdictOf = (reports) => evaluateTestCells({ reports, tracked: TRACKED });
const allLogs = () => new Map(WITNESS_CELLS.map((c) => [c.cell, c.cell === "rest"
  ? "── x ──\nwitness-all: every witness clean\n── held out of this run ──\n"
  : "ℹ tests 485\nℹ pass 485\nℹ fail 0\n"]));

test("C1 CONTROL: a whole matrix reads green, every cell answering", () => {
  const verdict = verdictOf(allReports());
  assert.deepEqual(verdict.problems, []);
  assert.equal(verdict.ok, true);
  assert.deepEqual(evaluateWitnessCells({ logs: allLogs() }).problems, []);
});

test("C2 RED: a cell whose report never arrived refuses by name", () => {
  const reports = allReports();
  const gone = expectedTestReports().find((r) => r.cell === "cli-mesh");
  reports.delete(gone.file);
  const v = verdictOf(reports);
  assert.equal(v.ok, false);
  assert.match(v.problems.join("\n"), /missing report: cell cli-mesh/);
});

test("C3 RED: a cell that ran zero passing tests, one with a failure, and one with a corrupt report each refuse", () => {
  const [a, b, c] = expectedTestReports();
  assert.ok(c, "the table owes at least three reports");
  const reports = allReports();
  reports.set(a.file, { cell: a.cell, report: lawful(0) });
  reports.set(b.file, { cell: b.cell, report: { ...lawful(), numFailedTests: 1, success: false } });
  reports.set(c.file, { cell: c.cell, report: null, parseError: "Unexpected end of JSON input" });
  const text = verdictOf(reports).problems.join("\n");
  assert.match(text, new RegExp(`empty report: cell ${a.cell}`));
  assert.match(text, new RegExp(`red report: cell ${b.cell}`));
  assert.match(text, new RegExp(`unparseable report: cell ${c.cell}`));
});

test("C4 RED: a report no cell of the table owns refuses (a cell renamed or added beside the table)", () => {
  const reports = allReports();
  reports.set("report-ghost-@lararium-x.json", { cell: "ghost", report: lawful() });
  assert.match(verdictOf(reports).problems.join("\n"), /unexpected report: cell ghost/);
});

test("C4b RED: a lane's selection owes the selected packages' reports alone, refuses one it lacks or one it never selected, and `all` or blank owes the table", () => {
  const cells = selectCells("@lares/cli");
  assert.deepEqual(cells.map((c) => [c.cell, c.packages.map((p) => p.name)]), [["cli-mesh", ["@lares/cli"]]]);
  const owed = expectedTestReports(cells);
  const lane = new Map(owed.map((r) => [r.file, { cell: r.cell, report: lawful() }]));
  assert.deepEqual(evaluateTestCells({ reports: lane, cells, tracked: TRACKED }).problems, [], "the selected report alone reads green");
  assert.match(evaluateTestCells({ reports: new Map(), cells, tracked: TRACKED }).problems.join("\n"), /missing report: cell cli-mesh \(@lares\/cli\)/);
  const stray = expectedTestReports().find((r) => r.pkg === "@lararium/mesh");
  lane.set(stray.file, { cell: stray.cell, report: lawful() });
  assert.match(evaluateTestCells({ reports: lane, cells, tracked: TRACKED }).problems.join("\n"), /unexpected report: cell cli-mesh/);
  for (const whole of ["all", "", undefined]) assert.deepEqual(selectCells(whole), TEST_CELLS, String(whole));
  assert.throws(() => selectCells("@lares/cli,$(rm)"), /names no package/);
});

test("C5 RED: either witness cell missing, a red fleet, a lost roll call or an empty or red self-test summary each refuse", () => {
  for (const cell of cellIds(WITNESS_CELLS)) {
    const logs = allLogs();
    logs.delete(cell);
    assert.match(evaluateWitnessCells({ logs }).problems.join("\n"), new RegExp(`missing log: cell ${cell}`));
  }
  for (const [cell, log] of [
    ["rest", "witness-all: every witness clean\n"],
    ["rest", "witness-all: 1 red\n── held out of this run ──\n"],
    ["self-tests", "ℹ tests 0\nℹ fail 0\n"],
    ["self-tests", "ℹ tests 485\nℹ fail 1\n"],
    ["self-tests", "witness-all: every witness clean\n"],
  ]) {
    const logs = allLogs();
    logs.set(cell, log);
    assert.match(evaluateWitnessCells({ logs }).problems.join("\n"), new RegExp(`red log: cell ${cell}`));
  }
  const logs = allLogs();
  logs.set("rogue", "witness-all: every witness clean\n");
  assert.match(evaluateWitnessCells({ logs }).problems.join("\n"), /unexpected log: cell rogue/);
});

test("C6 RED: every workspace package with a test script rides exactly its shards in the table", () => {
  const dirs = [...readdirSync(join(ROOT, "packages")).map((d) => `packages/${d}`), "tests", "TiddlyWiki5"];
  const withTest = dirs.filter((d) => existsSync(join(ROOT, d, "package.json")) && JSON.parse(readFileSync(join(ROOT, d, "package.json"), "utf8")).scripts?.test);
  assert.ok(withTest.length >= 11, `only ${withTest.length} packages carry a test script`);
  for (const dir of withTest) {
    const vectors = TEST_CELLS.flatMap((c) => c.packages.filter((p) => p.dir === dir));
    assert.ok(vectors.length > 0, `${dir} carries a test script and no cell runs it`);
    // A package rides vitest shards (`i/n`) or dealt parts (`part` of `parts`, files dealt by weight); the vectors of one package never mix the two.
    const dealtVectors = vectors.filter((p) => p.deal);
    assert.ok(dealtVectors.length === 0 || dealtVectors.length === vectors.length, `${dir}: its vectors mix dealt parts and vitest shards`);
    const shape = (p) => (p.deal ? { i: p.part, n: p.parts } : { i: Number(p.shard?.split("/")[0] ?? 1), n: Number(p.shard?.split("/")[1] ?? 1) });
    const counts = new Set(vectors.map((p) => shape(p).n));
    assert.equal(counts.size, 1, `${dir}: its vectors disagree on the shard count`);
    const n = [...counts][0];
    assert.deepEqual(vectors.map((p) => shape(p).i).sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i + 1), `${dir}: its shards do not deal 1..${n} once each`);
  }
  for (const c of TEST_CELLS) for (const p of c.packages) assert.ok(withTest.includes(p.dir), `cell ${c.cell} runs ${p.dir}, which carries no test script`);
});

test("C7 RED: ci.yml carries one matrix vector per cell, and a gate job named Test that fails closed over them", () => {
  const yml = code(ci());
  const tests = [...yml.matchAll(/^ {10}- cell: (\S+)$/gm)].map((m) => m[1]);
  assert.deepEqual(tests.filter((id) => cellIds(TEST_CELLS).includes(id)).sort(), cellIds(TEST_CELLS).sort());
  const witnesses = tests.filter((id) => cellIds(WITNESS_CELLS).includes(id)).sort();
  // A hosted witness cell (`host`) rides another job's steps and uploads its log under its own cell name; the gate keys on that name.
  assert.deepEqual(witnesses, WITNESS_CELLS.filter((c) => !c.host).map((c) => c.cell).sort());
  const mirrorTools = /- name: Install the keep's session mirror tools\n([\s\S]*?)(?=      - name:)/.exec(yml)?.[1] ?? "";
  assert.match(mirrorTools, /apt-get install .*rsync zstd/, "the self-tests' real keeps need the mirror tools too");
  assert.doesNotMatch(mirrorTools, /matrix\.cell/, "the self-tests must inherit the fleet's mirror tools");
  const block = (id) => new RegExp(`^  ${id}:\\n((?: {4}.*\\n|\\n| {6}.*\\n)+)`, "m").exec(yml)?.[1] ?? "";
  for (const c of WITNESS_CELLS.filter((x) => x.host)) assert.match(block(c.host), new RegExp(`run-witness ${c.cell}\\b`), `the ${c.host} job never runs hosted cell ${c.cell}`);
  for (const [gate, cells, verb] of [["test", "test-cells", "verify-tests"], ["witnesses", "witness-cells", "verify-witnesses"]]) {
    // the Witnesses gate also waits on the job hosting a witness cell; both gates list the scope job, whose canon answer they read
    const needsRx = gate === "witnesses" ? `\\[scope, quick, ${cells}\\]` : `\\[scope, ${cells}\\]`;
    const g = block(gate);
    assert.match(g, /^ {4}name: (Test|Witnesses)$/m, `the ${gate} gate job lost its name`);
    assert.match(g, new RegExp(`^ {4}needs: ${needsRx}$`, "m"));
    // `always()` keeps the gate from skipping on a red cell, and the fork guard keeps a same-repository pull_request from raising a second
    // run; which pushes skip the gate (canon alone; the witnesses when the scope sends none) ci-graph.test.mjs D1-D6 read by evaluating it.
    assert.match(g, /^ {4}if: \$\{\{ always\(\) && \(github\.event_name != 'pull_request' \|\| github\.event\.pull_request\.head\.repo\.fork\) && /m, `the ${gate} gate skips when a cell fails: a skipped required check reads as nothing to report`);
    assert.match(g, new RegExp(`ci-cells\\.mjs ${verb}`));
    assert.match(g, new RegExp(`needs\\.${cells}\\.result`), `the ${gate} gate never reads its cells' own result`);
    assert.match(block(cells), /fail-fast: false/, `${cells} cancels its siblings on one red`);
  }
});

test("C8 RED: the witness cells and held-out's witness drivers split witness-all.sh's roster with none lost and none run twice", () => {
  const list = (...args) => {
    const r = spawnSync("bash", ["tools/witness-all.sh", "--list", ...args], { cwd: ROOT, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.split("\n").filter(Boolean);
  };
  const whole = list();
  const fleet = list("--except-apart");
  // The apart witnesses ride held-out.yml's by-hand run (collapse K6), each a driver of its own.
  const apart = DRIVERS.map((d) => d.driver).filter((d) => whole.includes(d));
  assert.deepEqual(apart, ["contract-witness"]);
  assert.equal(WITNESS_CELLS.some((c) => c.only), false, "a per-push witness cell still runs an apart witness");
  const parts = [...fleet, ...apart.flatMap((w) => list("--only", w))];
  assert.deepEqual([...parts].sort(), [...whole].sort());
  assert.equal(new Set(parts).size, parts.length);
  for (const w of apart) assert.ok(!fleet.includes(w), `${w} runs in the fleet cell and in its own`);
  const refuse = spawnSync("bash", ["tools/witness-all.sh", "--list", "--only", "no-such-witness"], { cwd: ROOT, encoding: "utf8" });
  assert.notEqual(refuse.status, 0);
});

test("C8b RED: witness-all --static leaves exactly the docker witnesses out of the roster, and a bare run stays whole", () => {
  const list = (...args) => {
    const r = spawnSync("bash", ["tools/witness-all.sh", "--list", ...args], { cwd: ROOT, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.split("\n").filter(Boolean);
  };
  const whole = list(), stat = list("--static");
  const left = whole.filter((w) => !stat.includes(w)).sort();
  assert.deepEqual(left, ["household-https-witness", "household-resolver-witness"]);
  assert.equal(stat.every((w) => whole.includes(w)), true);
  // CONTROL: no witness the static roster keeps drives a docker CLI (a `docker ` command word at a line's start or after a pipe/&&/$( ).
  for (const w of stat) {
    const body = readFileSync(join(ROOT, "tools", `${w}.sh`), "utf8");
    assert.doesNotMatch(body, /^\s*(?:docker|docker-compose)\s/m, `${w} drives docker yet runs under --static`);
  }
});

test("C8c RED: witness-all --fast is the static roster minus exactly the slow and landing sets; CONTROL: --static keeps every one", () => {
  const list = (...args) => {
    const r = spawnSync("bash", ["tools/witness-all.sh", "--list", ...args], { cwd: ROOT, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.split("\n").filter(Boolean);
  };
  const stat = list("--static"), fast = list("--fast");
  // The slow three ride the long tier; the two that read the forge's ground or the landing's bake ride the landing (talos.mem #/kulana).
  assert.deepEqual(stat.filter((w) => !fast.includes(w)).sort(), ["contract-witness", "custody-census-witness", "genesis-parity-witness", "law-mutants-witness", "repo-tunnel-witness"]);
  assert.equal(fast.every((w) => stat.includes(w)), true);
  assert.equal(fast.some((w) => w.includes("household")), false, "--fast implies --static");
  for (const w of ["contract-witness", "custody-census-witness", "law-mutants-witness", "repo-tunnel-witness", "genesis-parity-witness"]) assert.ok(stat.includes(w), `${w} leaves --static`);
});

test("C9 RED: a cell's report name carries its cell and package, and the table keeps every package's script one plain vitest run", () => {
  assert.equal(testReportName("node", { dir: "packages/lararium-node" }), "report-node-lararium-node.json");
  for (const c of TEST_CELLS) for (const p of c.packages.filter((q) => q.vitest !== false)) {
    const script = JSON.parse(readFileSync(join(ROOT, p.dir, "package.json"), "utf8")).scripts.test;
    assert.match(script, /^vitest run( --config \S+)?$/, `${p.dir}: its test script is no plain vitest run, so a cell cannot append a shard and a reporter to it`);
  }
});

// download-artifact lays ONE matched artifact straight into `path` (no `test-cell-<cell>/` subdirectory), which is what a
// targeted lane (one cell selected) always downloads; the readers owe the same answer for either layout.
test("C10 RED: a targeted lane's single downloaded artifact lands flat, and the gate still reads its report and log", () => {
  const flat = mkdtempSync(join(tmpdir(), "cells-flat-"));
  const nested = mkdtempSync(join(tmpdir(), "cells-nested-"));
  const cli = expectedTestReports(selectCells("@lares/cli")).find((r) => r.cell === "cli-mesh");
  assert.equal(cli.file, "report-cli-mesh-lares-cli.json");
  writeFileSync(join(flat, cli.file), JSON.stringify(lawful(5)));
  mkdirSync(join(nested, "test-cell-cli-mesh"));
  writeFileSync(join(nested, "test-cell-cli-mesh", cli.file), JSON.stringify(lawful(5)));
  for (const dir of [flat, nested]) {
    const reports = readTestReports(dir);
    assert.equal(reports.get(cli.file)?.cell, "cli-mesh", `${dir}: the report reads under its cell`);
    const v = evaluateTestCells({ reports, cells: selectCells("@lares/cli"), tracked: TRACKED });
    assert.deepEqual(v.problems, [], dir);
  }
  const wf = mkdtempSync(join(tmpdir(), "cells-wflat-"));
  writeFileSync(join(wf, "rest.log"), "x");
  assert.equal(readWitnessLogs(wf).get("rest"), "x");
});

test("C10b CONTROL: a flat report that no cell of the table owns reads as its own stray, never as a cell", () => {
  const flat = mkdtempSync(join(tmpdir(), "cells-stray-"));
  writeFileSync(join(flat, "report-nowhere-x.json"), JSON.stringify(lawful()));
  const v = evaluateTestCells({ reports: readTestReports(flat), tracked: TRACKED });
  assert.ok(v.problems.some((q) => q.startsWith("unexpected report")));
});

// ── the cell names its failing tests as annotations; its exit code stays the run's ──
import { spawnSync as spawnAnn } from "node:child_process";
import { chmodSync } from "node:fs";
import { failuresOfReport } from "./ci-cells.mjs";

test("A1 a cell's failing tests print as annotations under GITHUB_ACTIONS, the exit code unchanged; with none standing nothing prints", () => {
  const dir = mkdtempSync(join(tmpdir(), "ci-cells-ann-"));
  const bin = join(dir, "bin"); mkdirSync(bin);
  // A stand-in pnpm: it writes a red vitest JSON report where `--outputFile.json=` says and exits 1.
  writeFileSync(join(bin, "pnpm"), `#!/usr/bin/env node
const fs = require("node:fs");
const o = process.argv.find((a) => a.startsWith("--outputFile.json="));
if (o) fs.writeFileSync(o.slice(18), JSON.stringify({ numFailedTests: 1, success: false, testResults: [{ name: process.cwd() + "/packages/x/tests/a.test.ts", status: "failed", assertionResults: [{ status: "failed", fullName: "a > b: c" }] }] }));
process.exit(1);
`);
  chmodSync(join(bin, "pnpm"), 0o755);
  const run = (env) => spawnAnn(process.execPath, [join(ROOT, "tools/ci-cells.mjs"), "run-test", "cli-mesh", "--out", join(dir, "out")], { cwd: ROOT, encoding: "utf8", env: { ...process.env, GITHUB_ACTIONS: "", ...env, PATH: `${bin}:${process.env.PATH}` } });
  const on = run({ GITHUB_ACTIONS: "true" });
  assert.equal(on.status, 1, "the red exit stands");
  const lines = on.stdout.split("\n").filter((l) => l.startsWith("::error"));
  assert.ok(lines.length >= 1 && lines.length <= 10, on.stdout);
  assert.equal(lines[0], "::error file=packages/x/tests/a.test.ts,title=a > b%3A c::packages/x/tests/a.test.ts > a > b: c");
  const off = run({});
  assert.equal(off.status, 1);
  assert.doesNotMatch(off.stdout, /::error/);
  assert.deepEqual(failuresOfReport(join(dir, "nope.json")), [], "a report that never landed names none");
});

// ── a test that never ends hides nothing: the cell goes on past it, and the gate names it ──
const RUN = (file, ...more) => [{ at: "run", files: [file] }, { at: "file-start", project: "main", file }, ...more].map((l) => `${JSON.stringify(l)}\n`).join("");

test("U1 RED: a missing report names each test its result file shows begun and never ended, a half-written last line and all", () => {
  const cells = selectCells("@lares/cli");
  const file = "packages/lares-cli/tests/a.test.ts";
  const text = RUN(file, { at: "start", project: "main", file, test: "one" }, { at: "end", project: "main", file, test: "one", state: "passed" }, { at: "start", project: "main", file, test: "stuck" }) + '{"at":"en';
  const results = new Map([["results-cli-mesh-lares-cli.jsonl", text]]);
  const v = evaluateTestCells({ reports: new Map(), results, cells, tracked: TRACKED });
  assert.equal(v.ok, false);
  assert.match(v.problems[0], /^missing report: cell cli-mesh .*holds 1 passed, 0 failed, 1 unfinished and 0 file\(s\) never begun\n  still running at the end:\n    packages\/lares-cli\/tests\/a\.test\.ts > stuck$/);
  const unopened = evaluateTestCells({ reports: new Map(), results: new Map([["results-cli-mesh-lares-cli.jsonl", RUN(file)]]), cells, tracked: TRACKED });
  assert.match(unopened.problems[0], /still running at the end:\n    packages\/lares-cli\/tests\/a\.test\.ts$/, "a file stuck before its first test gets named itself");
});

test("U2 a package whose last file never ends lets the next package run, and the cell ends only when it does", () => {
  const dir = mkdtempSync(join(tmpdir(), "ci-cells-stuck-"));
  const bin = join(dir, "bin"); mkdirSync(bin);
  // A stand-in pnpm: the first package begins its one file and ends only once the last package has run.
  writeFileSync(join(bin, "pnpm"), `#!/usr/bin/env node
const fs = require("node:fs"), path = require("node:path");
const name = process.argv[process.argv.indexOf("--filter") + 1];
const mark = ${JSON.stringify(join(dir, "last-ran"))};
const end = () => { const o = process.argv.find((a) => a.startsWith("--outputFile.json=")); if (o) fs.writeFileSync(o.slice(18), "{}"); console.log("ENDED " + name); };
if (name === "@lares/cli") {
  fs.appendFileSync(process.env.LAR_TEST_RESULTS, ${JSON.stringify(RUN("packages/lares-cli/tests/a.test.ts"))});
  const w = fs.watch(path.dirname(mark), look);
  function look() { if (fs.existsSync(mark)) { w.close(); end(); } }
  look();
} else { end(); if (name === "tiddlywiki") fs.writeFileSync(mark, ""); }
`);
  chmodSync(join(bin, "pnpm"), 0o755);
  const run = spawnAnn(process.execPath, [join(ROOT, "tools/ci-cells.mjs"), "run-test", "cli-mesh", "--out", join(dir, "out")], { cwd: ROOT, encoding: "utf8", env: { ...process.env, GITHUB_ACTIONS: "", PATH: `${bin}:${process.env.PATH}` } });
  assert.equal(run.status, 0, run.stderr);
  const ended = run.stdout.split("\n").filter((l) => l.startsWith("ENDED ")).map((l) => l.slice(6));
  assert.equal(ended.at(-1), "@lares/cli", "the unfinished package kept running to its own end");
  assert.equal(ended.length, TEST_CELLS.find((c) => c.cell === "cli-mesh").packages.length);
});

test("BL1 RED: every lit browser suite stands in the tree once, and one step of the cell that carries the browser package runs the list", () => {
  assert.ok(BROWSER_LIT.length > 0);
  assert.equal(new Set(BROWSER_LIT).size, BROWSER_LIT.length);
  // A listed name that matches no file runs nothing and reads green, so each one has to stand.
  assert.deepEqual(BROWSER_LIT.filter((f) => !existsSync(join(ROOT, "packages/lararium-browser", f))), []);
  const steps = code(ci()).split(/\n {6}- /).filter((s) => /LAR_BROWSER: lit\b/.test(s));
  assert.equal(steps.length, 1);
  assert.match(steps[0], /pw-container\.sh .*--project chromium/);
  const cell = TEST_CELLS.find((c) => c.packages.some((p) => p.name === "@lararium/browser")).cell;
  assert.ok(steps[0].includes(`matrix.cell == '${cell}'`), "the step rides the cell that carries the package");
});

test("BL2 RED: one step of the cell that carries the web package runs the two vessel host fences in Chromium, and each file it names stands", () => {
  const steps = code(ci()).split(/\n {6}- /).filter((s) => /--project "vessel-host \(chromium\)"/.test(s));
  assert.equal(steps.length, 1);
  assert.match(steps[0], /pw-container\.sh /);
  assert.match(steps[0], /LAR_BROWSER: '1'/);
  assert.match(steps[0], /PW_ENV: LAR_BROWSER\b/);
  const named = steps[0].match(/tests\/[\w.-]+\.test\.ts/g) ?? [];
  assert.deepEqual(named, ["tests/vessel-host-face-fence.test.ts", "tests/vessel-host-which-tab.test.ts"]);
  // A name that matches no file runs nothing and reads green, so each one has to stand.
  assert.deepEqual(named.filter((f) => !existsSync(join(ROOT, "packages/lararium-web", f))), []);
  const cell = TEST_CELLS.find((c) => c.packages.some((p) => p.name === "@lararium/web")).cell;
  assert.ok(steps[0].includes(`matrix.cell == '${cell}'`), "the step rides the cell that carries the package");
  assert.ok(steps[0].includes("steps.build.outcome == 'success'"), "the step runs over a built tree");
});

test("BL3 RED: every browser suite of the package runs somewhere, and each list names suites that stand, once", () => {
  const dir = join(ROOT, "packages/lararium-browser");
  const stands = readdirSync(join(dir, "tests"), { recursive: true }).map(String).filter((f) => f.endsWith(".test.ts")).map((f) => `tests/${f}`);
  const config = readFileSync(join(dir, "vitest.config.ts"), "utf8");
  const node = /const browserNode = \{[\s\S]*?include: \[([\s\S]*?)\]/.exec(config)[1].match(/tests\/[\w./-]+\.test\.ts/g);
  const listed = [...BROWSER_LIT, ...BROWSER_HELD];
  assert.deepEqual(stands.filter((f) => !node.includes(f) && !listed.includes(f)), [], "a suite in no list runs nowhere");
  assert.deepEqual(listed.filter((f) => !stands.includes(f)), []);
  assert.equal(new Set(listed).size, listed.length);
});

test("BL4 RED: one held-out cell runs the held browser list in Chromium inside the pinned image", () => {
  assert.equal(DRIVERS.filter((d) => d.driver === "browser-held").length, 1);
  const held = readFileSync(join(ROOT, ".github/workflows/held-out.yml"), "utf8").replace(/^\s*#.*$/gm, "");
  assert.match(held, /^ {12}browser-held\)\n\s*run_logged \d+m env -C packages\/lararium-browser LAR_BROWSER=held PW_ENV=LAR_BROWSER \.\.\/\.\.\/tools\/pw-container\.sh .*--project chromium --maxWorkers=2$/m);
  const config = readFileSync(join(ROOT, "packages/lararium-browser/vitest.config.ts"), "utf8");
  assert.match(config, /BROWSER_HELD/, "the package config reads the held list, the one runner of both lists");
});

test("BL5 RED: one held-out cell runs every walk that stands a node vessel and a page together", () => {
  assert.equal(DRIVERS.filter((d) => d.driver === "node-and-page-walks").length, 1);
  const held = readFileSync(join(ROOT, ".github/workflows/held-out.yml"), "utf8").replace(/^\s*#.*$/gm, "");
  assert.match(held, /^ {12}node-and-page-walks\)\n[\s\S]*?pw-container\.sh .*--config vitest\.crossing\.config\.ts --maxWorkers=1$/m);
  const listed = readFileSync(join(ROOT, "packages/lararium-web/vitest.crossing.config.ts"), "utf8").match(/tests\/e2e\/[\w.-]+\.test\.ts/g);
  assert.ok(new Set(listed).size >= 5, "CONTROL: the config lists its walks");
  for (const file of listed) assert.ok(existsSync(join(ROOT, "packages/lararium-web", file)), `${file} stands`);
});

test("BL7 RED: one held-out cell walks the founding runbook whole", () => {
  assert.equal(DRIVERS.filter((d) => d.driver === "rite-walk").length, 1);
  const held = readFileSync(join(ROOT, ".github/workflows/held-out.yml"), "utf8").replace(/^\s*#.*$/gm, "");
  assert.match(held, /^ {12}rite-walk\)\n\s*run_logged \d+m node tools\/rite-walk\.mjs --out "\$ARTIFACT_DIR"\n/m, "no `--to`, `--from` or `--bind`: a part of the walk vouches for no founding");
});

test("BL6 RED: the page-walk shards run every launched walk the package lists, and every walk file stands in a list", () => {
  const web = join(ROOT, "packages/lararium-web"), read = (file) => readFileSync(join(web, file), "utf8").match(/tests\/e2e\/[\w.-]+\.test\.ts/g);
  const listed = [...read("vitest.config.ts"), ...read("vitest.crossing.config.ts")];
  const stands = readdirSync(join(web, "tests/e2e")).filter((f) => f.endsWith(".e2e.test.ts")).map((f) => `tests/e2e/${f}`);
  assert.ok(stands.length > 20, "CONTROL: the package holds its walks");
  assert.deepEqual(stands.filter((f) => !listed.includes(f)), [], "a walk in no list runs nowhere");
  const walks = readFileSync(join(ROOT, "tools/page-walks.sh"), "utf8"), config = readFileSync(join(web, "vitest.config.ts"), "utf8");
  const projects = [...config.matchAll(/name: "([\w-]+-e2e)"/g)].map((m) => m[1]);
  assert.ok(projects.length >= 4, "CONTROL: the config names its walk projects");
  for (const project of projects) assert.ok(walks.includes(`--project ${project}`), `the shards walk ${project}`);
});
