#!/usr/bin/env node
/**
 * bench-hand — THE HERM'S BENCH HAND, Talos-Sprite's domain arm (the forge-guard; lar:///ha.ka.ba/lares/docs/pono/the-forge#/talos-sprite): it answers one bench votum (the git nalu's, packages/lararium-mesh/src/git-nalu.ts) by
 * running the landing door (tools/door.mjs) once, as a host process. The daemon-face wiki holds the judgment and offers the
 * votum; this hand holds the bench and answers it, one answer per votum.
 *
 *   node tools/bench-hand.mjs '<votum json>'      prints the answer as one JSON line on stdout; the door's log rides stderr
 *
 *   votum   { repo, branch, tier: "small"|"whole", heads: [{ branch, sha, owner, entry }] }
 *   answer  { green, red?: [<head branch>…], sha?, note }
 *
 * HOW IT ANSWERS
 *   small   fetch the target and each head's branch; stand a scratch worktree at origin/<target>; merge each head's sha in order.
 *           A conflict only in build-written files (landing-laws GENERATED) resolves by law (genesis/ whole from the target, each blob by stage: theirs, else ours, else gone) and the merge concludes, with merge.renames=false; a head
 *           whose sha the fetch never brought, or whose merge conflicts anywhere else with the target plus the heads before it,
 *           reads red by name and rides out of the wave (its merge aborted). The merged heads rest on one wave ref
 *           (refs/heads/wave/<first-sha>-<count>), and the door runs once over it: `door.mjs <wave> tier=small land=true`. A green
 *           door lands the wave and the answer names develop's new sha; a red door answers every merged head red (the per-head
 *           blame rides the "rerun alone" control, never a second door run inside one answer).
 *           REUSE (GateFirstInTheForge): a votum of ONE head carrying a verdict id (the queue line proved it in its bench) lands
 *           that proof without a second gate where the verdict reads fresh: green, naming this head's sha and today's develop,
 *           its revision standing with the tree the verdict names and holding both. The hand pushes that revision to develop
 *           (never forced) and reads ls-remote back; any stale read or a refused push says why and the door gates the head again.
 *   whole   no heads: the door runs once over origin/<target> with tier=whole and no land (the crest's sweep).
 * The scratch worktree and the wave ref go away after, green or red. The door lands on develop alone, so a votum naming another
 * target refuses by name.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync } from "node:fs";
import { MERGE_CONFIG, isGenerated } from "../packages/lararium-tw5/src/landing-laws.ts";
import { resolveByStage, takeGenesisWhole, takeLanding } from "./landing-laws.mjs";
import { houseRoot, verdictPath } from "./door.mjs";

export const SELF = fileURLToPath(import.meta.url);
export const DOOR = fileURLToPath(new URL("./door.mjs", import.meta.url));
export const USAGE = "usage: node tools/bench-hand.mjs '<votum json>'   (votum: { repo, branch, tier, heads })";

/** The default spawn door: captured, never a shell. */
function realRun(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts });
  return { status: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? (r.error ? r.error.message : "") };
}

/** Read and check one votum; a malformed one throws with the field at fault. */
export function parseVotum(raw) {
  const v = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (!v || typeof v !== "object") throw new Error("the votum reads no object");
  if (typeof v.branch !== "string" || v.branch === "") throw new Error("the votum names no target branch");
  if (v.tier !== "small" && v.tier !== "whole") throw new Error(`the votum's tier reads ${JSON.stringify(v.tier)}, not small or whole`);
  const heads = Array.isArray(v.heads) ? v.heads : [];
  for (const h of heads) if (!h || typeof h.branch !== "string" || typeof h.sha !== "string" || h.sha === "") throw new Error("a head names no branch or sha");
  if (v.tier === "small" && heads.length === 0) throw new Error("a small-tier votum names no head");
  return { repo: String(v.repo ?? ""), branch: v.branch, tier: v.tier, heads };
}

const conflicted = (out) => out.split("\n").map((l) => l.trim()).filter(Boolean);
/** True where every conflicted path names a build-written file (and at least one conflicts). */
export const generatedOnly = (out) => { const files = conflicted(out); return files.length > 0 && files.every(isGenerated); };

/** The door's last FLOOR GATE line, and the sha a LANDED line names. */
export function doorLine(log) {
  const lines = log.split("\n").filter((l) => l.startsWith("FLOOR GATE "));
  const line = lines.at(-1) ?? "";
  const landed = /^FLOOR GATE LANDED ([0-9a-f]+)/.exec(line);
  return { line, ...(landed ? { sha: landed[1] } : {}) };
}

/** The verdict document the door wrote over `id`, under the house root's bench cache; null where none reads. */
export function readHouseVerdict(id, house = houseRoot()) {
  if (!house || !/^[0-9a-f]{40}$/.test(id)) return null;
  const file = verdictPath(house, id);
  try { return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null; } catch { return null; }
}

/**
 * THE FRESH PROOF: `{ rev, base }` where the head's verdict still proves it over develop as it stands, else `{ why }`. Fresh
 * reads: a green verdict over this very id, its gate line naming this head's sha and develop's current sha, the revision
 * standing with the verdict's tree and holding both the head and develop (so the push only moves develop forward).
 */
