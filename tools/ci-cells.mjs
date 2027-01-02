#!/usr/bin/env node
/**
 * ci-cells — the Test and Witnesses jobs of `.github/workflows/ci.yml` run as CELLS behind one fail-closed gate each.
 *
 * ── WHY CELLS ────────────────────────────────────────────────────────────────────────────────────
 * One serial `pnpm test` walked every package in turn (29 minutes of a 31-minute run) and one witness job walked the
 * whole fleet then the tool self-tests (19 minutes). A cell runs a slice on its own runner; the slowest cell sets the
 * wall clock. The two tables below are the one statement of the slices: the workflow's matrix vectors, the workspace's
 * packages and `tools/witness-all.sh`'s roster are each held to them by `ci-cells.test.mjs`.
 *
 * ── THE GATES ────────────────────────────────────────────────────────────────────────────────────
 * `verify-tests` and `verify-witnesses` read what every cell uploaded and refuse, by cell name, on a missing, empty, red,
 * unparseable or unexpected answer, as the e2e merge gate does for its shards. A skipped or cancelled cell uploads
 * nothing, so it reads as missing. A package the job's own limit cut short leaves its result file (`LAR_TEST_RESULTS`), and
 * the gate names each test that file shows begun and never ended. The evaluators are pure so the tests plant each refusal without a run.
 *
 * Usage:
 *   ci-cells.mjs run-test <cell> --out <dir> [--select <packages>]   run the cell's packages (a lane's selected ones), a JSON report each
 *   ci-cells.mjs run-witness <cell> --out <dir>     run the cell's witnesses or self-tests, its log in <dir>
 *   ci-cells.mjs verify-tests --artifacts-dir <dir> [--select <packages>]   (`--select` = the scope job's `packages`; `all` or blank owes all)
 *   ci-cells.mjs verify-witnesses --artifacts-dir <dir>
 */
import { execFileSync, spawn } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, watch } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { annotateFailures, failingTests } from "./ci-annotations.mjs";
import { readResults } from "./vitest-still-running.mjs";

const pkg = (name, dir, shard, extra = {}) => ({ name, dir, ...(shard ? { shard } : {}), ...extra });
/** A dealt part: file `part` of `parts` by measured weight (see `nodeUnitFiles`), where vitest's own `--shard` would hash by path. */
const dealt = (name, dir, part, parts) => pkg(name, dir, null, { deal: "node-unit", part, parts });

/**
 * The package-suite cells. A `shard` of `i/n` runs vitest's own shard; the n vectors of one package are the whole package.
 * `vitest: false` marks a suite that writes no vitest JSON report (the TiddlyWiki5 jasmine edition): the cell's own exit
 * answers for it.
 *
 * NODE RIDES TWO DEALT CELLS, NEVER VITEST SHARDS. Measured on runs 40977288914 and 40985431558: vitest's `--shard` ran
 * two node shards in 1350 s together and three in 1437 s, against 841 s serial. Each shard runs the config's serial
 * `heavy` project beside its parallel `main` project, and the path hash clusters the heavy files, so a shard's wall clock
 * barely falls with its file count. The cells below deal FILES instead, as the e2e shards do: `nodeUnitFiles` pins every
 * `heavy` file to the last part (the serial project runs after `main`, so one cell carries it whole), and deals the `main`
 * files by measured weight (`node-unit` in e2e-shard-weights.json) so the two parts finish together. The test gate holds
 * the two reports to the tracked file set (each file once, every heavy file in the last part), the law vitest's shard no
 * longer gives. Measured on run 41280151942: `main` 417 files, 3653 file-seconds across 4 workers (window 0-1050 s), then
 * 67 `heavy` files serial (1052-1293 s).
 *
 * TEN JOBS A RUN, BECAUSE THE RUNNER POOL IS SHARED. The account runs about twenty jobs at once, so a full run raises at
 * most ten (tools/ci-graph.test.mjs holds the workflow to it) and a second full run starts beside it. Every cell repeats
 * checkout, install and build (0.9 to 2 minutes measured on run 41280151942), so the cells are few and full, with each run's
 * critical path held at the slowest e2e shard (about 17 minutes). Run seconds (run 41280151942): node 1297 · web 576 ·
 * cli 296 · mesh 256 · tw5 172 · browser 99 · keyhive 46 · tiddlywiki jasmine ~27.
 */
