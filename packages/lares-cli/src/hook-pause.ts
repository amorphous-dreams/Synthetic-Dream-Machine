/**
 * hook-pause — the hook-lever: a marker file a capture hook checks and steps aside on, so a
 * migration / teardown runs WITHOUT spawn-contention.
 *
 * The daemon-spawn whack-a-mole roots at the SPAWNER, never the children: whatever runs the
 * `lares sense capture` and `lares sense telemetry` legs on a session event mints a warm write-daemon each
 * time. Killing daemons never stops the minting. This lever pauses the minting itself:
 * `lares hooks pause` writes the marker, a capture hook's guard exits early, and
 * `lares mempalace quiesce` then drains to zero.
 *
 * The marker lives at `<root>/run/hooks.paused` (the house root's transient levers). A hook that
 * runs those legs reads this marker first, as the guest's hook wrappers do, and the rites that write
 * and clear it (`quiesce`, `resume`, `rite mempalace fresh=true`) hold that contract for it.
 *
 * Meme: lar:///ha.ka.ba/lararium/mempalace/palace-path
 */

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { larRuntimeHome } from "@lararium/node";

/** The absolute path of the hook-pause marker — one spelling, which a capture hook reads as `<root>/run/hooks.paused`. A host verb
 *  that reads the shim's house names its `root`; the rest read `LAR_ROOT`. */
export function hookPauseMarkerPath(root?: string): string {
  return join(root === undefined ? larRuntimeHome() : join(root, "run"), "hooks.paused");
}

export interface HookPauseState {
  readonly paused: boolean;
  readonly marker: string;
  /** When paused: the reason + ISO timestamp recorded in the marker (best-effort). */
  readonly since?:   string;
  readonly reason?:  string;
}

/** Read the current pause state, parsing the marker's recorded reason/timestamp. */
export function hookPauseState(root?: string): HookPauseState {
  const marker = hookPauseMarkerPath(root);
  if (!existsSync(marker)) return { paused: false, marker };
  let since: string | undefined;
  let reason: string | undefined;
  try {
    const body = JSON.parse(readFileSync(marker, "utf8")) as { since?: string; reason?: string };
    since  = body.since;
    reason = body.reason;
  } catch { /* a hand-touched / empty marker still means paused */ }
  return { paused: true, marker, ...(since ? { since } : {}), ...(reason ? { reason } : {}) };
}

/** Write the pause marker (idempotent — re-pausing refreshes the reason/timestamp). */
export function pauseHooks(reason = "manual", root?: string): HookPauseState {
  const marker = hookPauseMarkerPath(root);
  mkdirSync(dirname(marker), { recursive: true });
  const since = new Date().toISOString();
  writeFileSync(marker, JSON.stringify({ since, reason }) + "\n", "utf8");
  return { paused: true, marker, since, reason };
}

/** Remove the pause marker (idempotent — a clean no-op when already resumed). */
export function resumeHooks(root?: string): HookPauseState {
  const marker = hookPauseMarkerPath(root);
  rmSync(marker, { force: true });
  return { paused: false, marker };
}
