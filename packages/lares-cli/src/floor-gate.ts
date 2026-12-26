/**
 * floor-gate — THE HOST'S HALF OF THE MACHINE'S WORK FLOOR (lar:///engine.floor.paces): the gate holds the body, each act one only the host can do:
 *
 *   FACTS   C: free (`statfs /mnt/c`, the VHD's growth the container never sees) and this process's key and ancestry
 *           (`/proc/<pid>/stat`: ppid and start tick, walked to pid 1), so a nested run reads itself inside.
 *   HOLD    the kernel's flock on the floor lock (`floorLockFile`, kernel-lock.ts): one run holds the floor,
 *           each other gate waits on the lock and names its holder; the kernel frees it the instant the gate ends or dies, so
 *           no record, watch or long poll keeps the floor.
 *   SPAWN   the command in its own process group, under `/usr/bin/time -f %O` where it stands; with `ref=`, inside an
 *           ephemeral bench worktree at that ref, removed after.
 *   METER   C:, MemAvailable and PSI memory pressure re-read at a pace; before the run starts the gate waits while memory reads
 *           under its floor or past its ceiling, and names it.
 *   KILL    SIGTERM to the group (the group's own exit ends the run; no clock sends a SIGKILL), when C: falls under the floor or a stop signals the gate;
 *           a signal the gate receives forwards to the group.
 *   ANSWER  `last/<holder>` lands in the herm with the code, the verdict and the bytes; the verdict line
 *           prints; the command's code exits.
 *
 * DARK: where no door answers (a kūkulu, a dark house) the run still holds the floor's lock and runs metered, marked dark;
 * its `last/<holder>` entry rides the same put, which rests in the outbox and pours at the next lares call (iris#/outbox).
 */
import { wikiTitle } from "@lararium/mesh/wiki-title";
import { recheckAfter } from "./recheck-cadence.js";
import { spawn, spawnSync } from "node:child_process";
import { accessSync, constants, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statfsSync } from "node:fs";
import { tmpdir, userInfo } from "node:os";
import { dirname, join } from "node:path";
import { flockOn, kernelLockHolder, lockDirOf } from "@lararium/node/kernel-lock";
import { FLOOR_DEFAULTS, floorConfigOf, gb, stopVerdict, verdictOf, type FloorConfig } from "@lararium/tw5/floor-core";

export const FLOOR_ROOT = "lar:///ha.ka.ba/herm/floor";
export const FLOOR_RECIPE = "herm";
export const STOPPED_EXIT = 65;
export const C_MOUNT = "/mnt/c";
const GB = 1024 ** 3;
const TIME_BIN = "/usr/bin/time";

export type Fields = Readonly<Record<string, string>>;

/** The house as the gate reaches it: the record door and the watch door, or a fake in a test. */
export interface FloorHouse {
  /** Put fields on a record; `create` lands only where none stands. "queued" where no door answers and the outbox holds it; false
   *  where it rests nowhere. */
  put(title: string, fields: Record<string, string>, opts?: { readonly create?: boolean }): Promise<boolean | "queued">;
  /** One record's fields, or null where none stands; undefined where no door answers. */
  get(title: string): Promise<Fields | null | undefined>;
  /** The titles under a prefix, or undefined where no door answers. */
  titles(prefix: string): Promise<string[] | undefined>;
  /** Remove one record (a gate withdraws an ask no judge answered); false where no door answers. */
  delete?(title: string): Promise<boolean>;
}

/** The name a run's own key rides to its command: a nested `lares floor run` (or a heavy tool's wall) reads it, and counts
 *  it only where that key names a live ancestor (same pid, same start tick), so a stale or forged marker never admits. */
export const FLOOR_KEY_ENV = "LARES_FLOOR_KEY";

/** The held run this process rides inside: the key `LARES_FLOOR_KEY` names, where that process stands in this one's
 *  ancestry with the same start tick; else null. */
export function insideKeyOf(env: Readonly<Record<string, string | undefined>>, facts: Pick<HostFacts, "pid" | "stat">): string | null {
  const key = env[FLOOR_KEY_ENV]?.trim();
  if (!key) return null;
  return ancestryOf(facts.pid, facts).includes(key) ? key : null;
}

