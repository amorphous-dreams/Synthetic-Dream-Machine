/**
 * landing-laws — the host SHORE of the laws a landing learned (tools/door.mjs merges develop into the proved
 * head). The decisions live in the wiki VM (packages/lararium-tw5/src/landing-laws.ts: GENERATED,
 * isGenerated, MERGE_CONFIG, the genesis and stage plans); the floor merges before any build stands, so the host imports the core's source directly (node strips its types; no dist, always the checkout's own bytes); this file senses git and the lock file and runs what the core names.
 */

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