/**
 * THE BROWSER CELLS STAND DIM IN CI (operator, 2026-11-20: "disable all browser tests for now, while we move quickly to settle
 * the road"), AND A CHOSEN FEW STAND LIT (operator, 2026-12-28: "Approve turning back on TARGETEED browser CI tests"). `BROWSER_LIT`
 * names the lit vessel suites, one list the package config and the cloud step both read; `lit` below names the walk that opens the
 * built page. Each lit set runs as a step of its cell inside the pinned Playwright image, and a red one reds the cell. A suite
 * joins the list when it guards a promise the founding makes; every other browser file stays in the tree, dark.
 *
 * What still runs from the browser packages is the node-environment slice (isomorphic-by-intent code needs no real browser):
 *   - `@lararium/browser`  `packages/lararium-browser/vitest.config.ts`: project `browser-node`.
 *   - `@lararium/web`      `packages/lararium-web/vitest.config.ts`: project `web-node`.
 *   - `@lararium/tw5`      `packages/lararium-tw5/vitest.config.ts`: every node suite; kilo's stock-TiddlyWiki contact runs whole on node.
 *
 * On the familiar's floor the browser projects run whole under `LAR_BROWSER=1` (each package config joins its browser projects
 * to the run); a red file reads as a finding in that run. BROWSER_DIM below names what CI still keeps dark and how it relights.
 */
/** The vessel suites the cloud runs in Chromium (`LAR_BROWSER=lit`), from packages/lararium-browser. */
export const BROWSER_LIT = Object.freeze([
  // each tab wears its own face, and a face's key stands only while a session holds it
  "tests/vessel-sessions.test.ts",
  "tests/vessel-face-sessions.test.ts",
  "tests/vessel-face-holds.test.ts",
  "tests/vessel-face-fences.test.ts",
  "tests/vessel-face-records.test.ts",
  "tests/browser-two-faces-approvals.test.ts",
  // the page runs its own wiki, whole, over the documents the vessel serves it
  "tests/page-holds-its-wiki.test.ts",
  "tests/page-wiki-in-a-vessel.test.ts",
  "tests/a-save-crosses-to-a-named-wiki.test.ts",
  "tests/browser-two-faces-named-wiki.test.ts",
  "tests/browser-two-faces-visit.test.ts",
  // only a keeper holds the keys, and no secret rests in the clear
  "tests/browser-keeper-worker.test.ts",
  "tests/browser-keeper-holder.test.ts",
  "tests/browser-secret-census.test.ts",
  // what a person wrote and joined outlives a reload, and a store survives an engine that ends without a word
  "tests/browser-storage-continuity.test.ts",
  "tests/joined-face-reload-island.test.ts",
  "tests/hive-workers.test.ts",
  // a passkey never stands as the only way in, and an unlock stays in the tab that asked for it
  "tests/browser-custody-passkey.test.ts",
  "tests/browser-tab-custody.test.ts",
  // a private name stays off the public board, and a browser's own place lifts only while its face stands unlocked
  "tests/browser-persona-petname.test.ts",
  "tests/browser-place-kel.test.ts",
  "tests/browser-place-lift.test.ts",
  "tests/browser-dyad-door.test.ts",
  // bytes this origin cannot vouch for never join a wiki
  "tests/browser-island-pool-plugin-resolution.test.ts",
  // the engine's own seams: a failed boot gives its lock back, a wiki worker opens its document and ends in order
  "tests/open-vessel-lock-release.test.ts",
  "tests/vessel-worker-seams.test.ts",
  "tests/browser-repo-in-island.test.ts",
  "tests/worker-lifecycle.test.ts",
  "tests/wiki-sense-supervision.test.ts",
  "tests/window-lend-reads.test.ts",
  // a fresh browser asks nobody, asks before any secret rests, and proves a passphrase without opening anything
  "tests/veil-floor-boot.test.ts",
  "tests/browser-boot-custody.test.ts",
  "tests/browser-custody-proof.test.ts",
  // what the house has to tell a person reaches the page they look at
  "tests/a-notice-reaches-a-page.test.ts",
  // a face signs for its own device only
  "tests/browser-device-edge.test.ts",
]);
/**
 * The vessel suites the held-out run takes in Chromium (`LAR_BROWSER=held`): every kept browser suite that stands in neither
 * the node run nor BROWSER_LIT, because the per-push step holds to about eight minutes. A person dispatches that run.
 */