/** The host's facts, injected so a test reads a fixture `/proc` and a planted `statfs`. */
export interface HostFacts {
  readonly pid: number;
  /** `/proc/<pid>/stat`'s ppid and start tick, or null where no such process stands. */
  stat(pid: number): { readonly ppid: number; readonly start: string } | null;
  cFree(): number | null;
  /** MemAvailable in bytes, or null where no meminfo stands. */
  memAvailable?(): number | null;
  /** PSI memory `some avg10` percent, or null where no /proc/pressure stands: absent, never zero. */
  memPressure?(): number | null;
}

/** `/proc/<pid>/stat`: the comm field may hold spaces and parens, so the fields after its last `)` read by position. */
export function procStat(pid: number, proc = "/proc"): { readonly ppid: number; readonly start: string } | null {
  let raw: string;
  try { raw = readFileSync(join(proc, String(pid), "stat"), "utf8"); } catch { return null; }
  const rest = raw.slice(raw.lastIndexOf(")") + 2).split(" ");
  // rest[0] is the state (field 3); ppid is field 4, starttime field 22.
  const ppid = Number(rest[1]);
  const start = rest[19];
  if (!Number.isInteger(ppid) || start === undefined) return null;
  return { ppid, start };
}

/** C: free bytes, or null where no C: stands (a test box, CI). */
export function cFree(mount = C_MOUNT): number | null {
  try { const s = statfsSync(mount); return s.bavail * s.bsize; } catch { return null; }
}

/** MemAvailable bytes off a meminfo text; null where the line stands absent. */
export function memAvailableOf(meminfo: string): number | null {
  const m = /^MemAvailable:\s+(\d+)\s*kB/m.exec(meminfo);
  return m ? Number(m[1]) * 1024 : null;
}

/** PSI `some avg10` percent off a /proc/pressure/memory text; null where the line stands absent. */
export function memPressureOf(psi: string): number | null {
  const m = /^some\b.*\bavg10=([0-9.]+)/m.exec(psi);
  return m ? Number(m[1]) : null;
}

const readOr = (file: string): string | null => { try { return readFileSync(file, "utf8"); } catch { return null; } };
export const memAvailable = (proc = "/proc"): number | null => { const t = readOr(join(proc, "meminfo")); return t === null ? null : memAvailableOf(t); };
export const memPressure = (proc = "/proc"): number | null => { const t = readOr(join(proc, "pressure", "memory")); return t === null ? null : memPressureOf(t); };

export interface Progress { readonly cpu: number; readonly io: number; readonly threads: number }

/** Sum live members of the detached process group; unread counters never masquerade as stillness. */
export function groupProgress(group: number, proc = "/proc"): Progress | null {
  let entries: string[];
  try { entries = readdirSync(proc); } catch { return null; }
  let cpu = 0, io = 0, threads = 0, members = 0;
  for (const name of entries) {
    if (!/^\d+$/.test(name)) continue;
    const stat = readOr(join(proc, name, "stat"));
    if (!stat) continue;
    const fields = stat.slice(stat.lastIndexOf(")") + 2).split(/\s+/);
    if (Number(fields[2]) !== group || fields[0] === "Z") continue;
    const data = readOr(join(proc, name, "io"));
    const read = data && /^rchar:\s+(\d+)/m.exec(data);
    const wrote = data && /^wchar:\s+(\d+)/m.exec(data);
    if (!read || !wrote) return null;
    const values = [Number(fields[11]), Number(fields[12]), Number(fields[17]), Number(read[1]), Number(wrote[1])];
    if (values.some((v) => !Number.isFinite(v))) return null;
    cpu += values[0]! + values[1]!; threads += values[2]!; io += values[3]! + values[4]!; members++;
  }
  return members ? { cpu, io, threads } : null;
}

/** Find the detached command group underneath the lock-owning gate. */
export function holderProgress(holder: number, proc = "/proc"): Progress | null {
  let entries: string[];
  try { entries = readdirSync(proc); } catch { return null; }
  for (const name of entries) {
    if (!/^\d+$/.test(name)) continue;
    const stat = readOr(join(proc, name, "stat"));
    if (!stat) continue;
    const fields = stat.slice(stat.lastIndexOf(")") + 2).split(/\s+/);
    if (Number(fields[1]) === holder && Number(fields[2]) === Number(name)) return groupProgress(Number(name), proc);
  }
  return null;
}

/**
 * How many processes and threads the box's own slot limit has refused so far (`max` in the cgroup's pids.events), or null where none is
 * kept. A program refused its threads as it starts waits for them forever, so a count that rose since a run began proves the cause a
 * still group alone never shows: a docker client whose build works behind the socket stands exactly as still (2026-12-20).
 */
