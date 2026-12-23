#!/usr/bin/env node
/**
 * ci-verdict — what the full CI workflow says about ONE head, the last whole verdict the branch holds, and what
 * the held-out container drivers say beside both.
 *
 * ── THE BLIND SPOT THIS READS ───────────────────────────────────────────────────────────────────
 * `.github/workflows/ci.yml` groups its runs per ref and cancels a run in progress when a newer push lands
 * (`concurrency: cancel-in-progress`). A branch that takes a push every half hour therefore cancels run after
 * run, and a red workflow hides behind a column of `cancelled`. The e2e shards answer on their own lane
 * (`ci/<lane>`) and never run the `Test` job's package suites, the witness fleet or the tool self-tests, so a
 * shard-green head says nothing about any of them.
 *
 * ── THREE READINGS, NEVER TWO ───────────────────────────────────────────────────────────────────
 *   green   the run that names this head completed, and every job in it succeeded
 *   red     a job in the head's run failed (a run cancelled AFTER a job failed still reads red)
 *   unread  nothing measured this head: no run names it, its run still runs, or its run got cancelled clean
 * `unread` never reads as green. A green run whose every test and witness cell Scope skipped witnesses nothing: the reader
 * walks the head's first-parent line (`git rev-list --first-parent`, never a clock) to the nearest head whose run ran the cells,
 * and that run's verdict stands, `witness` naming it. A red whose failed steps all reach the network for the tree (checkout,
 * fetch) carries `network: true` and the run's `attempt`, so a caller re-runs it rather than refusing code. Beside it the reader prints the LAST WHOLE VERDICT the branch holds: the
 * newest run that ran to its own end, with the count of runs cancelled since, and every failing job and step.
 *
 * ── THE GATED BRANCH ────────────────────────────────────────────────────────────────────────────
 * A push to a gated branch (.github/workflows/ci.yml, THE GATED BRANCH) runs its small checks, stands the
 * heavy jobs aside and asks for one full run by dispatch. The reader names no branch; it reads the run's own jobs:
 *   small checks only  the push run's ask job answered success beside cells that stood aside: unread, never green, and no
 *                      whole verdict (the `last` line passes it by). The dispatched run for the same head, always the newer
 *                      run id, then stands as the head's own run and carries the verdict.
 *   covered by the newer head <sha>  a run cancelled before any job began (the waiting dispatch a newer one replaced) reads
 *                      unread and names the head that took its place: the newest run of the same event naming another head.
 *                      A cancelled run whose jobs began, or whose view went unread, keeps the plain cancelled words.
 * A red Quick asks for no full run, so its push run reads red on its own failing job.
 *
 * ── THE THIRD READING: THE HELD-OUT DRIVERS ─────────────────────────────────────────────────────
 * The CI workflow and the e2e shards raise no container mesh and no browser weld; those drivers ride
 * `.github/workflows/held-out.yml`. A reader of the CI workflow alone would read "green" for a head those drivers
 * never measured, so this one prints a third reading under the same three words: the held-out run
 * that names this head, or else the newest one the branch holds, with that run's head, how many commits behind
 * the asked head it stands, and each driver's result. No held-out run on the branch reads `unread`. The third
 * reading SAYS and never blocks: the exit code follows the CI workflow's reading alone.
 *
 * Usage:  node tools/ci-verdict.mjs [--branch <name>] [--head <sha>] [--workflow <name>] [--held-out <file>] [--limit <n>] [--json]
 *   --branch    default: the checked-out branch
 *   --head      default: `git rev-parse HEAD` (the commit a controller means to call green)
 *   --workflow  default: CI
 *   --held-out  default: held-out.yml (the workflow's file name: a workflow absent from the default branch
 *               answers to no display name)
 * ONE WHOLE READ PER RUN. The reader reads the head once and answers; it holds no vigil, paces nothing and reads no
 * clock. `unread` (exit 2) says the head's run still runs or measured nothing; UNREADABLE (exit 4) says GitHub could not
 * be reached for this read. The caller decides when to run it again, and the house poll law (the operator's, 2026-11-05:
 * CI reads stand at least three minutes apart) binds that caller.
 * Exit: 0 green · 1 red · 2 unread · 3 the reader itself could not read (gh absent, no such branch, a 4xx) ·
 *       4 UNREADABLE (GitHub could not be reached, or answered 5xx).
 *
 * ── THREE VERDICTS, AND A FOURTH THING THAT IS NO VERDICT ───────────────────────────────────────
 * GREEN, RED, and UNREAD (nothing measured the head yet) are readings of the CI. UNREADABLE says the reader could not
 * reach GitHub: it never reads as red, never reads as green, and never calls for a rerun of the CI itself.
 * A run whose jobs endpoint stays unreadable falls back to that run's own conclusion at the exact sha, and says so.
 *
 * The line `job-minutes: N (critical path M min)` sums each job's started-to-completed minutes from the head's run;
 * M is the run's first start to its last completion. A job with no completion reads `partial`, never a smaller number.
 *
 * `readVerdict`, `readHeldOut` and `failing` carry the whole law as pure functions over `gh`'s JSON, so
 * `ci-verdict.test.mjs` plants a recorded reading and needs no network.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { DRIVERS } from "./held-out-cells.mjs";
import { ghStands, restSh, annotationsArgs, curlGet } from "./gh-rest.mjs";
import { MORE_TITLE } from "./ci-annotations.mjs";

/** A run that reached its own end: it measured something. A cancelled or skipped run measured nothing whole. */
const WHOLE = new Set(["success", "failure", "timed_out", "startup_failure", "action_required"]);
/**
 * NO CLOCK ORDERS THE RUNS (lar:///ha.ka.ba/memory/claude/project/no-global-now-attacker-clock): newest first by run id
 * (databaseId), then by attempt within one run; a run's createdAt never reaches this reader. Pure.
 */