export const BROWSER_HELD = Object.freeze([
  "tests/the-herms-layers-outlive-a-reload.test.ts",
  "tests/a-full-store-keeps-the-words.test.ts",
  "tests/browser-custody.test.ts",
  "tests/a-torn-making-leaves-no-name.test.ts",
  "tests/a-new-face-grows-its-own-keys.test.ts",
  "tests/a-refused-page-hears-why.test.ts",
  "tests/browser-face-anchor.test.ts",
  "tests/browser-face-atom.test.ts",
  "tests/browser-face-custody.test.ts",
  "tests/browser-fleet-join.test.ts",
  "tests/browser-two-halves-one-home.test.ts",
  "tests/browser-face-return.test.ts",
  "tests/browser-fleet-root.test.ts",
  "tests/browser-handle-acts.test.ts",
  "tests/browser-joined-face-ports.test.ts",
  "tests/browser-persona-panel.test.ts",
  "tests/browser-persona-vault.test.ts",
  "tests/browser-promoted-store.test.ts",
  "tests/browser-seed-zero.test.ts",
  "tests/one-card-one-address.test.ts",
  "tests/one-walk-on-the-page.test.ts",
  "tests/a-failed-making-lets-its-key-go.test.ts",
  "tests/browser-walk.test.ts",
  "tests/browser-ward-answer.test.ts",
  "tests/browser-ward-face-owner.test.ts",
  "tests/browser-ward-key.test.ts",
  "tests/browser-ward-retype.test.ts",
  "tests/browser-ward-root.test.ts",
  "tests/genesis-startup-contract.test.ts",
  "tests/promote-browser-founding.test.ts",
  "tests/ward-cosign-gate-browser.test.ts",
  "tests/ward-worker.test.ts",
  "tests/wire-admit-system-plane.test.ts",
]);
export const BROWSER_DIM = Object.freeze({
  ruling: "operator, 2026-11-20: \"disable all browser tests for now, while we move quickly to settle the road\"",
  floor: "LAR_BROWSER=1 pnpm exec vitest run --project <name>, in packages/lararium-browser (chromium) and packages/lararium-web (web-browser and its launched walks)",
  floorObservations: Object.freeze({
    date: "2026-12-09",
    host: "crest-weaver bench; WebKit lacked host libraries; workspace dist freshness stamps absent",
    runs: Object.freeze([
      "vessel-host, Chromium and Firefox: protocol 6 passed; console 10 passed; faces 8 passed; follower 10 passed and 4 skipped; place-card 6 passed; reset-gate 14 passed; surface 24 passed",
      "second-boot.e2e.test.ts: Chromium, 1 passed (an earlier attempt failed to load the unbuilt node custody probe)",
      "daemon-island-reopen.e2e.test.ts: Chromium, 2 passed",
      "ceremony.e2e.test.ts: Chromium, 6 passed and 1 failed; K6 timed out waiting 90 seconds for the post-reset page load (line 602)",
      "glass-tabs.e2e.test.ts and mirror-boot-makes-no-request.e2e.test.ts: initial setup failed on missing CLI found.js; after building, both founding setups refused FoundingResumeRefused, leaving 1 and 2 cases skipped respectively",
    ]),
  }),
  lit: "BROWSER_LIT as a step of the cli-mesh cell; packages/lararium-web/tests/vessel-host-face-fence.test.ts and vessel-host-which-tab.test.ts, on Chromium, as a step of the web-tw5 cell; packages/lararium-web/tests/e2e/page-stands.e2e.test.ts, on Chromium, as a step of the web-tw5 cell, inside the pinned Playwright image: the built page opens; packages/lararium-web/tests/e2e/shared-keeper.e2e.test.ts and a-tab-keeps-its-name.e2e.test.ts, as a step of the same cell: a reloaded tab opens its face again unasked, and each tab keeps its own name",
  alsoDark: Object.freeze([
    "@lararium/tw5: the filter-cts-chromium and standalone-single-file e2e files",
    ".github/workflows/ci.yml: the Chromium pull, and every browser suite of the web-tw5 and cli-mesh cells that no lit list names",
  ]),
  relightCi: "add a vessel suite to BROWSER_LIT; give a relit web suite a step of its own in ci.yml that enters the image through tools/pw-container.sh, as `Open the built page` does",
});
export const TEST_CELLS = Object.freeze([
  { cell: "node-a", packages: [dealt("@lararium/node", "packages/lararium-node", 1, 2)] },
  { cell: "node-b", packages: [dealt("@lararium/node", "packages/lararium-node", 2, 2)] },
  { cell: "web-tw5", packages: [
    pkg("@lararium/web", "packages/lararium-web"),
    pkg("@lararium/tw5", "packages/lararium-tw5"),
  ] },
  { cell: "cli-mesh", packages: [
    pkg("@lares/cli", "packages/lares-cli"),
    pkg("@lares/harness", "tests"),
    pkg("@lararium/memetic-frame", "packages/lararium-memetic-frame"),
    pkg("@lararium/mempalace", "packages/lararium-mempalace"),
    pkg("@lararium/sensorium", "packages/lararium-sensorium"),
    pkg("@lararium/mesh", "packages/lararium-mesh"),
    pkg("@lararium/browser", "packages/lararium-browser"),
    pkg("@lararium/keyhive", "packages/lararium-keyhive"),
    pkg("tiddlywiki", "TiddlyWiki5", null, { vitest: false }),
  ] },
]);