export const slotRefusals = (file = "/sys/fs/cgroup/pids.events"): number | null => { const m = /^max (\d+)$/m.exec(readOr(file) ?? ""); return m ? Number(m[1]) : null; };

/** True on the looks a still run speaks: each doubling, so a long wait stays named and never floods the log. */
const speaks = (looks: number): boolean => looks > 0 && Number.isInteger(looks) && (looks & (looks - 1)) === 0;

const sameProgress = (a: Progress, b: Progress): boolean => a.cpu === b.cpu && a.io === b.io;

export const LIVE_FACTS: HostFacts = {
  pid: process.pid,
  stat: (pid) => procStat(pid),
  cFree: () => cFree(),
  memAvailable: () => memAvailable(),
  memPressure: () => memPressure(),
};

/** A process's key: `<pid>-<starttime>`, the kernel's identity for it. Null where no such process stands. */
export function keyOf(pid: number, facts: Pick<HostFacts, "stat">): string | null {
  const s = facts.stat(pid);
  return s ? `${pid}-${s.start}` : null;
}

/** This process's ancestry as keys, its parent first, walked to pid 1 (pid 1 itself excluded). */
export function ancestryOf(pid: number, facts: Pick<HostFacts, "stat">): string[] {
  const out: string[] = [];
  const seen = new Set<number>();
  let at = facts.stat(pid)?.ppid ?? 0;
  while (at > 1 && !seen.has(at)) {
    seen.add(at);
    const s = facts.stat(at);
    if (!s) break;
    out.push(`${at}-${s.start}`);
    at = s.ppid;
  }
  return out;
}

/** The floor's line: the step, the params, the command after `--`. */
export interface FloorLine {
  readonly step: "ledger" | "run" | "stop";
  readonly holder: string;
  readonly budgetGb: number | null;
  readonly ref: string;
  readonly key: string;
  readonly command: readonly string[];
}

/** Read a parsed floor line: `run` takes everything after it as the command; `stop` names a key. Throws a usage line. */
export function floorLineOf(positional: readonly string[], options: Readonly<Record<string, string>>, user = safeUser(), seatHolder: string | null = null): FloorLine {
  const step = positional[0] ?? "ledger";
  if (step !== "ledger" && step !== "run" && step !== "stop") throw new Error(`unknown step "${step}": name ledger, run or stop`);
  const budgetRaw = options["budget"];
  let budgetGb: number | null = null;
  if (budgetRaw !== undefined) {
    budgetGb = Number(budgetRaw);
    if (!(budgetGb > 0)) throw new Error(`budget wants a positive number of gigabytes; got "${budgetRaw}"`);
  }
  const command = step === "run" ? positional.slice(1) : [];
  if (step === "run" && command.length === 0) throw new Error("run names the command after a bare '--'");
  const key = options["key"] ?? "";
  if (step === "stop" && !key) throw new Error("stop names the held run's key=");
  // THE BENCH CARRIES THE SEAT: a run naming no holder holds as the seat its bench carries, else as the user.
  return { step, holder: options["holder"] ?? seatHolder ?? user, budgetGb, ref: options["ref"] ?? "", key, command };
}

function safeUser(): string {
  try { return userInfo().username; } catch { return "unnamed"; }
}

/** The command a `ref=` run meters: its own worktree at the ref, provisioned by the floor's own tool, the command inside. */
export function benchCommand(root: string, bench: string, ref: string, command: readonly string[], provisioner: string): string[] {
  return ["bash", "-c", 'set -e; git -C "$0" worktree add --detach "$1" "$2"; node "$3" --existing "$1"; cd "$1"; exec "${@:4}"', root, bench, ref, provisioner, ...command];
}

/** Remove an ephemeral bench, whatever its run read. */
export function removeBench(root: string, bench: string): void {
  spawnSync("git", ["-C", root, "worktree", "remove", "--force", bench], { stdio: "ignore" });
  rmSync(bench, { recursive: true, force: true });
  spawnSync("git", ["-C", root, "worktree", "prune"], { stdio: "ignore" });
}

/** What one metered run answers. */
export interface RunResult {
  readonly code: number;
  readonly stopped: "floor" | "memory" | "asked" | null;
  readonly wroteBytes: number;
  readonly cDropBytes: number;
  readonly free0: number | null;
}