export const byRunId = (a, b) => (Number(b.databaseId) - Number(a.databaseId)) || (Number(b.attempt ?? 1) - Number(a.attempt ?? 1));
/** A job or step conclusion that counts as a red. */
const RED = new Set(["failure", "timed_out", "startup_failure", "action_required"]);

/** A single check-runs response contains all jobs; page only when GitHub reports more. */
export function checkRunsForHead(repo, head, { get = curlGet } = {}) {
  const checks = [];
  let total = Infinity;
  for (let page = 1; checks.length < total; page++) {
    const body = get(`repos/${repo}/commits/${head}/check-runs?per_page=100&page=${page}`);
    if (!Array.isArray(body.check_runs) || !Number.isInteger(body.total_count)) throw new Error("check-runs answered no complete list");
    total = body.total_count;
    if (body.check_runs.length === 0 && checks.length < total) throw new Error("check-runs pagination ended early");
    checks.push(...body.check_runs);
  }
  return checks;
}

/** Group checks by Actions run, excluding other workflows by CI's own Scope and Quick job names. */
export function checkVerdict(checks, head) {
  const groups = new Map();
  for (const check of checks) {
    const id = /\/actions\/runs\/(\d+)/.exec(check.details_url ?? "")?.[1];
    if (!id) continue;
    const group = groups.get(id) ?? [];
    group.push(check); groups.set(id, group);
  }
  const runs = [...groups].filter(([, jobs]) => jobs.some((j) => j.name === "Scope" || j.name === "Quick gates"))
    .sort(([a], [b]) => BigInt(a) > BigInt(b) ? -1 : BigInt(a) < BigInt(b) ? 1 : 0);
  if (!runs.length) return { state: "unread", why: "no CI check run names this head" };
  const [run, allJobs] = runs[0];
  // An Actions rerun can retain prior check runs under the same run id. The newest check for each job names its current attempt.
  const latest = new Map();
  for (const job of allJobs) {
    const prior = latest.get(job.name);
    if (!prior || BigInt(job.id ?? 0) > BigInt(prior.id ?? 0)) latest.set(job.name, job);
  }
  const jobs = [...latest.values()];
  const reds = jobs.filter((j) => RED.has(j.conclusion));
  const url = jobs.find((j) => j.details_url)?.details_url?.replace(/\/job\/\d+.*$/, "") ?? null;
  const base = { run: Number(run), url, head };
  if (reds.length) return { ...base, state: "red", why: `run ${run} has failing jobs: ${reds.map((j) => j.name).join(", ")}` };
  if (jobs.some((j) => j.status !== "completed")) return { ...base, state: "unread", why: `run ${run} still has jobs in progress` };
  const view = { jobs: jobs.map((j) => ({ name: j.name, conclusion: j.conclusion })) };
  if (smallChecksOnly(view)) return { ...base, state: "unread", smallOnly: true, why: `run ${run} asked for the full run` };
  if (jobs.some((j) => j.conclusion === "cancelled")) return { ...base, state: "cancelled", why: `run ${run} was cancelled` };
  if (scopedOut(view)) return { ...base, state: "unread", why: `run ${run} skipped its test cells and witnesses no whole verdict` };
  if (!jobs.some((j) => CELL_JOB.test(j.name ?? "") && j.conclusion === "success")) return { ...base, state: "unread", why: `run ${run} has not run a test or witness cell` };
  if (!jobs.some((j) => j.name === "Quick gates" && j.conclusion === "success") ||
      !["Test", "Witnesses", ASK_JOB].every((name) => jobs.some((j) => j.name === name && ["success", "skipped"].includes(j.conclusion)))) return { ...base, state: "unread", why: `run ${run} has not completed its CI gates` };
  if (jobs.some((j) => !["success", "skipped", "neutral"].includes(j.conclusion))) return { ...base, state: "unread", why: `run ${run} has an unmeasured conclusion` };
  return { ...base, state: "green", why: `run ${run} completed successfully` };
}

/** The failing jobs of one run view (`gh run view <id> --json jobs`), each with its failing steps. */
export function failing(view) {
  return (view?.jobs ?? [])
    .filter((j) => RED.has(j.conclusion))
    .map((j) => ({ job: j.name, conclusion: j.conclusion, steps: (j.steps ?? []).filter((s) => RED.has(s.conclusion)).map((s) => s.name) }));
}

/** A gate step reads the cells beside it and fails because one of them failed: it names no cause of its own. */
const GATE_STEP = /^(merge )?gate\b/i;
/** A step that reaches the network for the tree itself: the checkout, a fetch, a clone, a submodule. Read off the step's name. */
const NETWORK_STEP = /checkout|fetch|clone|submodule/i;
/**
 * RED: NETWORK (talos.the-ci-read.weighs-what-ran): a red whose failed steps, gate steps set aside, all reach the network for the
 * tree, and at least one does. A failing job that names no failed step, or any other failed step, keeps the red a code red. Pure.
 */
export function networkRed(reds) {
  let reached = 0;
  for (const f of reds) {
    const own = f.steps.filter((s) => !GATE_STEP.test(s));
    if (own.length === 0 && f.steps.length === 0) return false;
    if (!own.every((s) => NETWORK_STEP.test(s))) return false;
    reached += own.length;
  }
  return reached > 0;
}

/** The test and witness cells a run carries; Scope skips them all where a push changed nothing they read. */
const CELL_JOB = /^(Test cell|Test$|Witness cell|Witnesses$)/;
/**
 * A SCOPED RUN WITNESSES NOTHING: a run view whose every cell job reads `skipped` (at least one standing), so its success says
 * nothing of the tree's suites. A view absent, or one naming no cell job, reads not scoped: the run's own word stands. Pure.
 */