const CLEAN = /^witness-all: every witness clean$/m;
/**
 * The witness cells. `host` names the job that runs a cell when it has no matrix vector of its own. The `rest` cell runs the
 * fleet without its apart witnesses (`APART` in witness-all.sh: contract-witness, which rides held-out.yml's by-hand run since
 * collapse K6); `self-tests` runs every tool test file. Each road keeps its own tree, as the package cells do.
 * The combined road hit the unchanged 40-minute limit after census began reading every listing page: P2 grew from 409s
 * (an early red) to 715s, the keep drill from 333s to 544s, and the workspace pair from 401s to 581s. Splitting the roads
 * preserves the census's whole-recipe comparison and every self-test. `must` keeps the fleet's held-out roll call in rest
 * and the nonempty, clean test summary in self-tests; the Witnesses gate owes both logs.
 */
export const WITNESS_CELLS = Object.freeze([
  { cell: "rest", runs: [["tools/witness-all.sh", "--except-apart"]], must: [CLEAN, /held out of this run/] },
  { cell: "self-tests", runs: ["self-tests"], must: [/^ℹ tests [1-9]\d*$/m, /^ℹ fail 0$/m] },
]);

export const cellIds = (cells) => cells.map((c) => c.cell);

/**
 * The table narrowed to a lane's selection (the scope job's `packages` output, tools/ci-ignored-paths.mjs `laneScope`): `all`,
 * blank or absent owes the whole table; a comma list keeps the selected packages and the cells holding one. A name the table
 * does not carry throws, so a selection never reads as fewer cells than it named.
 */
export function selectCells(select, cells = TEST_CELLS) {
  if (!select || select === "all") return cells;
  const names = select.split(",").map((s) => s.trim()).filter(Boolean);
  const known = new Set(cells.flatMap((c) => c.packages.map((p) => p.name)));
  for (const n of names) if (!known.has(n)) throw new Error(`ci-cells: the selection names no package of the table: ${n}`);
  return cells.map((c) => ({ ...c, packages: c.packages.filter((p) => names.includes(p.name)) })).filter((c) => c.packages.length > 0);
}

// ── the node deal: files to the two node cells by measured weight ────────────────────────────────

/** The serial `heavy` project runs on one worker where `main` runs on four: a heavy file's seconds weigh this much more in the deal. */
export const HEAVY_FACTOR = 4;
const NODE_DIR = "packages/lararium-node";
const REPO_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));

/**
 * The files of part `part` of `parts`, relative to the node package (`tests/x.test.ts`). Every `heavy` file goes to the last
 * part; the rest deal heaviest first, each to the lightest part so far, the last part starting loaded with its heavy files.
 * A file with no weight weighs the median. Pure and order-free: every runner computes the same deal from the same list.
 */
export function nodeUnitFiles({ files, heavy = [], weights = {}, part, parts = 2 }) {
  const known = Object.values(weights).filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  const median = known.length > 0 ? known[Math.floor(known.length / 2)] : 5;
  const isHeavy = new Set(heavy);
  const weigh = (f) => (weights[f] ?? median) * (isHeavy.has(f) ? HEAVY_FACTOR : 1);
  const loads = Array(parts).fill(0);
  const dealtTo = Array.from({ length: parts }, () => []);
  for (const f of files.filter((x) => isHeavy.has(x))) { dealtTo[parts - 1].push(f); loads[parts - 1] += weigh(f); }
  const rest = files.filter((x) => !isHeavy.has(x)).sort((a, b) => weigh(b) - weigh(a) || (a < b ? -1 : 1));
  for (const f of rest) {
    const at = loads.indexOf(Math.min(...loads));
    dealtTo[at].push(f);
    loads[at] += weigh(f);
  }
  return dealtTo[part - 1].sort();
}