export interface MeterOptions {
  readonly floorBytes: number;
  readonly readFree?: () => number | null;
  /** Memory facts and their limits; absent facts stop nothing. */
  readonly readMem?: () => { readonly available: number | null; readonly pressure: number | null };
  readonly memFloorBytes?: number;
  readonly memPressureMax?: number;
  readonly cwd?: string;
  readonly pace?: number;
  readonly stillLooks?: number;
  readonly readProgress?: (pid: number) => Progress | null;
  readonly readHolderProgress?: (pid: number) => Progress | null;
  readonly readRefusals?: () => number | null;
  readonly say?: (line: string) => void;
  /** Resolves when a hand asks this run to stop; the gate kills its group then. */
  readonly stopAsked?: Promise<void>;
  /** The environment the command runs under (the gate adds its own key, so a nested ask reads itself inside). */
  readonly env?: Readonly<Record<string, string | undefined>>;
}

/** Run the command in its own process group under the sampler; the C: floor or a stop ask kills the group. */
export async function meteredRun(command: readonly string[], opts: MeterOptions): Promise<RunResult> {
  const { floorBytes, readFree = () => cFree(), pace = 2000, say = (s) => console.error(s) } = opts;
  const free0 = readFree();
  const readRefusals = opts.readRefusals ?? (() => slotRefusals()), refused0 = readRefusals();
  const scratch = mkdtempSync(join(tmpdir(), "floor-run-"));
  const timeOut = join(scratch, "time");
  const [bin, ...argv] = existsSync(TIME_BIN) ? [TIME_BIN, "-f", "%O", "-o", timeOut, ...command] : [...command];
  const child = spawn(bin!, argv, { stdio: "inherit", detached: true, ...(opts.cwd ? { cwd: opts.cwd } : {}), ...(opts.env ? { env: opts.env as NodeJS.ProcessEnv } : {}) });
  let stopped: RunResult["stopped"] = null;
  const kill = (sig: NodeJS.Signals): void => { try { if (child.pid) process.kill(-child.pid, sig); } catch { /* the group has gone */ } };
  const halt = (why: "floor" | "memory" | "asked", mem?: { readonly available: number | null; readonly pressure: number | null }): void => {
    if (stopped) return;
    stopped = why;
    say(why === "floor"
      ? `floor: STOPPING the run: C: fell under the ${gb(floorBytes)}G floor; free space on C: before running again`
      : why === "memory"
        ? `floor: STOPPING the run: MemAvailable ${mem?.available == null ? "unread" : `${gb(mem.available)}G`} (floor ${gb(opts.memFloorBytes ?? 0)}G), PSI some avg10 ${mem?.pressure ?? "unread"}% (ceiling ${opts.memPressureMax ?? "none"}%); let the box breathe before running again`
        : "floor: STOPPING the run: a hand asked it to stop");
    kill("SIGTERM");
  };
  const onInt = (): void => kill("SIGINT"), onTerm = (): void => kill("SIGTERM");
  process.on("SIGINT", onInt); process.on("SIGTERM", onTerm);
  void opts.stopAsked?.then(() => halt("asked"), () => undefined);
  // THE METER re-reads C: and memory (no event announces either); the re-read cadence spaces the reads and the reading decides.
  let running = true;
  let previous: Progress | null = null, still = 0;
  void (async () => {
    while (running) {
      await recheckAfter(pace);
      if (!running || stopped) continue;
      const now = readFree();
      const mem = opts.readMem?.() ?? { available: null, pressure: null };
      const v = stopVerdict({ freeNow: now, floorBytes, memAvailable: mem.available, memFloorBytes: opts.memFloorBytes ?? 0, memPressure: mem.pressure, memPressureMax: opts.memPressureMax ?? Infinity });
      if (v) halt(v, mem);
      if (stopped || !child.pid) continue;
      const progress = (opts.readProgress ?? groupProgress)(child.pid);
      if (!progress) { previous = null; still = 0; continue; }
      still = previous && sameProgress(previous, progress) ? still + 1 : 0;
      previous = progress;
      // STILLNESS NAMES AND STOPS NOTHING: a count of looks tells a frozen run from a waiting one no better than a clock would. A hand
      // reads the line, its refused slots beside it, and stops the run (`lares floor stop`).
      const looks = opts.stillLooks ?? FLOOR_DEFAULTS.stillLooks;
      if (still < looks || !speaks(still / looks)) continue;
      const refused = readRefusals(), slots = refused0 === null || refused === null ? null : refused - refused0;
      say(`floor: the run stands still: pid ${child.pid} command ${command.join(" ")} threads ${progress.threads} ${still} looks; ${slots === null ? "slot refusals unread" : `the slot limit refused ${slots} since it began`}; it keeps the floor`);
    }
  })();
  const code = await new Promise<number>((res) => {
    child.on("exit", (c, sig) => res(c ?? (sig ? 128 : 1)));
    child.on("error", () => res(127));
  });
  running = false;
  process.off("SIGINT", onInt); process.off("SIGTERM", onTerm);
  const freeEnd = readFree();
  let wroteBytes = Number.NaN;
  try { const blocks = Number(readFileSync(timeOut, "utf8").trim().split("\n").pop()); if (Number.isFinite(blocks)) wroteBytes = blocks * 512; } catch { /* no time report */ }
  rmSync(scratch, { recursive: true, force: true });
  return { code, stopped, wroteBytes, cDropBytes: free0 === null || freeEnd === null ? Number.NaN : free0 - freeEnd, free0 };
}