export function scopedOut(view) {
  const cells = (view?.jobs ?? []).filter((j) => CELL_JOB.test(j.name ?? ""));
  return cells.length > 0 && cells.every((j) => j.conclusion === "skipped");
}

/** The last job of a gated push (ci.yml, THE GATED BRANCH): it dispatches the one full run, and answers success beside heavy jobs that stood aside. */
export const ASK_JOB = "Ask for the full run";
/**
 * SMALL CHECKS ONLY: a run view whose ask job succeeded and whose every cell job stood aside. A gated push reads so (its heavy
 * jobs stand aside by design and the dispatched run for the head carries the verdict), never green and never a whole verdict;
 * a run that skipped its cells by Scope's canon answer asked for nothing and reads by the scoped-green law (`scopedOut`). Pure.
 */
export function smallChecksOnly(view) {
  return (view?.jobs ?? []).some((j) => j.name === ASK_JOB && j.conclusion === "success") && scopedOut(view);
}

/** No job of the run began: the view lists none, or every job carries no start time (a run cancelled while it waited). A view absent reads false. Pure. */
export function noJobBegan(view) {
  return Array.isArray(view?.jobs) && view.jobs.every((j) => stampMs(j.startedAt) === null);
}

/** The newer head that covers a run: the newest run, of the same event where both name one, that names another head. Null where none stands. Pure. */
export function coveringRun(runs, own) {
  return [...runs].sort(byRunId).find((r) => Number(r.databaseId) > Number(own.databaseId) && r.headSha !== own.headSha
    && (own.event == null || r.event == null || r.event === own.event)) ?? null;
}

/**
 * THE NEAREST HEAD THAT RAN THE CELLS (talos.the-ci-read.weighs-what-ran): `scoped` names a green reading whose run skipped every
 * cell; `ancestry` lists `head`'s first-parent line, nearest first (`git rev-list --first-parent`), never ordered by a clock. A
 * head no run names, a scoped green, and a run a newer push cancelled clean measured nothing, so the walk steps past each; the
 * first head whose run ran its cells gives its verdict as the asked head's, `witness` naming it. Pure over `views`.
 */
export function witnessOf({ scoped, runs, ancestry, views = {} }) {
  for (const a of ancestry) {
    if (a === scoped.head) continue;
    const r = readVerdict({ runs, head: a, views });
    if (r.run === null) continue;
    const view = views[r.run];
    if (r.state === "green" && scopedOut(view)) continue;
    const own = runs.find((x) => x.databaseId === r.run);
    if (r.state === "unread" && own?.status === "completed") continue;
    const lead = `run ${scoped.run} skipped every test cell (Scope), so it witnesses nothing; the nearest first-parent head whose run ran them, ${a.slice(0, 10)} (run ${r.run}), reads ${r.state}`;
    return { ...r, head: scoped.head, why: `${lead}: ${r.why}`, scoped: scoped.run, witness: { head: a, run: r.run } };
  }
  return { ...scoped, state: "unread", why: `run ${scoped.run} skipped every test cell (Scope), so it witnesses nothing; no first-parent head the branch's runs name ran the test cells`, scoped: scoped.run, witness: null };
}

/**
 * Read the verdict for `head` off a branch's runs.
 *
 * @param runs   `gh run list --json databaseId,headSha,status,conclusion,url,attempt`, in any order
 * @param head   the full sha asked about
 * @param views  run views by `databaseId` (`gh run view --json jobs`); only the head's run and the last whole run get read
 */
export function readVerdict({ runs, head, views = {} }) {
  const newestFirst = [...runs].sort(byRunId);
  const own = newestFirst.find((r) => r.headSha === head) ?? null;
  // A run whose heavy jobs stood aside (a gated push, small checks only) is no whole verdict, whatever its conclusion says.
  const lastWhole = newestFirst.find((r) => r.status === "completed" && WHOLE.has(r.conclusion) && !smallChecksOnly(views[r.databaseId])) ?? null;
  const cancelledSince = lastWhole === null ? 0
    : newestFirst.slice(0, newestFirst.indexOf(lastWhole)).filter((r) => r.status === "completed" && !WHOLE.has(r.conclusion)).length;
  const last = lastWhole === null ? null : {
    run: lastWhole.databaseId, headSha: lastWhole.headSha, conclusion: lastWhole.conclusion, url: lastWhole.url ?? null,
    coversHead: lastWhole.headSha === head, cancelledSince, failing: failing(views[lastWhole.databaseId]),
  };

  let state, why, reds = [], extra = {};
  if (own === null) {
    state = "unread";
    why = `no ${runs.length === 0 ? "run stands on this branch" : "run names this head"}: nothing measured it`;
  } else {
    reds = failing(views[own.databaseId]);
    if (reds.length > 0) {
      state = "red";
      why = own.status === "completed" && WHOLE.has(own.conclusion)
        ? `run ${own.databaseId} completed ${own.conclusion}`
        : `run ${own.databaseId} reads ${own.status === "completed" ? own.conclusion : own.status}, and a job in it already failed`;
      if (networkRed(reds)) why = `red: network — every failed step reaches the network for the tree (checkout or fetch), attempt ${own.attempt ?? 1}; ${why}`;
    } else if (own.status !== "completed") {
      state = "unread"; why = `run ${own.databaseId} still reads ${own.status}: wait for it, and push nothing that cancels it`;
    } else if (own.conclusion === "success" && smallChecksOnly(views[own.databaseId])) {
      state = "unread"; extra = { smallOnly: true };
      why = `small checks only: run ${own.databaseId} stood its heavy jobs aside and asked for one full run; the dispatched run for this head carries the verdict`;
    } else if (own.conclusion === "success") {
      state = "green"; why = `run ${own.databaseId} completed success`;
    } else if (WHOLE.has(own.conclusion)) {
      // A whole red run whose jobs this reader was handed no view of: red, with the steps unread.
      state = "red"; why = `run ${own.databaseId} completed ${own.conclusion}; its jobs went unread`;
    } else if (own.conclusion === "cancelled" && noJobBegan(views[own.databaseId]) && coveringRun(runs, own) !== null) {
      // Cancelled with no job begun: a newer run took its place, and the verdict stands on that head.
      const by = coveringRun(runs, own);
      state = "unread"; extra = { coveredBy: by.headSha };
      why = `covered by the newer head ${String(by.headSha).slice(0, 10)} (run ${by.databaseId}): run ${own.databaseId} was cancelled before any job began`;
    } else {
      state = "unread"; why = `run ${own.databaseId} completed ${own.conclusion}: a newer push cancelled it before it measured this head`;
    }
  }
  return { ...extra, state, why, head, run: own?.databaseId ?? null, url: own?.url ?? null, attempt: own?.attempt ?? 1, network: networkRed(reds), failing: reds, last };
}

