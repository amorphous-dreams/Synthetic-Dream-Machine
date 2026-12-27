/**
 * work-door-live — the ports the work door reads through on a live host: git as a child process (read words alone, the
 * pager and external-diff hooks cleared) and the forge mirror the forge realm holds (`realms/forge/repos`, kept out of that
 * realm's git).
 *
 */
import { execFile } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { realmRoot } from "@lararium/node";
import { repoRoot } from "@lararium/mesh/node";
import { repoNameOf } from "@lararium/mesh/config-defaults";
import { hostHouseRoot } from "./reality-tunnel/places.js";
import type { WorkGit, WorkPorts } from "./work-door.js";

function run(cwd: string, args: readonly string[]): Promise<WorkGit> {
  const env: NodeJS.ProcessEnv = { ...process.env, GIT_PAGER: "cat", GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_NOSYSTEM: "1" };
  delete env["GIT_EXTERNAL_DIFF"];
  return new Promise((resolve) => {
    execFile("git", ["--no-pager", "-C", cwd, ...args], { env, maxBuffer: 64 * 1024 * 1024, encoding: "utf8" }, (error, out, err) => {
      const code = error === null ? 0 : typeof (error as { code?: unknown }).code === "number" ? ((error as { code: number }).code) : 1;
      resolve({ code, out: String(out ?? ""), err: String(err ?? "") });
    });
  });
}

/**
 * The mirror under `repos` that answers `branch`: the one the ask's `repo` names, and no other; else the one `origin` names, the
 * only one held, or the only one holding the branch. A door with no checkout origin (an image carries no `.git`) reads a realm
 * that keeps several mirrors; where several hold the branch, it answers their repo names and guesses none.
 */
export async function mirrorIn(repos: string, origin: string | null, branch: string, repo?: string): Promise<string | null | readonly string[]> {
  if (!existsSync(repos)) return null;
  if (repo !== undefined) {
    const asked = join(repos, `${repo}.git`);
    return existsSync(asked) ? asked : null;
  }
  if (origin !== null && origin !== "") {
    const named = join(repos, `${repoNameOf(origin)}.git`);
    if (existsSync(named)) return named;
  }
  const held = readdirSync(repos).filter((n) => n.endsWith(".git")).map((n) => join(repos, n));
  if (held.length === 1) return held[0]!;
  const holding: string[] = [];
  for (const dir of held) {
    for (const ref of [`refs/remotes/origin/${branch}`, `refs/heads/${branch}`]) {
      if ((await run(dir, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`])).code === 0) { holding.push(dir); break; }
    }
  }
  return holding.length > 1 ? holding.map((dir) => basename(dir, ".git")) : holding[0] ?? null;
}

async function mirrorDir(branch: string, repo?: string): Promise<string | null | readonly string[]> {
  const origin = await run(repoRoot, ["remote", "get-url", "origin"]);
  return mirrorIn(join(realmRoot(hostHouseRoot(), "forge"), "repos"), origin.code === 0 ? origin.out.trim() : null, branch, repo);
}

/** The ports a live `lares get work=` rides. */
export const liveWorkPorts = (): WorkPorts => ({ mirror: mirrorDir, git: run });
