// THE HAND THAT ASKS GITHUB FOR TALOS (lar:///ha.ka.ba/memory/rulings/a-sprite-lives-in-its-wiki): it reads each finished run of a
// seat's trunk ONCE, whole, and lays what it heard as one tiddler of Talos's shrine in the forge wiki; the wiki's own pass
// (packages/lararium-tw5/src/talos-ci.ts) judges the run and names whom to tell, and `tell` carries each word through the msg door.
// It judges nothing and remembers nothing the wiki holds: the runs laid on the shore say where to read on.
//
// THE ALLOWANCE (lar:///ha.ka.ba/kina/stale-sweeps-spend-the-ci-allowance): GitHub answers the forge without login, sixty requests an
// hour. A look spends one request, and only for a trunk whose head CI still owes a reading: the runs themselves say when it rests
// (`restsAt`), and no stretch of quiet ever does. The pause between looks only spaces them. A red run spends one for its jobs and one for each failed job that names tests; each answer is held until its
// run lands in the wiki, so an hour cut short, or a wiki asleep, asks nothing twice.
import { wikiTitle } from "../packages/lararium-mesh/src/wiki-title.ts";
import { RUN } from "../packages/lararium-tw5/src/talos-ci.ts";
import { WHOLE, byRunId, namesOfAnnotations, namingJobs } from "./ci-verdict.mjs";
import { annotationsArgs, curlGet, jobReading, repoOf, runReading } from "./gh-rest.mjs";
import { houseExec as exec } from "./house-ask.mjs";

/** The house poll law: CI reads stand at least three minutes apart. It paces the looks and settles nothing. */
export const LOOK_PAUSE_MS = 4 * 60 * 1000;
/** What a trunk's CI answers by: the small checks of a push, and the whole battery a dispatch runs. Each reads against its own kind. */
const KINDS = ["push", "workflow_dispatch"];
const older = (a, b) => byRunId(b, a);
export const runTitle = (run) => `${RUN}${run.databaseId}-${run.attempt ?? 1}`;

/**
 * The finished runs the wiki owes a tiddler, oldest first, each with the run it reads against, and whether any still runs. A run a
 * newer one cancelled measured nothing and leaves the line; one still running holds the later ones behind it, so runs land in order.
 * A wiki that holds none yet takes the last two. `runs` read as `gh` names them, `laid` as run tiddlers' fields. Pure.
 */
export function owedRuns(runs, laid) {
  const owed = []; let flies = false;
  for (const kind of KINDS) {
    const known = laid.filter((f) => f.event === kind).map((f) => ({ databaseId: Number(f.run), attempt: Number(f.attempt), headSha: f.head })).sort(older);
    const line = runs.filter((r) => r.event === kind && (r.status !== "completed" || WHOLE.has(r.conclusion))).sort(older);
    const flying = line.findIndex((r) => r.status !== "completed");
    if (flying >= 0) flies = true;
    const done = flying >= 0 ? line.slice(0, flying) : line;
    const last = known.at(-1);
    for (const run of last ? done.filter((r) => older(last, r) < 0) : done.slice(-2)) {
      owed.push({ run, before: known.findLast((k) => k.databaseId < run.databaseId) ?? null });
      known.push(run);
    }
  }
  return { owed, flies };
}

/** The job of a push's run that asks GitHub for the full run (.github/workflows/ci.yml). */
export const ASK_FULL = "Ask for the full run";
/**
 * Whether CI owes the trunk's head nothing more, by its runs alone: the head's push run finished, and the full run it asked for
 * finished too. A push run that ended red, or whose asking job stood aside (canon alone moved), asked for none.
 * `asked(run)` answers whether that push run asked. Pure over it.
 */
export async function restsAt(tip, runs, asked) {
  const at = (event) => runs.filter((r) => r.event === event && r.headSha === tip).sort(older).at(-1);
  const push = at("push"), full = at("workflow_dispatch");
  if (full?.status === "completed") return true;
  if (full || push?.status !== "completed") return false;
  return push.conclusion !== "success" || !(await asked(push));
}

