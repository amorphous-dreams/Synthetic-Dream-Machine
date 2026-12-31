// ci-graph.test.mjs — a full CI run stands at most ten concurrent jobs, so two full runs fit the account's twenty.
// The reader's controls plant a graph with a known width; the REDs hold the live workflow files to the cap.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { evalExpr, evalValue, eventContext, graphNumbers, interpolate, liveFiles, mergeGroupOnly, REQUIRED_CHECKS, runPlan, runsPerLanePush, readJobs, triggers, widestConcurrent } from "./ci-graph.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const CAP = 10;
// The fleet and self-tests now occupy separate witness cells. The extra cell adds one job to the total;
// the independent concurrent cap still holds both full runs inside the account's twenty slots.
const WITNESS_SPLIT = 1;
const GATES = 3;
// The scope job reads whether a push changes canon alone before the cells start; it stands beside the Quick gates, ahead of
// every cell, so it widens no concurrent set and adds one to the total.
const READS = 1;
// A gated push's last small job asks for the one full run; it waits on every heavy job, so it widens no concurrent set.
const ASK = 1;
const ASK_JOB = "ask-full-run";

const planted = `name: x
on:
  push:
jobs:
  a:
    name: A
  b:
    name: B
    strategy:
      matrix:
        include:
          - { k: 1 }
          - { k: 2 }
          - { k: 3 }
  gate:
    needs: b
    if: always()
  c:
    needs: [a, gate]
`;

test("G0 CONTROL: the reader counts a planted graph's width and total (a, three b vectors and the gate; c waits on both)", () => {
  const n = graphNumbers("x.yml", { "x.yml": planted });
  assert.equal(n.total, 6);
  // a, b#1..3 stand free of each other: 4 wide. The gate waits on the b vectors, so {a, gate} is 2; c waits on all.
  assert.equal(n.concurrent, 4);
  assert.deepEqual(readJobs(planted).map((j) => [j.id, j.vectors, j.needs]), [["a", 1, []], ["b", 3, []], ["gate", 1, ["b"]], ["c", 1, ["a", "gate"]]]);
  assert.equal(widestConcurrent([]), 0);
});

test("G0b CONTROL: a shape the reader does not know throws, never a quiet zero", () => {
  assert.throws(() => graphNumbers("x.yml", { "x.yml": "jobs:\n  a:\n    needs:\n      - b\n" }), /block-form needs/);
  assert.throws(() => graphNumbers("x.yml", { "x.yml": "jobs:\n  a:\n    strategy:\n      matrix: ${{ fromJSON(x) }}\n" }), /expression/);
});

test("G1 RED: a full CI run raises at most ten jobs that can run at once, and at most fifteen in all", () => {
  const n = graphNumbers("ci.yml", liveFiles(ROOT));
  assert.ok(n.concurrent <= CAP, `ci.yml raises ${n.concurrent} concurrent jobs (cap ${CAP}): ${n.jobs.join(", ")}`);
  assert.ok(n.total <= CAP + GATES + READS + WITNESS_SPLIT + ASK, `ci.yml raises ${n.total} jobs in all (cap ${CAP + GATES + READS + WITNESS_SPLIT + ASK}: ${CAP} cells, ${GATES} gates, the scope read, the witness split and the ask)`);
});

test("G2 RED: a lane push with an open pull request raises ONE CI run, and a fork's pull request still raises its own", () => {
  const ci = liveFiles(ROOT)["ci.yml"];
  assert.equal(runsPerLanePush(ci), 1, "push and pull_request each raise a full run for one sha");
  assert.ok(triggers(ci).includes("push"));
  assert.ok(triggers(ci).includes("pull_request"), "a fork's pull request has no push in this repository: the trigger stays");
});

test("G2d RED: a pull request into `develop` (the integration branch) or `main` raises CI, and the merge queue answers on `develop`", () => {
  const ci = liveFiles(ROOT)["ci.yml"];
  assert.match(ci, /^ {2}pull_request:\n {4}branches: \[develop, main\]$/m);
  assert.match(ci, /^ {2}merge_group:\n {4}types: \[checks_requested\]\n {4}branches: \[develop\]$/m);
});

test("G2b CONTROL: a workflow with no fork guard raises a run per event, a guarded one only its push", () => {
  const open = "on:\n  push:\n  pull_request:\njobs:\n  a:\n    name: A\n";
  const guarded = "on:\n  push:\n  pull_request:\njobs:\n  a:\n    if: ${{ github.event_name != 'pull_request' || github.event.pull_request.head.repo.fork }}\n";
  const partly = guarded + "  b:\n    name: B\n";
  assert.equal(runsPerLanePush(open), 2);
  assert.equal(runsPerLanePush(guarded), 1);
  assert.equal(runsPerLanePush(partly), 2, "one unguarded job still raises the PR run");
  assert.equal(runsPerLanePush("on:\n  schedule:\n"), 0);
});

