/**
 * wave-step-in — THE STEP-IN IS THE LOCK (lar:///ha.ka.ba/kahua/memory/work/step-in, step-in.2).
 *
 * A hand act that needs the wave aside (`lares rite kukulu`, `lares up`, `lares rebuild`) takes the SAME kernel flock each wave
 * tick takes (`$LAR_ROOT/run/wave.lock`, or `<tmpdir>/wave.lock`: the rule tools/wave.mjs follows), around its act. While the
 * hand holds it, each wave tick yields whole and names the holder; the kernel frees the lock the instant the hand ends or dies,
 * so the wave runs again with no record, lease or clock deciding. Where the wave's tick holds it (a wave or a raise flying), the
 * hand names who holds it and waits; it never refuses.
 *
 * A descendant of the lock's holder takes nothing: the wave's own kūkulu runs inside the wave's tick, and a `lares up` inside a
 * hand's kūkulu runs inside that hand's step-in. The holder reads off the kernel's lock table (/proc/locks), never the lock file.
 *
 * The hand writes one herm testimony row (who, act, since; `ended` once it ends) for people to read. Nothing reads it as truth.
 */
import { spawn } from "node:child_process";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ancestryOf, procParentOf } from "./wave-raise-hold.js";

/** The herm row a hand's step-in testifies on (testimony for people; the lock carries the truth). */
export const STEP_IN_TESTIMONY = "lar:///ha.ka.ba/herm/floor/step-in";

export interface LockHolder { readonly pid: number; readonly cmdline: string }
export interface Testimony { readonly who: string; readonly act: string; readonly since: string; readonly ended?: string }
type Release = () => Promise<void>;

/** What a step-in reads and moves; each port stands injectable, so a test fakes the kernel and the herm. */
export interface StepInPorts {
  /** one try at the lock: its release, or null where another holder keeps it. */
  tryTake(): Promise<Release | null>;
  /** wait for the lock, then answer its release. */
  take(): Promise<Release>;
  /** who holds the lock now, off the kernel's table; null where none stands. */
  holder(): LockHolder | null;
  /** this process descends from the lock's holder. */
  own(): boolean;
  testify(row: Testimony): Promise<void>;
  say(line: string): void;
}

/** Run `act` inside the wave's lock: the hand takes it (waiting where the wave holds it), testifies, acts, and frees it last. */
export async function stepIn<T>(ports: StepInPorts, who: string, act: string, run: () => Promise<T>): Promise<T> {
  if (ports.own()) return run();
  let release = await ports.tryTake();
  if (release === null) {
    const h = ports.holder();
    ports.say(`step-in: the wave's lock stands held by ${h ? `pid ${h.pid} (${h.cmdline})` : "a holder the kernel's table no longer names"}; ${act} waits for it`);
    release = await ports.take();
  }
  const since = new Date().toISOString();
  const testify = async (row: Testimony): Promise<void> => { try { await ports.testify(row); } catch { /* testimony only: the lock carries the truth */ } };
  try {
    await testify({ who, act, since });
    let ended = "the act ended";
    try { return await run(); }
    catch (error) { ended = `the act ended in a fault: ${error instanceof Error ? error.message : String(error)}`.slice(0, 240); throw error; }
    finally { await testify({ who, act, since, ended }); }
  } finally { await release(); }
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

/** Take the flock with `flock` (one try where `wait` stands false), holding it until the release closes the helper's stdin. */
export function flockOn(file: string, wait: boolean, as: string): Promise<Release | null> {
  let boot = "";
  try { boot = readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim(); } catch { boot = ""; }
  const holder = JSON.stringify({ pid: process.pid, boot, as });
  const child = spawn("flock", [...(wait ? [] : ["-n"]), file, "sh", "-c", 'printf "%s\\n" "$1" > "$2"; printf "ready\\n"; cat >/dev/null', "step-in", holder, file], { stdio: ["pipe", "pipe", "ignore"] });
  return new Promise((resolve) => {
    child.once("error", () => resolve(null));
    child.stdout.once("data", () => resolve(async () => {
      try { writeFileSync(file, ""); } catch { /* the flock still frees */ }
      child.stdin.end();
      await new Promise((done) => child.once("close", done));
    }));
    child.once("exit", () => resolve(null));
  });
}

const procParent = (pid: number): number | null => {
  try { return procParentOf(readFileSync(`/proc/${pid}/stat`, "utf8")); } catch { return null; }
};

/** The host's ports: the real flock on `file`, the kernel's table, this process's ancestry, and the herm through `bin`. */
export function hostStepInPorts(file: string, bin: string, as = "a hand's step-in", say: (line: string) => void = (l) => console.error(l)): StepInPorts {
  return {
    tryTake: () => flockOn(file, false, as),
    take: async () => {
      const r = await flockOn(file, true, as);
      if (r === null) throw new Error(`step-in: flock on ${file} answered nothing (cure: install util-linux flock, or free ${file})`);
      return r;
    },
    holder: () => kernelLockHolder(file),
    own: () => { const h = kernelLockHolder(file); return h !== null && (h.pid === process.pid || ancestryOf(process.pid, procParent).includes(h.pid)); },
    testify: (row) => new Promise<void>((resolve) => {
      const child = spawn(process.execPath, [bin, "put", `title=${STEP_IN_TESTIMONY}`, `fields=${JSON.stringify({ ...row, ended: row.ended ?? "" })}`, "recipe=herm", "json=true"], { stdio: ["ignore", "ignore", "ignore"] });
      child.once("error", () => resolve());
      child.once("close", () => resolve());
    }),
    say,
  };
}
