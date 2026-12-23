/**
 * gh-rest — the three `gh` reads tools/ci-verdict.mjs makes, answered over GitHub's REST door where no `gh` stands
 * (talos.carries.the-whole-landing). The forge image carries no `gh` and no token, so every catfood CI read there answered
 * `unreadable` and held each crest for the host seat. The repository reads public, so the forge reads its CI over plain HTTPS:
 *
 *   gh run list --branch B --workflow W --limit N [--commit H] --json …  ->  GET actions/workflows/<W>/runs
 *   gh run view <id> --json jobs                                          ->  GET actions/runs/<id>/jobs
 *   gh api repos/{owner}/{repo}/branches/<B> --jq .name                    ->  GET branches/<B>
 *
 * Each answer takes `gh`'s JSON field names, so ci-verdict's pure readers read it unchanged. A status rides the thrown
 * message as `HTTP <code>` (ci-verdict `classifyFailure` reads it); a rate-limited 403 reads as 429, never a hard read.
 * `GITHUB_TOKEN` or `GH_TOKEN`, where set, rides as the bearer; unset, the read spends GitHub's anonymous allowance.
 */
import { execFileSync } from "node:child_process";
import { accessSync, constants, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";

/** The `owner/repo` an origin URL names (ssh or https), or null. Pure. */
export function repoOf(url) {
  const m = /github\.com[:/]+([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/.exec(String(url ?? "").trim());
  return m ? `${m[1]}/${m[2]}` : null;
}

/** A `gh run list` entry, read from a REST workflow run. Pure. */
export const runReading = (r) => ({ databaseId: r.id, headSha: r.head_sha, status: r.status, conclusion: r.conclusion ?? "", url: r.html_url, attempt: r.run_attempt ?? 1, ...(r.event ? { event: r.event } : {}) });
/** A `gh run view --json jobs` job from a REST job. Pure. */
export const jobReading = (j) => ({
  databaseId: j.id, name: j.name, status: j.status, conclusion: j.conclusion ?? "", startedAt: j.started_at, completedAt: j.completed_at,
  steps: (j.steps ?? []).map((s) => ({ name: s.name, status: s.status, conclusion: s.conclusion ?? "", number: s.number })),
});

/** The `gh` argv that reads a job's annotations: a job's check-run id equals its job id. Both doors answer the raw REST array. */
export const annotationsArgs = (jobId) => ["api", `repos/{owner}/{repo}/check-runs/${jobId}/annotations?per_page=100`];

/** The value after `--<name>` in a gh argv, or null. Pure. */
const flag = (args, name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] ?? null : null; };

/**
 * The REST reading of one gh argv: `{ path, shape }`, where `shape(body, get)` answers gh's JSON text. `workflowId(name)` resolves
 * a display name (`CI`) to the id REST takes; a file name (`held-out.yml`) passes as it stands. Pure over its ports.
 */
export function restOf(args, repo) {
  const [verb, sub] = args;
  if (verb === "run" && sub === "list") {
    const qs = new URLSearchParams({ branch: flag(args, "branch") ?? "", per_page: flag(args, "limit") ?? "30" });
    const sha = flag(args, "commit"); if (sha) qs.set("head_sha", sha);
    return { workflow: flag(args, "workflow") ?? "CI", path: (wf) => `repos/${repo}/actions/workflows/${encodeURIComponent(wf)}/runs?${qs}`, shape: (body) => JSON.stringify((body.workflow_runs ?? []).map(runReading)) };
  }
  if (verb === "run" && sub === "view") return { path: () => `repos/${repo}/actions/runs/${encodeURIComponent(args[2])}/jobs?per_page=100`, shape: (body) => JSON.stringify({ jobs: (body.jobs ?? []).map(jobReading) }) };
  if (verb === "api") {
    const path = String(args[1] ?? "").replace("{owner}/{repo}", repo);
    const jq = flag(args, "jq");
    return { path: () => path, shape: (body) => (jq === ".name" ? String(body.name ?? "") : JSON.stringify(body)) };
  }
  throw new Error(`gh-rest: no REST reading for gh ${args.join(" ")}`);
}

/** One GET through curl, sync (ci-verdict's `sh` is sync): the parsed body, or a throw naming `HTTP <code>`. */
export function curlGet(path, { env = process.env, exec = execFileSync } = {}) {
  const token = env.GITHUB_TOKEN || env.GH_TOKEN || "";
  const out = exec("curl", ["-sS", "--max-time", "50", "-D", "-", "-H", "Accept: application/vnd.github+json", "-H", "X-GitHub-Api-Version: 2022-11-28",
    ...(token ? ["-H", `Authorization: Bearer ${token}`] : []), "-w", "\n%{http_code}", `https://api.github.com/${path}`],
  { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
  const at = out.lastIndexOf("\n");
  const code = Number(out.slice(at + 1));
  let text = out.slice(0, at), headers = "";
  // Curl can print an interim response before the final response (e.g. a proxy's CONNECT).
  while (/^HTTP\/\S+\s+\d+/.test(text)) {
    const end = /\r?\n\r?\n/.exec(text);
    if (!end) break;
    headers = text.slice(0, end.index);
    text = text.slice(end.index + end[0].length);
  }
  if (code >= 200 && code < 300) return JSON.parse(text);
  const limited = code === 403 && /rate limit/i.test(text);
  const reset = /^x-ratelimit-reset:\s*(\d+)/im.exec(headers)?.[1];
  const retry = /^retry-after:\s*([^\r\n]+)/im.exec(headers)?.[1]?.trim();
  const allowance = reset ? `; allowance resets at ${new Date(Number(reset) * 1000).toISOString()}` : retry ? `; retry after ${retry}` : "";
  const message = `HTTP ${limited ? 429 : code}${allowance}: ${text.replace(/\s+/g, " ").slice(0, 160)}`;
  throw Object.assign(new Error(message), { stderr: message, status: limited ? 429 : code, reset, retry });
}

/**
 * WHAT A FINISHED RUN SAID RESTS ON DISK (lar:///ha.ka.ba/kina/stale-sweeps-spend-the-ci-allowance): a finished job's annotations and
 * a red run's whole reading never change, so GitHub gets asked for each once, and an hour the allowance cuts short still counts.
 * Entries rest as `<kind>-<id>.json` beside the forge's benches; the highest ids stay, `most` of them. Off the forge it holds nothing.
 * A disk that refuses costs one more ask, never a reading.
 */
export function finishedAnswers({ home = "/forge/benches", most = 600 } = {}) {
  const dir = existsSync(home) ? join(home, ".ci-read") : null;
  return {
    get(name) { try { return dir && JSON.parse(readFileSync(join(dir, `${name}.json`), "utf8")); } catch { return null; } },
    put(name, value) {
      if (!dir) return;
      try {
        mkdirSync(dir, { recursive: true });
        const at = join(dir, `${name}.json`), part = `${at}.${process.pid}.part`;
        writeFileSync(part, JSON.stringify(value)); renameSync(part, at);
        const idOf = (file) => Number(/^[a-z]+-(\d+)/.exec(file)?.[1] ?? 0);
        for (const old of readdirSync(dir).sort((a, b) => idOf(b) - idOf(a)).slice(most)) rmSync(join(dir, old), { force: true });
      } catch { /* the next ask pays again */ }
    },
  };
}

/** `get`, asking for one job's annotations once. A rerun's jobs carry ids of their own, so an id's answer stands. */
export const askOnce = (get = curlGet, kept = finishedAnswers()) => (path) => {
  const job = /\/check-runs\/(\d+)\/annotations\b/.exec(path)?.[1];
  const held = job ? kept.get(`notes-${job}`) : null;
  if (held) return held;
  const body = get(path);
  if (job) kept.put(`notes-${job}`, body);
  return body;
};

/**
 * An `sh(cmd, args)` that answers `gh` over REST and every other command through `fallback`. The repository reads off
 * `git remote get-url origin` (through `fallback`), once.
 */
export function restSh(fallback, { get = askOnce() } = {}) {
  let repo = null;
  const workflows = new Map();
  const workflowId = (name) => {
    if (/\.ya?ml$/.test(name) || /^\d+$/.test(name)) return name;
    if (!workflows.size) for (const w of get(`repos/${repo}/actions/workflows?per_page=100`).workflows ?? []) workflows.set(w.name, String(w.id));
    const id = workflows.get(name);
    if (!id) throw Object.assign(new Error(`HTTP 404: no workflow named ${name}`), { stderr: "HTTP 404" });
    return id;
  };
  return (cmd, args) => {
    if (cmd !== "gh") return fallback(cmd, args);
    repo ??= repoOf(fallback("git", ["remote", "get-url", "origin"]));
    if (!repo) throw new Error("gh-rest: origin names no github.com repository");
    const r = restOf(args, repo);
    return r.shape(get(r.path(r.workflow === undefined ? undefined : workflowId(r.workflow))));
  };
}

/** Whether a `gh` stands on PATH: a lookup, never a call, so a planted `gh` hears nothing it was not asked. */
export function ghStands(path = process.env.PATH ?? "") {
  return path.split(delimiter).some((dir) => { try { accessSync(join(dir || ".", "gh"), constants.X_OK); return true; } catch { return false; } });
}