/** The verdict line, keeping bench-run's words. */
export function verdictLine(key: string, r: RunResult, line: FloorLine, band: string): string {
  const verdict = verdictOf(r);
  const why = r.stopped === "floor" ? "floor: stopped below the C: floor" : r.stopped === "memory" ? "floor: stopped on memory (under its floor or past its pressure ceiling)" : r.stopped === "asked" ? "stopped at a hand's ask" : `exit ${r.code}`;
  const at = line.ref ? ` · bench at ${line.ref}` : "";
  const mark = band === "admitted" ? "" : ` [${band}]`;
  return `floor: ${verdict} run=${key}${mark} wrote=${gb(r.wroteBytes)}G c-drop=${gb(r.cDropBytes)}G · ${why} · ${line.command.join(" ")}${at}${r.free0 === null ? " (no C: here: unmetered)" : ""}`;
}

export const lastTitleOf = (holder: string): string => `${FLOOR_ROOT}/last/${encodeURIComponent(holder)}`;

export interface RunDeps {
  readonly house: FloorHouse;
  readonly facts?: HostFacts;
  readonly say?: (line: string) => void;
  /** The checkout a `ref=` bench adds its worktree from, and the floor's own provisioner. */
  readonly root?: string;
  readonly provisioner?: string;
  /** The floor's hold; the host's flock on the floor lock by default. */
  readonly lock?: FloorLock;
  /** Hears a stop for this run: calls back on one, answers the unsubscribe (the gate's stop signal by default). */
  readonly stops?: (onStop: () => void) => () => void;
  /** The environment the gate reads its ancestor's key from and hands its command (process.env by default). */
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly meter?: Pick<MeterOptions, "pace" | "readProgress" | "readHolderProgress" | "readRefusals">;
}

/** The floor's hold: the kernel's flock on the floor lock (kernel-lock.ts). A test plants its own. */
export interface FloorLock {
  /** One try: the release, or null where another run holds the floor. */
  tryTake(): Promise<(() => Promise<void>) | null>;
  /** Wait for the floor, then answer its release. */
  take(): Promise<() => Promise<void>>;
  /** Who holds the floor now, off the kernel's table; null where none stands. */
  holder(): { readonly pid: number; readonly cmdline: string } | null;
}

/** The floor lock, in the one lock directory (`lockDirOf`): a forge gate and a host gate resolve the same file. */
export function floorLockFile(env: Readonly<Record<string, string | undefined>>, surface?: (e: Readonly<Record<string, string | undefined>>) => string): string {
  return join(lockDirOf(env, surface), "floor.lock");
}

/** Where this hand takes the floor lock: `floorLockFile`, its directory made and checked writable. A directory this hand cannot
 *  write refuses by name with the cure (no temp-dir fallback stands: a private lock lets two gates hold the floor at once). */
export function floorLockPlace(env: Readonly<Record<string, string | undefined>>, surface?: (e: Readonly<Record<string, string | undefined>>) => string): string {
  const file = floorLockFile(env, surface);
  try {
    mkdirSync(dirname(file), { recursive: true });
    accessSync(dirname(file), constants.W_OK);
    return file;
  } catch (err) {
    throw new Error(`floor: ${dirname(file)} refuses the write (${(err as NodeJS.ErrnoException).code ?? "refused"}); on a forge, docker-compose.surface.yml binds the host's $LARES_HOUSE/lock there, which takes effect at the next \`lares up\``);
  }
}

/** The holders whose run the whole house waits on: a landing on the trunk, the forge taking a new release, and the image a raise stands. */
export const FLOOR_FIRST: readonly string[] = ["forge-talos-land", "forge-forge-pin", "image-build"];

