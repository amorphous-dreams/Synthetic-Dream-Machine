/**
 * work-door-live — the ports the work door reads through on a live host: git as a child process (read words alone, the
 * pager and external-diff hooks cleared) and the forge mirror the forge realm holds (`realms/forge/repos`, kept out of that
 * realm's git).
 *
 */
import { execFile } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { larHouseRoot, realmRoot } from "@lararium/node";
import { repoRoot } from "@lararium/mesh/node";
import { mirrorNameOf, type WorkGit, type WorkPorts } from "./work-door.js";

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

/** The forge mirror: the one the checkout's origin names, else the only bare repo the forge realm holds. */
async function mirrorDir(): Promise<string | null> {
  const repos = join(realmRoot(larHouseRoot(), "forge"), "repos");
  if (!existsSync(repos)) return null;
  const origin = await run(repoRoot, ["remote", "get-url", "origin"]);
  if (origin.code === 0 && origin.out.trim() !== "") {
    const named = join(repos, mirrorNameOf(origin.out.trim()));
    if (existsSync(named)) return named;
  }
  const held = readdirSync(repos).filter((n) => n.endsWith(".git"));
  return held.length === 1 ? join(repos, held[0]!) : null;
}

/** The ports a live `lares get work=` rides. */
export const liveWorkPorts = (): WorkPorts => ({ mirror: mirrorDir, git: run });
