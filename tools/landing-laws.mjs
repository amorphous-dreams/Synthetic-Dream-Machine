/**
 * landing-laws — the host SHORE of the laws a landing learned (tools/bench-hand.mjs merges heads onto the wave; tools/door.mjs
 * merges develop into the proved head). The decisions live in the wiki VM (packages/lararium-tw5/src/landing-laws.ts: GENERATED,
 * isGenerated, MERGE_CONFIG, the genesis and stage plans); the floor merges before any build stands, so the host imports the core's source directly (node strips its types; no dist, always the checkout's own bytes); this file senses git and the lock file and runs what the core names.
 */

import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { genesisPlanOf, stageStepsOf } from "../packages/lararium-tw5/src/landing-laws.ts";

/**
 * LAW 1, genesis whole: the plan (packages/lararium-tw5/src/landing-laws.ts genesisPlanOf) names the steps; this shore runs them.
 * `git(args)` answers `{ status }`. Answers the conflicted paths outside genesis/ (still owed a resolution), or null where a step refused.
 */
export function takeGenesisWhole(git, conflicted, side) {
  const { steps, rest } = genesisPlanOf(conflicted, side);
  for (const args of steps) if (git(args).status !== 0) return null;
  return rest;
}

/**
 * LAW 5, resolve by stage: the shore asks git which stages stand and runs the steps the core names (stageStepsOf).
 * Answers null where every path resolved, else the first refusal's words.
 */
export function resolveByStage(git, files) {
  for (const f of files) {
    const has = (stage) => git(["cat-file", "-e", `:${stage}:${f}`]).status === 0;
    for (const args of stageStepsOf(f, { has3: has(3), has2: has(2) })) if (git(args).status !== 0) return `git ${args.join(" ")} refused over ${f}`;
  }
  return null;
}

/**
 * LAW 6, one landing at a time: the landing worktree and its wave ref belong to one landing until it closes; a second landing
 * waits its turn (resetting the worktree under a building landing drops that landing's merge). `file` holds `{ pid, holder }`
 * by exclusive create; a holder whose pid has exited forfeits it. Answers the release. A living holder keeps the lock
 * however long it builds: no clock decides. `sleep` and `alive` ride in for tests.
 */
// The lock waits on its holder alone: a living holder keeps it, a dead one frees it. The poll paces the re-read and decides
// nothing (waves, never timers: a clock never decides who lands).
export function takeLanding(file, holder, { alive = defaultAlive, sleep = defaultSleep, pollMs = 2000 } = {}) {
  for (;;) {
    try {
      mkdirSync(dirname(file), { recursive: true });
      const mine = JSON.stringify({ pid: process.pid, holder });
      writeFileSync(file, mine, { flag: "wx" });
      return () => { try { if (readFileSync(file, "utf8") === mine) unlinkSync(file); } catch { /* already gone */ } };
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
    let held = null;
    try { held = JSON.parse(readFileSync(file, "utf8")); } catch { /* unreadable or gone: the next pass retakes */ }
    if (held && !alive(held.pid)) { try { unlinkSync(file); } catch { /* another landing cleared it */ } continue; }
    sleep(pollMs);
  }
}
const defaultAlive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
const defaultSleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
