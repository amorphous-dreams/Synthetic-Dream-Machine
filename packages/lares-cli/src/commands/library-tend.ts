/** Git reading copies live in the library realm's workspace, outside the CID shelf. */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { larHouseRoot } from "@lararium/node";
import { READING_MIRRORS, type ReadingMirror } from "../library-mirrors.js";
import { surfaceHouse } from "./surface.js";

export interface MirrorRow { readonly name: string; readonly path: string; readonly state: "aligned" | "would-write" | "wrote" | "unreachable"; readonly detail: string }

export function libraryWorkspace(): string {
  const house = surfaceHouse();
  return join(house.kind === "root" ? larHouseRoot() : house.house, "workspaces", "library");
}

const git = (args: string[], cwd?: string): string => execFileSync("git", args, {
  ...(cwd === undefined ? {} : { cwd }), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
  env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
}).trim();

/** A new clone first checks out the recorded pin; subsequent tends only fast-forward its tracked branch. */
export function tendMirrors(home: string, mirrors: readonly ReadingMirror[] = READING_MIRRORS, yes = false): MirrorRow[] {
  const rows: MirrorRow[] = [];
  for (const mirror of mirrors) {
    const path = join(home, mirror.name);
    try {
      if (!existsSync(path)) {
        if (!yes) { rows.push({ name: mirror.name, path, state: "would-write", detail: `clone ${mirror.pin}` }); continue; }
        mkdirSync(home, { recursive: true });
        const stage = mkdtempSync(join(home, `.${mirror.name}-`));
        try {
          git(["init", "-q", stage]);
          git(["remote", "add", "origin", mirror.url], stage);
          git(["fetch", "--depth=1", "origin", `+refs/heads/${mirror.branch}:refs/remotes/origin/${mirror.branch}`], stage);
          git(["fetch", "--depth=1", "origin", mirror.pin], stage);
          git(["checkout", "-q", "-b", mirror.branch, mirror.pin], stage);
          git(["branch", "--set-upstream-to", `origin/${mirror.branch}`, mirror.branch], stage);
          renameSync(stage, path);
        } finally { if (existsSync(stage)) rmSync(stage, { recursive: true, force: true }); }
        rows.push({ name: mirror.name, path, state: "wrote", detail: `cloned at ${mirror.pin}` });
      } else {
        if (git(["remote", "get-url", "origin"], path) !== mirror.url) throw new Error("origin differs from the reading-copy record");
        if (git(["branch", "--show-current"], path) !== mirror.branch) throw new Error(`checkout does not hold branch ${mirror.branch}`);
        if (git(["status", "--porcelain"], path) !== "") throw new Error("checkout carries local changes");
        if (!yes) { rows.push({ name: mirror.name, path, state: "aligned", detail: "local checkout holds; remote unread" }); continue; }
        const before = git(["rev-parse", "HEAD"], path);
        const shallow = git(["rev-parse", "--is-shallow-repository"], path) === "true";
        git(["fetch", ...(shallow ? ["--unshallow"] : []), "origin", `+refs/heads/${mirror.branch}:refs/remotes/origin/${mirror.branch}`], path);
        git(["merge", "--ff-only", `refs/remotes/origin/${mirror.branch}`], path);
        const after = git(["rev-parse", "HEAD"], path);
        rows.push({ name: mirror.name, path, state: before === after ? "aligned" : "wrote", detail: after });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      rows.push({ name: mirror.name, path, state: "unreachable", detail: message });
      break;
    }
  }
  return rows;
}
