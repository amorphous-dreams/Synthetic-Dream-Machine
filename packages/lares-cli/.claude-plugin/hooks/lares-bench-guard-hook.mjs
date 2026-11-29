#!/usr/bin/env node
/**
 * lares-bench-guard-hook — Claude's `PreToolUse(Bash)` hook that `lares home tend` seats (the reality tunnel's
 * `claude.bench-guard-hook` row): it hands the call to the bench guard of the checkout the session works in.
 *
 * The guard itself (`tools/bench-guard.mjs`: a spirit checks its own work with the light runs; the bench paces the heavy ones)
 * belongs to the tree that carries it, so this hook carries no table of its own. It reads the checkout from the session's
 * project (`CLAUDE_PROJECT_DIR`), else walks up from the call's `cwd`; a checkout that carries no `tools/bench-guard.mjs` (any
 * other project) passes every call. The guard reads the same stdin and its exit and stderr pass through.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const GUARD = join("tools", "bench-guard.mjs");

/** The bench guard a session's checkout carries: the project's, else the first one up from `cwd`; null where none stands. */
export function guardFor(project, cwd) {
  if (project && existsSync(join(project, GUARD))) return join(project, GUARD);
  let dir = cwd ? resolve(cwd) : null;
  while (dir) {
    if (existsSync(join(dir, GUARD))) return join(dir, GUARD);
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
    if (r.status === null) { process.stderr.write(`lares-bench-guard-hook: ${guard} did not run (${r.error?.message ?? r.signal}); the call passes\n`); process.exit(0); }
    process.exit(r.status);
  });
}