/**
 * The host's floor lock: the real flock on `file`, the kernel's table naming its holder.
 *
 * THOSE HOLDERS WAIT BEHIND ONE OTHER RUN AT MOST. Every other run takes a turn first (`<file>.turn`) and keeps it to its end, so
 * one of them alone holds or waits for the floor, however many sessions queue; a holder `FLOOR_FIRST` names asks the floor itself.
 */
export function hostFloorLock(file: string, as: string, first = true): FloorLock {
  const turn = `${file}.turn`;
  const flock = async (at: string, wait: boolean): Promise<(() => Promise<void>) | null> => {
    mkdirSync(dirname(file), { recursive: true });
    const release = await flockOn(at, wait, as);
    if (release === null && wait) throw new Error(`floor: flock on ${at} answered nothing (cure: install util-linux flock, or free ${at})`);
    return release;
  };
  const hold = async (wait: boolean): Promise<(() => Promise<void>) | null> => {
    if (first) return flock(file, wait);
    const mine = await flock(turn, wait);
    if (mine === null) return null;
    let floor: (() => Promise<void>) | null = null;
    try { floor = await flock(file, wait); } finally { if (floor === null) await mine(); }
    const free = floor;
    return free === null ? null : async () => { try { await free(); } finally { await mine(); } };
  };
  return {
    tryTake: () => hold(false),
    take: async () => (await hold(true))!,
    holder: () => kernelLockHolder(file) ?? kernelLockHolder(turn),
  };
}

/** The signal a stop sends a held run's gate; the gate stops its group on it. */
export const STOP_SIGNAL: NodeJS.Signals = "SIGUSR2";

/** Hear a stop: the gate's own process takes the stop signal. Answers the unsubscribe. */
const hearStop = (onStop: () => void): (() => void) => {
  const fn = (): void => onStop();
  process.on(STOP_SIGNAL, fn);
  return () => { process.off(STOP_SIGNAL, fn); };
};

/**
 * `lares floor run`: hold the floor, run, meter, answer. Answers the exit code.
 *
 * THE HOLD IS THE KERNEL'S: the gate takes the floor lock (the step-in's
 * flock), waiting where another run holds it and naming that holder; the kernel frees it the instant the gate ends or dies, so
 * no record, watch or long poll keeps the floor. A stop reaches the gate as a signal on its own key's pid. The verdict record
 * (`last/<holder>`) still lands in the herm through the record door, or in its projection where none answers.
 */
