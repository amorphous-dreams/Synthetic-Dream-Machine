// ci-verdict.test — the reader's law over a RECORDED reading of this repository's own CI (`ci-verdict.fixture.json`):
// twelve runs of one branch, of which one still ran, six got cancelled by a newer push and five completed red, plus the
// job view of the newest whole run. No network, no `gh`: `readVerdict` takes the JSON as data.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DRIVERS } from "./held-out-cells.mjs";
import { ASK_JOB, MERGE_JOB, byRunId, checkRunsForHead, checkVerdict, classifyFailure, driverOf, exitOf, failing, heldOutBranchPatterns, heldOutDrivers, heldOutMeasures, heldOutUnreadable, jobMinutes, main, noJobBegan, readHeldOut, readVerdict, render, renderHeldOut, renderJobMinutes, smallChecksOnly } from "./ci-verdict.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const { runs, views, heldOutRuns, heldOutViews } = JSON.parse(readFileSync(join(HERE, "ci-verdict.fixture.json"), "utf8"));
const HELD_RUN = 38491127984;
const HELD_HEAD = heldOutRuns.find((r) => r.databaseId === HELD_RUN).headSha;
const RED_RUN = 38393357077;
const shaOf = (id) => runs.find((r) => r.databaseId === id).headSha;
const clone = (v) => JSON.parse(JSON.stringify(v));

test("check-runs reads one page per look, pages a long answer, and names a recorded red run", () => {
  const jobs = views[RED_RUN].jobs.map((j) => ({ name: j.name, status: "completed", conclusion: j.conclusion, details_url: `https://github.com/o/r/actions/runs/${RED_RUN}/job/1` }));
  jobs.push({ name: "Scope", status: "completed", conclusion: "success", details_url: `https://github.com/o/r/actions/runs/${RED_RUN}/job/2` });
  const paths = [];
  const get = (path) => { paths.push(path); return { total_count: jobs.length, check_runs: jobs }; };
  assert.equal(checkVerdict(checkRunsForHead("o/r", HEAD_FOR_CHECK(), { get }), HEAD_FOR_CHECK()).state, "red");
  assert.equal(paths.length, 1);
  let page = 0;
  const paged = checkRunsForHead("o/r", HEAD_FOR_CHECK(), { get: () => ({ total_count: 101, check_runs: ++page === 1 ? Array(100).fill(jobs[0]) : [jobs[0]] }) });
  assert.equal(paged.length, 101);
  assert.equal(page, 2);
});
test("check-runs waits for the final gate and ignores an older failed attempt", () => {
  const job = (name, id, conclusion = "success") => ({ name, id, status: "completed", conclusion, details_url: "https://github.com/o/r/actions/runs/42/job/1" });
  const jobs = [job("Scope", 1), job("Quick gates", 2, "failure"), job("Quick gates", 3), job("Test", 4), job("Witnesses", 5), job("Test cell a", 6)];
  assert.equal(checkVerdict(jobs, "a".repeat(40)).state, "unread");
  jobs.push(job("Ask for the full run", 7, "skipped"));
  assert.equal(checkVerdict(jobs, "a".repeat(40)).state, "green");
});
function HEAD_FOR_CHECK() { return shaOf(RED_RUN); }

test("CONTROL: the recording holds what the cases lean on — a running run, cancelled runs, and whole red runs", () => {
  const tally = Object.groupBy(runs, (r) => (r.status === "completed" ? r.conclusion : r.status));
  assert.equal(runs.length, 12);
  assert.equal(tally.in_progress.length, 1);
  assert.equal(tally.cancelled.length, 6);
  assert.equal(tally.failure.length, 5);
  assert.equal(tally.success, undefined, "the recording holds no green run; the green case plants one");
});

test("the failing jobs and steps of the recorded red run read by name", () => {
  assert.deepEqual(failing(views[RED_RUN]), [
    { job: "Witnesses", conclusion: "failure", steps: ["Run every witness (never short-circuits; the worst exit wins)", "Run every tool self-test (tools/*.test.mjs)"] },
    { job: "Test", conclusion: "failure", steps: ["Run all package suites"] },
  ]);
  assert.deepEqual(failing(undefined), [], "an unread view names no failing job, and the caller says the jobs went unread");
});

test("RED: a head whose run completed with a failed job reads red, names the jobs, and exits 1", () => {
  const v = readVerdict({ runs, head: shaOf(RED_RUN), views });
  assert.equal(v.state, "red");
  assert.equal(v.run, RED_RUN);
  assert.deepEqual(v.failing.map((f) => f.job), ["Witnesses", "Test"]);
  assert.equal(exitOf(v.state), 1);
  assert.match(render(v).join("\n"), /RED for 7ad33d8ac[\s\S]*failure: Witnesses[\s\S]*step: Run every tool self-test/);
});

test("UNREAD: a head whose run a newer push cancelled never reads green, and the last whole verdict stands beside it", () => {
  const cancelled = runs.find((r) => r.conclusion === "cancelled");
  const v = readVerdict({ runs, head: cancelled.headSha, views });
  assert.equal(v.state, "unread");
  assert.equal(exitOf(v.state), 2);
  assert.match(v.why, /cancelled it before it measured this head/);
  assert.equal(v.last.run, RED_RUN);
  assert.equal(v.last.conclusion, "failure");
  assert.equal(v.last.coversHead, false);
  const text = render(v).join("\n");
  assert.match(text, /last whole verdict the branch holds: FAILURE at 7ad33d8ac/);
  assert.match(text, /failure: Test/);
  assert.match(text, /UNREAD never reads as green/);
});

test("UNREAD: a head whose run still runs, and a head no run names", () => {
  const running = runs.find((r) => r.status === "in_progress");
  const a = readVerdict({ runs, head: running.headSha, views });
  assert.equal(a.state, "unread");
  assert.match(a.why, /still reads in_progress/);
  assert.equal(a.last.cancelledSince, 0, "the running run sits above the last whole run and counts as no cancellation");
  const b = readVerdict({ runs, head: "0".repeat(40), views });
  assert.equal(b.state, "unread");
  assert.match(b.why, /no run names this head/);
  assert.equal(readVerdict({ runs: [], head: "0".repeat(40) }).last, null);
});

test("the count of runs cancelled since the last whole verdict reads off the list, in any order", () => {
  // Drop the two newest entries: the newest left is a cancelled run, with two more between it and the red run before them.
  const older = [...runs].sort(byRunId).slice(2);
  const v = readVerdict({ runs: [...older].reverse(), head: older[0].headSha, views: {} });
  assert.equal(v.state, "unread");
  assert.equal(v.last.run, 38373405073);
  assert.equal(v.last.cancelledSince, 3);
});

test("RED: a run cancelled AFTER a job failed still reads red", () => {
  const planted = clone(runs);
  const entry = planted.find((r) => r.databaseId === RED_RUN);
  entry.conclusion = "cancelled";
  const v = readVerdict({ runs: planted, head: entry.headSha, views });
  assert.equal(v.state, "red");
  assert.match(v.why, /reads cancelled, and a job in it already failed/);
});

