/**
 * core-ward — A CRASHED PROCESS LEAVES NO DUMP OUTSIDE THE HOUSE.
 *
 * Under WSL the kernel pipes every crash to `/wsl-capture-crash`, which writes the whole image of the dead process to the
 * Windows side (`%TEMP%\wsl-crashes`), about 2 GB for one headless browser. A piped handler ignores a core limit of 0;
 * the kernel skips the pipe only where the limit reads exactly 1 byte. So a seat that starts browsers or bodies sets its
 * own limit to 1, and every process it starts inherits that.
 *
 * A seat takes the ward by importing this file: `import "<path>/tools/core-ward.mjs"`. A host with no `prlimit` (or no
 * Linux) loses nothing: the ward answers `absent` and the seat runs on.
 */
import { spawnSync } from "node:child_process";

/** Set this process's core limit to one byte; answers `warded`, or `absent` where the host offers no way. */
export function wardCores({ pid = process.pid, platform = process.platform, run = spawnSync } = {}) {
  if (platform !== "linux") return "absent";
  const answer = run("prlimit", ["--pid", String(pid), "--core=1:1"], { stdio: "ignore" });
  return answer.error || answer.status !== 0 ? "absent" : "warded";
}

export const coreWard = wardCores();
