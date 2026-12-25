// talos-side — the hand that runs a head's named tests in the cloud, over a real git remote and a planted GitHub: the ref only moves
// forward, a turn pushes once, and what GitHub said lands whole.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { headsOf, matrixOf, runFiles, readReport } from "./side-cells.mjs";
import { SIDE_REF, nearestTest, sideKeeper } from "./talos-side.mjs";
import { sideJob, UNNAMED } from "../packages/lararium-tw5/dist/talos-side.js";

const MESH = "packages/lararium-mesh/tests/a-face.test.ts", TOOL = "tools/x.test.mjs", BRANCH = "bench/ahi/a.b.c";
/** A bare remote holding a trunk and one bench head two landings behind it, and the forge's mirror of it. */
function planted(t) {
  const root = mkdtempSync(join(tmpdir(), "talos-side-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const remote = join(root, "o", "r.git"), work = join(root, "work"), mirror = join(root, "mirror.git");
  const env = { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };
  const g = (args, more) => execFileSync("git", args, { encoding: "utf8", env: { ...env, ...more }, stdio: ["ignore", "pipe", "pipe"] });
  g(["init", "-q", "--bare", remote]); g(["init", "-q", "-b", "develop", work]); g(["init", "-q", "--bare", mirror]);
  g(["-C", mirror, "remote", "add", "origin", remote]); g(["-C", work, "remote", "add", "origin", remote]);
  const commit = (files, subject) => { for (const f of files) { mkdirSync(dirname(join(work, f)), { recursive: true }); writeFileSync(join(work, f), subject); } g(["-C", work, "add", "-A"]); g(["-C", work, "commit", "-q", "--allow-empty", "-m", subject]); return g(["-C", work, "rev-parse", "HEAD"]).trim(); };
  const sha = commit([MESH, TOOL, "src/a.ts"], "base");
  g(["-C", work, "push", "-q", "origin", `HEAD:refs/heads/${BRANCH}`]);
  commit([], "one"); const trunk = commit([], "two");
  g(["-C", work, "push", "-q", "origin", "HEAD:refs/heads/develop"]);
  const side = () => g(["-C", remote, "for-each-ref", "--format=%(objectname)", SIDE_REF]).trim();
  return { g, remote, mirror, sha, trunk, side, plan: (at = side()) => JSON.parse(g(["-C", remote, "show", `${at}:side-plan.json`])) };
}
/** The keeper over that ground: `record` stands for the wiki's one tiddler, `github` answers by path. */
function keeperOver(p, asked, github = () => assert.fail("nothing to ask yet")) {
  const at = { forge: "node", repo: "r" }, record = { title: "side", turn: "1", heads: JSON.stringify(asked), ...at }, waits = [], spent = [], lines = [];
  const fresh = () => sideKeeper({
    record: async () => record, mirrors: async () => [{ at, mirror: p.mirror }], trunk: async () => "develop", lock: (_m, work) => work(),
    git: async (args, env) => (args.includes("get-url") ? "https://github.com/o/r.git" : p.g(args, env)),
    get: async (path) => { spent.push(path); return github(path); }, put: async (fields) => { Object.assign(record, fields); },
    later: (work, ms) => { waits.push({ work, ms }); }, say: (line) => { lines.push(line); },
  });
  const next = async () => { waits.shift().work(); for (let i = 0; i < 40; i++) await new Promise((r) => setTimeout(r, 5)); };
  return { record, waits, spent, lines, fresh, next, pushed: () => JSON.parse(record.pushed), answer: () => JSON.parse(record.answer) };
}

test("a turn pushes one commit on trunk's tree with the plan and each head as parent, and the next turn moves the ref forward with no force", async (t) => {
  const p = planted(t), asked = [{ branch: BRANCH, sha: p.sha, files: [MESH, TOOL] }];
  const one = keeperOver(p, asked);
  await one.fresh().wake();
  const first = p.side();
  assert.equal(one.pushed().sha, first);
  assert.deepEqual(one.pushed().heads, [{ ...asked[0], behind: 2 }]);
  assert.equal(p.g(["-C", p.remote, "log", "-1", "--format=%P", first]).trim(), `${p.trunk} ${p.sha}`);
  assert.equal(p.g(["-C", p.remote, "diff", "--name-only", p.trunk, first]).trim(), "side-plan.json");
  assert.deepEqual(matrixOf(headsOf(JSON.stringify(p.plan()))).include.map((c) => `Side ${c.name}`), [sideJob(asked[0])], "the pass names a cell as the workflow does");

  const two = keeperOver(p, asked); two.record.turn = "2";
  await two.fresh().wake();
  assert.equal(p.g(["-C", p.remote, "log", "-1", "--format=%P", p.side()]).trim(), `${p.trunk} ${first} ${p.sha}`);
  assert.doesNotMatch(readFileSync(new URL("./talos-side.mjs", import.meta.url), "utf8"), /--force|--delete|"-f"/);
});

test("a forge that fell between the push and the record finds its own turn on the ref and pushes nothing twice", async (t) => {
  const p = planted(t), k = keeperOver(p, [{ branch: BRANCH, sha: p.sha, files: [TOOL] }]);
  await k.fresh().wake();
  const first = p.side(), said = k.record.pushed;
  delete k.record.pushed;
  await k.fresh().wake();
  assert.equal(p.side(), first);
  assert.equal(k.record.pushed, said);
});

test("RED: a name no head tracks, a file that holds no test, a commit origin lacks and a name shaped as a command each refuse; the rest still run", async (t) => {
  const p = planted(t), evil = "tools/$(touch${IFS}x).test.mjs";
  const k = keeperOver(p, [{ branch: BRANCH, sha: p.sha, files: [TOOL, "packages/lararium-mesh/tests/a-fce.test.ts", "src/a.ts", evil] }, { branch: "bench/kai/d.e.f", sha: "9".repeat(40), files: [TOOL] }]);
  await k.fresh().wake();
  const { heads, refused } = k.pushed();
  assert.deepEqual(heads.map((h) => h.files), [[TOOL]]);
  assert.match(refused[BRANCH], /a-fce\.test\.ts \(nearest: packages\/lararium-mesh\/tests\/a-face\.test\.ts\), src\/a\.ts/);
  assert.match(refused["bench/kai/d.e.f"], /origin holds no such commit/);

  const none = keeperOver(p, [{ branch: BRANCH, sha: p.sha, files: ["tools/nowhere-at-all.test.mjs"] }]), was = p.side();
  none.record.turn = "2";
  await none.fresh().wake();
  assert.equal(p.side(), was, "a turn with nothing to run pushes nothing");
  assert.equal(none.answer().conclusion, "none");
  assert.equal(none.waits.length, 0);
  assert.equal(nearestTest("zzz", new Set([TOOL])), null);
});

test("the hand looks until GitHub ends the run at its own commit, lays what broke by name, then rests", async (t) => {
  const p = planted(t);
  let runs = [], room = Infinity;
  const job = (id, name, conclusion, step) => ({ id, name, status: "completed", conclusion, steps: step ? [{ name: step, conclusion: "failure" }] : [] });
  // as GitHub answered run 51751734776
  const k = keeperOver(p, [{ branch: BRANCH, sha: p.sha, files: [TOOL] }], (path) => {
    if (room-- <= 0) throw Object.assign(new Error("HTTP 429"), { status: 429, wait: 3000 });
    if (path.includes("side.yml")) return { workflow_runs: runs };
    if (path.includes("/jobs")) return { jobs: [job(1, "Plan", "success"), job(2, "Side ahi/a.b.c@x", "failure", "Run the files this head names")] };
    return [{ title: "x", message: `${TOOL} > node --test read it red`, annotation_level: "failure" }];
  });
  await k.fresh().wake();
  const row = (id, sha, status, conclusion) => ({ id, head_sha: sha, status, conclusion, html_url: `u${id}`, event: "push" });
  runs = [row(8, "0".repeat(40), "completed", "success")];
  await k.next();
  assert.equal(k.record.answer, undefined, "another commit's run answers nothing");
  runs = [row(9, p.side(), "in_progress", null)];
  await k.next();
  assert.equal(k.record.answer, undefined);
  runs = [row(9, p.side(), "completed", "failure")]; room = 2;
  await k.next();
  assert.equal(k.record.answer, undefined, "an hour cut short lays nothing in part");
  assert.equal(k.waits[0].ms, 3000_000);
  room = Infinity; k.spent.length = 0;
  await k.next();
  assert.deepEqual(k.answer(), { turn: "1", conclusion: "failure", url: "u9", green: ["Plan"], jobs: [{ job: "Side ahi/a.b.c@x", conclusion: "failure", steps: ["Run the files this head names"], tests: [`${TOOL} > node --test read it red`] }] });
  assert.equal(k.spent.filter((x) => x.includes("/jobs")).length, 0, "what GitHub already said gets asked once");
  assert.equal(k.waits.length, 0, "an answered turn asks nothing more");
});

test("the names a cell gives a file it could not read test by test read unsure in the pass", () => {
  const root = "/r", spawn = () => ({ status: 1 });
  const said = [...runFiles(["tools/x.test.mjs", "tools/gone.test.mjs", "a.txt"], root, { spawn, tracked: new Set(["tools/x.test.mjs", "a.txt"]) }),
    ...readReport({ testResults: [{ name: "/r/p/s.test.ts", status: "passed", assertionResults: [{ status: "skipped" }] }] }, ["p/s.test.ts", "p/none.test.ts"], root)];
  assert.equal(said.length, 5);
  for (const { file, name } of said) assert.match(`${file} > ${name}`, UNNAMED);
});