export async function floorRun(line: FloorLine, deps: RunDeps): Promise<number> {
  const { house, facts = LIVE_FACTS, say = (s) => console.error(s) } = deps;
  const env = deps.env ?? process.env;
  const key = keyOf(facts.pid, facts) ?? `${facts.pid}-0`;

  // INSIDE: an ancestor holds a run, so this one runs at once under that hold and takes no lock (a nested take would wait on
  // its own ancestor). The C: stop still holds; it needs no house.
  const inside = insideKeyOf(env, facts);
  if (inside) say(`floor: run ${key} rides inside ${inside}`);

  const configFields = inside ? null : await house.get(`${FLOOR_ROOT}/config`);
  let config: FloorConfig = FLOOR_DEFAULTS;
  try { config = floorConfigOf(configFields ?? {}); } catch (err) { say(`floor: the config reads malformed (${(err as Error).message}); the defaults stand`); }
  const floorBytes = config.diskMinCGb * GB;
  const memAtAsk = { available: facts.memAvailable?.() ?? null, pressure: facts.memPressure?.() ?? null };
  // A door that answered the config read stands lit; the verdict records ride it. Where none answered, the run lands dark.
  let band: "admitted" | "inside" | "dark" = inside ? "inside" : configFields === undefined ? "dark" : "admitted";
  if (band === "dark") say("floor: no door answers; the run proceeds as a metered lone run, marked dark");

  // THE HOLD.
  let release: (() => Promise<void>) | null = null;
  if (!inside) {
    const lock = deps.lock ?? hostFloorLock(floorLockPlace(env), `floor run ${key} (${line.holder})`, FLOOR_FIRST.includes(line.holder));
    release = await lock.tryTake();
    if (release === null) {
      const h = lock.holder();
      say(`floor: run ${key} waits: the floor stands held by ${h ? `pid ${h.pid} (${h.cmdline})` : "a holder the kernel's table no longer names"}; waiter ${line.holder}`);
      let waiting = true, previous: Progress | null = null, still = 0, previousPid = 0;
      void (async () => {
        while (waiting) {
          // clockless: pacing only; the holder's sampled counters decide the stillness count.
          await recheckAfter(deps.meter?.pace ?? 2000);
          if (!waiting) break;
          const holder = lock.holder();
          const sample = holder && (deps.meter?.readHolderProgress ?? holderProgress)(holder.pid);
          if (!holder || !sample) { previous = null; still = 0; say(`floor: run ${key} (${line.holder}) waits: holder progress unread`); continue; }
          still = previous && previousPid === holder.pid && sameProgress(previous, sample) ? still + 1 : 0;
          previous = sample; previousPid = holder.pid;
          if (speaks(still)) say(`floor: run ${key} (${line.holder}) waits: pid ${holder.pid} (${holder.cmdline}) threads ${sample.threads}, ${still} looks still`);
        }
      })();
      try { release = await lock.take(); } finally { waiting = false; }
    }
  }

  // THE BREATH: before the run starts, the gate waits while memory reads under its floor or past its ceiling, and names it. A
  // stream's own builds and tests run outside the floor's lock, so the lock alone never sees their memory.
  const memFloorBytes = config.memMinGb * GB;
  const readMem = (): { available: number | null; pressure: number | null } => ({ available: facts.memAvailable?.() ?? null, pressure: facts.memPressure?.() ?? null });
  if (!inside) {
    const pace = deps.meter?.pace ?? 2000;
    for (let said = false; ; said = true) {
      const m = readMem();
      if (stopVerdict({ freeNow: null, floorBytes: 0, memAvailable: m.available, memFloorBytes, memPressure: m.pressure, memPressureMax: config.memPressureMax }) === null) break;
      if (!said) say(`floor: run ${key} waits on memory: MemAvailable ${m.available === null ? "unread" : `${gb(m.available)}G`} (floor ${config.memMinGb}G), PSI some avg10 ${m.pressure === null ? "unread" : `${m.pressure.toFixed(2)}%`} (ceiling ${config.memPressureMax}%)`);
      await recheckAfter(pace);
    }
  }

  // THE RUN, metered; a stop signal on this gate kills the group.
  let unhear: () => void = () => undefined;
  const stopAsked = inside ? undefined : new Promise<void>((resolve) => { unhear = (deps.stops ?? hearStop)(resolve); });
  let bench = "";
  let command = line.command;
  let r: RunResult;
  try {
    if (line.ref) {
      if (!deps.root || !deps.provisioner) { say("floor: ref= needs a checkout and its provisioner"); return 2; }
      bench = mkdtempSync(join(tmpdir(), `floor-bench-${key}-`));
      rmSync(bench, { recursive: true, force: true });
      command = benchCommand(deps.root, bench, line.ref, line.command, deps.provisioner);
    }
    r = await meteredRun(command, {
      floorBytes, readFree: () => facts.cFree(), readMem, memFloorBytes, memPressureMax: config.memPressureMax, stillLooks: config.stillLooks, say, ...deps.meter,
      ...(stopAsked ? { stopAsked } : {}),
      env: inside ? env : { ...env, [FLOOR_KEY_ENV]: key },
    });
  } finally {
    unhear();
    if (bench && deps.root) removeBench(deps.root, bench);
    await release?.();
  }

  // THE ANSWER: the holder's last verdict (bytes written included), through the record door, which rests it in
  // the outbox where the house stands dark. No per-run copy lands beside it: a `gauge/<key>` per run grew write-only, and `last/<holder>` carries the same entry.
  const verdict = verdictOf(r);
  const memFacts: Record<string, string> = {};
  if (memAtAsk.available !== null) memFacts["mem-available"] = String(memAtAsk.available);
  if (memAtAsk.pressure !== null) memFacts["mem-pressure"] = String(memAtAsk.pressure);
  const entry = { ...memFacts, holder: line.holder, key, command: line.command.join(" "), ref: line.ref, verdict, code: String(r.code), "wrote-bytes": Number.isFinite(r.wroteBytes) ? String(r.wroteBytes) : "", "c-drop-bytes": Number.isFinite(r.cDropBytes) ? String(r.cDropBytes) : "" };
  if (!inside) {
    const took = await house.put(lastTitleOf(line.holder), { ...entry, band }).catch(() => false as const);
    if (took !== true) {
      band = "dark";
      say(took === "queued" ? "floor: the house stands dark; the run's record rests in the outbox and pours at the next lares call" : "floor: the dark run's record rests only in this line (no outbox took it)");
    }
  }
  say(verdictLine(key, r, line, band));
  return r.stopped === "floor" || r.stopped === "memory" ? STOPPED_EXIT : r.code;
}

