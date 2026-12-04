/**
 * wave-raise-hold — the helpers a hand raise reads beside the wave's lock (lar:///ha.ka.ba/kahua/memory/work/step-in, step-in.2).
 *
 * THE STEP-IN IS THE LOCK: a hand raise (`lares rite kukulu`, `lares up`, `lares rebuild`) takes the same kernel flock each wave
 * tick takes (src/wave-step-in.ts), so one raise flies at a time with no refusal, no raise-owed read and no `raising` mark to
 * consult. This module keeps the lock file's rule, the ancestry walk (a descendant of the lock's holder takes nothing), and the
 * argv read naming a hand raise.
 *
 * Clocks pace, never decide (no global now): liveness rides the kernel's lock alone.
 */
import { tmpdir } from "node:os";
import { join } from "node:path";

/** The wave's lock file, by the same rule tools/wave.mjs takes it. */
export function waveLockFile(env: Readonly<Record<string, string | undefined>>, tmp: string = tmpdir()): string {
  const root = (env["LAR_ROOT"] ?? "").trim();
  return join(root !== "" ? join(root, "run") : tmp, "wave.lock");
}

/** The parent chain above `start` (nearest first), ending at init, a repeat, an unread link, or a depth cap. */
export function ancestryOf(start: number, parentOf: (pid: number) => number | null, cap = 64): number[] {
  const chain: number[] = [];
  let at = start;
  while (chain.length < cap) {
    const up = parentOf(at);
    if (up === null || up <= 1 || up === start || chain.includes(up)) break;
    chain.push(up);
    at = up;
  }
  return chain;
}

/** The ppid out of one /proc/<pid>/stat line (the comm field may hold spaces and parentheses, so read after its last `)`), or null. */
export function procParentOf(stat: string): number | null {
  const rest = stat.slice(stat.lastIndexOf(")") + 1).trim().split(/\s+/);
  const ppid = Number(rest[1]);
  return stat.includes(")") && Number.isInteger(ppid) && ppid >= 0 ? ppid : null;
}

/** The hand raise an argv names (`rite kukulu`, the shim's `up` and `rebuild`), or null for any other verb. */
export function handRaiseVerb(argv: readonly string[]): string | null {
  const [head, sub] = argv;
  if (head === "up") return "lares up";
  // `rebuild --image` stops after the image and prints the reading: it raises nothing
  if (head === "rebuild") return argv.includes("--image") ? null : "lares rebuild";
  if (head === "rite" && (sub === "kukulu" || sub === "kūkulu")) return "lares rite kukulu";
  return null;
}