export function freshProof(h, { git, readVerdict, branch = "develop" }) {
  const id = h.verdict;
  const doc = readVerdict(id);
  if (!doc || doc.kind !== "lares-bench-verdict" || doc.rev !== id) return { why: `no verdict over ${id.slice(0, 12)} reads in the house's bench cache` };
  if (doc.code !== 0) return { why: `the verdict over ${id.slice(0, 12)} reads red (${String(doc.line ?? "").slice(0, 120)})` };
  const m = /^BENCH GATE GREEN at (\S+) over develop (\S+)/.exec(String(doc.line ?? ""));
  if (!m) return { why: `the verdict over ${id.slice(0, 12)} names no head and develop` };
  if (!h.sha.startsWith(m[1])) return { why: `the head moved since its gate (${m[1]} proved, ${h.sha.slice(0, 9)} queued)` };
  const base = git(["rev-parse", `origin/${branch}`]).stdout.trim();
  if (!base || !base.startsWith(m[2])) return { why: `develop moved since the gate (${m[2]} proved, ${base.slice(0, 9) || "unread"} now)` };
  const tree = git(["rev-parse", `${id}^{tree}`]);
  if (tree.status !== 0 || tree.stdout.trim() !== doc.tree) return { why: `the proved revision ${id.slice(0, 12)} stands with no tree the verdict names` };
  if (git(["merge-base", "--is-ancestor", h.sha, id]).status !== 0) return { why: `the proved revision ${id.slice(0, 12)} holds no ${h.sha.slice(0, 9)}` };
  if (git(["merge-base", "--is-ancestor", base, id]).status !== 0) return { why: `the proved revision ${id.slice(0, 12)} holds no develop ${base.slice(0, 9)}` };
  return { rev: id, base };
}

/** Land a fresh proof: push its revision to the target (never forced), then read the remote back. `{ green, sha, note }` or `{ why }`. */
function landProof(h, { git, readVerdict, branch }) {
  const p = freshProof(h, { git, readVerdict, branch });
  if (!p.rev) return p;
  const pushed = git(["push", "origin", `${p.rev}:refs/heads/${branch}`]);
  if (pushed.status !== 0) return { why: `the push of ${p.rev.slice(0, 9)} to ${branch} refused (git exit ${pushed.status}): ${pushed.stderr.trim().split("\n")[0] ?? ""}` };
  const remote = git(["ls-remote", "origin", `refs/heads/${branch}`]).stdout.trim().split(/\s+/)[0] ?? "";
  if (remote !== p.rev) return { why: `the push read 0, yet origin's ${branch} reads ${remote.slice(0, 9) || "nothing"}, not ${p.rev.slice(0, 9)}` };
  return { green: true, sha: p.rev.slice(0, 9), note: `FLOOR GATE LANDED ${p.rev.slice(0, 9)} on ${branch} (was ${p.base.slice(0, 9)}) · reused the queue's verdict ${p.rev.slice(0, 12)}: an unchanged head over an unchanged ${branch}, no second gate` };
}

/**
 * Answer one votum. `run(cmd, args, { cwd })` spawns (tests inject it); `cwd` names the checkout the hand works in; `say`
 * carries the door's log (stderr by default).
 */