test("GREEN: only a completed success on the head itself reads green; CONTROL: one failed job turns it red", () => {
  const planted = clone(runs);
  const entry = planted.find((r) => r.databaseId === RED_RUN);
  entry.conclusion = "success";
  const greenView = { jobs: views[RED_RUN].jobs.map((j) => ({ ...j, conclusion: "success", steps: [] })) };
  const v = readVerdict({ runs: planted, head: entry.headSha, views: { [RED_RUN]: greenView } });
  assert.equal(v.state, "green");
  assert.equal(exitOf(v.state), 0);
  assert.equal(v.last.coversHead, true);
  // A green verdict on an OLDER head says nothing about a newer one.
  assert.equal(readVerdict({ runs: planted, head: planted.find((r) => r.status === "in_progress").headSha }).state, "unread");
  greenView.jobs[0].conclusion = "failure";
  assert.equal(readVerdict({ runs: planted, head: entry.headSha, views: { [RED_RUN]: greenView } }).state, "red");
});

test("a whole red run with no job view handed over reads red, and says its jobs went unread", () => {
  const v = readVerdict({ runs, head: shaOf(RED_RUN) });
  assert.equal(v.state, "red");
  assert.match(v.why, /its jobs went unread/);
});

// ── the third reading: the held-out drivers ──────────────────────────────────────────────────────────────────

/** A held-out run in the unfolded shape: one job per cell, with the plan, image and merge jobs beside them. */
const unfolded = (over = {}) => ({ jobs: [
  { name: "Plan the cells", status: "completed", conclusion: "success" },
  { name: "Build the product image", status: "completed", conclusion: "success" },
  { name: "Held-out · browser-weld", status: "completed", conclusion: "success" },
  { name: "Held-out · civic", status: "completed", conclusion: "success" },
  { name: "Held-out · crossing", status: "completed", conclusion: "success" },
  { name: "Held-out · herm-mesh", status: "completed", conclusion: "success" },
  { name: "Held-out · herm-mesh-roll", status: "completed", conclusion: "success" },
  { name: "Held-out · mesh-scenarios-crossing", status: "completed", conclusion: "success" },
  { name: "Held-out · mesh-scenarios-meme", status: "completed", conclusion: "success" },
  { name: "Held-out · contract-witness", status: "completed", conclusion: "success" },
  { name: "Merge the cells", status: "completed", conclusion: "success" },
].map((j) => ({ ...j, ...(over[j.name] ?? {}) })) });
const heldRun = (over = {}) => [{ databaseId: 7, headSha: "c".repeat(40), status: "completed", conclusion: "success", url: "https://example.invalid/7", ...over }];

test("CONTROL: the held-out recording holds a whole red run of one job per driver, and a job name reads its driver", () => {
  assert.equal(heldOutRuns[0].databaseId, HELD_RUN);
  assert.equal(heldOutRuns[0].conclusion, "failure");
  assert.equal(heldOutViews[HELD_RUN].jobs.length, 5);
  assert.equal(driverOf("Held-out · mesh-scenarios"), "mesh-scenarios");
  assert.equal(driverOf("Held-out · mesh-scenarios-realm-crossing"), "mesh-scenarios");
  assert.equal(driverOf("Held-out · crossing"), "crossing", "the crossing driver never takes the crossing scenario's cell, nor gives its own away");
  assert.equal(driverOf("Held-out · herm-mesh"), "herm-mesh");
  assert.equal(driverOf("Held-out · herm-mesh-roll"), "herm-mesh-roll", "the roll cell is its own driver, never a herm-mesh scenario");
  assert.equal(driverOf("Held-out · meshless"), null);
  assert.equal(driverOf("Merge the cells"), null);
});

test("RED: the recorded held-out run reads red for its own head and names each driver's result", () => {
  const h = readHeldOut({ runs: heldOutRuns, head: HELD_HEAD, views: heldOutViews });
  assert.equal(h.state, "red");
  assert.equal(h.coversHead, true);
  assert.equal(h.behind, 0);
  assert.deepEqual(Object.fromEntries(h.drivers.map((d) => [d.driver, d.result])),
    // The recorded run holds no roll cell, so that driver answered no job there.
    // Nor any contract-witness cell (that driver joined held-out at collapse K6).
    { civic: "success", crossing: "success", "herm-mesh": "failure", "herm-mesh-roll": "unread", "mesh-scenarios": "success", "contract-witness": "unread" });
  const text = renderHeldOut(h).join("\n");
  assert.match(text, /^held-out: RED for cb8a1a9a8 — run 38491127984 reads failure: herm-mesh, Held-out · browser-weld failed/);
  assert.match(text, /herm-mesh: failure — red: herm-mesh/);
  assert.match(text, /civic: success/);
});

test("UNREAD: a head no held-out run names reads unread, beside the newest run, its head and the commits between", () => {
  const h = readHeldOut({ runs: heldOutRuns, head: "0".repeat(40), views: heldOutViews, behind: 44 });
  assert.equal(h.state, "unread");
  assert.equal(h.run, HELD_RUN);
  assert.equal(h.runHead, HELD_HEAD);
  assert.equal(h.behind, 44);
  const text = renderHeldOut(h).join("\n");
  assert.match(text, /no held-out run names this head; the newest \(run 38491127984, failure\) measured cb8a1a9a8, 44 commit\(s\) behind it/);
  assert.match(text, /herm-mesh: failure/, "the newest run's drivers still print");
  assert.match(text, /UNREAD never reads as green/);
  // A green newest run on ANOTHER head still reads unread for this one: the mutation that would hide the dark spot.
  const green = readHeldOut({ runs: heldRun(), head: "0".repeat(40), views: { 7: unfolded() }, behind: 1 });
  assert.equal(green.state, "unread");
  assert.match(green.why, /1 commit\(s\) behind it/);
  assert.match(readHeldOut({ runs: heldRun(), head: "0".repeat(40), views: { 7: unfolded() } }).why, /cannot place/);
});

test("UNREAD: a branch that holds no held-out run names every driver unread", () => {
  const h = readHeldOut({ runs: [], head: "0".repeat(40) });
  assert.equal(h.state, "unread");
  assert.equal(h.run, null);
  assert.ok(h.drivers.length >= 5 && h.drivers.every((d) => d.result === "unread"));
  assert.match(renderHeldOut(h).join("\n"), /no held-out run stands on this branch/);
});