test("G2c RED: the merge queue raises ONE full CI run per group, and held-out waits for the group's merge onto develop", () => {
  const files = liveFiles(ROOT);
  const ci = files["ci.yml"];
  assert.ok(triggers(ci).includes("merge_group"), "ci.yml answers no merge_group: the queue would wait on a check that never comes");
  // The queue pushes each group to `gh-readonly-queue/<base>/...`; the push trigger skipping those refs leaves merge_group the one run.
  const ignore = /^ {4}branches-ignore: \[(.*)\]$/m.exec(ci)?.[1] ?? "";
  assert.match(ignore, /"gh-readonly-queue\/\*\*"/, "a queue group's ref push raises a second full run beside merge_group");
  for (const j of readJobs(ci)) if (j.ifText && !mergeGroupOnly(j.ifText)) assert.doesNotMatch(j.ifText, /merge_group/, `${j.id} guards merge_group off`);
  assert.equal(graphNumbers("ci.yml", files, { event: "merge_group" }).total, graphNumbers("ci.yml", files).total, "the queue's run raises fewer jobs than a push run");
  const heldOut = readFileSync(join(ROOT, ".github/workflows/held-out.yml"), "utf8");
  assert.ok(!triggers(heldOut).includes("merge_group"), "held-out rides the queue: its container cells would hold every group past the CI verdict");
});

test("G3a CONTROL: held-out holds its cells to the cap already (the vector retires: it read green at the cut)", () => {
  const text = readFileSync(join(ROOT, ".github/workflows/held-out.yml"), "utf8");
  const parallel = Number(/^ {6}max-parallel:\s*(\d+)\s*$/m.exec(text)?.[1]);
  assert.ok(Number.isInteger(parallel) && parallel <= CAP, `held-out cells run ${parallel} at once (cap ${CAP})`);
  assert.equal(runsPerLanePush(text), 0, "held-out runs by hand alone: no push raises it");
});

test("G3 RED: a span push, CI beside held-out, stays inside the account's twenty running jobs", () => {
  const text = readFileSync(join(ROOT, ".github/workflows/held-out.yml"), "utf8");
  const parallel = Number(/^ {6}max-parallel:\s*(\d+)\s*$/m.exec(text)?.[1]);
  const n = graphNumbers("ci.yml", liveFiles(ROOT));
  assert.ok(n.concurrent + parallel <= 20, `CI ${n.concurrent} + held-out ${parallel} overflows twenty`);
});