/** The node package's tracked suites the vitest include selects (`tests/**\/*.test.ts` beside `tests/e2e`), relative to the package. */
export function trackedNodeFiles(root = REPO_ROOT) {
  const out = execFileSync("git", ["ls-files", `${NODE_DIR}/tests`], { cwd: root, encoding: "utf8" });
  return out.split("\n").map((s) => s.trim()).filter((f) => /\.test\.ts$/.test(f)).map((f) => f.slice(NODE_DIR.length + 1)).filter((f) => !f.startsWith("tests/e2e/")).sort();
}

/** The `heavy` roster of the package's vitest config, read off the config's own array (the one place it stands). */
export function readNodeHeavy(root = REPO_ROOT) {
  const text = readFileSync(join(root, NODE_DIR, "vitest.config.ts"), "utf8");
  const start = text.indexOf("export const heavy");
  const end = text.indexOf("export const mainExclude");
  if (start === -1 || end === -1 || end < start) throw new Error("ci-cells: vitest.config.ts no longer names `heavy` and `mainExclude` in that order");
  return [...text.slice(start, end).matchAll(/^\s*"(tests\/[^"]+\.test\.ts)",?/gm)].map((m) => m[1]).sort();
}

const nodeWeights = () => JSON.parse(readFileSync(new URL("./e2e-shard-weights.json", import.meta.url), "utf8"))["node-unit"] ?? {};

const slug = (dir) => dir.split("/").pop();
/** The JSON report one package of one cell writes, which is also that cell's per-file timing. */
export const testReportName = (cell, p) => `report-${cell}-${slug(p.dir)}.json`;

/** The result file beside it: one line per start and end, as each happens. */
export const testResultsName = (cell, p) => testReportName(cell, p).replace(/^report-/, "results-").replace(/\.json$/, ".jsonl");

/** Every report the matrix owes: `{ cell, file, pkg }`. */
export function expectedTestReports(cells = TEST_CELLS) {
  return cells.flatMap((c) => c.packages.filter((p) => p.vitest !== false).map((p) => ({ cell: c.cell, file: testReportName(c.cell, p), pkg: p.name })));
}

/**
 * The test gate's whole law. `reports` maps a report file name to `{ cell, report, parseError? }`; `results` maps a result
 * file name to its text, which names what a missing report left unfinished. `tracked` maps a dealt
 * package's dir to `{ files, heavy }` (relative to it): the files the dealt cells together must run, each once.
 */
export function evaluateTestCells({ reports, results = new Map(), cells = TEST_CELLS, tracked }) {
  const problems = [];
  const owed = expectedTestReports(cells);
  const owedFiles = new Map(owed.map((r) => [r.file, r]));
  let totalTests = 0;
  for (const want of owed) {
    const got = reports.get(want.file);
    if (!got || got.cell !== want.cell) { problems.push(`missing report: cell ${want.cell} (${want.pkg}) never reported ${want.file}${unfinishedWords(results.get(want.file.replace(/^report-/, "results-").replace(/\.json$/, ".jsonl")))}`); continue; }
    if (got.parseError || got.report == null) { problems.push(`unparseable report: cell ${want.cell} (${want.pkg}): ${got.parseError ?? "no report body"}`); continue; }
    const r = got.report;
    const failed = Number(r.numFailedTests ?? 0);
    const passed = Number(r.numPassedTests ?? 0);
    totalTests += Number(r.numTotalTests ?? 0);
    if (failed > 0 || r.success === false) problems.push(`red report: cell ${want.cell} (${want.pkg}) failed ${failed} test(s)`);
    else if (passed === 0) problems.push(`empty report: cell ${want.cell} (${want.pkg}) ran zero passing tests (total=${Number(r.numTotalTests ?? 0)})`);
  }
  for (const [file, got] of reports) {
    if (owedFiles.get(file)?.cell !== got.cell) problems.push(`unexpected report: cell ${got.cell} sent ${file}, which the table does not owe`);
  }
  problems.push(...dealtFileProblems({ reports, cells, tracked }));
  return { ok: problems.length === 0, problems, totalTests, reportCount: reports.size };
}

