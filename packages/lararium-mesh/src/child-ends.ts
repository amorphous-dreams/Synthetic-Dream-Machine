/**
 * child-ends — a child that ends when its own work ends, read to its answer, never cut by a span.
 *
 * DAM: no clock, no state; host-only (reaches a process), so it rides the `@lararium/mesh/node` door. The options refuse a
 * `timeout` and a `killSignal` at the type: a clock paces and annotates, it never decides. A caller that must not hang moves to
 * an async child it abandons by a cause it owns (its parent's exit, a cancel it holds).
 */
import { spawnSync, type SpawnSyncOptionsWithStringEncoding, type SpawnSyncReturns } from "node:child_process";

/** Run `command` to its own end; stdout and stderr read as text unless the caller names an `encoding`. */
export function childEnds(
  command: string,
  args: readonly string[],
  options: Omit<SpawnSyncOptionsWithStringEncoding, "timeout" | "killSignal" | "encoding"> = {},
): SpawnSyncReturns<string> {
  return spawnSync(command, args, { ...options, encoding: "utf8" });
}