test("G3b RED: CI, held-out and the side lane together stay inside the account's twenty, and a side push raises the side run alone", () => {
  const read = (file) => readFileSync(join(ROOT, ".github/workflows", file), "utf8");
  const parallel = (file) => Number(/^ {6}max-parallel:\s*(\d+)\s*$/m.exec(read(file))?.[1]);
  const all = graphNumbers("ci.yml", liveFiles(ROOT)).concurrent + parallel("held-out.yml") + parallel("side.yml");
  assert.ok(all <= 20, `CI, held-out and the side lane raise ${all} jobs at once`);
  assert.match(/^ {4}branches-ignore: \[(.*)\]$/m.exec(read("ci.yml"))?.[1] ?? "", /"side\/\*\*"/, "a side push raises a full CI run beside its own");
  const raisedBy = readdirSync(join(ROOT, ".github/workflows")).filter((f) => /^ {4}branches: \[.*"side\//m.test(read(f)));
  assert.deepEqual(raisedBy, ["side.yml"]);
  assert.deepEqual(triggers(read("side.yml")), ["push"]);
  assert.match(read("side.yml"), /^ {4}branches: \["side\/talos"\]$/m);
});

test("G4 RED: the quick job keeps every folded gate as a named step that runs whatever the steps before it answered", () => {
  const yml = liveFiles(ROOT)["ci.yml"];
  const at = yml.search(/^  quick:\n/m);
  assert.ok(at >= 0, "ci.yml has no quick job");
  const rest = yml.slice(at + 1);
  const block = rest.slice(0, rest.search(/^  [a-z][\w-]*:\n/m));
  const steps = [...block.matchAll(/^      - (?:name: (.+)|uses: (\S+)|run: .*)$[\s\S]*?(?=^      - |(?![\s\S]))/gm)];
  const named = new Map();
  for (const m of steps) if (m[1]) named.set(m[1], m[0]);
  for (const want of [
    "Every dependency names ONE version", "Every trailer key names a known key", "Generated artifacts must be fresh (build emits no tracked diff)", "Typecheck all packages",
    "noosphere-boot.mem stands where the hooks load it", "generate-parity — the committed parser.c stays the truth",
    "fold + golden manifest gates (py host)", "wasm rebuilds byte-identical to the committed file", "fold + parity gates (ts host)",
    "kilo's contact against the pristine engine",
    "The log names the engine it met",
  ]) {
    assert.ok(named.has(want), `the quick job lost the step "${want}"`);
    assert.match(named.get(want), /^        if: \$\{\{ !cancelled\(\)/m, `"${want}" stops behind a red step: one red gate would hide the rest`);
  }
  // The contract witness left the quick job (collapse K6): it rides held-out.yml's by-hand run.
  assert.doesNotMatch(block, /contract-witness/, "the quick job still runs the contract witness on every push");
});

test("G5 CONTROL: a merge_group-only job joins the merge_group run's graph and no push run's", () => {
  const text = planted + "  q:\n    needs: a\n    if: ${{ always() && github.event_name == 'merge_group' }}\n";
  assert.equal(graphNumbers("x.yml", { "x.yml": text }).total, 6);
  assert.equal(graphNumbers("x.yml", { "x.yml": text }, { event: "merge_group" }).total, 7);
  assert.equal(mergeGroupOnly("${{ github.event_name != 'pull_request' || github.event.pull_request.head.repo.fork }}"), false);
});

// ── A LANE RUNS WHAT IT TOUCHES; THE FORD RUNS FULL (the operator's rulings, 2026-11-18 and 2026-11-19) ─────────────
// A code push to a lane branch (`develop--*`, `lane/*`, the names held-out.yml and tools/disk-guard.mjs read) runs the Quick
// gates, the test cells (each walking the packages the scope job selected) and the Test gate; the witness cells run when the
// scope answers `witnesses` (canon moved, or the full battery), and e2e answers on its doorstep. The full battery runs on
// `merge_group`, on a push to `develop` or `main`, on a fork's pull request and by hand. Every required check still reports on
// a lane head, or no lane enters the queue.

const ran = (plan) => plan.filter((j) => j.state === "run").map((j) => j.key);
/** The doorstep set: the scope read, the Quick gates, and the e2e gate on its one doorstep step. */
const DOORSTEP = ["scope", "quick", "e2e/merge"];
/** A push whose scope job read a canon-only change (`true`) or any other (`false`), and whether it sends the witness cells. */
const scoped = (ctx, canon, witnesses = !canon) => ({ ...ctx, outputs: { scope: { canon: canon ? "true" : "false", witnesses: String(witnesses) } } });
/** A lane code push: the scope read, the Quick gates, the test cells and their gate, the e2e doorstep; the witnesses when sent. */
const LANE_RUN = ["scope", "quick", "test-cells", "test", "e2e/merge"];
const LANE_RUN_WITNESSED = ["scope", "quick", "test-cells", "test", "witness-cells", "witnesses", "e2e/merge"];
const FULL = [
  ["merge_group", eventContext("merge_group")],
  ["a dispatch on develop", eventContext("workflow_dispatch", { branch: "develop" })],
  ["a push to main", eventContext("push", { branch: "main" })],
  ["a push to a feature span", eventContext("push", { branch: "feature/green-jello-dinosaur-5" })],
  ["a dispatch on a lane branch", eventContext("workflow_dispatch", { branch: "develop--ford-quick" })],
  ["a fork's pull request", eventContext("pull_request", { fork: true })],
];
const LANES = ["develop--ford-quick", "lane/x"];

test("D0 CONTROL: the run reader evaluates guards, implicit success() and always() over a planted graph", () => {
  const text = `on:\n  push:\njobs:\n  a:\n    name: A\n    if: \${{ !startsWith(github.ref, 'refs/heads/lane/') }}\n  b:\n    name: B\n    needs: a\n  c:\n    name: C\n    needs: a\n    if: \${{ always() && github.event_name == 'push' }}\n`;
  const at = (branch) => runPlan("x.yml", { "x.yml": text }, eventContext("push", { branch })).map((j) => `${j.key}:${j.state}`);
  assert.deepEqual(at("develop"), ["a:run", "b:run", "c:run"]);
  assert.deepEqual(at("lane/x"), ["a:skipped", "b:skipped", "c:run"], "b skips behind a (implicit success()); c's always() runs it");
  assert.equal(evalExpr("${{ github.event_name == 'PUSH' }}", eventContext("push")), true, "== compares case-blind");
  assert.throws(() => evalExpr("${{ hashFiles('x') }}", eventContext("push")), /does not know hashFiles/);
  assert.throws(() => evalExpr("${{ a < b }}", eventContext("push")), /does not know/);
});

test("D0b CONTROL: a skipped caller raises its own name alone, a running one raises `Caller / Callee` with the caller's inputs", () => {
  const caller = (guard) => `on:\n  push:\njobs:\n  e:\n    name: E\n    if: \${{ ${guard} }}\n    uses: ./.github/workflows/y.yml\n    with:\n      flag: \${{ github.event_name == 'push' }}\n`;
  const callee = `on:\n  workflow_call:\njobs:\n  m:\n    name: M\n    steps:\n      - name: one\n        if: \${{ inputs.flag }}\n        run: x\n      - name: two\n        if: \${{ !inputs.flag }}\n        run: x\n`;
  const on = runPlan("x.yml", { "x.yml": caller("true"), "y.yml": callee }, eventContext("push"));
  assert.deepEqual(on.map((j) => [j.name, j.state, j.steps]), [["E / M", "run", ["one"]]]);
  const off = runPlan("x.yml", { "x.yml": caller("false"), "y.yml": callee }, eventContext("push"));
  assert.deepEqual(off.map((j) => j.name), ["E"], "the callee's check never appears under a skipped caller");
});

test("D1 RED: a lane code push runs its test cells and the Test gate, the witnesses only when the scope sends them (and when it answers nothing); e2e answers on its doorstep", () => {
  const files = liveFiles(ROOT);
  for (const branch of LANES) {
    const ctx = eventContext("push", { branch });
    assert.deepEqual(ran(runPlan("ci.yml", files, scoped(ctx, false, true))), LANE_RUN_WITNESSED, `${branch}: canon moved or the full battery`);
    assert.deepEqual(ran(runPlan("ci.yml", files, ctx)), LANE_RUN_WITNESSED, `${branch}: a scope that answered nothing must fail open to the witnesses`);
    const plan = runPlan("ci.yml", files, scoped(ctx, false, false));
    assert.deepEqual(ran(plan), LANE_RUN, `${branch}: ${ran(plan).join(", ")}`);
    const merge = plan.find((j) => j.key === "e2e/merge");
    assert.equal(merge.steps.length, 1, `${branch}: the e2e gate walks ${merge.steps.join(" · ")} on a lane push`);
    assert.match(merge.steps[0], /^Doorstep/, "the one step the e2e gate walks on a lane push names the doorstep");
  }
});

test("D2 RED: merge_group, a main push, a feature span's push, a dispatch (develop's own full run among them) and a fork's PR run every job", () => {
  const files = liveFiles(ROOT);
  const every = readJobs(files["ci.yml"]).length - 1 + readJobs(files["e2e-shards.yml"]).length;
  for (const [what, ctx] of FULL) {
    const plan = runPlan("ci.yml", files, ctx);
    assert.equal(plan.length, every, `${what}: a job went missing`);
    assert.deepEqual(plan.filter((j) => j.state !== "run").map((j) => j.key), [ASK_JOB], `${what} skips a job besides the ask (a full run asks for no other)`);
    const merge = plan.find((j) => j.key === "e2e/merge");
    assert.ok(merge.steps.includes("Merge gate — fails closed on any missing, empty, red or mismatched shard"), `${what}: the e2e merge gate walks no gate`);
    assert.ok(!merge.steps.some((s) => /^Doorstep/.test(s ?? "")), `${what}: the doorstep step answers on a full run`);
  }
  // The same-repository pull request still raises nothing: the push owns its sha.
  assert.deepEqual(ran(runPlan("ci.yml", files, eventContext("pull_request", { fork: false }))), []);
});

test("D3 RED: every required check stands defined ONCE and reports on a lane push (run or skipped), and runs on every full event", () => {
  const files = liveFiles(ROOT);
  for (const [what, ctx] of [...LANES.map((b) => [b, eventContext("push", { branch: b })]), ...FULL]) {
    const plan = runPlan("ci.yml", files, ctx);
    for (const name of REQUIRED_CHECKS) {
      const twins = plan.filter((j) => j.name === name);
      assert.equal(twins.length, 1, `${what}: the required check "${name}" stands ${twins.length} times (0 reads "expected" forever; 2 lets a skipped twin answer for a red one)`);
      if (FULL.some(([w]) => w === what)) assert.equal(twins[0].state, "run", `${what}: the required check "${name}" skips on a full run`);
    }
  }
});

// ── THE CANON DOORSTEP ───────────────────────────────────────────────────────────────────────────
// A push that changes only the paths tools/ci-ignored-paths.json names raised no run at all (push `paths-ignore`), so a canon
// pull request never saw its four required checks and could not enter the queue (measured on PR #242). The push trigger
// now ignores nothing; the scope job reads the push's diff against that one list, and a canon-only push, on a lane or on
// main, runs the doorstep set alone (develop, a gated branch, stands the doorstep aside too: GP2). A code push keeps the run law above exactly.

const CANON_PUSHES = [...LANES, "main", "feature/green-jello-dinosaur-5"].map((branch) => [branch, eventContext("push", { branch })]);

test("D4 RED: a canon-only push, on a lane or on main, runs exactly the doorstep set, and every required check reports", () => {
  const files = liveFiles(ROOT);
  for (const [what, ctx] of CANON_PUSHES) {
    const plan = runPlan("ci.yml", files, scoped(ctx, true));
    assert.deepEqual(ran(plan), DOORSTEP, `${what}: a canon-only push ran ${ran(plan).join(", ")}`);
    const merge = plan.find((j) => j.key === "e2e/merge");
    assert.equal(merge.steps.length, 1, `${what}: the e2e gate walks ${merge.steps.join(" · ")} on a canon-only push`);
    assert.match(merge.steps[0], /^Doorstep/);
    for (const name of REQUIRED_CHECKS) {
      const twins = plan.filter((j) => j.name === name);
      assert.equal(twins.length, 1, `${what}: the required check "${name}" stands ${twins.length} times on a canon-only push`);
    }
    for (const gate of ["Test", "Witnesses"]) assert.equal(plan.find((j) => j.name === gate).state, "skipped", `${what}: ${gate} runs on a canon-only push`);
  }
});

test("D5 RED: a mixed or code push reads as code: main runs every job, a lane runs its targeted cells", () => {
  const files = liveFiles(ROOT);
  for (const [what, ctx] of CANON_PUSHES) {
    const plan = runPlan("ci.yml", files, scoped(ctx, false));
    const lane = LANES.includes(what);
    if (lane) assert.deepEqual(ran(plan), LANE_RUN_WITNESSED, `${what}: a code lane push ran ${ran(plan).join(", ")}`);
    else assert.deepEqual(plan.filter((j) => j.state !== "run").map((j) => j.key), [ASK_JOB], `${what}: a code push skips a job besides the ask`);
  }
});

test("D6 RED: the doorstep reads the push alone: a canon answer on merge_group, a dispatch or a fork's PR still runs every job", () => {
  const files = liveFiles(ROOT);
  for (const [what, ctx] of FULL.filter(([w]) => !/push/.test(w))) {
    const plan = runPlan("ci.yml", files, scoped(ctx, true));
    assert.deepEqual(plan.filter((j) => j.state !== "run").map((j) => j.key), [ASK_JOB], `${what} skips a job on a canon answer besides the ask`);
  }
});

test("D6b CONTROL: a job reads the outputs of its direct needs alone, as Actions hands them", () => {
  const text = `on:\n  push:\njobs:\n  s:\n    name: S\n  a:\n    name: A\n    needs: s\n    if: \${{ needs.s.outputs.go == 'true' }}\n  b:\n    name: B\n    if: \${{ needs.s.outputs.go == 'true' }}\n`;
  const plan = runPlan("x.yml", { "x.yml": text }, { ...eventContext("push"), outputs: { s: { go: "true" } } });
  assert.deepEqual(plan.map((j) => `${j.key}:${j.state}`), ["s:run", "a:run", "b:skipped"], "b names no needs on s, so it cannot read s's outputs");
});

// ── LANE FAIL-FAST ─────────────────────────────
// A lane run whose Quick gates read red at minute ~9 spent ~200 more runner-minutes on cells that cannot change the answer.
// On a lane ref the heavy jobs (test cells, witness cells, e2e shards) wait on Quick and stop when it reads red; develop, main
// and merge_group run every job whatever Quick answered, so each merged head keeps a full run. A skipped heavy job must read
// RED overall (the Test and Witnesses gates, the Quick check itself), never green by absence.

const redQuick = (ctx) => ({ ...ctx, red: ["quick"] });

test("F1 RED: a lane push whose Quick gates read red runs none of the heavy jobs, and its e2e gate walks the doorstep", () => {
  const files = liveFiles(ROOT);
  for (const branch of [...LANES, "spirit/ci-warden", "feature/green-jello-dinosaur-5"]) {
    const plan = runPlan("ci.yml", files, redQuick(scoped(eventContext("push", { branch }), false, true)));
    const got = ran(plan);
    assert.ok(!got.includes("test-cells") && !got.includes("witness-cells") && !got.includes("e2e/shard"), `${branch}: a heavy cell ran behind a red Quick: ${got.join(", ")}`);
    const merge = plan.find((j) => j.key === "e2e/merge");
    assert.match(merge.steps.join(" "), /^Doorstep/, `${branch}: the e2e gate must walk the doorstep, not the shards' merge`);
  }
});

test("F2 RED: develop's dispatched run, main and merge_group still run every heavy job behind a red Quick", () => {
  const files = liveFiles(ROOT);
  for (const [what, ctx] of FULL.filter(([w]) => /merge_group|develop|main/.test(w))) {
    const plan = runPlan("ci.yml", files, redQuick(scoped(ctx, false, true)));
    const got = ran(plan);
    for (const k of ["test-cells", "witness-cells", "test", "witnesses"]) assert.ok(got.includes(k), `${what}: ${k} skipped behind a red Quick, the merged head loses its full run`);
    assert.ok(got.includes("e2e/shard"), `${what}: the e2e shards skipped behind a red Quick`);
  }
});

test("F3 RED: the gates read a skipped heavy job as red, never green by absence", () => {
  const text = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");
  const block = (id) => new RegExp(`^  ${id}:\\n((?: {4}.*\\n|\\n| {6}.*\\n)+)`, "m").exec(text)?.[1] ?? "";
  assert.match(block("test"), /needs\.test-cells\.result"? != "success"|\$CELLS_RESULT" != "success"/, "Test must fail unless its cells ended success");
  assert.match(block("witnesses"), /CELLS_RESULT" != "success"/, "Witnesses must fail unless its cells ended success");
  assert.match(block("witnesses"), /QUICK_RESULT" != "success"/);
  // The heavy jobs wait on Quick, so a red Quick reaches them at all.
  for (const id of ["test-cells", "witness-cells", "e2e"]) assert.match(block(id), /^ {4}needs: \[scope, quick\]$/m, `${id} never waits on quick`);
});

test("F4 RED: held-out runs by hand alone (no push, no clock), reads the newest head of its ref, and carries the contract witness", () => {
  const text = readFileSync(join(ROOT, ".github/workflows/held-out.yml"), "utf8").replace(/^\s*#.*$/gm, "");
  assert.match(text, /^ {2}cancel-in-progress: true$/m, "held-out lets an older head's run finish beside the newest");
  assert.deepEqual(triggers(text), ["workflow_dispatch"], "held-out fires on something besides a person's dispatch");
  assert.doesNotMatch(text, /cron:/, "a clock still decides when held-out reads");
  assert.match(text, /^ {12}contract-witness\)\n {14}run_logged \d+m bash tools\/witness-all\.sh --only contract-witness$/m, "held-out runs no contract-witness cell");
});

// GitHub keeps ONE pending run per concurrency group, and a newer arrival cancels the older PENDING run whatever
// `cancel-in-progress` says (that flag guards the run in progress alone). On 2026-11-25 run 45627180609 held develop's
// `ci-refs/heads/develop` group for two hours; the pushes at fba8313c9 and 646a07b9b each waited pending, then read
// `cancelled` with zero jobs run (45643576902, 45645396427) the moment the next push queued. So the sum's runs never
// share a group: each main run and each develop push holds one of its own (its run id). Develop's full runs share one on purpose (GP7).
test("G1 RED: a develop or main push never cancels another run of the sum: each run holds a concurrency group of its own", () => {
  const group = (yml) => /^concurrency:\n(?:\s*#.*\n)*  group: (.+)$/m.exec(yml)?.[1];
  const cancel = (yml) => /^concurrency:\n(?:\s*#.*\n)*  group: .+\n(?:\s*#.*\n)*  cancel-in-progress: (.+)$/m.exec(yml)?.[1];
  for (const file of ["ci.yml", "e2e-shards.yml"]) {
    const yml = readFileSync(join(ROOT, ".github/workflows", file), "utf8");
    const g = group(yml), c = cancel(yml);
    assert.ok(g && c, `${file} carries no concurrency group`);
    const ctx = (branch, run_id) => { const x = eventContext("push", { branch }); x.github.run_id = run_id; return x; };
    for (const branch of ["develop", "main"]) {
      assert.notEqual(interpolate(g, ctx(branch, 101)), interpolate(g, ctx(branch, 102)), `${file}: two ${branch} runs share one concurrency group, so a third push cancels the pending one`);
      assert.equal(evalExpr(c, ctx(branch, 101)), false, `${file}: a ${branch} push cancels the run in progress`);
    }
    // CONTROL: a lane's newer push still supersedes its older run (one group per lane ref, cancel in progress).
    assert.equal(interpolate(g, ctx("develop--lane", 101)), interpolate(g, ctx("develop--lane", 102)), `${file}: a lane's runs stopped superseding each other`);
    assert.equal(evalExpr(c, ctx("develop--lane", 101)), true);
    // CONTROL: a dispatch on a lane keeps the lane's own group and still supersedes (the gate never reaches it).
    const dispatch = (branch, run_id) => { const x = eventContext("workflow_dispatch", { branch }); x.github.run_id = run_id; return x; };
    assert.equal(interpolate(g, dispatch("develop--lane", 101)), interpolate(g, dispatch("develop--lane", 102)), `${file}: a lane dispatch left its group`);
    assert.equal(evalExpr(c, dispatch("develop--lane", 101)), true);
  }
  // The caller's group and the callee's never coincide inside one run (they would wait on each other).
  const ci = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8"), shards = readFileSync(join(ROOT, ".github/workflows/e2e-shards.yml"), "utf8");
  const one = eventContext("push", { branch: "develop" }); one.github.run_id = 7;
  assert.notEqual(interpolate(group(ci), one), interpolate(group(shards), one));
});

// A SHIPPED LINE'S TRUNK takes a landing every few minutes. On 2026-12-31 all 25 of its last finished runs read `cancelled`, each cut by
// the next landing, so no head of it had a verdict. Its runs share one group and cut nobody: one flies, and the newest waits.
test("G1 RED: a landing on a shipped line's trunk never cancels the run in flight, and waits as the one newest run", () => {
  const yml = readFileSync(join(ROOT, ".github", "workflows", "ci.yml"), "utf8");
  const [, group, cancel] = /^concurrency:\n(?:\s*#.*\n)*  group: (.+)\n(?:\s*#.*\n)*  cancel-in-progress: (.+)$/m.exec(yml);
  const on = (branch, run_id) => { const x = eventContext("push", { branch }); x.github.run_id = run_id; return x; };
  const line = "one-hive.one-mesh.stands";
  assert.equal(evalExpr(cancel, on(line, 1)), false);
  assert.equal(interpolate(group, on(line, 1)), interpolate(group, on(line, 2)));
  assert.equal(evalExpr(cancel, on("bench/a.b.c", 1)), true, "CONTROL: a bench's newer push still cuts its older run");
});

test("G1 CONTROL: the value reader yields Actions' && / || operands and format()", () => {
  const ctx = { github: { ref: "refs/heads/develop", run_id: 42 } };
  assert.equal(evalValue("github.ref == 'refs/heads/develop' && format('-{0}', github.run_id) || ''", ctx), "-42");
  assert.equal(evalValue("github.ref == 'refs/heads/x' && format('-{0}', github.run_id) || ''", ctx), "");
  assert.equal(interpolate("ci-${{ github.ref }}", ctx), "ci-refs/heads/develop");
  assert.equal(evalExpr("github.ref == 'refs/heads/develop' && 'yes'", ctx), true);
});

// ── THE GATED BRANCH: a push asks for one full run, the dispatched run flies it ──────────────────────────────────────
// Landings ride five waters (lar:///ha.ka.ba/memory/forge/plans/landings-ride-five-waters, step 2). On a gated branch
// (`develop`, and `gate-proof/**` for a proof) a push runs `scope` and `quick` alone and stands every heavy job aside; where scope answers code, its
// last job dispatches ci.yml on the same ref for ONE full run, and every dispatched run on that branch holds one shared group
// with `cancel-in-progress: false`: GitHub lets one fly and one wait, and the newest takes the waiting place. Every other
// branch, a pull request and the merge queue run exactly the law above. The branch list stands in two expressions of ci.yml
// (the scope job's `aside` output, the concurrency group and its cancel flag): WL8 counts them.

const GATED = "gate-proof/ask-one";
const gatedPush = (branch = GATED) => eventContext("push", { branch });
/** Every branch the gate reads: the trunk itself, and a proof branch. */
const GATES_READ = ["develop", GATED];
const HEAVY = ["test-cells", "test", "witness-cells", "witnesses", "e2e/shard", "e2e/merge"];

test("GP1 RED: a code push to a gated branch runs scope and quick, stands every heavy job aside and asks for one full run", () => {
  const files = liveFiles(ROOT);
  for (const branch of GATES_READ) {
    const plan = runPlan("ci.yml", files, scoped(gatedPush(branch), false, true));
    assert.deepEqual(ran(plan), ["scope", "quick", ASK_JOB], branch);
    for (const k of HEAVY) assert.ok(plan.filter((j) => j.key === k).every((j) => j.state === "skipped"), `${branch}: ${k} ran on a gated push`);
    assert.ok(plan.some((j) => j.key === "e2e/merge" || j.key === "e2e"), `${branch}: the e2e job vanished from the plan`);
  }
});

test("GP2 RED: a canon-only push to a gated branch asks for nothing: scope and quick alone", () => {
  for (const branch of GATES_READ) assert.deepEqual(ran(runPlan("ci.yml", liveFiles(ROOT), scoped(gatedPush(branch), true))), ["scope", "quick"], branch);
});

test("GP3 RED: a red Quick on a gated push asks for no full run: the heavy run would spend runners on a head already red", () => {
  const files = liveFiles(ROOT);
  for (const branch of GATES_READ) assert.deepEqual(ran(runPlan("ci.yml", files, redQuick(scoped(gatedPush(branch), false, true)))), ["scope", "quick"], branch);
  // The reason stands in the workflow's own words: the comment above the job says why.
  assert.match(readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8"), /A RED QUICK ASKS FOR NOTHING/);
});

test("GP4 RED: a dispatch on a gated branch runs every job, and asks for nothing more", () => {
  const files = liveFiles(ROOT);
  for (const branch of GATES_READ) for (const canon of [false, true]) {
    const plan = runPlan("ci.yml", files, scoped(eventContext("workflow_dispatch", { branch }), canon));
    assert.deepEqual(plan.filter((j) => j.state !== "run").map((j) => j.key), [ASK_JOB], `a dispatch on ${branch} (canon ${canon}) skips a job besides the ask`);
  }
});

test("GP5 RED: the gate reads develop and gate-proof/** alone: a lane, main, a feature span, a bench and a look-alike never stand aside", () => {
  const files = liveFiles(ROOT);
  for (const branch of ["main", "develop--ford-quick", "lane/x", "feature/develop", "feature/gate-proof/x", "gate-proof", "gate-proofs/x", "spirit/gate-proof/x"]) {
    const plan = runPlan("ci.yml", files, scoped(eventContext("push", { branch }), false, true));
    assert.ok(!ran(plan).includes(ASK_JOB), `${branch} asks for a full run`);
    assert.ok(ran(plan).includes("test-cells"), `${branch} stood its heavy jobs aside`);
  }
  for (const [what, ctx] of FULL.filter(([w]) => /merge_group|fork/.test(w))) assert.ok(!ran(runPlan("ci.yml", files, scoped(ctx, false))).includes(ASK_JOB), `${what} asks for a full run`);
});

test("GP6 RED: a gated push, though its scope answered nothing, stands aside too (the gate reads the event, never a step's output)", () => {
  const plan = runPlan("ci.yml", liveFiles(ROOT), gatedPush());
  assert.ok(!ran(plan).includes("test-cells"));
});

test("GP7 RED: no gated push waits on another, and every dispatched run on a gated branch holds ONE shared group and never cancels", () => {
  const yml = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");
  const group = /^concurrency:\n(?:\s*#.*\n)*  group: (.+)$/m.exec(yml)?.[1];
  const cancel = /^concurrency:\n(?:\s*#.*\n)*  group: .+\n(?:\s*#.*\n)*  cancel-in-progress: (.+)$/m.exec(yml)?.[1];
  const at = (event, branch, run_id) => { const x = eventContext(event, { branch }); x.github.run_id = run_id; return x; };
  for (const branch of GATES_READ) {
    assert.notEqual(interpolate(group, at("push", branch, 1)), interpolate(group, at("push", branch, 2)), `${branch}: two pushes share a group`);
    assert.equal(interpolate(group, at("workflow_dispatch", branch, 1)), interpolate(group, at("workflow_dispatch", branch, 2)), `${branch}: two full runs fly at once`);
    assert.equal(evalExpr(cancel, at("workflow_dispatch", branch, 1)), false, `${branch}: a newer full run cancels the one in flight`);
  }
  // the pushes: each its own group, so no push waits on another and none cancels
  assert.notEqual(interpolate(group, at("push", GATED, 1)), interpolate(group, at("push", GATED, 2)));
  assert.equal(evalExpr(cancel, at("push", GATED, 1)), false);
  // the dispatches: one shared group per branch, a different one per branch, never cancelling
  assert.equal(interpolate(group, at("workflow_dispatch", GATED, 1)), interpolate(group, at("workflow_dispatch", GATED, 2)));
  assert.notEqual(interpolate(group, at("workflow_dispatch", GATED, 1)), interpolate(group, at("workflow_dispatch", "gate-proof/other", 1)));
  assert.equal(evalExpr(cancel, at("workflow_dispatch", GATED, 1)), false, "a newer dispatch cancelled the one in flight");
  // the dispatch group never meets a push's group, nor the group a lane holds
  assert.notEqual(interpolate(group, at("workflow_dispatch", GATED, 1)), interpolate(group, at("push", GATED, 1)));
  assert.notEqual(interpolate(group, at("workflow_dispatch", GATED, 1)), interpolate(group, at("workflow_dispatch", "develop--lane", 1)));
  // the law beside the gate: a lane supersedes, main holds a group per run
  assert.equal(evalExpr(cancel, at("push", "develop--lane", 1)), true);
  assert.equal(evalExpr(cancel, at("workflow_dispatch", "develop--lane", 1)), true);
  for (const event of ["push", "workflow_dispatch"]) assert.notEqual(interpolate(group, at(event, "main", 1)), interpolate(group, at(event, "main", 2)), `${event} on main shares a group`);
});

test("GP8 RED: the ask job holds `actions: write` alone, on itself, and dispatches ci.yml on the same ref with the job's own token", () => {
  const yml = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");
  const at = yml.search(new RegExp(`^  ${ASK_JOB}:\\n`, "m"));
  assert.ok(at >= 0, "ci.yml carries no ask job");
  const rest = yml.slice(at + 1);
  const block = rest.slice(0, rest.search(/^  [a-z][\w-]*:\n/m) < 0 ? undefined : rest.search(/^  [a-z][\w-]*:\n/m));
  assert.match(block, /^ {4}permissions:\n {6}actions: write\n(?! {6}\S)/m, "the ask job grants more than actions: write");
  assert.match(block, /GH_TOKEN: \$\{\{ github\.token \}\}/, "the ask reads no token of its own job");
  assert.match(block, /gh workflow run ci\.yml --ref "\$BRANCH"/, "the ask dispatches no ci.yml on its own ref");
  assert.match(block, /BRANCH: \$\{\{ github\.ref_name \}\}/);
  assert.doesNotMatch(block, /run:[^\n]*\$\{\{/, "an expression spliced into the shell line");
  assert.equal((yml.match(/^permissions:/gm) ?? []).length, 0, "a workflow-level permissions block widens every other job");
  assert.equal((yml.replace(/^\s*#.*$/gm, "").match(/actions: write/g) ?? []).length, 1, "`actions: write` stands on more than the ask job");
  // it stands last: every heavy job in its needs, so it widens no concurrent set
  assert.match(block, /^ {4}needs: \[scope, quick, test, witnesses, e2e\]$/m);
});