/** `lares floor stop key=`: signal the held run's gate (its key names its pid and start tick); its gate kills its group. */
export async function floorStop(key: string, facts: Pick<HostFacts, "stat"> = LIVE_FACTS, kill: (pid: number, signal: NodeJS.Signals) => void = (pid, sig) => process.kill(pid, sig), say = (s: string) => console.error(s)): Promise<number> {
  const m = /^(\d+)-(\S+)$/.exec(key);
  if (!m || facts.stat(Number(m[1]))?.start !== m[2]) { say(`floor: no run holds key ${key} (lares floor reads the hold)`); return 2; }
  try { kill(Number(m[1]), STOP_SIGNAL); } catch (err) { say(`floor: the stop could not reach run ${key} (${(err as Error).message})`); return 2; }
  say(`floor: asked run ${key} to stop`);
  return 0;
}

/** `lares floor ledger`: who holds the floor (the kernel's table), then each holder's last verdict (the herm), as lines. */
export async function floorLedger(house: FloorHouse, lock: Pick<FloorLock, "holder"> = hostFloorLock(floorLockPlace(process.env), "floor ledger"), print = (s: string) => console.log(s)): Promise<number> {
  const h = lock.holder();
  print(h ? `hold: pid ${h.pid} · ${h.cmdline}` : "hold: none");
  const all = await house.titles(`${FLOOR_ROOT}/last/`);
  if (all === undefined) { print("floor: no door answers; the verdicts read dark"); return 0; }
  const lasts: Fields[] = [];
  for (const t of all) { const f = await house.get(t); if (f) lasts.push(f); }
  print(`last (${lasts.length}):`);
  for (const l of lasts) print(`  ${l["holder"] ?? "?"} ${l["verdict"] ?? "?"} exit=${l["code"] ?? "?"} · ${l["command"] ?? ""}`);
  return 0;
}

/** The live house: the record and watch doors reached through this same CLI, one call per act, stdout kept clean. */
export function liveHouse(bin: readonly string[] = [process.execPath, process.argv[1] ?? "lares"]): FloorHouse {
  const call = (argv: readonly string[]): Promise<{ code: number; out: string }> => new Promise((res) => {
    const child = spawn(bin[0]!, [...bin.slice(1), ...argv, "json=true"], { stdio: ["ignore", "pipe", "ignore"] });
    let out = "";
    child.stdout.on("data", (d: Buffer) => { out += d.toString(); });
    child.on("exit", (c) => res({ code: c ?? 1, out }));
    child.on("error", () => res({ code: 127, out: "" }));
  });
  const json = (out: string): { ok?: boolean; data?: Record<string, unknown>; error?: { code?: string } } | null => {
    try { return JSON.parse(out.trim().split("\n").filter(Boolean).pop() ?? "") as { ok?: boolean; data?: Record<string, unknown>; error?: { code?: string } }; } catch { return null; }
  };
  return {
    async put(title, fields, opts) {
      const r = await call(["put", `title=${wikiTitle(FLOOR_RECIPE, title)}`, `fields=${JSON.stringify(fields)}`, ...(opts?.create ? ["create=true"] : [])]);
      const said = json(r.out);
      return said?.ok === true ? true : said?.error?.code === "queued" ? "queued" : false;
    },
    async get(title) {
      const r = await call(["get", `title=${wikiTitle(FLOOR_RECIPE, title)}`]);
      const j = json(r.out);
      if (!j) return undefined;
      const t = j.data?.["tiddler"] as { fields?: Record<string, unknown> } | null | undefined;
      if (!t?.fields) return null;
      return Object.fromEntries(Object.entries(t.fields).map(([k, v]) => [k, Array.isArray(v) ? v.join(" ") : String(v)]));
    },
    async titles(prefix) {
      const r = await call(["get", `title=${wikiTitle(FLOOR_RECIPE)}`, `filter=[prefix[${prefix}]sort[title]]`]);
      const j = json(r.out);
      if (!j?.ok) return undefined;
      return (j.data?.["titles"] as string[] | undefined) ?? [];
    },
    async delete(title) {
      const r = await call(["delete", `title=${wikiTitle(FLOOR_RECIPE, title)}`]);
      return json(r.out)?.ok === true;
    },
  };
}
