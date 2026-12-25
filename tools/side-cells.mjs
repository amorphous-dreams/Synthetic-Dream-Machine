#!/usr/bin/env node
/**
 * side-cells — ONE HEAD'S NAMED TEST FILES, RUN ALONE (lar:///ha.ka.ba/course/side-ci-runs-what-a-head-names). `side.yml` calls it three ways:
 *
 *   side-cells.mjs matrix <plan.json>          the matrix, one cell per head the plan names, for $GITHUB_OUTPUT
 *   side-cells.mjs head <plan.json> <cell>     the sha that cell checks out, for $GITHUB_OUTPUT
 *   side-cells.mjs run <plan.json> <cell>      runs that head's files in the working tree; exits 1 on any red
 *
 * THE PLAN rests as `side-plan.json` at the root of the one commit `side/talos` names: `{ heads: [{ branch, sha, files }] }`. Its words
 * began on a stream, so every word passes a shape here before it reaches GitHub's output or a process, a file runs only where
 * the head's own tree tracks it under that exact name, and it rides as one argument of a process, never inside a shell line.
 *
 * A NAMED FILE THAT DID NOT RUN READS RED. Vitest takes a file as a filter and a config may select none of it, so the report
 * answers for each file by name: absent, or every test skipped, it fails there. Each failure prints as an annotation, the one
 * thing Talos reads without a token. The tool and the plan come from trunk's own commit, so an older head runs under today's.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { annotateFailures, failingTests, repoPath } from "./ci-annotations.mjs";

const BRANCH = /^bench\/[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9.-]*$/;
const SHA = /^[0-9a-f]{40}$/;
const FILE = /^[A-Za-z0-9_@][A-Za-z0-9_@.-]*(?:\/[A-Za-z0-9_@][A-Za-z0-9_@.-]*)+$/;

/** The plan's heads, each word in its shape; a word outside it throws, naming where it stands and never printing it. Pure. */
export function headsOf(text) {
  const heads = JSON.parse(text)?.heads;
  if (!Array.isArray(heads) || heads.length === 0) throw new Error("side-plan-empty: the plan names no head");
  return heads.map(({ branch, sha, files } = {}, i) => {
    if (!BRANCH.test(branch ?? "")) throw new Error(`side-plan-malformed: head ${i} names no bench branch`);
    if (!SHA.test(sha ?? "")) throw new Error(`side-plan-malformed: head ${i} names no full sha`);
    if (!Array.isArray(files) || files.length === 0 || files.some((f) => typeof f !== "string" || !FILE.test(f))) throw new Error(`side-plan-malformed: head ${i} names no file list in its shape`);
    return { branch, sha, files: [...new Set(files)] };
  });
}

/** The cells `side.yml` fans out to. Pure. */
export const matrixOf = (heads) => ({ include: heads.map((h, cell) => ({ cell, name: `${h.branch.slice("bench/".length)}@${h.sha.slice(0, 10)}` })) });

/** How one test file runs, or null where no suite of the house takes it: `{ dir, config, scratch }`, or `{ node: true }`. Pure. */
export function suiteOf(file) {
  if (/^tools\/[^/]+\.test\.mjs$/.test(file)) return { node: true };
  if (!/\.test\.[cm]?[jt]sx?$/.test(file)) return null;
  // The staged vessels take a house and a home of their own, as e2e-shards.yml hands them.
  if (/^tests\/e2e\//.test(file)) return { dir: "tests", config: "vitest.config.ts", scratch: ["LAR_ROOT", "HOME"] };
  if (/^tests\/harness\//.test(file)) return { dir: "tests", config: "vitest.harness.config.ts" };
  if (/^packages\/lararium-node\/tests\/e2e\//.test(file)) return { dir: "packages/lararium-node", config: "vitest.e2e.config.ts", scratch: ["LAR_ROOT"] };
  const dir = /^packages\/[^/]+(?=\/)/.exec(file)?.[0];
  return dir && dir !== "packages/tree-sitter-memetic-wikitext" ? { dir, config: "vitest.config.ts" } : null;
}

/** What a vitest report says of the files asked: its failing tests, and each file that ran nothing. Pure. */
export function readReport(report, files, root) {
  const ran = new Map((report?.testResults ?? []).map((r) => [repoPath(r.name, root), r]));
  const silent = files.flatMap((file) => {
    if (!ran.has(file)) return [{ file, name: "ran nowhere: no suite selects this file here" }];
    const tests = ran.get(file).assertionResults ?? [];
    return ran.get(file).status !== "failed" && !tests.some((t) => t.status === "passed" || t.status === "failed") ? [{ file, name: "ran no test: each one stood skipped" }] : [];
  });
  return [...failingTests(report, root), ...silent];
}

/** Run `files` in the tree at `root`; answers every failure as `{ file, name }`. A red one stops nothing. */
export function runFiles(files, root, { spawn = spawnSync, tracked = trackedIn(root) } = {}) {
  const failures = [], suites = new Map();
  for (const file of files) {
    const suite = suiteOf(file);
    if (!tracked.has(file)) failures.push({ file, name: "stands untracked: this head's tree holds no file of that name" });
    else if (suite === null) failures.push({ file, name: "ran nowhere: no suite of the house takes this file" });
    else if (suite.node) {
      if (spawn(process.execPath, ["--test", file], { cwd: root, stdio: "inherit" }).status !== 0) failures.push({ file, name: "node --test read it red" });
    } else {
      const key = `${suite.dir} ${suite.config}`;
      suites.set(key, { ...suite, files: [...(suites.get(key)?.files ?? []), file] });
    }
  }
  for (const { dir, config, scratch = [], files: own } of suites.values()) {
    const out = join(mkdtempSync(join(tmpdir(), "side-cell-")), "report.json");
    const env = { ...process.env, ...Object.fromEntries(scratch.map((name) => [name, mkdtempSync(join(tmpdir(), "side-house-"))])) };
    const ran = spawn("pnpm", ["exec", "vitest", "run", "--config", config, ...own.map((f) => join(root, f)), "--reporter=default", "--reporter=json", `--outputFile.json=${out}`], { cwd: join(root, dir), env, stdio: "inherit" });
    let report = null;
    try { report = JSON.parse(readFileSync(out, "utf8")); } catch { /* an absent report leaves each file unrun, by name */ }
    const said = readReport(report, own, root);
    // An exit the report explains nowhere (an unhandled error, a guard) still reads red.
    failures.push(...(said.length === 0 && ran.status !== 0 ? [{ file: own[0], name: `the suite exited ${ran.status ?? "on a signal"} and no test says why` }] : said));
  }
  return failures;
}

const trackedIn = (root) => new Set(execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 }).split("\0"));

function main([verb, plan, cell]) {
  const heads = headsOf(readFileSync(plan, "utf8"));
  if (verb === "matrix") { console.log(`matrix=${JSON.stringify(matrixOf(heads))}`); return 0; }
  const head = /^\d+$/.test(cell ?? "") ? heads[Number(cell)] : undefined;
  if (!head) throw new Error("side-cell-absent: the plan holds no such cell");
  if (verb === "head") { console.log(`sha=${head.sha}`); return 0; }
  if (verb !== "run") throw new Error("usage: side-cells.mjs matrix|head|run <plan.json> [cell]");
  const root = realpathSync(process.cwd());
  const failures = runFiles(head.files, root);
  for (const { file, name } of failures) console.log(`side-cells: RED ${file} > ${name}`);
  annotateFailures(failures);
  console.log(`side-cells: ${head.files.length} file(s) asked, ${new Set(failures.map((f) => f.file)).size} red`);
  return failures.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