/** The driver a held-out job belongs to, read off its name (`Held-out · <driver>` or `Held-out · <driver>-<scenario>`). */
export function driverOf(jobName, drivers = DRIVERS.map((d) => d.driver)) {
  const m = /^Held-out · (.+)$/.exec(jobName ?? "");
  if (!m) return null;
  // The longest driver name wins, so a driver whose name opens another's never takes its cells.
  return [...drivers].sort((a, b) => b.length - a.length).find((d) => m[1] === d || m[1].startsWith(`${d}-`)) ?? null;
}

/** The held-out run's own fail-closed gate: the job that holds every cell's verdict against the cell list. */
export const MERGE_JOB = "Merge the cells";

/**
 * Each driver's result in one held-out run view, every driver named even where no job of it answered.
 *   success   every cell of the driver succeeded
 *   failure   a cell failed or timed out (each red cell named)
 *   running   no cell failed and one still runs or waits
 *   unread    no job of the driver stands in the view, or its cells got skipped or cancelled clean
 * `other` names every failing job that belongs to no driver (the plan, the image build, the merge gate).
 */
export function heldOutDrivers(view, drivers = DRIVERS.map((d) => d.driver)) {
  const jobs = view?.jobs ?? [];
  const entries = drivers.map((driver) => {
    const cells = jobs.filter((j) => driverOf(j.name, drivers) === driver);
    const red = cells.filter((j) => RED.has(j.conclusion)).map((j) => j.name.replace(/^Held-out · /, ""));
    const done = cells.filter((j) => j.status === "completed");
    let result;
    if (red.length > 0) result = "failure";
    else if (cells.length === 0) result = "unread";
    else if (done.length < cells.length) result = "running";
    else if (cells.every((j) => j.conclusion === "success")) result = "success";
    else result = "unread";
    return { driver, result, cells: cells.length, green: cells.filter((j) => j.conclusion === "success").length, red };
  });
  const other = jobs.filter((j) => driverOf(j.name, drivers) === null && RED.has(j.conclusion)).map((j) => ({ job: j.name, conclusion: j.conclusion }));
  // This reader cannot know how many cells the run's own head planned, so one green cell per driver proves
  // little. The run's merge gate knows: it read every planned cell, and only its success says none went missing.
  const gate = jobs.find((j) => j.name === MERGE_JOB)?.conclusion === "success";
  return { entries, other, gate };
}

/**
 * The third reading: what the held-out drivers say about `head`.
 *
 * @param runs    `gh run list --workflow held-out.yml --json databaseId,headSha,status,conclusion,url,attempt`
 * @param head    the full sha asked about
 * @param views   run views by `databaseId`; only the run shown gets read
 * @param behind  how many commits the shown run's head stands behind `head` (`git rev-list --count`), or null
 *                where the checkout cannot say
 */
export function readHeldOut({ runs, head, views = {}, behind = null }) {
  const newestFirst = [...runs].sort(byRunId);
  const shown = newestFirst.find((r) => r.headSha === head) ?? newestFirst[0] ?? null;
  if (shown === null) {
    return { state: "unread", why: "no held-out run stands on this branch: no container driver measured any head of it", head, run: null, runHead: null, coversHead: false, behind: null, url: null, drivers: heldOutDrivers(undefined).entries, other: [] };
  }
  const coversHead = shown.headSha === head;
  const { entries, other, gate } = heldOutDrivers(views[shown.databaseId]);
  const reds = entries.filter((r) => r.result === "failure");
  const ended = shown.status === "completed" ? shown.conclusion : shown.status;
  let state, why;
  if (!coversHead) {
    state = "unread";
    const gap = behind === null ? "a head this checkout cannot place against it" : behind === 0 ? "a head no commit behind it, and never this one" : `${behind} commit(s) behind it`;
    why = `no held-out run names this head; the newest (run ${shown.databaseId}, ${ended}) measured ${String(shown.headSha).slice(0, 9)}, ${gap}`;
  } else if (reds.length > 0 || other.length > 0) {
    state = "red"; why = `run ${shown.databaseId} reads ${ended}: ${[...reds.map((r) => r.driver), ...other.map((o) => o.job)].join(", ")} failed`;
  } else if (shown.status !== "completed") {
    state = "unread"; why = `run ${shown.databaseId} still reads ${shown.status}`;
  } else if (shown.conclusion === "success" && gate && entries.every((r) => r.result === "success")) {
    state = "green"; why = `run ${shown.databaseId} completed success, every driver green and its merge gate with them`;
  } else if (shown.conclusion === "success" && !entries.every((r) => r.result === "success")) {
    // A green run whose view names a driver with no green cell: the run measured less than the drivers.
    state = "unread"; why = `run ${shown.databaseId} completed success, and ${entries.filter((r) => r.result !== "success").map((r) => r.driver).join(", ")} answered no green cell in it`;
  } else if (shown.conclusion === "success") {
    state = "unread"; why = `run ${shown.databaseId} completed success, and its merge gate ("${MERGE_JOB}") answered no success: nothing says every planned cell ran`;
  } else if (WHOLE.has(shown.conclusion)) {
    state = "red"; why = `run ${shown.databaseId} completed ${shown.conclusion}; its jobs went unread`;
  } else {
    state = "unread"; why = `run ${shown.databaseId} completed ${shown.conclusion}: it measured this head in no whole way`;
  }
  return { state, why, head, run: shown.databaseId, runHead: shown.headSha, coversHead, behind: coversHead ? 0 : behind, url: shown.url ?? null, drivers: entries, other };
}