/** The red jobs of one run, and those that stopped short, as the wiki reads them (talos-ci.ts `RunJob`). `ask(path)` answers GitHub's JSON. */
export async function jobsOf(run, repo, ask) {
  if (run.conclusion === "success") return [];
  const jobs = ((await ask(`repos/${repo}/actions/runs/${run.databaseId}/jobs?per_page=100`)).jobs ?? []).map(jobReading);
  const naming = new Set(namingJobs({ jobs }, Infinity).map((j) => j.databaseId));
  const out = [];
  for (const j of jobs) {
    if (!WHOLE.has(j.conclusion) && j.conclusion !== "cancelled" || j.conclusion === "success") continue;
    const said = naming.has(j.databaseId) ? namesOfAnnotations(await ask(annotationsArgs(j.databaseId)[1].replace("{owner}/{repo}", repo))) : { names: [], unnamed: 0, cut: false };
    out.push({ job: j.name, conclusion: j.conclusion, steps: j.steps.filter((s) => s.conclusion === "failure").map((s) => s.name), ...(said.names.length ? { tests: said.names } : {}), ...(said.cut || said.unnamed > 0 ? { cut: true } : {}) });
  }
  return out;
}

/** The benches merged onto the trunk between two heads, `<bench branch>@<merge sha>` each. */
export async function landedBetween(git, mirror, from, to) {
  const log = await git(["-C", mirror, "log", "--first-parent", "--format=%h %s", `${from}..${to}`]);
  return [...log.matchAll(/^(\S+) .*'origin\/(bench\/[^']+)'/gm)].map((m) => `${m[2]}@${m[1]}`).join(" ");
}

const laterHere = (work, ms) => {
  // clockless: P — this pause only spaces the looks; the runs GitHub lists decide what gets read.
  setTimeout(work, ms).unref?.();
};
/**
 * THE CI KEEPER: `wake()` looks at every seat whose trunk moved, and looks again on its own while a run still goes. One look at a
 * time; a wake inside the pause waits for it. The ports: `mirrors()` -> [{ at, mirror }], `trunk(at)`, `laid()` -> the fields of
 * every run tiddler the wiki holds, `git(args)` -> stdout, `get(path)` -> GitHub's JSON, `put(title, fields)`, `hold()` -> a release
 * (the forge's tree stands while a look reads), `later(work, ms)`.
 */
