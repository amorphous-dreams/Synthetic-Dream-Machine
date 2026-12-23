// gh-rest answers ci-verdict's three gh reads over REST, in gh's own field names, with no network here: `get` rides a port.
import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { askOnce, finishedAnswers, repoOf, restSh, jobReading, runReading, annotationsArgs, curlGet } from "./gh-rest.mjs";
import { classifyFailure, main } from "./ci-verdict.mjs";

test("the origin names the repository, ssh or https", () => {
  assert.equal(repoOf("git@github.com:amorphous-dreams/Synthetic-Dream-Machine.git"), "amorphous-dreams/Synthetic-Dream-Machine");
  assert.equal(repoOf("https://github.com/o/r"), "o/r");
  assert.equal(repoOf("/tmp/origin.git"), null);
});

const HEAD = "a".repeat(40);
const runs = [{ id: 9, head_sha: HEAD, status: "completed", conclusion: "success", created_at: "2026-12-17T08:00:00Z", html_url: "u9" }];
const jobs = [{ id: 5, name: "Test", status: "completed", conclusion: "success", started_at: "2026-12-17T08:00:00Z", completed_at: "2026-12-17T08:03:00Z", steps: [{ name: "s", status: "completed", conclusion: "success", number: 1 }] }];

test("rate limiting reports the allowance reset from response headers", () => {
  assert.throws(() => curlGet("x", { env: {}, exec: () => 'HTTP/2 403\r\nx-ratelimit-reset: 1760000000\r\n\r\n{"message":"API rate limit exceeded"}\n403' }), /HTTP 429; allowance resets at 2025-10-09T08:53:20.000Z/);
});

function fake() {
  const asked = [];
  const get = (path) => {
    asked.push(path);
    if (path.endsWith("/actions/workflows?per_page=100")) return { workflows: [{ name: "CI", id: 42 }] };
    if (/actions\/workflows\/[^/]+\/runs/.test(path)) return { workflow_runs: path.includes("/42/") ? runs : [] };
    if (path.endsWith("/jobs?per_page=100")) return { jobs };
    if (path.includes("/branches/")) return { name: "develop" };
    throw Object.assign(new Error("HTTP 404"), { stderr: "HTTP 404" });
  };
  const fallback = (cmd, args) => {
    if (cmd === "git" && args[0] === "remote") return "git@github.com:o/r.git";
    if (cmd === "git" && args[0] === "rev-parse") return args[1] === "HEAD" ? HEAD : args[1];
    throw new Error(`unplanted ${cmd} ${args.join(" ")}`);
  };
  return { asked, sh: restSh(fallback, { get }) };
}

test("gh's run list, run view and api read over REST in gh's field names; a display name resolves to its workflow id once", () => {
  const { asked, sh } = fake();
  assert.deepEqual(JSON.parse(sh("gh", ["run", "list", "--branch", "develop", "--workflow", "CI", "--limit", "30", "--commit", HEAD, "--json", "x"])), runs.map(runReading));
  assert.match(asked.at(-1), /^repos\/o\/r\/actions\/workflows\/42\/runs\?branch=develop&per_page=30&head_sha=a+$/);
  sh("gh", ["run", "list", "--branch", "develop", "--workflow", "held-out.yml", "--limit", "30", "--json", "x"]);
  assert.match(asked.at(-1), /workflows\/held-out\.yml\/runs/, "a file name passes as it stands");
  assert.equal(asked.filter((p) => p.endsWith("workflows?per_page=100")).length, 1, "the workflow list reads once");
  assert.deepEqual(JSON.parse(sh("gh", ["run", "view", "9", "--json", "jobs"])), { jobs: jobs.map(jobReading) });
  assert.equal(jobReading(jobs[0]).completedAt, "2026-12-17T08:03:00Z");
  assert.equal(sh("gh", ["api", "repos/{owner}/{repo}/branches/develop", "--jq", ".name"]), "develop");
});

test("ci-verdict reads green over the REST door, and a rate-limited read classifies unreadable, never hard", async () => {
  const { sh } = fake();
  const out = [];
  assert.equal(await main(["--branch", "develop", "--head", HEAD, "--json"], { sh, log: (l) => out.push(l), err: () => {}, heldOutPatterns: [] }), 0);
  assert.equal(JSON.parse(out[0]).state, "green");
  assert.equal(classifyFailure(Object.assign(new Error("HTTP 429: rate limit"), { stderr: "HTTP 429" })), "unreadable");
  assert.equal(classifyFailure(Object.assign(new Error("HTTP 404: nope"), { stderr: "HTTP 404" })), "hard");
});

test("a job carries its id (a job's check-run id equals its job id), and its annotations read over REST beside the others", () => {
  assert.equal(jobReading({ id: 77, name: "Test cell node-a", steps: [] }).databaseId, 77);
  assert.deepEqual(annotationsArgs(77), ["api", "repos/{owner}/{repo}/check-runs/77/annotations?per_page=100"]);
  const note = { path: "t.test.ts", title: "a > b", message: "t.test.ts > a > b", annotation_level: "failure" };
  const asked = [];
  const sh = restSh((cmd, args) => { if (cmd === "git") return "git@github.com:o/r.git"; throw new Error(`unplanted ${cmd} ${args}`); }, { get: (p) => { asked.push(p); return [note]; } });
  assert.deepEqual(JSON.parse(sh("gh", annotationsArgs(77))), [note]);
  assert.equal(asked[0], "repos/o/r/check-runs/77/annotations?per_page=100");
});

test("a job's annotations get asked for once, a refusal rests nowhere, and the oldest entries leave first", () => {
  const home = mkdtempSync(join(tmpdir(), "ci-read-"));
  try {
    const asked = []; let refuse = true;
    const get = askOnce((path) => { asked.push(path); if (refuse) throw new Error("HTTP 429"); return [{ title: path }]; }, finishedAnswers({ home, most: 2 }));
    const notes = (id) => get(`repos/o/r/check-runs/${id}/annotations?per_page=100`);
    assert.throws(() => notes(7)); refuse = false;
    assert.deepEqual(notes(7), notes(7));
    assert.equal(asked.length, 2);
    get("repos/o/r/actions/runs/7/jobs"); get("repos/o/r/actions/runs/7/jobs");
    assert.equal(asked.length, 4, "a rerun gives one run new jobs, so its job list gets asked for each time");
    notes(8); notes(9); notes(7);
    assert.equal(asked.length, 7, "7 left when 9 came");
  } finally { rmSync(home, { recursive: true, force: true }); }
});
