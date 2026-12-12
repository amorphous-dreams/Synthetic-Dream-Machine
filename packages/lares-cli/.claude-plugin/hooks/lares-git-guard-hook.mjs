#!/usr/bin/env node
/**
 * lares-git-guard-hook — Claude's `PreToolUse(Bash)` hook that `lares home tend` seats (the reality tunnel's
 * `claude.git-guard-hook` entry): it hands the call to the git guard of the checkout the session works in.
 *
 * The guard itself (`tools/git-guard.mjs`: no Bash call reaches `git stash`, a push that forces or a push that deletes a
 * remote branch) belongs to the tree that carries it, so this hook carries no table of its own. It reads the checkout from
 * the session's project (`CLAUDE_PROJECT_DIR`), else walks up from the call's `cwd`; a checkout that carries no guard (any
 * other project) passes every call. A checkout cut before the rename carries `tools/stash-guard.mjs` alone, and that guard
 * still answers for it. The guard reads the same stdin and its exit and stderr pass through.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The guard a checkout carries, newest name first: a bench on an older branch still holds the stash guard alone. */
const GUARDS = [join("tools", "git-guard.mjs"), join("tools", "stash-guard.mjs")];
const carried = (dir) => GUARDS.map((g) => join(dir, g)).find((p) => existsSync(p)) ?? null;

/** The guard a session's checkout carries: the project's, else the first one up from `cwd`; null where none stands. */
export function guardFor(project, cwd) {
  if (project && carried(project)) return carried(project);
  let dir = cwd ? resolve(cwd) : null;
  while (dir) {
    if (carried(dir)) return carried(dir);
    const up = dirname(dir);
    dir = up === dir ? null : up;
  }
  return null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let input = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (c) => { input += c; });
  process.stdin.on("end", () => {
    let cwd = "";
    try { cwd = JSON.parse(input).cwd ?? ""; } catch { /* an unreadable call carries no cwd; the project still names the checkout */ }
    const guard = guardFor(process.env.CLAUDE_PROJECT_DIR ?? "", cwd);
    if (guard === null) process.exit(0);
    const r = spawnSync(process.execPath, [guard], { input, stdio: ["pipe", "inherit", "inherit"] });
    // a guard that never started decides nothing: the call passes, and stderr names why
    if (r.status === null) { process.stderr.write(`lares-git-guard-hook: ${guard} did not run (${r.error?.message ?? r.signal}); the call passes\n`); process.exit(0); }
    process.exit(r.status);
  });
}