/** The third reading where the reader itself could not read the held-out runs: unread, with the reason. */
export function heldOutUnreadable(head, reason) {
  return { state: "unread", why: `the held-out runs could not be read (${reason})`, head, run: null, runHead: null, coversHead: false, behind: null, url: null, drivers: heldOutDrivers(undefined).entries, other: [] };
}

/** The third reading as the lines a person reads. */
export function renderHeldOut(h) {
  const lines = [`held-out: ${h.state.toUpperCase()} for ${String(h.head).slice(0, 9)} — ${h.why}`];
  if (h.url) lines.push(`  ${h.url}`);
  if (h.run !== null) {
    for (const d of h.drivers) {
      lines.push(`    ${d.driver}: ${d.result}${d.cells > 1 ? ` (${d.green}/${d.cells} cells)` : ""}${d.red.length ? ` — red: ${d.red.join(", ")}` : ""}`);
    }
    for (const o of h.other) lines.push(`    ${o.conclusion}: ${o.job}`);
  }
  if (h.state === "unreadable") lines.push("  UNREADABLE is no verdict: GitHub could not be reached. Run the reader again; it never stands for red or green.");
  if (h.state === "unread") lines.push("  UNREAD never reads as green: the CI workflow and the shards raise no container mesh and no browser weld.");
  return lines;
}

/** The verdict as the lines a person reads. */
export function render(v) {
  const short = (sha) => String(sha).slice(0, 9);
  const lines = [`ci-verdict: ${v.state.toUpperCase()} for ${short(v.head)} — ${v.why}`];
  if (v.state === "unreadable") return [...lines, "  UNREADABLE is no verdict: GitHub could not be reached. Run the reader again; it never stands for red or green."];
  if (v.url) lines.push(`  ${v.url}`);
  const reds = (list) => list.flatMap((f) => [`    ${f.conclusion}: ${f.job}`, ...f.steps.map((s) => `      step: ${s}`)]);
  lines.push(...reds(v.failing));
  if (v.last === null) lines.push("  the branch holds NO whole verdict: every run listed got cancelled or still runs");
  else if (!v.last.coversHead) {
    lines.push(`  last whole verdict the branch holds: ${v.last.conclusion.toUpperCase()} at ${short(v.last.headSha)} (run ${v.last.run}), `
      + `${v.last.cancelledSince} run(s) cancelled since`);
    if (v.last.url) lines.push(`  ${v.last.url}`);
    lines.push(...reds(v.last.failing));
  }
  if (v.state === "unread") lines.push("  UNREAD never reads as green: the shards run no package suite, no witness and no tool self-test.");
  return lines;
}

// ── THE FAILING NAMES: which tests failed in a run, read off its jobs' check-run annotations ─────────────────────────
// A run prints one annotation per failing test (tools/ci-annotations.mjs); the reader reads those names for the run and the
// whole run before it, and says which are new, which still fail and which are gone. Order rides run ids, never a clock.

/** The test names one job's annotations carry (each message reads `<file> > <test>`), plus how many the job's own cap left unnamed. Pure. */
/** What GitHub writes on a job its time limit stopped: the tests past that point never reported. */
const CUT_NOTE = /has timed out after|exceeded the maximum execution time/;
export function namesOfAnnotations(list) {
  const names = []; let unnamed = 0, cut = false;
  for (const a of Array.isArray(list) ? list : []) {
    const level = a?.annotation_level ?? a?.level;
    if (level !== undefined && level !== null && level !== "failure") continue;
    const title = String(a?.title ?? "").trim();
    if (!title && CUT_NOTE.test(String(a?.message ?? ""))) cut = true;
    if (!title) continue; // the generic "Process completed with exit code 1." names no test
    if (title === MORE_TITLE) { unnamed += Number(/^(\d+) more/.exec(String(a.message ?? ""))?.[1] ?? 1); continue; }
    names.push(String(a.message ?? title).trim());
  }
  return { names, unnamed, cut };
}

/**
 * New, still failing and gone, from the failing names of this run (`now`) and of the previous whole run (`before`). Pure.
 * `null` or an empty `now` reads UNREAD: a red run that named nothing says so and never reads as "nothing new". `before` null reads
 * unread (no baseline: the names of this run stand alone); `before` = [] reads a previous whole run that failed no test.
 * `partial` (a cell's cap left names unnamed) rides through, so a name missing from the list never reads as gone for certain.
 * `blind` holds this run's names from a cell the previous run cut short: absent there they read `unsure`, and blame no landing.
 */
export function diffNames({ now, before, partial = false, blind = [] }) {
  const set = (x) => (Array.isArray(x) ? [...new Set(x)].sort() : null);
  const n = set(now), b = set(before);
  if (n === null || n.length === 0) return { state: "unread", why: "its annotations name no test, so nothing can be said of new, still failing or gone", now: [], before: b, new: null, still: null, gone: null, unsure: null, partial };
  if (b === null) return { state: "no-baseline", why: "the previous whole run's failing test names went unread, so this run's names stand alone", now: n, before: null, new: null, still: null, gone: null, unsure: null, partial };
  const had = new Set(b), has = new Set(n), dim = new Set(blind);
  return { state: "read", why: partial ? "some names went unnamed (a cell's cap of ten, or its time limit), so a gone name may still fail" : "", now: n, before: b, new: n.filter((x) => !had.has(x) && !dim.has(x)), unsure: n.filter((x) => !had.has(x) && dim.has(x)), still: n.filter((x) => had.has(x)), gone: b.filter((x) => !has.has(x)), partial };
}

