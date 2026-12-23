// THE HAND THAT ASKS GITHUB FOR TALOS (lar:///ha.ka.ba/memory/rulings/a-sprite-lives-in-its-wiki): it reads each finished run of a
// seat's trunk ONCE, whole, and lays what it heard as one tiddler of Talos's shrine in the forge wiki; the wiki's own pass
// (packages/lararium-tw5/src/talos-ci.ts) judges the run and names whom to tell, and `tell` carries each word through the msg door.
// It judges nothing and remembers nothing the wiki holds: the runs laid on the shore say where to read on.
//
// THE ALLOWANCE (lar:///ha.ka.ba/kina/stale-sweeps-spend-the-ci-allowance): GitHub answers the forge without login, sixty requests an
// hour. A look spends one request, and only for a trunk that moved since two looks one after the other found nothing still running; looks stand
// four minutes apart. A red run spends one for its jobs and one for each failed job that names tests; each answer is held until its
// run lands in the wiki, so an hour cut short, or a wiki asleep, asks nothing twice.
import { wikiTitle } from "../packages/lararium-mesh/src/wiki-title.ts";
import { RUN } from "../packages/lararium-tw5/src/talos-ci.ts";
import { WHOLE, byRunId, namesOfAnnotations, namingJobs } from "./ci-verdict.mjs";
import { annotationsArgs, curlGet, jobReading, repoOf, runReading } from "./gh-rest.mjs";
import { houseExec as exec } from "./house-ask.mjs";

/** The house poll law: CI reads stand at least three minutes apart. */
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
  // `rested`: the trunk head a seat's CI rests at; `quiet`: the head one look found nothing running at; `heard`: each owed run's answers.
  const trunks = new Map(), rested = new Map(), quiet = new Map(), heard = new Map();
  let running = false, waiting = false, again = false, said = null;
  const read = async ({ at, mirror }, target, tip) => {
    const repo = repoOf(await git(["-C", mirror, "remote", "get-url", "origin"]));
    if (!repo) { rested.set(mirror, tip); return; }
    const own = (await laid()).filter((f) => f.forge === at.forge && f.repo === at.repo && f.target === target);
    let runs;
    try { runs = ((await get(`repos/${repo}/actions/workflows/ci.yml/runs?branch=${encodeURIComponent(target)}&per_page=100`)).workflow_runs ?? []).map(runReading); }
    catch (error) { if (error?.status !== 404) throw error; runs = []; }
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
    // A push's run lists a moment after the push, and its full run a moment after that, so one quiet look owes another.
    if (flies || owed.length > 0 || quiet.get(mirror) !== tip) quiet.set(mirror, flies || owed.length > 0 ? null : tip);
    else rested.set(mirror, tip);
  };
  /** Whether this seat's trunk owed a look, taken here under the forge's hold on its tree. */
  const seat = async (m) => {
    if (!trunks.has(m.mirror)) trunks.set(m.mirror, await trunk(m.at));
    const target = trunks.get(m.mirror), tip = (await git(["-C", m.mirror, "rev-parse", `refs/remotes/origin/${target}`])).trim();
    if (rested.get(m.mirror) === tip) return false;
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
        // clockless: P — GitHub's own allowance time spaces the next look; no result reads off it.
        const allowance = error?.reset ? Number(error.reset) * 1000 - Date.now() : Number(error?.retry) * 1000;
        pause = Math.max(pause ?? 0, LOOK_PAUSE_MS, Number.isFinite(allowance) ? Math.min(allowance, 2 ** 31 - 1) : 0);
        if (error?.status === 429) break; // one allowance serves every seat
      }
    }
    return pause;
  };
  return {
    async wake() {
      if (running || waiting) { again = true; return; }
      running = true; again = false;
      let pause = LOOK_PAUSE_MS;
      try { pause = await look(); } catch (error) { say(`the CI read refused: ${String(error?.message ?? error)}`); }
      finally { running = false; }
      if (pause === null && !again) return;
      waiting = true;
      later(() => { waiting = false; void this.wake(); }, pause ?? LOOK_PAUSE_MS);
    },
  };
}

/** Carry one word to a maker through the msg door; the same run, cause and pet name the same msg, so a second send lands nothing new. */
export async function tell({ pet, cause, note }, { ask = exec } = {}) {
  const { stdout } = await ask("lares", ["msg", "stream=talos", "from=lar://forge/ha.ka.ba/shrine/sprite/talos", `to=${pet}`, `caused-by=${wikiTitle("forge", cause)}`, `note=${note}`, "json=true"], { maxBuffer: 16 * 1024 * 1024 });
  if (JSON.parse(stdout).ok !== true) throw new Error(`the maker's msg refused: ${stdout.slice(0, 300)}`);
}