export function answer(votum, o = {}) {
  const v = parseVotum(votum);
  if (v.tier !== "small" || v.branch !== "develop") return answerHeld(votum, o);
  // LAW 6: one landing at a time owns the landing worktree and its wave ref; the lock lives in the repository's common git dir.
  const lockFile = () => {
    const common = (o.run ?? realRun)("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: o.cwd ?? process.cwd() }).stdout.trim();
    return join(common || join(o.cwd ?? process.cwd(), ".git"), "wave-landing.lock");
  };
  const take = o.landing ?? ((holder) => takeLanding(lockFile(), holder));
  let release;
  try { release = take(`wave/${v.heads[0].sha.slice(0, 12)}-${v.heads.length}`); } catch (e) { return { green: false, red: [], note: e instanceof Error ? e.message : String(e) }; }
  try { return answerHeld(votum, o); } finally { release(); }
}

function answerHeld(votum, { run = realRun, cwd = process.cwd(), node = process.execPath, door = DOOR, say = (s) => process.stderr.write(s), scratch = () => mkdtempSync(join(tmpdir(), "bench-hand-")), remove = (d) => rmSync(d, { recursive: true, force: true }), readVerdict = readHouseVerdict } = {}) {
  const v = parseVotum(votum);
  if (v.branch !== "develop") return { green: false, red: v.heads.map((h) => h.branch), note: `the door lands on develop alone; this votum names ${v.branch} (cure: offer the votum over develop)` };
  const git = (args, at = cwd) => run("git", args, { cwd: at });
  const runDoor = (ref, words) => {
    const r = run(node, [door, ref, ...words], { cwd });
    const log = `${r.stdout}${r.stderr}`;
    if (log) say(log.endsWith("\n") ? log : `${log}\n`);
    return { status: r.status, ...doorLine(log) };
  };

  if (v.tier === "whole") {
    const f = git(["fetch", "-q", "origin", v.branch]);
    if (f.status !== 0) return { green: false, note: `the crest's fetch of ${v.branch} refused (git exit ${f.status}): ${f.stderr.trim()}` };
    const d = runDoor(`origin/${v.branch}`, ["tier=whole", `holder=crest/${v.branch}`]);
    return d.status === 0 ? { green: true, note: d.line || `the whole sweep over ${v.branch} reads green` } : { green: false, note: d.line || `the whole sweep over ${v.branch} reads red (door exit ${d.status})` };
  }

  const red = [], notes = [];
  const f = git(["fetch", "-q", "origin", v.branch, ...new Set(v.heads.map((h) => h.branch))]);
  if (f.status !== 0) notes.push(`the fetch read exit ${f.status} (${f.stderr.trim()}); each head's sha decides below`);
  // GATE FIRST IN THE FORGE: one head its bench already proved over today's develop lands that proof, never a second gate.
  if (v.heads.length === 1 && typeof v.heads[0].verdict === "string" && v.heads[0].verdict !== "") {
    const landed = landProof(v.heads[0], { git, readVerdict, branch: v.branch });
    if (landed.green) { say(`bench-hand: ${landed.note}\n`); return { green: true, sha: landed.sha, note: [landed.note, ...notes].join("; ") }; }
    say(`bench-hand: ${v.heads[0].branch}@${v.heads[0].sha.slice(0, 9)}: ${landed.why}; the door gates the head again\n`);
  }
  const dir = scratch();
  const wave = `wave/${v.heads[0].sha.slice(0, 12)}-${v.heads.length}`;
  let merged = [];
  try {
    const add = git(["worktree", "add", "--detach", dir, `origin/${v.branch}`]);
    if (add.status !== 0) return { green: false, red: v.heads.map((h) => h.branch), note: `the wave worktree refused (git exit ${add.status}): ${add.stderr.trim()}` };
    for (const h of v.heads) {
      if (git(["cat-file", "-e", `${h.sha}^{commit}`], dir).status !== 0) { red.push(h.branch); notes.push(`${h.branch}@${h.sha.slice(0, 9)}: no such commit after the fetch (cure: push the branch)`); continue; }
      const who = ["-c", "user.name=bench-hand", "-c", "user.email=bench-hand@lares.invalid"];
      const m = git([...who, ...MERGE_CONFIG, "merge", "--no-edit", "-q", h.sha], dir);
      if (m.status !== 0 && generatedOnly(git(["diff", "--name-only", "--diff-filter=U"], dir).stdout)) {
        // a build-written file re-renders at the door's build: the target's side stands and the merge concludes
        const files = conflicted(git(["diff", "--name-only", "--diff-filter=U"], dir).stdout);
        // genesis/ takes the target's tree whole (the bake regenerates it); each other build-written blob takes its stage: theirs, else ours, else it leaves
        const rest = takeGenesisWhole((args) => git(args, dir), files, "HEAD");
        const done = rest !== null && resolveByStage((args) => git(args, dir), rest) === null && git([...who, "commit", "--no-edit", "-q"], dir).status === 0;
        if (done) { merged.push(h); continue; }
      }
      if (m.status !== 0) {
        git(["merge", "--abort"], dir);
        red.push(h.branch);
        notes.push(`${h.branch}@${h.sha.slice(0, 9)}: conflicts with ${v.branch}${merged.length ? ` + ${merged.map((x) => x.branch).join(", ")}` : ""} (cure: merge ${v.branch} into the branch and push)`);
        continue;
      }
      merged.push(h);
    }
    if (merged.length === 0) return { green: false, red, note: notes.join("; ") };
    const ref = git(["update-ref", `refs/heads/${wave}`, "HEAD"], dir);
    if (ref.status !== 0) return { green: false, red: v.heads.map((h) => h.branch), note: `the wave ref refused (git exit ${ref.status}): ${ref.stderr.trim()}` };
  } finally {
    git(["worktree", "remove", "--force", dir]);
    remove(dir);
  }
  try {
    const d = runDoor(wave, ["tier=small", "land=true", `holder=${wave}`]);
    if (d.status === 0) {
      const note = [d.line || `the wave landed on ${v.branch}`, ...notes].join("; ");
      return red.length ? { green: false, red, ...(d.sha ? { sha: d.sha } : {}), note } : { green: true, ...(d.sha ? { sha: d.sha } : {}), note };
    }
    return { green: false, red: [...red, ...merged.map((h) => h.branch)], note: [d.line || `the door read red (exit ${d.status})`, ...notes].join("; ") };
  } finally {
    git(["update-ref", "-d", `refs/heads/${wave}`]);
  }
}

if (process.argv[1] === SELF) {
  const raw = process.argv[2];
  if (!raw || raw === "--help") { console.error(USAGE); process.exit(raw ? 0 : 2); }
  let a;
  try { a = answer(raw); } catch (e) { console.error(`bench-hand: ${e.message}\n${USAGE}`); process.exit(2); }
  console.log(JSON.stringify(a));
  process.exit(0);
}