/** What a cut-short package's result file adds to its missing report. */
function unfinishedWords(text) {
  if (!text) return "";
  const r = readResults(text);
  const list = (names) => names.map((n) => `\n    ${n}`).join("");
  return `; its result file holds ${r.passed} passed, ${r.failed.length} failed, ${r.unfinished.length} unfinished and ${r.waits} file(s) never begun`
    + (r.unfinished.length ? `\n  still running at the end:${list(r.unfinished)}` : "") + (r.failed.length ? `\n  failed before it:${list(r.failed)}` : "");
}

/** The dealt packages' file law: each tracked file ran in exactly one cell, every heavy file in the last part, no file ran that nobody tracks. */
function dealtFileProblems({ reports, cells, tracked }) {
  const problems = [];
  const vectors = cells.flatMap((c) => c.packages.filter((p) => p.deal).map((p) => ({ cell: c.cell, ...p })));
  for (const dir of new Set(vectors.map((r) => r.dir))) {
    const mine = vectors.filter((r) => r.dir === dir);
    const want = tracked?.[dir];
    if (!want || !Array.isArray(want.files) || want.files.length === 0) { problems.push(`unread file set: ${dir} is dealt across cells and the gate was handed no tracked list for it`); continue; }
    const last = Math.max(...mine.map((r) => r.part));
    const ranBy = new Map();
    for (const r of mine) {
      const got = reports.get(testReportName(r.cell, r));
      if (!got?.report?.testResults) continue; // a missing or unparseable report already read red above
      for (const t of got.report.testResults) {
        const at = String(t.name).replaceAll("\\", "/").lastIndexOf(`${dir}/`);
        const rel = at === -1 ? String(t.name) : String(t.name).replaceAll("\\", "/").slice(at + dir.length + 1);
        ranBy.set(rel, [...(ranBy.get(rel) ?? []), r]);
      }
    }
    const tracks = new Set(want.files);
    const heavy = new Set(want.heavy ?? []);
    for (const f of want.files) {
      const by = ranBy.get(f) ?? [];
      if (by.length === 0) problems.push(`file run by no cell: ${dir}/${f} is tracked and ran in no cell`);
      else if (by.length > 1) problems.push(`file run twice: ${dir}/${f} ran in more than one cell (${by.map((r) => r.cell).join(", ")})`);
      else if (heavy.has(f) && by[0].part !== last) problems.push(`heavy file outside the last part: ${dir}/${f} is heavy and ran in ${by[0].cell}, not in the last part`);
    }
    for (const f of ranBy.keys()) if (!tracks.has(f)) problems.push(`untracked file ran: ${dir}/${f} ran and the tracked list does not name it`);
  }
  return problems;
}

/** The witness gate's whole law. `logs` maps a cell to its log text. */
export function evaluateWitnessCells({ logs, cells = WITNESS_CELLS }) {
  const problems = [];
  for (const c of cells) {
    const text = logs.get(c.cell);
    if (typeof text !== "string") { problems.push(`missing log: cell ${c.cell} never uploaded its log`); continue; }
    const lacks = c.must.filter((rx) => !rx.test(text));
    if (text.trim() === "" || lacks.length > 0) problems.push(`red log: cell ${c.cell} lacks ${lacks.map(String).join(" and ") || "any output"}`);
  }
  const known = new Set(cellIds(cells));
  for (const cell of logs.keys()) if (!known.has(cell)) problems.push(`unexpected log: cell ${cell} is no cell of the table`);
  return { ok: problems.length === 0, problems };
}

// ── disk readers for the gates ───────────────────────────────────────────────────────────────────

function dirsOf(artifactsDir, prefix) {
  return existsSync(artifactsDir) ? readdirSync(artifactsDir).filter((d) => d.startsWith(prefix)).sort() : [];
}

/**
 * actions/download-artifact lays an artifact under `<path>/<artifact name>/` when the pattern matches several, and straight
 * into `<path>` when it matches ONE (a targeted lane selects one cell). Both layouts read alike: a report file loose in the
 * directory names its cell by its own `report-<cell>-` prefix, a cell the table does not carry reading as no cell.
 */
