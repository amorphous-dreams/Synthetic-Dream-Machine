// lanes-lib — the git reads the sawdust rolls judge by (tools/burn-rolls/*.mjs): which bench landed, and where a head sits in
// develop's ancestry. No clock decides: git ancestry and the merge history develop carries answer every question here; a
// record's stamps never enter a verdict.
//
// A bench LANDED where its remote tip stands inside origin/develop, or, where origin holds no such branch, where a merge
// in develop's history names it (a merge subject `Merge … '[origin/]bench/<pet>/<bearing>' …`). A bench origin holds outside
// develop stands OPEN. A bench neither origin nor develop's merges know stands UNKNOWN, and anything naming it stays.

import { execFileSync } from "node:child_process";
import { CHECKOUT } from "./roll-lib.mjs";

/** One git read in the checkout; null where git refuses. */
export function git(...args) {
  try { return execFileSync("git", ["-C", CHECKOUT, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 256 << 20 }).trim(); } catch { return null; }
}
const isAncestor = (a, b) => { try { execFileSync("git", ["-C", CHECKOUT, "merge-base", "--is-ancestor", a, b], { stdio: "ignore" }); return true; } catch { return false; } };

/** The trunk the rolls judge against, named once with its head, so every dry prints what it read. */
export const TRUNK = "origin/develop";
export function trunkLine() {
  return `${TRUNK} reads ${git("log", "-1", "--format=%h %s", TRUNK) ?? "unresolved"} (run \`git fetch origin\` first; the roll never fetches)`;
}

// develop's first-parent chain, oldest first: a head's position reads as the first chain commit that holds it.
let chain = null;
function chainOf() {
  if (chain === null) chain = (git("rev-list", "--first-parent", "--reverse", TRUNK) ?? "").split("\n").filter(Boolean);
  return chain;
}
const posCache = new Map();
/** The index on develop's first-parent chain of the first commit that holds `rev`; null where develop never took it. */
export function positionOf(rev) {
  const sha = git("rev-parse", "--verify", "-q", `${rev}^{commit}`);
  if (!sha) return null;
  if (posCache.has(sha)) return posCache.get(sha);
  const c = chainOf();
  let pos = null;
  if (c.length > 0 && isAncestor(sha, c[c.length - 1])) {
    let lo = 0, hi = c.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (isAncestor(sha, c[mid])) hi = mid; else lo = mid + 1; }
    pos = lo;
  }
  posCache.set(sha, pos);
  return pos;
}

// The bench census: origin's refs and develop's merge history, read once.
let census = null;
function censusOf() {
  if (census !== null) return census;
  const remote = new Map();
  for (const line of (git("for-each-ref", "--format=%(objectname) %(refname:short)", "refs/remotes/origin/bench", "refs/remotes/origin/crest") ?? "").split("\n")) {
    const [sha, ref] = line.split(" ");
    if (sha && ref) remote.set(ref.replace(/^origin\//, ""), sha);
  }
  const merged = new Map();
  for (const line of (git("log", TRUNK, "--merges", "--format=%H %s") ?? "").split("\n")) {
    const sha = line.slice(0, 40);
    for (const m of line.slice(41).matchAll(/'(?:origin\/)?((?:bench|crest)\/[^']+)'/g)) if (!merged.has(m[1])) merged.set(m[1], sha);
  }
  census = { remote, merged };
  return census;
}

/** A bench's state: `landed` (with the chain position it landed at), `open` (origin holds it outside develop), or `unknown`. */
export function benchOf(branch) {
  const { remote, merged } = censusOf();
  const tip = remote.get(branch);
  if (tip !== undefined) {
    const pos = positionOf(tip);
    return pos === null ? { branch, state: "open", tip } : { branch, state: "landed", tip, pos };
  }
  const merge = merged.get(branch);
  if (merge !== undefined) return { branch, state: "landed", tip: null, pos: positionOf(merge), by: merge };
  return { branch, state: "unknown", tip: null };
}
