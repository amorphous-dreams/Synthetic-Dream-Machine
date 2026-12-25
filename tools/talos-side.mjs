// THE HAND THAT RUNS A HEAD'S NAMED TESTS IN THE CLOUD (lar:///ha.ka.ba/course/side-ci-runs-what-a-head-names): the forge wiki's pass
// (packages/lararium-tw5/src/talos-side.ts) gathers what the streams ask into one record; this hand pushes that turn as ONE commit to
// `side/talos`, looks until GitHub ends the run, and lays what it said. It judges nothing, and the record says where it stands, so a
// forge that starts again reads on from there.
//
// THE REF ONLY EVER MOVES FORWARD: each commit takes trunk's tree, adds `side-plan.json`, and names as parents trunk, the ref's own
// tip and each head asked. So a push needs no force and no delete, and a head stays reachable after its bench branch leaves.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { curlGet, jobReading, repoOf, runReading } from "./gh-rest.mjs";
import { headsOf, suiteOf } from "./side-cells.mjs";
import { LOOK_PAUSE_MS, jobsOf, pacedKeeper } from "./talos-ci.mjs";
import { byRunId } from "./ci-verdict.mjs";

/** The one ref this hand moves. No word of an ask ever reaches a ref's name. */
export const SIDE_REF = "refs/heads/side/talos";
const TIP = "refs/remotes/origin/side/talos";

const pairs = (name) => new Set(Array.from({ length: Math.max(0, name.length - 1) }, (_, i) => name.slice(i, i + 2)));
/** The tracked test file whose name reads closest to `asked`, or null. Pure. */
export function nearestTest(asked, tracked) {
  const base = (f) => f.split("/").at(-1), want = pairs(base(asked));
  let best = null, score = 0;
  for (const file of tracked) {
    if (suiteOf(file) === null) continue;
    const has = pairs(base(file));
    const s = 2 * [...want].filter((p) => has.has(p)).length / (want.size + has.size || 1) + (file === asked ? 1 : 0);
    if (s > score) { best = file; score = s; }
  }
  return score >= 0.5 ? best : null;
}

/** The turn's plan: the heads that run, each file tracked at its own commit under that exact name, and what gets refused, by branch. */
export async function planOf(asked, trunk, git) {
  const heads = [], refused = {};
  for (const { branch, sha, files } of asked) {
    let tracked;
    try { tracked = new Set((await git(["ls-tree", "-r", "-z", "--name-only", sha])).split("\0")); }
    catch { refused[branch] = "refused: origin holds no such commit; push the bench, then ask again"; continue; }
    const runs = files.filter((f) => tracked.has(f) && suiteOf(f) !== null), lost = files.filter((f) => !runs.includes(f));
    if (lost.length) refused[branch] = `refused, no test file of that name at that head: ${lost.map((f) => { const near = nearestTest(f, tracked); return `${f.slice(0, 160)}${near ? ` (nearest: ${near})` : ""}`; }).join(", ")}`;
    if (runs.length === 0) continue;
    try { headsOf(JSON.stringify({ heads: [{ branch, sha, files: runs }] })); }
    catch { refused[branch] = [refused[branch], "refused: the lane takes no name of that shape"].filter(Boolean).join("; "); continue; }
    heads.push({ branch, sha, files: runs, behind: Number(await git(["rev-list", "--count", "--first-parent", `${sha}..${trunk}`])) });
  }
  return { heads, refused };
}