export function readTestReports(artifactsDir) {
  const reports = new Map();
  const take = (cell, dir, file) => {
    try { reports.set(file, { cell, report: JSON.parse(readFileSync(join(dir, file), "utf8")) }); }
    catch (err) { reports.set(file, { cell, report: null, parseError: String(err?.message ?? err) }); }
  };
  const isReport = (f) => /^report-.*\.json$/.test(f);
  for (const dir of dirsOf(artifactsDir, "test-cell-")) {
    for (const file of readdirSync(join(artifactsDir, dir)).filter(isReport)) take(dir.slice("test-cell-".length), join(artifactsDir, dir), file);
  }
  if (existsSync(artifactsDir)) {
    const ids = cellIds(TEST_CELLS).sort((a, b) => b.length - a.length);
    for (const file of readdirSync(artifactsDir).filter(isReport)) {
      take(ids.find((id) => file.startsWith(`report-${id}-`)) ?? "?", artifactsDir, file);
    }
  }
  return reports;
}

/** The result files, by name, in either artifact layout. */
export function readTestResults(artifactsDir) {
  const results = new Map();
  for (const dir of [artifactsDir, ...dirsOf(artifactsDir, "test-cell-").map((d) => join(artifactsDir, d))]) {
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir).filter((f) => /^results-.*\.jsonl$/.test(f))) results.set(file, readFileSync(join(dir, file), "utf8"));
  }
  return results;
}

export function readWitnessLogs(artifactsDir) {
  const logs = new Map();
  for (const dir of dirsOf(artifactsDir, "witness-cell-")) {
    const cell = dir.slice("witness-cell-".length);
    const file = join(artifactsDir, dir, `${cell}.log`);
    if (existsSync(file)) logs.set(cell, readFileSync(file, "utf8"));
  }
  // One matched artifact lands loose in the directory (see readTestReports).
  if (existsSync(artifactsDir)) {
    for (const cell of cellIds(WITNESS_CELLS)) {
      const file = join(artifactsDir, `${cell}.log`);
      if (!logs.has(cell) && existsSync(file)) logs.set(cell, readFileSync(file, "utf8"));
    }
  }
  return logs;
}

// ── running a cell ───────────────────────────────────────────────────────────────────────────────

/** Run one command to its end, inheriting output (and copying it to `logFile` when given); resolves its exit code. */
function runCommand(cmd, args, logFile, env) {
  return new Promise((done) => {
    const log = logFile ? createWriteStream(logFile, { flags: "a" }) : null;
    const child = spawn(cmd, args, { stdio: log ? ["ignore", "pipe", "pipe"] : "inherit", ...(env ? { env: { ...process.env, ...env } } : {}) });
    if (log) for (const [from, to] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) from.on("data", (b) => { to.write(b); log.write(b); });
    child.on("error", (e) => { console.error(`ci-cells: ${cmd} did not start: ${e.message}`); done(127); });
    child.on("close", (code) => { log?.end(); done(code ?? 1); });
  });
}

/** Resolves once the run writing `file` holds no file still waiting for a worker: every one left already runs. */
function allTaken(file) {
  let w, at = 0, rest = "", owed = 0, begun = 0;
  const taken = new Promise((done) => {
    const read = () => {
      if (!existsSync(file)) return;
      const all = readFileSync(file);
      const lines = (rest + all.subarray(at).toString("utf8")).split("\n");
      at = all.length;
      rest = lines.pop();
      for (const line of lines) { const l = JSON.parse(line); if (l.at === "run") owed += l.files.length; else if (l.at === "file-start") begun++; }
      if (owed > 0 && begun >= owed) done();
    };
    w = watch(resolve(file, ".."), read);
    read();
  });
  return { taken, close: () => w.close() };
}

/**
 * Run each step in turn, and let the next begin once a step ended or has no file left waiting, so a test that never ends
 * hides no package behind it. Every step runs to its own end: nothing here ends one. Resolves the exit codes in order.
 */
export async function inTurn(steps) {
  const ends = [];
  for (const [i, { run, results }] of steps.entries()) {
    const end = run();
    ends.push(end);
    if (i === steps.length - 1) break;
    if (!results) { await end; continue; }
    const wait = allTaken(results);
    await Promise.race([end, wait.taken]);
    wait.close();
  }
  return Promise.all(ends);
}

