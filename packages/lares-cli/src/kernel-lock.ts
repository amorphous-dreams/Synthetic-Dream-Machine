/**
 * kernel-lock — THE FLOOR'S LOCK: one kernel flock in the house's one lock directory (`<house>/lock`), so a forge gate and a host
 * gate never hold the floor at once. The kernel carries the truth: a holder that ends or dies frees it the instant it goes, with
 * no record, lease or clock deciding (no global now). `kernelLockHolder` names who holds it, read off /proc/locks.
 */
import { spawn } from "node:child_process";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

type Env = Readonly<Record<string, string | undefined>>;
export interface LockHolder { readonly pid: number; readonly cmdline: string }
export type Release = () => Promise<void>;
const unlockedRelease: Release = async () => {};

/** The host's LARES_HOUSE as the surface env file names it (`~/.lares/lares-surface.env`), or "" where none stands. */
export function surfaceHouse(env: Env): string {
  const home = (env["HOME"] ?? "").trim() || homedir();
  try {
    const lines = readFileSync(join(home, ".lares", "lares-surface.env"), "utf8").split("\n").map((l) => l.match(/^\s*LARES_HOUSE=(.*)$/)).filter((m): m is RegExpMatchArray => m !== null);
    return lines.length > 0 ? (lines[lines.length - 1]![1] ?? "").trim() : "";
  } catch { return ""; }
}

/** THE ONE LOCK DIRECTORY, shared by every hand on the house: `<house>/lock`, holding the floor lock.
 *  The house reads `LAR_ROOT` (the forge's `/lar`, where docker-compose.surface.yml binds the host's `$LARES_HOUSE/lock`; a thin
 *  host call names the host house there), else `LARES_HOUSE`, else the surface env file's `LARES_HOUSE`: the host's own raise
 *  names no `LAR_ROOT`, and its `<house>/lock` stands as the very directory the forge binds. No house named refuses; no temp-dir
 *  fallback stands, since a lock in a private temp dir lets a forge gate and a host gate hold the floor at once. */
export function lockDirOf(env: Env, surface: (e: Env) => string = surfaceHouse): string {
  const house = (env["LAR_ROOT"] ?? "").trim() || (env["LARES_HOUSE"] ?? "").trim() || surface(env);
  if (house === "") throw new Error("lock: no house names the lock directory; set LAR_ROOT (the container sets /lar) or LARES_HOUSE (in ~/.lares/lares-surface.env)");
  return join(house, "lock");
}

/** The ppid out of one /proc/<pid>/stat line (the comm field may hold spaces and parentheses, so read after its last `)`), or null. */
export function procParentOf(stat: string): number | null {
  const rest = stat.slice(stat.lastIndexOf(")") + 1).trim().split(/\s+/);
  const ppid = Number(rest[1]);
  return stat.includes(")") && Number.isInteger(ppid) && ppid >= 0 ? ppid : null;
}

/** The pid and cmdline holding a flock on `file`, read off /proc/locks by device and inode; the `flock` helper names its parent. */
export function kernelLockHolder(file: string, proc = "/proc"): LockHolder | null {
  let dev: bigint, ino: number;
  try { const st = statSync(file, { bigint: true }); dev = st.dev; ino = Number(st.ino); } catch { return null; }
  const major = Number((dev >> 8n) & 0xfffn), minor = Number((dev & 0xffn) | ((dev >> 12n) & 0xfff00n));
  let table = "";
  try { table = readFileSync(join(proc, "locks"), "utf8"); } catch { return null; }
  const id = /^[0-9a-f]+:[0-9a-f]+:\d+$/;
  for (const line of table.split("\n")) {
    const f = line.trim().split(/\s+/);
    const at = f.findIndex((w) => id.test(w));
    if (at < 1 || !f.includes("FLOCK") || f.includes("->")) continue;
    const [ma, mi, n] = f[at]!.split(":");
    if (Number(n) !== ino || parseInt(ma!, 16) !== major || parseInt(mi!, 16) !== minor) continue;
    const read = (pid: number, what: string): string => { try { return readFileSync(join(proc, String(pid), what), "utf8"); } catch { return ""; } };
    let pid = Number(f[at - 1]);
    if (read(pid, "comm").trim() === "flock") { const up = procParentOf(read(pid, "stat")); if (up !== null && up > 1) pid = up; }
    const cmdline = read(pid, "cmdline").split("\0").filter(Boolean).join(" ") || "cmdline unread";
    return { pid, cmdline: cmdline.length > 160 ? `${cmdline.slice(0, 159)}…` : cmdline };
  }
  return null;
}

/** Take the flock with `flock` (one try where `wait` stands false). Only an opted-in caller pours without a missing flock. */
export function flockOn(file: string, wait: boolean, as: string, signal?: AbortSignal, allowUnlocked = false): Promise<Release | null> {
  let boot = "";
  try { boot = readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim(); } catch { boot = ""; }
  const holder = JSON.stringify({ pid: process.pid, boot, as });
  const child = spawn("flock", [...(wait ? [] : ["-n"]), file, "sh", "-c", 'printf "%s\\n" "$1" > "$2"; printf "ready\\n"; cat >/dev/null', "kernel-lock", holder, file], { stdio: ["pipe", "pipe", "ignore"], detached: process.platform !== "win32" });
  return new Promise((resolve, reject) => {
    const abort = (): void => {
      try { if (process.platform !== "win32" && child.pid !== undefined) process.kill(-child.pid, "SIGKILL"); else child.kill("SIGKILL"); } catch { /* it already ended */ }
      child.stdin.destroy(); child.stdout.destroy(); child.unref(); resolve(null);
    };
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
    child.once("error", (error: NodeJS.ErrnoException) => {
      signal?.removeEventListener("abort", abort);
      if (error.code === "ENOENT") resolve(allowUnlocked ? unlockedRelease : null);
      else reject(error);
    });
    child.stdout.once("data", () => { signal?.removeEventListener("abort", abort); resolve(async () => {
      try { writeFileSync(file, ""); } catch { /* the flock still frees */ }
      child.stdin.end();
      await new Promise((done) => child.once("close", done));
    }); });
    child.once("exit", (code) => {
      signal?.removeEventListener("abort", abort);
      if (wait && !signal?.aborted && code !== 0) reject(new Error(`flock failed for ${file} (exit ${code})`));
      else resolve(null);
    });
  });
}