test("GREEN: an unfolded run on the head reads green only with every driver green; CONTROL: one red cell, a red gate, a missing driver", () => {
  const head = "c".repeat(40);
  const g = readHeldOut({ runs: heldRun(), head, views: { 7: unfolded() } });
  assert.equal(g.state, "green");
  assert.deepEqual(g.drivers.find((d) => d.driver === "mesh-scenarios"), { driver: "mesh-scenarios", result: "success", cells: 2, green: 2, red: [] });
  assert.match(renderHeldOut(g).join("\n"), /mesh-scenarios: success \(2\/2 cells\)/);

  const cell = readHeldOut({ runs: heldRun({ conclusion: "failure" }), head, views: { 7: unfolded({ "Held-out · mesh-scenarios-meme": { conclusion: "timed_out" } }) } });
  assert.equal(cell.state, "red");
  assert.match(renderHeldOut(cell).join("\n"), /mesh-scenarios: failure \(1\/2 cells\) — red: mesh-scenarios-meme/);
  assert.equal(cell.drivers.find((d) => d.driver === "crossing").result, "success", "a red scenario cell never reddens the crossing driver");

  const gate = readHeldOut({ runs: heldRun({ conclusion: "failure" }), head, views: { 7: unfolded({ "Merge the cells": { conclusion: "failure" } }) } });
  assert.equal(gate.state, "red");
  assert.match(renderHeldOut(gate).join("\n"), /failure: Merge the cells/);
  assert.match(gate.why, /Merge the cells failed/, "a red gate reds the reading by its own name, with every driver green");

  // A run that says success while a driver holds no cell measured less than the drivers: never green.
  const thin = unfolded();
  thin.jobs = thin.jobs.filter((j) => j.name !== "Held-out · herm-mesh");
  const t = readHeldOut({ runs: heldRun(), head, views: { 7: thin } });
  assert.equal(t.state, "unread");
  assert.match(t.why, /herm-mesh answered no green cell/);

  // A run that says success with no successful merge gate in its view: nothing says every planned cell ran.
  const gateless = unfolded();
  gateless.jobs = gateless.jobs.filter((j) => j.name !== MERGE_JOB);
  const u = readHeldOut({ runs: heldRun(), head, views: { 7: gateless } });
  assert.equal(u.state, "unread");
  assert.match(u.why, /merge gate .* answered no success/);
  assert.equal(readHeldOut({ runs: heldRun(), head, views: { 7: unfolded({ [MERGE_JOB]: { conclusion: "skipped" } }) } }).state, "unread");

  const running = readHeldOut({ runs: heldRun({ status: "in_progress", conclusion: "" }), head, views: { 7: unfolded({ "Held-out · civic": { status: "in_progress", conclusion: "" } }) } });
  assert.equal(running.state, "unread");
  assert.equal(running.drivers.find((d) => d.driver === "civic").result, "running");
  assert.equal(readHeldOut({ runs: heldRun({ conclusion: "cancelled" }), head, views: { 7: unfolded({ "Held-out · civic": { conclusion: "cancelled" } }) } }).state, "unread");
  assert.deepEqual(heldOutDrivers(undefined).entries.map((r) => r.result), DRIVERS.map(() => "unread"));
});

test("the third reading says and never blocks: the door's exit code follows the CI reading alone", () => {
  const dark = heldOutUnreadable("0".repeat(40), "gh: no such workflow");
  assert.equal(dark.state, "unread");
  assert.match(renderHeldOut(dark).join("\n"), /held-out: UNREAD for 000000000 — the held-out runs could not be read \(gh: no such workflow\)[\s\S]*UNREAD never reads as green/);
});

test("the door answers exit 3 when it cannot read, never 0", () => {
  // No `gh` and no `git` on this PATH: the reader must say so and refuse to answer green.
  const r = spawnSync(process.execPath, [join(HERE, "ci-verdict.mjs"), "--branch", "x", "--head", "HEAD"], { encoding: "utf8", env: { PATH: "/nonexistent" } });
  assert.equal(r.status, 3, r.stderr);
  assert.match(r.stderr, /ci-verdict: could not read/);
});