export function ciKeeper({ mirrors, trunk, laid, git, put, get = curlGet, hold = () => () => {}, later = laterHere, say = (line) => console.log(`forge: ${line}`) }) {
  // `rested`: the trunk head a seat's CI rests at; `asks`: whether the head's push run asked for a full one; `heard`: each owed run's answers.
  const trunks = new Map(), rested = new Map(), asks = new Map(), heard = new Map();
  let said = null;
  // One mirror holds a trunk per line, so each reading keys on the mirror and the line.
  const keyOf = ({ at, mirror }) => `${mirror}\n${at.line ?? ""}`;
  const read = async ({ at, mirror }, target, tip) => {
    const key = keyOf({ at, mirror });
    const repo = repoOf(await git(["-C", mirror, "remote", "get-url", "origin"]));
    if (!repo) { rested.set(key, tip); return; }
    const own = (await laid()).filter((f) => f.forge === at.forge && f.repo === at.repo && f.target === target);
    let runs;
    try { runs = ((await get(`repos/${repo}/actions/workflows/ci.yml/runs?branch=${encodeURIComponent(target)}&per_page=100`)).workflow_runs ?? []).map(runReading); }
    catch (error) { if (error?.status !== 404) throw error; rested.set(key, tip); return; }
    const { owed, flies } = owedRuns(runs, own);
    for (const { run, before } of owed) {
      const title = runTitle(run);
      if (!heard.has(title)) heard.set(title, new Map());
      const kept = heard.get(title);
      const ask = async (path) => { if (!kept.has(path)) kept.set(path, await get(path)); return kept.get(path); };
      const landed = before ? await landedBetween(git, mirror, before.headSha, run.headSha) : "";
      const jobs = await jobsOf(run, repo, ask);
      await put(title, {
        tags: "ci-run", run: String(run.databaseId), attempt: String(run.attempt ?? 1), event: run.event, conclusion: run.conclusion, head: run.headSha, url: run.url,
        forge: at.forge, repo: at.repo, target, ...(before ? { before: runTitle(before), "before-head": before.headSha, landed } : {}), jobs: JSON.stringify(jobs),
      });
      heard.delete(title);
      say(`${title}: CI read ${target}@${run.headSha.slice(0, 10)} ${run.conclusion}`);
    }
    const asked = async (run) => {
      if (asks.get(key)?.run !== run.databaseId) asks.set(key, { run: run.databaseId, full: ((await get(`repos/${repo}/actions/runs/${run.databaseId}/jobs?per_page=100`)).jobs ?? []).some((j) => j.name === ASK_FULL && j.conclusion === "success") });
      return asks.get(key).full;
    };
    if (!flies && await restsAt(tip, runs, asked)) rested.set(key, tip);
  };
  /** Whether this seat's trunk owed a look, taken here under the forge's hold on its tree. */
  const seat = async (m) => {
    if (!trunks.has(keyOf(m))) trunks.set(keyOf(m), await trunk(m.at));
    const target = trunks.get(keyOf(m)), tip = (await git(["-C", m.mirror, "rev-parse", `refs/remotes/origin/${target}`])).trim();
    if (rested.get(keyOf(m)) === tip) return false;
    const release = hold();
    try { await read(m, target, tip); return true; } finally { release(); }
  };
  /** Look at each seat; answers how long to wait before the next look, or null where nothing asks for one. */
  const look = async () => {
    let pause = null;
    for (const m of await mirrors()) {
      try { if (await seat(m)) pause ??= LOOK_PAUSE_MS; }
      catch (error) {
        const why = String(error?.stderr || error?.message || error).trim().split("\n").at(-1).slice(0, 300);
        if (said !== why) say(`${m.at.repo}: the CI read waits (${why})`);
        said = why;
        // GitHub names how long it wants left alone, an hour at most (its allowance's own span); its next answer settles the rest.
        pause = Math.max(pause ?? 0, LOOK_PAUSE_MS, Math.min(error?.wait || 0, 3600) * 1000);
        if (error?.status === 429) break; // one allowance serves every seat
      }
    }
    return pause;
  };
  return pacedKeeper(look, { later, say, what: "the CI read" });
}

/**
 * One look at a time, paced: `look()` answers how long to wait before the next, or null where nothing asks for one. A wake inside
 * the pause waits for it.
 */
export function pacedKeeper(look, { later = laterHere, say = (line) => console.log(`forge: ${line}`), what }) {
  let running = false, waiting = false, again = false;
  return {
    async wake() {
      if (running || waiting) { again = true; return; }
      running = true; again = false;
      let pause = LOOK_PAUSE_MS;
      try { pause = await look(); } catch (error) { say(`${what} refused: ${String(error?.message ?? error)}`); }
      finally { running = false; }
      if (pause === null && !again) return;
      waiting = true;
      later(() => { waiting = false; void this.wake(); }, pause ?? LOOK_PAUSE_MS);
    },
  };
}

/** Carry one word through the msg door to a pet or a stream (`<pet>/<bearing>`); the same cause, address and words name the same msg, so a second send lands nothing new. */
export async function tell({ to, cause, note }, { ask = exec } = {}) {
  const { stdout } = await ask("lares", ["msg", "stream=talos", "from=lar://forge/ha.ka.ba/shrine/sprite/talos", `to=${to}`, `caused-by=${wikiTitle("forge", cause)}`, `note=${note}`, "json=true"], { maxBuffer: 16 * 1024 * 1024 });
  if (JSON.parse(stdout).ok !== true) throw new Error(`the word's msg refused: ${stdout.slice(0, 300)}`);
}