/** Push one turn, or find it already pushed: the ref's own tip carries the turn and the heads it ran. Answers `SidePushed`. */
export async function pushTurn({ turn, asked, target, git }) {
  await git(["fetch", "-q", "origin", `+refs/heads/${target}:refs/remotes/origin/${target}`, "+refs/heads/bench/*:refs/remotes/origin/bench/*", "+refs/heads/side/*:refs/remotes/origin/side/*"]);
  const tip = (await git(["for-each-ref", "--format=%(objectname)", TIP])).trim();
  if (tip) {
    let stood = null;
    try { stood = JSON.parse(await git(["show", `${tip}:side-plan.json`])); } catch { /* a tip with no plan carries no turn */ }
    if (stood?.turn === turn && JSON.stringify(stood.asked) === JSON.stringify(asked)) return { turn, sha: tip, trunk: stood.trunk, heads: stood.heads, refused: stood.refused };
  }
  const trunk = (await git(["rev-parse", `refs/remotes/origin/${target}`])).trim();
  const { heads, refused } = await planOf(asked, trunk, git);
  if (heads.length === 0) return { turn, sha: "", trunk, heads, refused };
  const dir = mkdtempSync(join(tmpdir(), "talos-side-"));
  try {
    const plan = join(dir, "side-plan.json"), env = { GIT_INDEX_FILE: join(dir, "index") };
    writeFileSync(plan, `${JSON.stringify({ turn, trunk, asked, heads, refused })}\n`);
    await git(["read-tree", trunk], env);
    await git(["update-index", "--add", "--cacheinfo", `100644,${(await git(["hash-object", "-w", plan])).trim()},side-plan.json`], env);
    const tree = (await git(["write-tree"], env)).trim();
    const parents = [...new Set([trunk, tip, ...heads.map((h) => h.sha)].filter(Boolean))].flatMap((p) => ["-p", p]);
    const sha = (await git(["commit-tree", tree, ...parents, "-m", `side turn ${turn}: ${heads.length} head(s) name their own tests`])).trim();
    await git(["push", "-q", "origin", `${sha}:${SIDE_REF}`]);
    return { turn, sha, trunk, heads, refused };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** What GitHub says of a pushed turn, or null while its run still goes or stands unlisted. `ask(path)` answers GitHub's JSON, once a path for a finished run. */
export async function readTurn({ turn, sha }, repo, get, ask) {
  const runs = ((await get(`repos/${repo}/actions/workflows/side.yml/runs?branch=side%2Ftalos&per_page=20`)).workflow_runs ?? []).map(runReading);
  const run = runs.filter((r) => r.headSha === sha).sort(byRunId)[0];
  if (run?.status !== "completed") return null;
  const jobs = await jobsOf(run, repo, ask);
  const green = run.conclusion === "success" ? [] : ((await ask(`repos/${repo}/actions/runs/${run.databaseId}/jobs?per_page=100`)).jobs ?? []).map(jobReading).filter((j) => j.conclusion === "success").map((j) => j.name);
  return { turn, conclusion: run.conclusion, url: run.url, jobs, green };
}

const parsed = (text, turn) => { try { const v = JSON.parse(text); return v?.turn === turn ? v : null; } catch { return null; } };
/**
 * THE SIDE KEEPER: `wake()` carries the open turn one step on, and looks again on its own while a turn stands open. The ports:
 * `record()` -> the record's fields or undefined, `mirrors()` -> [{ at, mirror }], `trunk(at)`, `git(args, env)` -> stdout,
 * `lock(mirror, work)`, `get(path)` -> GitHub's JSON, `put(fields)`, `hold()` -> a release.
 */
export function sideKeeper({ record, mirrors, trunk, git, lock, put, get = curlGet, hold = () => () => {}, later, say = (line) => console.log(`forge: ${line}`) }) {
  let heard = { turn: null, said: new Map() }, waits = null;
  const step = async () => {
    const f = await record();
    if (!f || f.heard === "yes" || f.aside || parsed(f.answer, f.turn)) return null;
    const m = (await mirrors()).find(({ at }) => at.forge === f.forge && at.repo === f.repo);
    if (!m) return null;
    const here = (args, env) => git(["-C", m.mirror, ...args], env);
    let pushed = parsed(f.pushed, f.turn);
    if (!pushed) {
      const target = await trunk(m.at);
      pushed = await lock(m.mirror, () => pushTurn({ turn: f.turn, asked: JSON.parse(f.heads), target, git: here }));
      // A turn that ran nothing ends here: every head it named got refused.
      await put({ pushed: JSON.stringify(pushed), ...(pushed.sha ? {} : { answer: JSON.stringify({ turn: f.turn, conclusion: "none", url: "", jobs: [], green: [] }) }) });
      say(`side turn ${f.turn}: ${pushed.sha ? `pushed ${pushed.sha.slice(0, 10)} for ${pushed.heads.length} head(s)` : "every head refused"}`);
      return pushed.sha ? LOOK_PAUSE_MS : null;
    }
    const repo = repoOf(await here(["remote", "get-url", "origin"]));
    if (!repo) return null;
    if (heard.turn !== pushed.sha) heard = { turn: pushed.sha, said: new Map() };
    const ask = async (path) => { if (!heard.said.has(path)) heard.said.set(path, await get(path)); return heard.said.get(path); };
    const answer = await readTurn(pushed, repo, get, ask);
    if (!answer) return LOOK_PAUSE_MS;
    await put({ answer: JSON.stringify(answer) });
    say(`side turn ${f.turn}: ${answer.conclusion}`);
    return null;
  };
  return pacedKeeper(async () => {
    const release = hold();
    try { return await step(); }
    catch (error) {
      const why = String(error?.stderr || error?.message || error).trim().split("\n").at(-1).slice(0, 300);
      if (waits !== why) say(`the side run waits (${why})`);
      waits = why;
      return Math.max(LOOK_PAUSE_MS, Math.min(error?.wait || 0, 3600) * 1000);
    } finally { release(); }
  }, { ...(later ? { later } : {}), say, what: "the side run" });
}