/** The failing names as the lines a person reads. */
export function renderNames(d) {
  if (d == null) return [];
  const head = `failing tests: run ${d.run}${d.previousRun != null ? ` against whole run ${d.previousRun}` : ""}`;
  if (d.state === "unread") return [`  ${head} — names went unread: ${d.why}`];
  const list = (label, xs) => [`    ${label} (${xs.length}):`, ...xs.map((x) => `      ${x}`)];
  if (d.state === "no-baseline") return [`  ${head} — ${d.why}`, ...list("failing now", d.now)];
  return [`  ${head}${d.why ? ` — ${d.why}` : ""}`, ...list("new", d.new), ...(d.unsure?.length ? list("unsure, their cell got cut short in the run before", d.unsure) : []), ...list("still failing", d.still), ...list("gone", d.gone)];
}

export const exitOf = (state) => ({ green: 0, red: 1, unread: 2, unreadable: 4 })[state];

/** Whether a failed `gh`/`git` call says GitHub could not be reached ("unreadable": read again) or the question is wrong ("hard"). */
export function classifyFailure(err) {
  if (err?.code === "ENOENT") return "hard";
  const text = `${err?.stderr ?? ""}\n${err?.message ?? ""}\n${err?.code ?? ""}`;
  if (err?.killed || err?.signal === "SIGTERM" || err?.code === "ETIMEDOUT") return "unreadable";
  // An explicit HTTP status decides before any word in the text: a 404 that names `timeout.yml` is still a 404.
  const status = /HTTP (\d{3})/.exec(text);
  if (status) return Number(status[1]) >= 500 || Number(status[1]) === 429 ? "unreadable" : "hard";
  if (/Bad Gateway|Service Unavailable|Gateway Time-?out|timed? ?out|timeout|ETIMEDOUT|ECONN\w*|EAI_AGAIN|ENOTFOUND|no such host|could not resolve host|dial tcp|network is unreachable|connection (reset|refused|closed)|TLS handshake|rate limit|error connecting to|check your internet connection|githubstatus|unexpected EOF/i.test(text)) return "unreadable";
  return "hard";
}

const MIN = 60000;
const stampMs = (t) => { if (t === "0001-01-01T00:00:00Z") return null; const ms = Date.parse(t ?? ""); return Number.isFinite(ms) ? ms : null; };

/** Job minutes from one run view: `{ minutes, criticalMin, partial, jobs }`, or `null` where no view stands. */
export function jobMinutes(view) {
  if (!view || !Array.isArray(view.jobs)) return null;
  let total = 0, first = Infinity, last = -Infinity, partial = false, counted = 0;
  for (const j of view.jobs) {
    if (j.conclusion === "skipped") continue;
    const a = stampMs(j.startedAt), b = stampMs(j.completedAt);
    if (j.status !== "completed" || a === null || b === null) { partial = true; continue; }
    total += (b - a) / MIN; first = Math.min(first, a); last = Math.max(last, b); counted++;
  }
  const round = (x) => Math.round(x * 10) / 10;
  return { minutes: round(total), criticalMin: counted ? round((last - first) / MIN) : 0, partial, jobs: view.jobs.length };
}

/** The job-minutes line; `partial` never prints a figure that could pass for the whole. */
export function renderJobMinutes(jm) {
  if (jm === null || jm === undefined) return "job-minutes: unread (the run's jobs endpoint stayed unreadable)";
  if (jm.partial) return `job-minutes: partial (a job in the run has no completion time yet; the finished jobs alone sum to ${jm.minutes})`;
  return `job-minutes: ${jm.minutes.toFixed(1)} (critical path ${jm.criticalMin.toFixed(1)} min)`;
}

/** The verdict where the reader could not reach GitHub for every one of its reads. */
export function unreadableVerdict(head, reason) {
  return { state: "unreadable", why: `GitHub could not be read (${reason}); this is no verdict, so it never stands for red or green`, head, run: null, url: null, failing: [], last: null };
}

/** The held-out reading where GitHub could not be reached. */
export function heldOutDark(head, reason) {
  return { ...heldOutUnreadable(head, reason), state: "unreadable", why: `GitHub could not be read for the held-out runs (${reason})` };
}

/** The held-out reading from the run's own conclusion alone, where its jobs endpoint stayed unreadable. */
export function heldOutByConclusion({ runs, head }) {
  const run = [...runs].sort(byRunId).find((r) => r.headSha === head);
  const base = heldOutUnreadable(head, "no held-out run names this head");
  if (!run) return base;
  const note = "run conclusion only; its jobs endpoint stayed unreadable";
  const out = { ...base, run: run.databaseId, runHead: run.headSha, coversHead: true, behind: 0, url: run.url ?? null };
  if (run.status !== "completed") return { ...out, state: "unread", why: `run ${run.databaseId} still reads ${run.status} (${note})` };
  if (run.conclusion === "success") return { ...out, state: "green", why: `run ${run.databaseId} completed success (${note})` };
  if (WHOLE.has(run.conclusion)) return { ...out, state: "red", why: `run ${run.databaseId} completed ${run.conclusion} (${note})` };
  return { ...out, state: "unread", why: `run ${run.databaseId} completed ${run.conclusion}: it measured this head in no whole way (${note})` };
}

