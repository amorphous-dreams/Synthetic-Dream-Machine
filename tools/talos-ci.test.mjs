// talos-ci — the hand that asks GitHub for Talos, over a planted repository and a planted GitHub: each finished run lands once and
// whole, an hour cut short and a wiki asleep ask nothing twice, and a trunk at rest spends no request. What the wiki makes of a
// laid run stands proven in packages/lararium-tw5/tests/talos-pass.test.ts.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { ASK_FULL, LOOK_PAUSE_MS, ciKeeper, owedRuns, restsAt, tell } from "./talos-ci.mjs";
import { RUN } from "../packages/lararium-tw5/src/talos-ci.ts";

const reading = (databaseId, conclusion, more = {}) => ({ databaseId, headSha: `h${databaseId}`, attempt: 1, event: "workflow_dispatch", status: conclusion ? "completed" : "in_progress", conclusion: conclusion ?? "", ...more });

test("runs land in order: a cancelled run leaves the line, one still running holds those behind it, each kind reads against its own, a rerun reads against the run before it, and an empty wiki takes the last two", () => {
  const said = ({ owed, flies }) => [owed.map((o) => `${o.run.databaseId}<${o.before?.databaseId ?? "none"}`), flies];
  const runs = [reading(9, "failure"), reading(8, null), reading(7, "failure"), reading(6, "cancelled"), reading(5, "success"), reading(4, "failure"), reading(3, "success", { event: "push" })];
  assert.deepEqual(said(owedRuns(runs, [])), [["3<none", "5<none", "7<5"], true]);
  const laid = [{ event: "workflow_dispatch", run: "5", attempt: "1", head: "h5" }, { event: "push", run: "3", attempt: "1", head: "h3" }];
  assert.deepEqual(said(owedRuns(runs, laid)), [["7<5"], true]);
  assert.deepEqual(said(owedRuns([reading(5, "failure", { attempt: 2 })], [...laid, { event: "workflow_dispatch", run: "4", attempt: "1", head: "h4" }])), [["5<4"], false]);
});

