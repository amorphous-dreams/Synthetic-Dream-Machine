// A Spirit at depth 2 works in sub-benches: each cuts from the Spirit's branch, and a mini-wave
// converges it back into that branch before the Spirit closes. Decisions stand pure; git acts are shore effectors.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { provisionBench, mirrorPath } from "./forge-launch.mjs";

const exec = promisify(execFile);
const git = (cwd, ...args) => exec("git", ["-C", cwd, ...args]).then((r) => r.stdout.trim());

// Git holds no `spirit/<pet>` and `spirit/<pet>/<k>` together (a ref cannot stand as file and directory),
// so the sub-branch of the Spirit's branch `spirit/<pet>` rides as `spirit/<pet>.<k>`.
export function subBranch(parent, k) {
  if (typeof parent !== "string" || !/^spirit\/[a-z0-9][a-z0-9-]*$/.test(parent)) throw new Error("parent must name a Spirit branch spirit/<pet>");
  if (!Number.isInteger(k) || k < 1) throw new Error("sub-bench index k must count from 1");
  return `${parent}.${k}`;
}
export function parseSubBranch(branch) {
  const m = /^(spirit\/[a-z0-9][a-z0-9-]*)\.([1-9][0-9]*)$/.exec(branch ?? "");
  return m ? { parent: m[1], k: Number(m[2]) } : null;
}

// The mini-wave's decision over recorded git state: what the sub-bench holds and what the Spirit's bench holds.
export function convergeDecision({ subDirty, parentDirty, subContained }) {
  if (subDirty) return ["refused", "sub-bench holds uncommitted work"];
  if (subContained) return ["converged", "sub-branch already contained in the Spirit's branch"];
  if (parentDirty) return ["refused", "the Spirit's bench holds uncommitted work"];
  return ["merge", "sub-branch carries commits the Spirit's branch lacks"];
}

async function benchesOf(mirror) {
  const rows = (await git(mirror, "worktree", "list", "--porcelain")).split("\n\n").map((e) => e.split("\n"));
  const out = new Map();
  for (const lines of rows) {
    const branch = lines.find((l) => l.startsWith("branch refs/heads/"))?.slice(18);
    if (branch) out.set(branch, lines[0].slice(9));
  }
  return out;
}

export async function cutSubBench(parent, k, opts = {}) {
  const branch = subBranch(parent, k);
  const { mirror } = await mirrorPath(opts.checkout, opts.repos);
  if (!(await benchesOf(mirror)).has(parent)) throw new Error(`sub-bench-parent-absent: ${parent} stands in no bench; cut the Spirit's bench first`);
  return provisionBench(branch, { ...opts, from: parent });
}

// Converge one sub-bench into the Spirit's bench, then release it (the worktree and the branch free together).
// The branch drops with -D: the decision above already proved the Spirit's branch holds it, and the bare mirror's own HEAD tells -d nothing.
export async function convergeSubBench(parent, k, opts = {}) {
  const branch = subBranch(parent, k);
  const { mirror } = await mirrorPath(opts.checkout, opts.repos);
  const benches = await benchesOf(mirror);
  const subDir = benches.get(branch), parentDir = benches.get(parent);
  if (!parentDir) throw new Error(`sub-bench-parent-absent: ${parent} stands in no bench`);
  const contained = async () => git(mirror, "merge-base", "--is-ancestor", branch, parent).then(() => true, () => false);
  const dirty = async (dir) => dir ? (await git(dir, "status", "--porcelain=v1", "--untracked-files=all")).length > 0 : false;
  const [decision, why] = convergeDecision({ subDirty: await dirty(subDir), parentDirty: await dirty(parentDir), subContained: await contained() });
  if (decision === "refused") return { decision, branch, why };
  if (decision === "merge") {
    try { await git(parentDir, "merge", "--no-edit", "-m", `Converge ${branch} into ${parent}`, branch); }
    catch (error) {
      await git(parentDir, "merge", "--abort").catch(() => {});
      return { decision: "conflict", branch, why: error.message.replace(/\s+/g, " ").trim() };
    }
  }
  if (subDir) await git(mirror, "worktree", "remove", subDir);
  await git(mirror, "branch", "-D", branch);
  return { decision: "converged", branch, why };
}

// Before the Spirit closes: every sub-bench of its branch converges, and a refusal or conflict holds the close.
export async function convergeAll(parent, opts = {}) {
  const { mirror } = await mirrorPath(opts.checkout, opts.repos);
  const subs = [...(await benchesOf(mirror)).keys()].map(parseSubBranch).filter((s) => s?.parent === parent).sort((a, b) => a.k - b.k);
  const results = [];
  for (const { k } of subs) results.push(await convergeSubBench(parent, k, opts));
  return { ok: results.every((r) => r.decision === "converged"), results };
}