const defaultSh = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 }).trim();
const FIELDS = "databaseId,headSha,status,conclusion,url,attempt,event";
/** Jobs worth an annotation read: red ones with a database id, setting aside a job whose only failed steps are gates (they name no test). Pure. */
export function namingJobs(view, cap = 12) {
  return (view?.jobs ?? []).filter((j) => RED.has(j.conclusion) && j.databaseId != null
    && !((j.steps ?? []).filter((s) => RED.has(s.conclusion)).length > 0 && (j.steps ?? []).filter((s) => RED.has(s.conclusion)).every((s) => GATE_STEP.test(s.name)))).slice(0, cap);
}

/** The failing names of one whole run: null where unread; [] where the run itself succeeded. Reads only the run's failing jobs' annotations. */
function namesOfRun({ sh, run, view }) {
  if (run.conclusion === "success") return { names: [], unnamed: 0, cells: new Map(), cut: new Set() };
  if (!view) return null;
  const names = [], cells = new Map(); let unnamed = 0;
  // A cell its time limit stopped, or that got cancelled, never reported the tests past that point.
  const cut = new Set((view.jobs ?? []).filter((j) => j.conclusion === "cancelled").map((j) => j.name));
  for (const j of namingJobs(view)) {
    try {
      const got = namesOfAnnotations(JSON.parse(sh("gh", annotationsArgs(j.databaseId))));
      names.push(...got.names); unnamed += got.unnamed;
      for (const name of got.names) cells.set(name, j.name);
      if (got.cut) cut.add(j.name);
    } catch { /* a job whose annotations stayed unreadable adds no name; an empty answer reads unread below */ }
  }
  return names.length === 0 ? null : { names, unnamed, cells, cut };
}

const reasonOf = (e) => String(e?.stderr || e?.message || e).trim().split("\n")[0].slice(0, 200);

/** One whole reading of `head`. A call that reads UNREADABLE marks its failure `dark` and hands it up; a hard failure throws as it stands. */
async function readOnce({ sh, branch, head, opt }) {
  const settle = async (fn) => {
    try { return fn(); } catch (e) {
      if (classifyFailure(e) !== "unreadable") throw e;
      throw Object.assign(e, { dark: true });
    }
  };
  const list = (workflow, withSha) => settle(() => JSON.parse(sh("gh", ["run", "list", "--branch", branch, "--workflow", workflow, "--limit", opt.limit, ...(withSha ? ["--commit", head] : []), "--json", FIELDS])));
  // The branch list holds a window; a head older than it is asked for by its sha.
  const runsFor = async (workflow) => {
    const runs = await list(workflow, false);
    if (runs.some((r) => r.headSha === head)) return runs;
    const own = await list(workflow, true);
    return [...runs, ...own.filter((r) => !runs.some((x) => x.databaseId === r.databaseId))];
  };
  const viewOf = async (id) => {
    try { return await settle(() => JSON.parse(sh("gh", ["run", "view", String(id), "--json", "jobs"]))); }
    catch (e) { if (e.dark) return null; throw e; }
  };

  let runs;
  try {
    runs = await runsFor(opt.workflow);
    // A branch that holds no run at all may not exist: a typo would read unread at every run. A 404 here is a hard read.
    if (runs.length === 0) await settle(() => sh("gh", ["api", `repos/{owner}/{repo}/branches/${encodeURI(branch)}`, "--jq", ".name"]));
  } catch (e) { if (e.dark) { const reason = reasonOf(e); return { v: unreadableVerdict(head, reason), heldOut: heldOutDark(head, reason), jm: null }; } throw e; }
  const first = readVerdict({ runs, head });
  const views = {}; let jobsDark = false;
  for (const id of new Set([first.run, first.last?.run])) {
    if (id == null) continue;
    const view = await viewOf(id);
    if (view === null) { if (id === first.run) jobsDark = true; } else views[id] = view;
  }
  let v = readVerdict({ runs, head, views });
  // A last whole verdict that read small checks only passes aside for the one before it: each such step reads one more view.
  for (let i = 0; i < 6 && v.last && !(v.last.run in views); i++) {
    const view = await viewOf(v.last.run);
    if (view === null) break;
    views[v.last.run] = view;
    v = readVerdict({ runs, head, views });
  }
  if (jobsDark && v.run !== null) v.why += " (run conclusion only; its jobs endpoint stayed unreadable)";
  // A GREEN THAT RAN NO CELL WITNESSES NOTHING: walk the first-parent line to the nearest head whose run ran them.
  if (v.state === "green" && scopedOut(views[v.run])) {
    let ancestry = [];
    try { ancestry = sh("git", ["rev-list", "--first-parent", `--max-count=${Number(opt.limit) + 1}`, head]).split("\n").map((x) => x.trim()).filter(Boolean); }
    catch (e) { v = { ...v, state: "unread", why: `run ${v.run} skipped every test cell (Scope), and this tree could not walk ${head.slice(0, 10)}'s first-parent line (${reasonOf(e)})`, scoped: v.run, witness: null }; }
    if (v.state === "green") {
      // Views get read nearest first, and the read stops at the first head the walk would take as its witness.
      for (const a of ancestry.filter((x) => x !== head)) {
        const id = readVerdict({ runs, head: a }).run;
        if (id == null) continue;
        if (!(id in views)) { const view = await viewOf(id); if (view !== null) views[id] = view; }
        if (witnessOf({ scoped: v, runs, ancestry: [a], views }).witness) break;
      }
      v = witnessOf({ scoped: v, runs, ancestry, views });
    }
  }
  const jm = first.run !== null && views[first.run] ? jobMinutes(views[first.run]) : null;

  // THE NAMES: only a red run's failing jobs, and only this run and the whole run before it (anonymous reads allow sixty an hour).
  let names = null;
  const subject = v.state === "red" && v.run !== null ? v.run : (v.last && v.last.failing.length > 0 ? v.last.run : null);
  if (subject !== null) {
    try {
      const byId = (id) => runs.find((r) => r.databaseId === id);
      // A gated push's small checks end in success and ran no test, so the run before it reads among runs of its own event.
      const event = byId(subject)?.event;
      const previous = [...runs].sort(byRunId).find((r) => Number(r.databaseId) < Number(subject) && (event == null || r.event == null || r.event === event) && r.status === "completed" && WHOLE.has(r.conclusion)) ?? null;
      const now = namesOfRun({ sh, run: byId(subject), view: views[subject] });
      // The previous run needs no read where this run named nothing: the diff would read unread whatever it held.
      let before = null;
      if (previous !== null && now !== null) before = namesOfRun({ sh, run: previous, view: previous.conclusion === "success" ? null : (views[previous.databaseId] ?? await viewOf(previous.databaseId)) });
      names = { run: subject, previousRun: previous?.databaseId ?? null, previousHead: previous?.headSha ?? null, ...diffNames({ now: now?.names ?? null, before: before?.names ?? null,
        partial: (now?.unnamed ?? 0) + (before?.unnamed ?? 0) > 0 || (now?.cut.size ?? 0) > 0, blind: [...(now?.cells ?? [])].filter(([, cell]) => before?.cut.has(cell)).map(([name]) => name) }) };
    } catch { names = null; }
  }

  // The third reading says and never blocks: a failure to read IT leaves the CI reading where it stands.
  let heldOut;
  try {
    const heldRuns = await runsFor(opt.heldOut);
    const firstHeld = readHeldOut({ runs: heldRuns, head });
    if (firstHeld.run === null) heldOut = firstHeld;
    else {
      const view = await viewOf(firstHeld.run);
      if (view === null && firstHeld.coversHead) heldOut = heldOutByConclusion({ runs: heldRuns, head });
      else {
        let behind = null;
        if (!firstHeld.coversHead) { try { behind = Number(sh("git", ["rev-list", "--count", `${firstHeld.runHead}..${head}`])); } catch { behind = null; } }
        heldOut = readHeldOut({ runs: heldRuns, head, views: view === null ? {} : { [firstHeld.run]: view }, behind });
      }
    }
  } catch (err) {
    heldOut = err.dark ? heldOutDark(head, reasonOf(err)) : Object.assign(heldOutUnreadable(head, reasonOf(err)), { hard: true });
  }
  return { v, heldOut, jm, jobsDark, names };
}

