/**
 * forge-ash-list — the pure core of `lar:///forge.law.ash-list`: the tool shards that tend no seam and that no runner
 * reaches. It takes shard records as values and imports nothing, so it reads no disk and no clock.
 *
 * A RUNNER REACHES A SHARD three ways: its own glob covers the path (`RUNNER_GLOBS`), another shard's `reads` names the
 * path, or a shard outside a narrow directory beneath `tools/` names that directory.
 *
 * WHAT THE RECORDS CANNOT SHOW (`FORGE_ASH_BLIND`) rides every answer: a name on this list marks a lead to check, and the
 * list orders no burn.
 *
 * Meme: lar:///forge.law.ash-list
 */

/** Where the shard records rest; the rest of a title reads as the tracked path (`tools/…`). */
export const FORGE_SHARD_PREFIX = "lar:///ha.ka.ba/forge/synthetic-dream-machine/shard/";

/** The globs the house's runners walk by themselves (`bench-gate`, `witness-all`, CI): no file needs to name these. */
export const RUNNER_GLOBS: readonly string[] = Object.freeze(["tools/*.test.mjs", "tools/*witness*.sh"]);

/** A directory a shard names reaches its files only while it holds this many shards or fewer (`forge-shards` NARROW). */
const NARROW = 40;

export const FORGE_ASH_BLIND =
  "candidates, never a burn list: `reads` records no relative import (./x.mjs) and no shard stands for a runner outside tools/ " +
  "(package.json, Dockerfile, workflows, vitest configs); search the tree for each name before removing it.";

/** One shard record's fields as the law reads them. */
export interface ForgeShard {
  readonly path: string;
  readonly tends?: string;
  readonly reads?: string;
}

const globPattern = (glob: string): RegExp =>
  new RegExp(`^${glob.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*")}$`);

const words = (list: string | undefined): string[] => (list ?? "").split(/\s+/).filter(Boolean);

/** The paths of the shards that stand ash-ready, sorted. */
export function forgeAshList(shards: readonly ForgeShard[]): string[] {
  const runners = RUNNER_GLOBS.map(globPattern);
  const paths = new Set(shards.map((s) => s.path));
  const reached = new Set<string>();
  for (const shard of shards) {
    for (const read of words(shard.reads)) {
      if (paths.has(read)) {
        if (read !== shard.path) reached.add(read);
        continue;
      }
      // A directory: `tools` itself reads as breadth, and a file inside a directory naming it reaches no sibling by that.
      if (!read.startsWith("tools/") || shard.path.startsWith(`${read}/`)) continue;
      const under = [...paths].filter((p) => p.startsWith(`${read}/`));
      if (under.length <= NARROW) for (const p of under) reached.add(p);
    }
  }
  return shards
    .filter((s) => words(s.tends).length === 0 && !reached.has(s.path) && !runners.some((r) => r.test(s.path)))
    .map((s) => s.path)
    .sort();
}