/** A cell never short-circuits: every package runs, and the worst exit wins. */
async function runTestCell(id, out, select) {
  if (!TEST_CELLS.some((c) => c.cell === id)) throw new Error(`no test cell ${id}; the table names ${cellIds(TEST_CELLS).join(", ")}`);
  mkdirSync(out, { recursive: true });
  const cell = selectCells(select).find((c) => c.cell === id);
  if (!cell) { console.log(`── ${id}: the lane's selection names none of this cell's packages ──`); return 0; }
  const failures = [];
  const steps = cell.packages.map((p) => {
    const args = ["--filter", p.name, "test"];
    if (p.deal) {
      const files = nodeUnitFiles({ files: trackedNodeFiles(), heavy: readNodeHeavy(), weights: nodeWeights(), part: p.part, parts: p.parts });
      if (files.length === 0) throw new Error(`ci-cells: the deal gave ${id} no file`);
      args.push(...files);
    }
    if (p.vitest !== false) {
      if (p.shard) args.push(`--shard=${p.shard}`);
      args.push("--reporter=default", "--reporter=json", `--outputFile.json=${resolve(out, testReportName(id, p))}`);
    }
    const results = p.vitest === false ? undefined : resolve(out, testResultsName(id, p));
    return { results, run: async () => {
      console.log(`── ${id}: ${p.name}${p.shard ? ` ${p.shard}` : ""}${p.deal ? ` part ${p.part}/${p.parts}` : ""} ──`);
      const code = await runCommand("pnpm", args, undefined, results && { LAR_TEST_RESULTS: results });
      if (results) failures.push(...failuresOfReport(resolve(out, testReportName(id, p))));
      return code;
    } };
  });
  const worst = Math.max(0, ...await inTurn(steps));
  // The cell names its failing tests as annotations, ten at most; the exit code above stays the gate's.
  try { annotateFailures(failures); } catch (e) { console.error(`ci-cells: the failing-test annotations did not print: ${e.message}`); }
  return worst;
}

/** The failing tests a package's JSON report names; a report that never landed or never parsed names none (the gate refuses it by name). */
export function failuresOfReport(file, root = REPO_ROOT) {
  try { return failingTests(JSON.parse(readFileSync(file, "utf8")), root); } catch { return []; }
}

async function runWitnessCell(id, out) {
  const cell = WITNESS_CELLS.find((c) => c.cell === id);
  if (!cell) throw new Error(`no witness cell ${id}; the table names ${cellIds(WITNESS_CELLS).join(", ")}`);
  mkdirSync(out, { recursive: true });
  const logFile = join(out, `${id}.log`);
  // Every run of the cell happens whatever the one before answered; the worst exit wins.
  let worst = 0;
  for (const run of cell.runs) {
    if (run === "self-tests") {
      const files = readdirSync("tools").filter((f) => f.endsWith(".test.mjs")).sort().map((f) => join("tools", f));
      worst = Math.max(worst, await runCommand("node", ["--test", ...files], logFile));
    } else worst = Math.max(worst, await runCommand(run[0], run.slice(1), logFile));
  }
  return worst;
}

const flag = (args, name) => { const i = args.indexOf(name); return i === -1 ? undefined : args[i + 1]; };

async function main() {
  const [sub, ...rest] = process.argv.slice(2);
  if (sub === "run-test") { process.exitCode = await runTestCell(rest[0], flag(rest, "--out") ?? "test-cell-out", flag(rest, "--select")); return; }
  if (sub === "run-witness") { process.exitCode = await runWitnessCell(rest[0], flag(rest, "--out") ?? "witness-cell-out"); return; }
  if (sub === "verify-tests" || sub === "verify-witnesses") {
    const dir = resolve(flag(rest, "--artifacts-dir") ?? "artifacts");
    const tests = sub === "verify-tests";
    const cells = tests ? selectCells(flag(rest, "--select")) : WITNESS_CELLS;
    const verdict = tests ? evaluateTestCells({ reports: readTestReports(dir), results: readTestResults(dir), cells, tracked: { [NODE_DIR]: { files: trackedNodeFiles(), heavy: readNodeHeavy() } } }) : evaluateWitnessCells({ logs: readWitnessLogs(dir) });
    console.log(`${tests ? "TEST-CELLS" : "WITNESS-CELLS"}: ok=${verdict.ok} cells=${cellIds(cells).length}${tests ? ` totalTests=${verdict.totalTests}` : ""}`);
    for (const p of verdict.problems) console.error(`${tests ? "TEST-CELLS" : "WITNESS-CELLS"} problem: ${p}`);
    process.exitCode = verdict.ok ? 0 : 1;
    return;
  }
  console.error("usage: ci-cells.mjs run-test|run-witness <cell> [--out <dir>] | verify-tests|verify-witnesses --artifacts-dir <dir>");
  process.exitCode = 1;
}

if (process.argv[1] && basename(process.argv[1]) === "ci-cells.mjs") await main();
