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
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

type Env = Readonly<Record<string, string | undefined>>;

/** The host's LARES_HOUSE as the surface env file names it (`~/.lares/lares-surface.env`), or "" where none stands. */
export function surfaceHouse(env: Env): string {
  const home = (env["HOME"] ?? "").trim() || homedir();
  try {
    const lines = readFileSync(join(home, ".lares", "lares-surface.env"), "utf8").split("\n").map((l) => l.match(/^\s*LARES_HOUSE=(.*)$/)).filter((m): m is RegExpMatchArray => m !== null);
    return lines.length > 0 ? (lines[lines.length - 1]![1] ?? "").trim() : "";
  } catch { return ""; }
}

/** THE ONE LOCK DIRECTORY, shared by every hand on the house: `<house>/lock`, holding the wave lock and the floor lock alike.
 *  The house reads `LAR_ROOT` (the forge's `/lar`, where docker-compose.surface.yml binds the host's `$LARES_HOUSE/lock`; a thin
 *  host call names the host house there), else `LARES_HOUSE`, else the surface env file's `LARES_HOUSE`: the host's own raise
 *  names no `LAR_ROOT`, and its `<house>/lock` stands as the very directory the forge binds. No house named refuses; no temp-dir
 *  fallback stands, since a lock in a private temp dir lets a forge gate and a host gate hold the floor at once. */
export function lockDirOf(env: Env, surface: (e: Env) => string = surfaceHouse): string {
  const house = (env["LAR_ROOT"] ?? "").trim() || (env["LARES_HOUSE"] ?? "").trim() || surface(env);
  if (house === "") throw new Error("lock: no house names the lock directory; set LAR_ROOT (the container sets /lar) or LARES_HOUSE (in ~/.lares/lares-surface.env)");
  return join(house, "lock");
}

/** The wave's lock file, in the one lock directory. */
export function waveLockFile(env: Env, surface?: (e: Env) => string): string {
  return join(lockDirOf(env, surface), "wave.lock");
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