/**
 * The push branch patterns `held-out.yml` raises runs on (`!` negates, the last match wins), read off the workflow itself; `[]`
 * where the workflow carries no push trigger (by hand alone, collapse K6: no branch gets a run on its own); null where unreadable.
 */
export function heldOutBranchPatterns(file = join(dirname(fileURLToPath(import.meta.url)), "..", ".github", "workflows", "held-out.yml")) {
  try {
    const text = readFileSync(file, "utf8");
    const m = /^on:\s*\n\s+push:\s*\n\s+branches:\s*\[([^\]]*)\]/m.exec(text);
    if (m) return m[1].split(",").map((x) => x.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
    return /^on:\s*\n(?:\s{2}\S.*\n)*?\s{2}push:/m.test(text) ? null : [];
  } catch { return null; }
}
/** Whether any held-out driver will ever measure `branch`: false only where the workflow's push patterns exclude it. */
export function heldOutMeasures(branch, patterns) {
  if (!patterns) return true;
  let on = false;
  for (const p of patterns) {
    const neg = p.startsWith("!"), g = neg ? p.slice(1) : p;
    const re = new RegExp(`^${g.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\u0000/g, ".*")}$`);
    if (re.test(branch)) on = !neg;
  }
  return on;
}

/** The door: returns the exit code. `sh`, `log` and `err` inject, so a test plants a recorded reading. */
// A floor with no `gh` (the forge image) reads the same three calls over GitHub's REST door (tools/gh-rest.mjs).
const doorSh = () => (ghStands() ? defaultSh : restSh(defaultSh));
export async function main(argv, { sh = doorSh(), log = console.log, err = console.error, heldOutPatterns = heldOutBranchPatterns() } = {}) {
  const arg = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback; };
  const opt = { workflow: arg("workflow", "CI"), heldOut: arg("held-out", "held-out.yml"), limit: arg("limit", "30") };
  let r, branch;
  try {
    const namedBranch = arg("branch", null);
    branch = namedBranch ?? sh("git", ["rev-parse", "--abbrev-ref", "HEAD"]);
    if (namedBranch === null && branch === "HEAD") throw new Error("detached HEAD: name --branch");
    const head = sh("git", ["rev-parse", arg("head", "HEAD")]);
    r = await readOnce({ sh, branch, head, opt });
    // A branch no held-out driver will ever measure (held-out.yml's push patterns exclude it) says so beside its UNREAD
    // third reading, so no caller reads again for a held-out run that cannot come. The reading stays UNREAD, never green.
    if (!heldOutMeasures(branch, heldOutPatterns) && r.heldOut.state === "unread") r.heldOut = { ...r.heldOut, why: `${r.heldOut.why}; held-out.yml raises no run on this branch, so no driver will measure it`, never: true };
  } catch (e) {
    err(`ci-verdict: could not read — ${reasonOf(e)}`);
    return 3;
  }
  const { v, heldOut, jm, names } = r;
  log(argv.includes("--json") ? JSON.stringify({ branch, ...v, heldOut, jobMinutes: jm, failingNames: names }, null, 2)
    : [`ci-verdict: branch ${branch}`, ...render(v), ...renderNames(names), ...(v.state === "unreadable" || r.jobsDark ? [] : [renderJobMinutes(jm)]), ...(r.jobsDark ? [renderJobMinutes(null)] : []), ...renderHeldOut(heldOut)].join("\n"));
  // The third reading only says: the exit code follows the CI workflow's reading alone.
  return exitOf(v.state);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.exit(await main(process.argv.slice(2)));