test("a detached checkout refuses an unnamed branch before reading runs; an attached checkout reads its branch", () => {
  const dir = mkdtempSync(join(tmpdir(), "ci-verdict-branch-"));
  const git = join(dir, "git");
  const gh = join(dir, "gh");
  const queried = join(dir, "queried");
  try {
    writeFileSync(git, '#!/bin/sh\nif [ "$2" = "--abbrev-ref" ]; then printf "%s\\n" "$TEST_BRANCH"; else printf "%040d\\n" 0; fi\n');
    writeFileSync(gh, '#!/bin/sh\nprintf "%s\\n" "$*" >> "$TEST_QUERIED"\nprintf "[]\\n"\n');
    chmodSync(git, 0o755);
    chmodSync(gh, 0o755);
    const run = (branch) => spawnSync(process.execPath, [join(HERE, "ci-verdict.mjs")], {
      encoding: "utf8", env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, TEST_BRANCH: branch, TEST_QUERIED: queried },
    });
    const detached = run("HEAD");
    assert.equal(detached.status, 3, detached.stderr);
    assert.match(detached.stderr, /detached HEAD: name --branch/);
    assert.doesNotMatch(detached.stdout, /UNREAD/);
    assert.equal(existsSync(queried), false, "a detached default must not ask GitHub about branch HEAD");

    const attached = run("topic/ci-reader");
    assert.equal(attached.status, 2, attached.stderr);
    assert.match(attached.stdout, /ci-verdict: branch topic\/ci-reader/);
    assert.match(readFileSync(queried, "utf8"), /run list --branch topic\/ci-reader --workflow CI/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ── B3: the three-state verdict, one whole read, and the job-minutes line ─────────────────────────────────────────────
const T0 = "2026-10-30T10:00:00Z", T1 = "2026-10-30T10:06:00Z";
const SHA = "a".repeat(40);
const mkRun = (o = {}) => ({ databaseId: 11, headSha: SHA, status: "completed", conclusion: "success", url: "https://example/run/11", ...o });
const mkHeld = (o = {}) => mkRun({ databaseId: 22, url: "https://example/run/22", ...o });
const mkJob = (name, startedAt, completedAt, o = {}) => ({ name, status: "completed", conclusion: "success", startedAt, completedAt, steps: [], ...o });
const heldGreenView = () => ({ jobs: [...DRIVERS.map((d) => mkJob(`Held-out · ${d.driver}`, T0, T1)), mkJob(MERGE_JOB, T0, T1)] });
const bad502 = () => Object.assign(new Error("Command failed: gh run list"), { stderr: "HTTP 502: Bad Gateway (https://api.github.com/repos/x/actions/runs)" });

/** A scripted `gh`/`git`: each key's value is data, an Error, or a function of that key's call count (1-based). */
function fake(table) {
  const n = {}, calls = [];
  const sh = (cmd, args) => {
    calls.push([cmd, ...args]);
    if (calls.length > 400) throw Object.assign(new Error("runaway read"), { stderr: "runaway read: the test stopped a reader that never ends" });
    let key;
    if (cmd === "git") key = args.includes("--abbrev-ref") ? "branch" : args.includes("--first-parent") ? "ancestry" : "rev";
    else if (args[1] === "list") key = `${args[args.indexOf("--workflow") + 1] === "CI" ? "runs" : "heldRuns"}${args.includes("--commit") ? "AtSha" : ""}`;
    else if (args[0] === "api") key = args[1] === "rate_limit" ? "rateLimit" : /check-runs\/(\d+)\/annotations/.test(args[1]) ? `annotations:${/check-runs\/(\d+)/.exec(args[1])[1]}` : "branchApi";
    else key = `view:${args[2]}`;
    n[key] = (n[key] ?? 0) + 1;
    const v = table[key];
    if (v === undefined) throw Object.assign(new Error(`unscripted ${key}`), { stderr: `no such ${key}` });
    const r = typeof v === "function" ? v(n[key]) : v;
    if (r instanceof Error) throw r;
    return typeof r === "string" ? r : JSON.stringify(r);
  };
  return { sh, calls, n };
}
const door = async (table, extra = [], opts = {}) => {
  const f = fake({ rev: SHA, ...table });
  const out = [], err = [];
  const code = await main([...extra, "--branch", "topic", "--head", SHA], { sh: f.sh, log: (l) => out.push(l), err: (l) => err.push(l), heldOutPatterns: ["**"], ...opts });
  return { code, out: out.join("\n"), err: err.join("\n"), ...f };
};
const GREEN_TABLE = () => ({ runs: [mkRun()], "view:11": { jobs: [mkJob("Test", T0, T1)] }, heldRuns: [mkHeld()], "view:22": heldGreenView() });

test("CONTROL: a recorded green CI and green held-out exit 0, and print the job-minutes line beside the CI reading", async () => {
  const r = await door(GREEN_TABLE());
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /ci-verdict: GREEN/);
  assert.match(r.out, /held-out: GREEN/);
  assert.match(r.out, /^job-minutes: 6\.0 \(critical path 6\.0 min\)$/m);
});

test("classifyFailure: a 5xx, a timeout and a dropped network read UNREADABLE; a missing gh and an unknown branch are hard", () => {
  for (const e of [bad502(), Object.assign(new Error("x"), { stderr: "HTTP 503 Service Unavailable" }), Object.assign(new Error("spawnSync gh ETIMEDOUT"), { code: "ETIMEDOUT" }),
    Object.assign(new Error("x"), { killed: true, signal: "SIGTERM" }), Object.assign(new Error("x"), { stderr: 'Post "https://api.github.com/graphql": dial tcp: lookup api.github.com: no such host' }),
    Object.assign(new Error("x"), { stderr: "error connecting to api.github.com: could not resolve host" }), Object.assign(new Error("x"), { stderr: "HTTP 429: API rate limit exceeded" })]) {
    assert.equal(classifyFailure(e), "unreadable", String(e.stderr ?? e.message));
  }
  for (const e of [Object.assign(new Error("spawnSync gh ENOENT"), { code: "ENOENT" }), Object.assign(new Error("x"), { stderr: "HTTP 404: Not Found" }), Object.assign(new Error("x"), { stderr: "no such branch" })]) {
    assert.equal(classifyFailure(e), "hard", String(e.stderr ?? e.message));
  }
  assert.equal(exitOf("unreadable"), 4);
  assert.ok(![0, 1, 2, 3].includes(exitOf("unreadable")), "UNREADABLE owns its exit code");
});

test("RED: the reader arms no timer, reads no quota and reads each list once: one whole read per run, however the head reads", async () => {
  const timers = mock.method(globalThis, "setTimeout");
  const intervals = mock.method(globalThis, "setInterval");
  try {
    const live = await door({ ...GREEN_TABLE(), runs: (n) => (n === 1 ? [mkRun({ status: "in_progress", conclusion: null })] : [mkRun()]) });
    assert.equal(live.code, 2, "a run still running reads unread at once; the caller runs the reader again");
    assert.equal(live.n.runs, 1);
    assert.equal(live.n.rateLimit, undefined, "no quota read paces anything");
    const cancelled = await door({ ...GREEN_TABLE(), runs: (n) => (n === 1 ? [mkRun({ conclusion: "cancelled" })] : [mkRun()]) });
    assert.equal(cancelled.code, 2, "a cancelled-clean run measured nothing");
    assert.equal(cancelled.n.runs, 1);
    const held = await door({ ...GREEN_TABLE(), heldRuns: (n) => (n < 3 ? [] : [mkHeld()]), heldRunsAtSha: [] });
    assert.equal(held.code, 0, "the third reading only says");
    assert.match(held.out, /held-out: UNREAD/);
    assert.equal(held.n.heldRuns, 1);
    assert.equal(timers.mock.callCount(), 0);
    assert.equal(intervals.mock.callCount(), 0);
  } finally { timers.mock.restore(); intervals.mock.restore(); }
});

test("RED: a 502 exits UNREADABLE (its own code) on the one read, never RED and never GREEN; a 502 then green stays UNREADABLE for this run", async () => {
  const r = await door({ ...GREEN_TABLE(), runs: bad502 });
  assert.equal(r.code, 4, r.out + r.err);
  assert.match(r.out, /ci-verdict: UNREADABLE for aaaaaaaaa/);
  assert.doesNotMatch(r.out, /ci-verdict: (RED|GREEN)/);
  assert.equal(r.n.runs, 1, "one read, then it says so");
  const once = await door({ ...GREEN_TABLE(), runs: (n) => (n === 1 ? bad502() : [mkRun()]) });
  assert.equal(once.code, 4);
  assert.equal(once.n.runs, 1);
});

test("RED: a run whose jobs endpoint stays 502 falls back to that run's own conclusion at the exact sha", async () => {
  const jobs502 = () => Object.assign(new Error("x"), { stderr: "HTTP 502: Bad Gateway (https://api.github.com/repos/x/actions/runs/11/jobs)" });
  const g = await door({ runs: [mkRun()], "view:11": jobs502, heldRuns: [mkHeld()], "view:22": jobs502 });
  assert.equal(g.code, 0, g.out + g.err);
  assert.match(g.out, /ci-verdict: GREEN[^\n]*run conclusion only/);
  assert.match(g.out, /held-out: GREEN[^\n]*run conclusion only/);
  assert.match(g.out, /^job-minutes: unread \(the run's jobs endpoint stayed unreadable\)$/m);
  const red = await door({ runs: [mkRun({ conclusion: "failure" })], "view:11": jobs502, heldRuns: [mkHeld()], "view:22": heldGreenView() });
  assert.equal(red.code, 1, "a failure conclusion still reads RED with its jobs unread");
  const live = await door({ runs: [mkRun({ status: "in_progress", conclusion: null })], "view:11": jobs502, heldRuns: [mkHeld()], "view:22": heldGreenView() });
  assert.equal(live.code, 2, "a run still running reads unread, not green");
});

test("a head the branch list's window misses is asked for by sha (`gh run list --commit`)", async () => {
  const r = await door({ ...GREEN_TABLE(), runs: [mkRun({ headSha: "b".repeat(40), databaseId: 99 })], "view:99": { jobs: [] }, runsAtSha: [mkRun()], heldRuns: [], heldRunsAtSha: [mkHeld()] });
  assert.equal(r.code, 0, r.out + r.err);
  assert.ok(r.calls.some((c) => c.includes("--commit") && c.includes(SHA)));
});

test("job-minutes: a recorded jobs JSON sums to the figure by hand; critical path is the run's first start to last end", () => {
  const view = { jobs: [
    mkJob("Test", "2026-10-30T10:00:00Z", "2026-10-30T10:10:00Z"),            // 10
    mkJob("Witnesses", "2026-10-30T10:00:30Z", "2026-10-30T10:04:30Z"),       // 4
    mkJob("Lint", "2026-10-30T10:10:00Z", "2026-10-30T10:12:30Z"),            // 2.5
    mkJob("Skipped", "0001-01-01T00:00:00Z", "0001-01-01T00:00:00Z", { conclusion: "skipped" }),
  ] };
  const jm = jobMinutes(view);
  assert.equal(jm.partial, false);
  assert.equal(jm.minutes, 16.5);
  assert.equal(jm.criticalMin, 12.5);
  assert.equal(renderJobMinutes(jm), "job-minutes: 16.5 (critical path 12.5 min)");
});

test("job-minutes: a job with no completion reads PARTIAL, never a smaller number", () => {
  const view = { jobs: [mkJob("Test", T0, T1), mkJob("Slow", T0, null, { status: "in_progress", conclusion: null })] };
  const jm = jobMinutes(view);
  assert.equal(jm.partial, true);
  const line = renderJobMinutes(jm);
  assert.match(line, /^job-minutes: partial /);
  assert.doesNotMatch(line, /^job-minutes: \d/);
  assert.equal(renderJobMinutes(jobMinutes(undefined)).startsWith("job-minutes: unread"), true);
});

test("job-minutes treats GitHub's zero timestamp as missing without a date cutoff", () => {
  const zero = "0001-01-01T00:00:00Z";
  const missing = jobMinutes({ jobs: [mkJob("Unset", zero, zero)] });
  assert.equal(missing.partial, true);
  const recorded = jobMinutes({ jobs: [mkJob("Recorded", "1970-01-01T00:00:00Z", "1970-01-01T00:01:00Z")] });
  assert.equal(recorded.partial, false);
  assert.equal(recorded.minutes, 1);
});

test("the door still exits 3 when gh is absent, and 3 for a hard read failure (not UNREADABLE)", async () => {
  const r = await door({ ...GREEN_TABLE(), runs: () => Object.assign(new Error("x"), { stderr: "HTTP 404: Not Found" }) });
  assert.equal(r.code, 3);
  assert.match(r.err, /ci-verdict: could not read/);
  assert.equal(r.n.runs, 1);
});

// ── Luna and Sol read the verdict door ───────────────────────────────────────────────────────────────────────
test("RED: an explicit HTTP status decides before any word: a 404 that mentions `timeout` is hard; transport failures GitHub words differently are unreadable", () => {
  assert.equal(classifyFailure(Object.assign(new Error("x"), { stderr: "HTTP 404: workflow timeout.yml not found" })), "hard");
  assert.equal(classifyFailure(Object.assign(new Error("x"), { stderr: "HTTP 503: Service Unavailable" })), "unreadable");
  assert.equal(classifyFailure(Object.assign(new Error("x"), { stderr: "error connecting to api.github.com\ncheck your internet connection or https://githubstatus.com" })), "unreadable");
  assert.equal(classifyFailure(Object.assign(new Error("x"), { stderr: "unexpected EOF" })), "unreadable");
  assert.equal(classifyFailure(Object.assign(new Error("x"), { stderr: "HTTP 401: Bad credentials" })), "hard");
});

test("RED: a branch that holds no run is checked for existence: a 404 is a hard read (3), never an unread that every rerun repeats", async () => {
  const gone = () => Object.assign(new Error("x"), { stderr: "HTTP 404: Branch not found" });
  const r = await door({ runs: [], runsAtSha: [], branchApi: gone, heldRuns: [], heldRunsAtSha: [] });
  assert.equal(r.code, 3, r.out + r.err);
  const real = await door({ runs: [], runsAtSha: [], branchApi: "topic", heldRuns: [], heldRunsAtSha: [] });
  assert.equal(real.code, 2, "a real branch with no run yet reads unread");
});

test("the third reading only says: a held-out reading that could not be read, dark or hard, leaves the exit at the CI reading", async () => {
  const dark = { ...GREEN_TABLE(), heldRuns: bad502, heldRunsAtSha: bad502 };
  const plain = await door(dark);
  assert.equal(plain.code, 0, "the exit follows the CI reading alone");
  assert.match(plain.out, /held-out: UNREADABLE/);
  const hard = { ...GREEN_TABLE(), heldRuns: () => Object.assign(new Error("x"), { stderr: "HTTP 404: Not Found" }) };
  assert.equal((await door(hard)).code, 0);
});

test("a branch no held-out driver measures says so beside its UNREAD third reading, never green; a branch the workflow measures carries no such note", async () => {
  const lane = ["develop", "main"];
  const T = { ...GREEN_TABLE(), heldRuns: [], heldRunsAtSha: [] };
  const r = await door(T, ["--branch", "develop--x"], { heldOutPatterns: lane });
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /held-out: UNREAD/);
  assert.match(r.out, /raises no run on this branch/);
  assert.ok(!/held-out: GREEN/.test(r.out));
  const c = await door(T, ["--branch", "develop"], { heldOutPatterns: lane });
  assert.match(c.out, /held-out: UNREAD/);
  assert.doesNotMatch(c.out, /raises no run on this branch/);
  assert.deepEqual([heldOutMeasures("main", lane), heldOutMeasures("develop", lane), heldOutMeasures("develop--tools-ci", lane), heldOutMeasures("feature/other", lane)], [true, true, false, false]);
});

test("heldOutBranchPatterns reads the real held-out.yml: by hand alone, so no branch gets a run on its own", () => {
  const p = heldOutBranchPatterns();
  assert.deepEqual(p, []);
  for (const b of ["develop", "main", "develop--a", "lane/a"]) assert.equal(heldOutMeasures(b, p), false, b);
});

// ── THE CI READ WEIGHS WHAT RAN (talos.the-ci-read.weighs-what-ran) ─────────────────────────────────────────────────────
// develop bfe6b6174a changed one design note, so the Scope job skipped every test cell and the run read success; Talos took that
// as the trunk's witness while eecb71ea4a beneath it carried two red spirit-door tests. A run whose cells Scope skipped witnesses
// nothing: the read walks first-parent ancestry to the nearest head whose run ran the cells, and that run's verdict stands.
const PARENT = "b".repeat(40), GRAND = "c".repeat(40);
const skippedCells = () => ({ jobs: [mkJob("Scope", T0, T1), mkJob("Quick gates", T0, T1), ...["Test cell ${{ matrix.cell }}", "Test", "Witness cell ${{ matrix.cell }}", "Witnesses"].map((n) => mkJob(n, T0, T1, { conclusion: "skipped" }))] });
const ranCells = (o = {}) => ({ jobs: [mkJob("Scope", T0, T1), mkJob("Test cell cli-mesh", T0, T1, o), mkJob("Test", T0, T1)] });

test("RED a scoped green witnesses nothing: the nearest first-parent head whose run ran the cells gives the trunk its verdict", async () => {
  const runsOf = [mkRun(), mkRun({ databaseId: 12, headSha: PARENT, conclusion: "failure" })];
  const red = await door({ runs: runsOf, "view:11": skippedCells(), "view:12": ranCells({ conclusion: "failure", steps: [{ name: "Run this cell's package suites", conclusion: "failure" }] }), ancestry: [SHA, PARENT].join("\n"), heldRuns: [] }, ["--json"]);
  const v = JSON.parse(red.out);
  assert.equal(v.state, "red", v.why);
  assert.equal(red.code, 1);
  assert.deepEqual(v.witness, { head: PARENT, run: 12 });
  assert.equal(v.scoped, 11);
  assert.match(v.why, /run 11 skipped every test cell/);
  // a scoped parent walks on to the grandparent; a head with no run and a cancelled-clean run measured nothing either
  const walked = await door({ runs: [mkRun(), mkRun({ databaseId: 12, headSha: PARENT }), mkRun({ databaseId: 13, headSha: GRAND })], "view:11": skippedCells(), "view:12": skippedCells(), "view:13": ranCells(), ancestry: [SHA, "d".repeat(40), PARENT, GRAND].join("\n"), heldRuns: [] }, ["--json"]);
  assert.equal(walked.code, 0, walked.out + walked.err);
  assert.deepEqual(JSON.parse(walked.out).witness, { head: GRAND, run: 13 });
  // the nearest witness still running holds the read unread, never green
  const live = await door({ runs: [mkRun(), mkRun({ databaseId: 12, headSha: PARENT, status: "in_progress", conclusion: null })], "view:11": skippedCells(), "view:12": { jobs: [] }, ancestry: [SHA, PARENT].join("\n"), heldRuns: [] }, ["--json"]);
  assert.equal(JSON.parse(live.out).state, "unread");
  // no ancestor in the window ran the cells: unread, naming why
  const none = await door({ runs: [mkRun()], "view:11": skippedCells(), ancestry: SHA, heldRuns: [] }, ["--json"]);
  assert.equal(none.code, 2);
  assert.match(JSON.parse(none.out).why, /no first-parent head .* ran the test cells/);
  // CONTROL: a run that ran its cells stands as its own witness and walks nothing
  const own = await door(GREEN_TABLE());
  assert.equal(own.code, 0);
  assert.equal(own.n.ancestry, undefined);
});

// b7e1b3e4ff and b7bc67f2f4 failed in checkout on `fatal: unable to access …automerge-repo.git/: Connection timed out`. A red whose
// failed steps all read checkout/fetch (gate steps follow the cells they read) carries `network`, with the run's attempt.
test("RED a red whose failed steps all read checkout or fetch reads red: network, with its attempt; CONTROL: one code step keeps it code-red", () => {
  const step = (name) => ({ name, conclusion: "failure" });
  const net = { jobs: [
    mkJob("E2E / Shard tests 3/4", T0, T1, { conclusion: "failure", steps: [step("Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1")] }),
    mkJob("Witnesses", T0, T1, { conclusion: "failure", steps: [step("Gate — every cell job itself succeeded")] }),
    mkJob("E2E / Merge shard reports", T0, T1, { conclusion: "failure", steps: [step("Merge gate — fails closed on any missing, empty, red or mismatched shard")] }),
  ] };
  const v = readVerdict({ runs: [mkRun({ conclusion: "failure", attempt: 1 })], head: SHA, views: { 11: net } });
  assert.equal(v.state, "red");
  assert.equal(v.network, true);
  assert.equal(v.attempt, 1);
  assert.match(v.why, /^red: network/);
  const code = clone(net); code.jobs.push(mkJob("E2E / Shard tests 1/4", T0, T1, { conclusion: "failure", steps: [step("Run this shard's slice of its e2e set")] }));
  const c = readVerdict({ runs: [mkRun({ conclusion: "failure" })], head: SHA, views: { 11: code } });
  assert.equal(c.state, "red");
  assert.equal(c.network, false);
  const gatesOnly = readVerdict({ runs: [mkRun({ conclusion: "failure" })], head: SHA, views: { 11: { jobs: net.jobs.slice(1) } } });
  assert.equal(gatesOnly.network, false, "a gate red alone names no network");
});

// NO CLOCK CHOOSES THE RUN (lar:///ha.ka.ba/memory/claude/project/no-global-now-attacker-clock): where two runs name one head, the
// run id (databaseId, then attempt) decides which speaks, never createdAt; a planted createdAt that disagrees moves nothing.
test("RED a head's run reads by run id and attempt, never by createdAt", () => {
  const older = mkRun({ databaseId: 11, conclusion: "failure", createdAt: "2099-01-01T00:00:00Z" });
  const newer = mkRun({ databaseId: 12, conclusion: "success", createdAt: "1999-01-01T00:00:00Z" });
  const v = readVerdict({ runs: [older, newer], head: SHA, views: { 12: { jobs: [mkJob("Test", T0, T1)] } } });
  assert.equal(v.run, 12);
  assert.equal(v.state, "green");
  const h = readHeldOut({ runs: [mkHeld({ databaseId: 30, conclusion: "failure", createdAt: "2099-01-01T00:00:00Z" }), mkHeld({ databaseId: 31, createdAt: "1999-01-01T00:00:00Z" })], head: SHA });
  assert.equal(h.run, 31);
  const a = readVerdict({ runs: [mkRun({ attempt: 2, conclusion: "success", createdAt: "1999-01-01T00:00:00Z" }), mkRun({ attempt: 1, conclusion: "failure", createdAt: "2099-01-01T00:00:00Z" })], head: SHA, views: { 11: { jobs: [mkJob("Test", T0, T1)] } } });
  assert.equal(a.state, "green", "the later attempt of one run speaks");
});

// ── the failing names: this run against the whole run before it ──
import { diffNames, namesOfAnnotations, namingJobs, renderNames } from "./ci-verdict.mjs";

const note = (name, o = {}) => ({ path: "t.test.ts", title: name, message: `t.test.ts > ${name}`, annotation_level: "failure", ...o });
const generic = { path: ".github", title: null, message: "Process completed with exit code 1.", annotation_level: "failure" };

test("NAMES: annotations read as test names; the generic exit-code line names none, and a cap's total rides as unnamed", () => {
  assert.deepEqual(namesOfAnnotations([generic, note("a > b"), note("c > d", { annotation_level: "warning" })]), { names: ["t.test.ts > a > b"], unnamed: 0, cut: false });
  assert.deepEqual(namesOfAnnotations([note("x"), { title: "more failing tests", message: "14 more failing tests beyond the 9 named (23 failing in all)", annotation_level: "failure" }]), { names: ["t.test.ts > x"], unnamed: 14, cut: false });
  assert.deepEqual(namesOfAnnotations(null), { names: [], unnamed: 0, cut: false });
});

test("NAMES: new, still failing and gone, sorted and deduped; the pure function reads no clock", () => {
  const d = diffNames({ now: ["b", "c", "c"], before: ["a", "b"] });
  assert.deepEqual([d.state, d.new, d.still, d.gone], ["read", ["c"], ["b"], ["a"]]);
  const green = diffNames({ now: ["x"], before: [] });
  assert.deepEqual([green.state, green.new, green.still, green.gone], ["read", ["x"], [], []], "a previous whole run that failed no test makes every name new");
  assert.equal(diffNames({ now: ["x"], before: ["x"], partial: true }).partial, true);
});

test("NAMES RED: a run with no names says its names went unread, never nothing new; a missing baseline says so", () => {
  for (const now of [null, []]) {
    const d = diffNames({ now, before: ["a"] });
    assert.equal(d.state, "unread");
    assert.equal(d.new, null);
    assert.match(renderNames({ run: 5, previousRun: 4, ...d }).join("\n"), /names went unread/);
  }
  const nb = diffNames({ now: ["a"], before: null });
  assert.equal(nb.state, "no-baseline");
  assert.equal(nb.new, null);
  assert.match(renderNames({ run: 5, previousRun: 4, ...nb }).join("\n"), /previous whole run's failing test names went unread[\s\S]*failing now \(1\)/);
  assert.deepEqual(renderNames(null), []);
});

test("NAMES: only failing jobs with an id read, a gate-only failure set aside", () => {
  const view = { jobs: [
    { name: "Test cell a", databaseId: 1, conclusion: "failure", steps: [{ name: "Run", conclusion: "failure" }] },
    { name: "Merge the cells", databaseId: 2, conclusion: "failure", steps: [{ name: "Gate", conclusion: "failure" }] },
    { name: "Test cell b", databaseId: 3, conclusion: "success", steps: [] },
    { name: "No id", conclusion: "failure", steps: [] },
  ] };
  assert.deepEqual(namingJobs(view).map((j) => j.databaseId), [1]);
});

const annTable = (byJob) => Object.fromEntries(Object.entries(byJob).map(([id, v]) => [`annotations:${id}`, v]));
const redView = (ids) => ({ jobs: ids.map((id) => mkJob(`Test cell ${id}`, T0, T1, { databaseId: id, conclusion: "failure", steps: [{ name: "Run", conclusion: "failure" }] })) });

test("NAMES: the door reads this run's names against the whole run before it, by run id, and shows the three lists in text and JSON", async () => {
  const table = {
    // Run 25 rests between them: a gated push whose small checks succeeded ran no test, so it never stands as the run before.
    runs: [mkRun({ databaseId: 30, conclusion: "failure", event: "workflow_dispatch" }), mkRun({ databaseId: 25, headSha: "d".repeat(40), conclusion: "success", event: "push" }), mkRun({ databaseId: 20, headSha: "b".repeat(40), conclusion: "failure", event: "workflow_dispatch" }), mkRun({ databaseId: 40, headSha: "c".repeat(40), status: "in_progress", conclusion: null })],
    "view:30": redView([301]), "view:20": redView([201]), heldRuns: [], heldRunsAtSha: [], branchApi: "x",
    ...annTable({ 301: [generic, note("kept"), note("fresh")], 201: [generic, note("kept"), note("fixed")] }),
  };
  const text = await door(table);
  assert.equal(text.code, 1, text.out + text.err);
  assert.match(text.out, /failing tests: run 30 against whole run 20/);
  assert.match(text.out, /new \(1\):\n\s+t\.test\.ts > fresh/);
  assert.match(text.out, /still failing \(1\):\n\s+t\.test\.ts > kept/);
  assert.match(text.out, /gone \(1\):\n\s+t\.test\.ts > fixed/);
  const calls = text.calls.filter((c) => c.some((x) => String(x).includes("/annotations")));
  assert.equal(calls.length, 2, "one read per failing job of the two runs, no more");
  const json = JSON.parse((await door(table, ["--json"])).out);
  assert.deepEqual([json.failingNames.new, json.failingNames.still, json.failingNames.gone], [["t.test.ts > fresh"], ["t.test.ts > kept"], ["t.test.ts > fixed"]]);
  assert.equal(json.failingNames.run, 30);
  assert.equal(json.failingNames.previousRun, 20);
  assert.equal(json.failingNames.previousHead, "b".repeat(40));
});

test("NAMES: a failure in a cell the run before cut short reads unsure, and one in a cell that finished reads new", async () => {
  const cutNote = { path: ".github", title: "", message: "The action 'Run this shard' has timed out after 45 minutes.", annotation_level: "failure" };
  const named = (ids) => ({ jobs: ids.map(([id, cell]) => mkJob(cell, T0, T1, { databaseId: id, conclusion: "failure", steps: [{ name: "Run", conclusion: "failure" }] })) });
  const table = { runs: [mkRun({ databaseId: 30, conclusion: "failure" }), mkRun({ databaseId: 20, headSha: "b".repeat(40), conclusion: "failure" })],
    "view:30": named([[301, "shard 1"], [302, "shard 2"]]), "view:20": named([[201, "shard 1"], [202, "shard 2"]]), heldRuns: [], heldRunsAtSha: [], branchApi: "x",
    ...annTable({ 301: [note("never reached")], 302: [note("fresh")], 201: [cutNote], 202: [note("old")] }) };
  const names = JSON.parse((await door(table, ["--json"])).out).failingNames;
  assert.deepEqual([names.new, names.unsure, names.gone], [["t.test.ts > fresh"], ["t.test.ts > never reached"], ["t.test.ts > old"]]);
});

test("NAMES RED: a red run whose annotations name no test reads unread in text and JSON, and reads no second run", async () => {
  const table = { runs: [mkRun({ databaseId: 30, conclusion: "failure" }), mkRun({ databaseId: 20, headSha: "b".repeat(40), conclusion: "failure" })],
    "view:30": redView([301]), "view:20": redView([201]), heldRuns: [], heldRunsAtSha: [], branchApi: "x", ...annTable({ 301: [generic], 201: [note("old")] }) };
  const r = await door(table);
  assert.equal(r.code, 1);
  assert.match(r.out, /failing tests: run 30[^\n]* names went unread/);
  assert.doesNotMatch(r.out, /nothing new/);
  assert.equal(r.calls.filter((c) => c.some((x) => String(x).includes("annotations"))).length, 1, "the previous run stays unread when this run names nothing");
  assert.equal(JSON.parse((await door(table, ["--json"])).out).failingNames.state, "unread");
  const dark = await door({ ...table, "annotations:301": Object.assign(new Error("x"), { stderr: "HTTP 502" }) });
  assert.match(dark.out, /names went unread/, "an annotations read that fails reads unread, and the verdict stays RED");
  assert.equal(dark.code, 1);
});

test("NAMES: a green or unread head asks no annotation", async () => {
  const r = await door(GREEN_TABLE());
  assert.equal(r.calls.filter((c) => c.some((x) => String(x).includes("annotations"))).length, 0);
  assert.equal(JSON.parse((await door(GREEN_TABLE(), ["--json"])).out).failingNames, null);
});

// ── THE GATED BRANCH: a push stands its heavy jobs aside and asks for one full run; the dispatched run carries the verdict ─────────
// (.github/workflows/ci.yml, THE GATED BRANCH; tools/ci-graph.test.mjs GP1-GP8). The reader names no branch: it reads the run's own
// jobs, the ask job answering success beside skipped cells, and the run list's `event` field.
const HEAD_A = "a".repeat(40), HEAD_B = "b".repeat(40), HEAD_C = "c".repeat(40);
const gRun = (id, headSha, o = {}) => ({ databaseId: id, headSha, status: "completed", conclusion: "success", url: `https://example/run/${id}`, attempt: 1, event: "push", ...o });
const job = (name, conclusion = "success", o = {}) => ({ name, status: "completed", conclusion, startedAt: T0, completedAt: T1, steps: [], ...o });
const SKIPPED = ["Test cell node-a", "Test cell node-b", "Test cell web-tw5", "Test cell cli-mesh", "Test", "Witness cell rest", "Witness cell self-tests", "Witnesses", "E2E"].map((n) => job(n, "skipped", { startedAt: "0001-01-01T00:00:00Z", completedAt: "0001-01-01T00:00:00Z" }));
const smallView = (ask = "success", quick = "success") => ({ jobs: [job("Scope"), job("Quick gates", quick), ...SKIPPED, job(ASK_JOB, ask)] });
const fullView = () => ({ jobs: [job("Scope"), job("Quick gates"), job("Test cell node-a"), job("Test"), job("Witnesses"), job("E2E / Merge shard reports")] });

test("GV1 RED: a gated push run whose heavy jobs stood aside reads small checks only, never green, and names where the verdict stands", () => {
  const v = readVerdict({ runs: [gRun(10, HEAD_A)], head: HEAD_A, views: { 10: smallView() } });
  assert.equal(v.state, "unread");
  assert.equal(exitOf(v.state), 2);
  assert.equal(v.smallOnly, true);
  assert.match(v.why, /^small checks only: run 10 stood its heavy jobs aside/);
  assert.match(v.why, /dispatched run for this head carries the verdict/);
  assert.match(render(v).join("\n"), /UNREAD for aaaaaaaaa — small checks only/);
  // CONTROL: the same run with the ask failed reads red, and a full view reads green.
  assert.equal(readVerdict({ runs: [gRun(10, HEAD_A, { conclusion: "failure" })], head: HEAD_A, views: { 10: smallView("failure") } }).state, "red");
  assert.equal(readVerdict({ runs: [gRun(10, HEAD_A)], head: HEAD_A, views: { 10: fullView() } }).state, "green");
  // a red Quick asked for nothing: the run is red on the Quick check, never small checks only
  const red = readVerdict({ runs: [gRun(10, HEAD_A, { conclusion: "failure" })], head: HEAD_A, views: { 10: smallView("skipped", "failure") } });
  assert.equal(red.state, "red");
  assert.equal(red.smallOnly, undefined);
});

test("GV2 RED: the dispatched run for the head carries the verdict: it stands newer than the push run, and its green is the head's", () => {
  const runs = [gRun(10, HEAD_A), gRun(12, HEAD_A, { event: "workflow_dispatch" })];
  const views = { 10: smallView(), 12: fullView() };
  const v = readVerdict({ runs, head: HEAD_A, views });
  assert.equal(v.state, "green");
  assert.equal(v.run, 12);
  // while it flies, the head reads unread and names it; its red reads red
  assert.match(readVerdict({ runs: [runs[0], gRun(12, HEAD_A, { event: "workflow_dispatch", status: "in_progress", conclusion: "" })], head: HEAD_A, views: { 10: smallView() } }).why, /run 12 still reads in_progress/);
  const redFull = { jobs: [job("Test", "failure", { steps: [{ name: "Gate — fails closed", conclusion: "failure" }] })] };
  assert.equal(readVerdict({ runs: [runs[0], gRun(12, HEAD_A, { event: "workflow_dispatch", conclusion: "failure" })], head: HEAD_A, views: { 10: smallView(), 12: redFull } }).state, "red");
});

test("GV3 RED: a small-checks-only push run is no whole verdict: the last whole verdict the branch holds passes it by", () => {
  const runs = [gRun(10, HEAD_A, { conclusion: "failure" }), gRun(11, HEAD_B)];
  const views = { 10: { jobs: [job("Test", "failure")] }, 11: smallView() };
  const v = readVerdict({ runs, head: HEAD_C, views });
  assert.equal(v.last.run, 10, "a green that ran no cell stood for the last whole verdict");
  assert.equal(v.last.conclusion, "failure");
  // the run alone, with no view handed: the reader cannot tell, and the run's own word stands (the door reads the view first)
  assert.equal(readVerdict({ runs, head: HEAD_C }).last.run, 11);
});

test("GV4 RED: a run cancelled before any job began reads `covered by the newer head` and names which head", () => {
  const runs = [gRun(20, HEAD_A, { event: "workflow_dispatch", conclusion: "cancelled" }), gRun(21, HEAD_B, { event: "workflow_dispatch" }), gRun(22, HEAD_C, { event: "push" })];
  const v = readVerdict({ runs, head: HEAD_A, views: { 20: { jobs: [] }, 21: fullView() } });
  assert.equal(v.state, "unread");
  assert.match(v.why, /^covered by the newer head bbbbbbbbbb \(run 21\)/, "the covering head is the newest run of the same event, never a push's head");
  assert.equal(v.coveredBy, HEAD_B);
  // a view of jobs that all stood skipped and never started reads the same; one that began reads as an ordinary cancelled run
  assert.equal(noJobBegan({ jobs: [{ name: "Scope", conclusion: "skipped", startedAt: "0001-01-01T00:00:00Z" }] }), true);
  assert.equal(noJobBegan({ jobs: [job("Scope", "cancelled")] }), false);
  assert.equal(noJobBegan(undefined), false, "an unread view names no covering head");
  const began = readVerdict({ runs, head: HEAD_A, views: { 20: { jobs: [job("Scope", "cancelled")] } } });
  assert.match(began.why, /a newer push cancelled it before it measured this head/);
  // no newer run in the list: the plain cancelled words stand
  assert.match(readVerdict({ runs: [runs[0]], head: HEAD_A, views: { 20: { jobs: [] } } }).why, /a newer push cancelled it before it measured this head/);
  // the same head in the list is no cover: a newer run of the SAME head leaves the head read by that run
  assert.equal(readVerdict({ runs: [runs[0], gRun(23, HEAD_A, { event: "workflow_dispatch" })], head: HEAD_A, views: { 23: fullView() } }).state, "green");
});

test("GV5 RED: the door reads the head's view first and names small checks only and the covering head in text and JSON", async () => {
  const table = { runs: [gRun(10, SHA)], "view:10": smallView(), heldRuns: [mkHeld()], "view:22": heldGreenView() };
  const text = await door(table);
  assert.equal(text.code, 2);
  assert.match(text.out, /UNREAD for aaaaaaaaa — small checks only/);
  const json = JSON.parse((await door(table, ["--json"])).out);
  assert.equal(json.smallOnly, true);
  const covered = await door({ runs: [gRun(20, SHA, { event: "workflow_dispatch", conclusion: "cancelled" }), gRun(21, HEAD_B, { event: "workflow_dispatch" })], "view:20": { jobs: [] }, "view:21": fullView(), heldRuns: [mkHeld()], "view:22": heldGreenView() });
  assert.equal(covered.code, 2);
  assert.match(covered.out, /covered by the newer head bbbbbbbbbb/);
  // a last whole verdict behind a small-checks-only push run: the door reads one more view to pass it by
  const behind = await door({ runs: [gRun(10, SHA), gRun(9, HEAD_B, { conclusion: "failure" })], "view:10": smallView(), "view:9": { jobs: [job("Test", "failure")] }, heldRuns: [mkHeld()], "view:22": heldGreenView() }, ["--json"]);
  assert.equal(JSON.parse(behind.out).last.run, 9);
});

test("GV6 RED: the run list asks for each run's event, and the REST door carries it", async () => {
  const f = fake({ rev: SHA, ...GREEN_TABLE() });
  await main(["--branch", "topic", "--head", SHA], { sh: f.sh, log: () => {}, err: () => {}, heldOutPatterns: ["**"] });
  const list = f.calls.find((c) => c[1] === "run" && c[2] === "list" && c.includes("CI"));
  assert.match(list.join(" "), /--json databaseId,headSha,status,conclusion,url,attempt,event/);
  const { runReading } = await import("./gh-rest.mjs");
  assert.equal(runReading({ id: 1, head_sha: "x", status: "completed", conclusion: "success", html_url: "u", run_attempt: 1, event: "workflow_dispatch" }).event, "workflow_dispatch");
});