test("a trunk rests on what its runs say and on no stretch of quiet: an unlisted run, and a full run asked for and not yet listed, keep the hand looking", async () => {
  const at = (more) => reading(2, "success", { event: "push", headSha: "tip", ...more }), full = (conclusion) => reading(3, conclusion, { headSha: "tip" });
  const rests = (runs, asked) => restsAt("tip", runs, async () => asked ?? assert.fail("no job read is owed"));
  assert.equal(await rests([reading(1, "success", { event: "push" })]), false, "the head's own push run stands unlisted");
  assert.equal(await rests([at()], true), false, "the full run it asked for stands unlisted");
  assert.equal(await rests([at()], false), true, "canon alone moved, so none was asked for");
  assert.equal(await rests([at({ conclusion: "failure" })]), true);
  assert.equal(await rests([at(), full(null)]), false);
  assert.equal(await rests([at(), full("failure")]), true);
  assert.match(readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8"), new RegExp(`^    name: ${ASK_FULL}$`, "m"));
});

test("a red run lands whole once: an hour cut short and a wiki asleep keep what GitHub said, its makers read off the merges between the two heads, and a trunk at rest spends no request", async (t) => {
  const mirror = mkdtempSync(join(tmpdir(), "talos-ci-"));
  t.after(() => rmSync(mirror, { recursive: true, force: true }));
  const g = (...args) => execFileSync("git", ["-C", mirror, "-c", "user.name=t", "-c", "user.email=t@t", ...args], { encoding: "utf8" });
  g("init", "-q"); g("remote", "add", "origin", "https://github.com/o/r.git");
  const step = (subject) => { g("commit", "-q", "--allow-empty", "-m", subject); g("update-ref", "refs/remotes/origin/develop", "HEAD"); return g("rev-parse", "HEAD").trim(); };
  const first = step("base");
  const merged = step("Merge remote-tracking branch 'origin/bench/ahi/one.two.three' into develop");
  const head = step("the landing's bake");

  const rest = (id, conclusion, sha) => ({ id, head_sha: sha, status: "completed", conclusion, html_url: `u${id}`, event: "workflow_dispatch" });
  const job = (id, name, conclusion, step) => ({ id, name, status: "completed", conclusion, steps: step ? [{ name: step, conclusion: "failure" }] : [] });
  const note = (title, message) => ({ title, message, annotation_level: "failure" });
  const answers = {
    runs: { workflow_runs: [rest(2, "failure", head), rest(1, "success", first)] },
    "actions/runs/2/jobs": { jobs: [job(21, "Test cell a", "failure", "Run tests"), job(22, "E2E", "failure", "Run shard"), job(23, "Test", "failure", "Gate on every cell"), job(24, "Quick gates", "success"), job(25, "Witness cell", "cancelled")] },
    "check-runs/21/": [note("breaks", "a.test.ts > breaks")],
    "check-runs/22/": [note("seen", "s.spec.ts > seen"), { title: "", message: "The job running on runner X has exceeded the maximum execution time of 30 minutes.", annotation_level: "failure" }],
  };
  const asked = [], wiki = new Map(), waits = [];
  let room = 3, asleep = false;
  const settle = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setTimeout(r, 5)); };
  const keeper = ciKeeper({
    mirrors: async () => [{ at: { forge: "node", repo: "r" }, mirror }], trunk: async () => "develop", laid: async () => [...wiki.values()], say: () => {},
    git: async (args) => execFileSync("git", args, { encoding: "utf8" }),
    get: (path) => {
      if (room-- <= 0) throw Object.assign(new Error("HTTP 429"), { status: 429, wait: 3000 });
      const key = Object.keys(answers).find((k) => path.includes(k === "runs" ? "workflows/ci.yml/runs" : k)); asked.push(key); return answers[key];
    },
    put: async (title, fields) => { if (asleep) throw new Error("the house stands down"); wiki.set(title, { title, ...fields }); },
    later: (work, ms) => { waits.push({ work, ms }); },
  });
  const next = async () => { waits.shift().work(); await settle(); };

  await keeper.wake();
  assert.deepEqual([...wiki.keys()], [`${RUN}1-1`], "a green lands on the list alone; a red read in part lands nothing");
  assert.equal(waits[0].ms, 3000_000, "the next look waits as long as GitHub names");
  await keeper.wake();
  assert.equal(asked.length, 3, "a wake inside the pause asks nothing");
  room = Infinity; asleep = true;
  await next();
  asleep = false;
  await next();
  assert.deepEqual(asked.filter((k) => k !== "runs"), ["actions/runs/2/jobs", "check-runs/21/", "check-runs/22/"], "each answer is asked for once");
  const { jobs, ...run } = wiki.get(`${RUN}2-1`);
  assert.deepEqual(run, { title: `${RUN}2-1`, tags: "ci-run", run: "2", attempt: "1", event: "workflow_dispatch", conclusion: "failure", head, url: "u2", forge: "node", repo: "r", target: "develop",
    before: `${RUN}1-1`, "before-head": first, landed: `bench/ahi/one.two.three@${g("rev-parse", "--short", merged).trim()}` });
  assert.deepEqual(JSON.parse(jobs), [
    { job: "Test cell a", conclusion: "failure", steps: ["Run tests"], tests: ["a.test.ts > breaks"] },
    { job: "E2E", conclusion: "failure", steps: ["Run shard"], tests: ["s.spec.ts > seen"], cut: true },
    { job: "Test", conclusion: "failure", steps: ["Gate on every cell"] }, { job: "Witness cell", conclusion: "cancelled", steps: [] }]);

  // the head's full run stands finished and laid, so the trunk rests until it moves
  const spent = asked.length;
  while (waits.length) await next();
  await keeper.wake();
  assert.equal(asked.length, spent, "a trunk at rest spends no request");
  assert.equal(waits.length, 0);
  step("moved"); await keeper.wake();
  assert.equal(asked.length, spent + 1);
  assert.equal(waits[0].ms, LOOK_PAUSE_MS);
});

test("a word rides the msg door from Talos's shrine, naming the run that caused it; a door that says no throws", async () => {
  const sent = []; let ok = true;
  const ask = async (cmd, args) => { sent.push([cmd, ...args]); return { stdout: JSON.stringify({ ok }) }; };
  await tell({ to: "ahi/one.two.three", cause: `${RUN}2-1`, note: "red" }, { ask });
  assert.deepEqual(sent, [["lares", "msg", "stream=talos", "from=lar://forge/ha.ka.ba/shrine/sprite/talos", "to=ahi/one.two.three", "caused-by=lar://forge/ha.ka.ba/shrine/sprite/talos/run-2-1", "note=red", "json=true"]]);
  ok = false;
  await assert.rejects(tell({ to: "ahi", cause: "c", note: "n" }, { ask }), /msg refused/);
});
