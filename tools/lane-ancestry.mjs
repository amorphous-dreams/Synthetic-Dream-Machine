#!/usr/bin/env node
/**
 * lane-ancestry: THE ONE HOST GATE of the Aftermath trigger. Git ancestry is a host fact the wiki VM cannot read, so this gate
 * reads it and states it as `lane-head/<lane>` (`about` = `spirit/<lane>@<sha>`, `ancestry` = `in-develop` where that head
 * sits inside develop). The VM module `memory-aftermath-trigger` reads the fact beside the seat's done marker and invites
 * the lane's review; this gate writes nothing else and decides nothing.
 *
 *   node tools/lane-ancestry.mjs [root=<checkout>] [develop=origin/develop] [lanes=<slug,...>]
 *
 * `lanes=` names the lanes outright, for lanes seated by host scripts that carry no seat mirror: the gate then states each one's
 * `lane-head` from git ancestry alone, and reads no seat mirror.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { stageTitleOf } from "./stage-root.mjs";

export const LANE_HEAD = stageTitleOf("lane-head/");
const SEAT_PREFIX = stageTitleOf("seat/");

/** A commit's ISO committer date in the TW5 stamp form (`YYYYMMDDHHMMSSmmm`, UTC), or "" where it names none. */
export function twStamp(iso) {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toISOString().replace(/\D/g, "") : "";
}

/** One lane's fact, or null where its branch has no head to name. Idempotent: `known` holds the facts already standing. */
export function laneFact(lane, sha, inDevelop, created = "") {
  if (!sha) return null;
  return { title: `${LANE_HEAD}${lane}`, about: `spirit/${lane}@${sha}`, ancestry: inDevelop ? "in-develop" : "ahead", ...(created ? { created } : {}) };
}

/** A landed lane whose branch is gone: its head stands in develop's own landing record, named by the merge that carried it. */
export function landedFact(lane, merge) {
  if (!merge) return null;
  return { title: `${LANE_HEAD}${lane}`, about: `develop@${merge}`, ancestry: "in-develop" };
}

/**
 * The merge on develop's first-parent line that landed a lane whose branch stands absent, or "". Each hand landing left a
 * `Regenerate build outputs over <lane>` commit, and the nearest merge before it carries the lane head as its second parent;
 * a wave landing names the lane in its own merge subject. A lane develop names nowhere returns "": never an invented head.
 */
export function landingMerge(lane, git) {
  const merges = git("log", "--first-parent", "--merges", "--format=%H %P|%s", "origin/develop").split("\n").filter(Boolean);
  const regen = git("log", "--first-parent", "--format=%H", "--fixed-strings", `--grep=Regenerate build outputs over ${lane}`, "--max-count=1", "origin/develop").trim();
  if (regen) {
    const after = git("log", "--first-parent", "--merges", "--max-count=1", "--format=%H", `${regen}^`).trim();
    if (after) return after;
  }
  const named = merges.find((m) => new RegExp(`(^|[^a-z0-9.-])${lane.replace(/[.]/g, "\\.")}($|[^a-z0-9.-])`).test(m.split("|").slice(1).join("|")));
  return named ? named.split(" ")[0] : "";
}

/**
 * The gate: for every lane whose seat mirror lists, read its branch head and its ancestry, then put the fact where it moved.
 * Seams: `lanes()` the lane slugs, `head(lane)` the branch sha or "", `isAncestor(sha)` a boolean, `known(title)` the fact standing,
 * `put(fact)` the write. Answers the lanes it wrote.
 */
export function ancestryGate({ lanes, head, isAncestor, known, put, landed = () => "", stamp = () => "" }) {
  const wrote = [];
  for (const lane of lanes()) {
    const sha = head(lane);
    const fact = sha ? laneFact(lane, sha, isAncestor(sha), stamp(sha)) : landedFact(lane, landed(lane));
    if (!fact) continue;
    const was = known(fact.title);
    if (was && was.about === fact.about && was.ancestry === fact.ancestry) continue;
    put(fact);
    wrote.push(lane);
  }
  return wrote;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const opts = Object.fromEntries(process.argv.slice(2).map((a) => a.split(/=(.*)/s).slice(0, 2)));
  const root = opts.root || process.cwd();
  const develop = opts.develop || "origin/develop";
  const git = (...argv) => spawnSync("git", argv, { cwd: root, encoding: "utf8" });
  const bin = process.env.LARES_BIN || "lares";
  const [cmd, lead] = /\.(m?js)$/.test(bin) ? [process.execPath, [bin]] : [bin, []];
  const lares = (argv, input = "") => { const r = spawnSync(cmd, [...lead, ...argv, "json=true"], { input, encoding: "utf8" }); if (r.status !== 0) throw new Error(`lares ${argv[0]} refused: ${(r.stderr || r.stdout).trim().split("\n")[0]}`); return JSON.parse(r.stdout).data; };
  const wrote = ancestryGate({
    lanes: () => opts.lanes ? opts.lanes.split(",").filter((l) => /^[a-z0-9][a-z0-9.-]{0,79}$/.test(l)) : [...new Set(lares(["get", `filter=[prefix[${SEAT_PREFIX}]]`]).titles.map((t) => t.slice(SEAT_PREFIX.length).split("/")[0]))].filter((l) => /^[a-z0-9][a-z0-9.-]{0,79}$/.test(l)),
    head: (lane) => { const r = git("rev-parse", "--verify", "--quiet", `origin/spirit/${lane}`); return r.status === 0 ? r.stdout.trim() : ""; },
    isAncestor: (sha) => git("merge-base", "--is-ancestor", sha, develop).status === 0,
    known: (title) => { try { return lares(["get", `title=${title}`]).tiddler?.fields; } catch { return undefined; } },
    stamp: (sha) => twStamp(git("show", "-s", "--format=%cI", sha).stdout.trim()),
    landed: (lane) => landingMerge(lane, (...argv) => git(...argv).stdout || ""),
    put: (fact) => { const { title, ...fields } = fact; lares(["put", `title=${title}`, `fields=${JSON.stringify(fields)}`, "work=aftermath-trigger"]); },
  });
  console.log(`lane-ancestry: ${wrote.length} fact(s) moved${wrote.length ? `: ${wrote.join(" ")}` : ""}`);
}
