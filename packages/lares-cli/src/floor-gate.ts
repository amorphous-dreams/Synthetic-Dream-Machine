/**
 * floor-gate — THE HOST'S HALF OF THE MACHINE'S WORK FLOOR (lar:///ha.ka.ba/lares/afford/engine.floor.paces;
 * lar:///ha.ka.ba/kahua/memory/work/floor-in-the-wiki #/design §3). The wiki judges (`@lararium/tw5/floor-core`, folded by the
 * daemon island's `modules/floor`); this gate holds the body, each act one only the host can do:
 *
 *   FACTS   C: free (`statfs /mnt/c`, the VHD's growth the container never sees), the one-minute load, the cores, this
 *           process's ancestry as keys (`/proc/<pid>/stat`: ppid and start tick, walked to pid 1), and which ledger keys
 *           have gone (no process with that pid and start tick).
 *   ASK     it puts its ask (`lar:///ha.ka.ba/herm/floor/ask/<key>`) through the record door, then holds a watch on it;
 *           the wiki answers `admitted`, `inside` or `waiting` with a reason. A waiter wakes when the wiki moves its
 *           `readmit` counter, or when the watch's hold span runs out (a load-only wait has no ledger move to hear), then
 *           re-reads its facts and re-asks. The span paces the read; the reading decides.
 *   SPAWN   the command in its own process group, under `/usr/bin/time -f %O` where it stands; with `ref=`, inside an
 *           ephemeral bench worktree at that ref, removed after.
 *   METER   C: re-read at a pace; `c-free-now` lands on its hold only when it moved a meter step or more.
 *   KILL    SIGTERM to the group, SIGKILL after the grace, when C: falls under the floor or its hold reads `stop=asked`;
 *           a signal the gate receives forwards to the group.
 *   ANSWER  `done` with the code, the verdict and the bytes lands on its ask; the verdict line prints; the command's code exits.
 *
 * DARK (the familiar's ruling, 2026-12-02): where no door answers (a kūkulu, a dark house) or no judge answers the ask, the
 * run proceeds as a METERED LONE RUN marked dark: the C: stop holds exactly as it does lit, and the run's `last/<holder>`
 * record lands in the herm's projection, which the house ingests at its next stand. Darkness alone never refuses.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statfsSync, writeFileSync } from "node:fs";
import { cpus, loadavg, tmpdir, userInfo } from "node:os";
import { dirname, join } from "node:path";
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
  /** Put fields on a record; `create` lands only where none stands. False where no door answers. */
  put(title: string, fields: Record<string, string>, opts?: { readonly create?: boolean }): Promise<boolean>;
  /** One record's fields, or null where none stands; undefined where no door answers. */
  get(title: string): Promise<Fields | null | undefined>;
  /** The titles under a prefix, or undefined where no door answers. */
  titles(prefix: string): Promise<string[] | undefined>;
  /** Hold until the record moves, the span runs out, or the signal aborts. */
  wait(title: string, holdMs: number, signal?: AbortSignal): Promise<void>;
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
  load(): number;
  cores(): number;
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

export const LIVE_FACTS: HostFacts = {
  pid: process.pid,
  stat: (pid) => procStat(pid),
  cFree: () => cFree(),
  load: () => loadavg()[0] ?? 0,
  cores: () => cpus().length,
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

/** The keys among these whose process has gone: no such pid, or one with another start tick. */
export function goneAmong(keys: readonly string[], facts: Pick<HostFacts, "stat">): string[] {
  return keys.filter((key) => {
    const m = /^(\d+)-(\S+)$/.exec(key);
    if (!m) return false;
    return facts.stat(Number(m[1]))?.start !== m[2];
  });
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

/** The bytes a run reserves: its own budget, else the config's (plus a bench's with ref). */
export function budgetBytesOf(line: Pick<FloorLine, "budgetGb" | "ref">, config: FloorConfig): number {
  return (line.budgetGb ?? config.budgetGb + (line.ref ? config.benchGb : 0)) * GB;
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
  readonly stopped: "floor" | "asked" | null;
  readonly wroteBytes: number;
  readonly cDropBytes: number;
  readonly free0: number | null;
}

export interface MeterOptions {
  readonly floorBytes: number;
  readonly meterStepBytes?: number;
  readonly readFree?: () => number | null;
  readonly cwd?: string;
  readonly pace?: number;
  readonly grace?: number;
  readonly say?: (line: string) => void;
  /** Hears each meter step: C: moved a step or more since the last one it heard. */
  readonly onMeter?: (freeNow: number) => void;
  /** Resolves when a hand asks this run to stop; the gate kills its group then. */
  readonly stopAsked?: Promise<void>;
  /** The environment the command runs under (the gate adds its own key, so a nested ask reads itself inside). */
  readonly env?: Readonly<Record<string, string | undefined>>;
}

/** Run the command in its own process group under the sampler; the C: floor or a stop ask kills the group. */
export async function meteredRun(command: readonly string[], opts: MeterOptions): Promise<RunResult> {
  const { floorBytes, readFree = () => cFree(), pace = 2000, grace = 10000, say = (s) => console.error(s) } = opts;
  const step = opts.meterStepBytes ?? GB;
  const free0 = readFree();
  let lastMeter = free0;
  const scratch = mkdtempSync(join(tmpdir(), "floor-run-"));
  const timeOut = join(scratch, "time");
  const [bin, ...argv] = existsSync(TIME_BIN) ? [TIME_BIN, "-f", "%O", "-o", timeOut, ...command] : [...command];
  const child = spawn(bin!, argv, { stdio: "inherit", detached: true, ...(opts.cwd ? { cwd: opts.cwd } : {}), ...(opts.env ? { env: opts.env as NodeJS.ProcessEnv } : {}) });
  let stopped: RunResult["stopped"] = null;
  const kill = (sig: NodeJS.Signals): void => { try { if (child.pid) process.kill(-child.pid, sig); } catch { /* the group has gone */ } };
  const halt = (why: "floor" | "asked"): void => {
    if (stopped) return;
    stopped = why;
    say(why === "floor"
      ? `floor: STOPPING the run: C: fell under the ${gb(floorBytes)}G floor; free space on C: before running again`
      : "floor: STOPPING the run: a hand asked it to stop");
    kill("SIGTERM");
    setTimeout(() => kill("SIGKILL"), grace).unref();
  };
  const onInt = (): void => kill("SIGINT"), onTerm = (): void => kill("SIGTERM");
  process.on("SIGINT", onInt); process.on("SIGTERM", onTerm);
  void opts.stopAsked?.then(() => halt("asked"), () => undefined);
  const sampler = setInterval(() => {
    if (stopped) return;
    const now = readFree();
    if (stopVerdict({ freeNow: now, floorBytes })) { halt("floor"); return; }
    if (now !== null && lastMeter !== null && Math.abs(lastMeter - now) >= step) { lastMeter = now; opts.onMeter?.(now); }
  }, pace);
  const code = await new Promise<number>((res) => {
    child.on("exit", (c, sig) => res(c ?? (sig ? 128 : 1)));
    child.on("error", () => res(127));
  });
  clearInterval(sampler);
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
  const why = r.stopped === "floor" ? "floor: stopped below the C: floor" : r.stopped === "asked" ? "stopped at a hand's ask" : `exit ${r.code}`;
  const at = line.ref ? ` · bench at ${line.ref}` : "";
  const mark = band === "admitted" ? "" : ` [${band}]`;
  return `floor: ${verdict} run=${key}${mark} wrote=${gb(r.wroteBytes)}G c-drop=${gb(r.cDropBytes)}G · ${why} · ${line.command.join(" ")}${at}${r.free0 === null ? " (no C: here: unmetered)" : ""}`;
}

/** The herm projection's file for a ledger title, under the house root: `<root>/projections/realms/herm/wikis/herm/<path>.tid`. */
export function projectionFileOf(houseRoot: string, title: string): string {
  const path = title.replace(/^lar:\/\/\//, "");
  return join(houseRoot, "projections", "realms", FLOOR_RECIPE, "wikis", FLOOR_RECIPE, `${path}.tid`);
}

/** Write one record as a `.tid` into the herm's projection (the dark road): the house ingests it at its next stand. */
export function writeProjected(houseRoot: string, fields: Record<string, string>): string {
  const file = projectionFileOf(houseRoot, fields["title"]!);
  mkdirSync(dirname(file), { recursive: true });
  const { text = "", ...head } = fields;
  const lines = Object.entries(head).map(([k, v]) => `${k}: ${v.replace(/\n/g, " ")}`);
  writeFileSync(file, `${lines.join("\n")}\n\n${text}`);
  return file;
}

export const askTitle = (key: string): string => `${FLOOR_ROOT}/ask/${key}`;
export const holdTitle = (key: string): string => `${FLOOR_ROOT}/hold/${key}`;
/** The gauge record of one run: its bytes written, kept beside the printed line in the herm's own projection (never a face stage). */
export const gaugeTitleOf = (key: string): string => `${FLOOR_ROOT}/gauge/${key}`;
export const lastTitleOf = (holder: string): string => `${FLOOR_ROOT}/last/${encodeURIComponent(holder)}`;

export interface RunDeps {
  readonly house: FloorHouse;
  readonly facts?: HostFacts;
  readonly say?: (line: string) => void;
  /** The checkout a `ref=` bench adds its worktree from, and the floor's own provisioner. */
  readonly root?: string;
  readonly provisioner?: string;
  /** The house root a dark run projects its record under; null where none stands. */
  readonly houseRoot?: string | null;
  /** The watch's hold span, in milliseconds (25 s by default). */
  readonly holdMs?: number;
  /** The span a lit ask waits for a judge before it runs dark. */
  readonly judgeMs?: number;
  /** The environment the gate reads its ancestor's key from and hands its command (process.env by default). */
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly meter?: Pick<MeterOptions, "pace" | "grace">;
}

/** The facts an ask carries, freshly read. */
async function factsOf(line: FloorLine, budgetBytes: number, facts: HostFacts, house: FloorHouse, asked: number): Promise<Record<string, string>> {
  const holds = ((await house.titles(`${FLOOR_ROOT}/hold/`)) ?? []).map((t) => t.slice(`${FLOOR_ROOT}/hold/`.length));
  const free = facts.cFree();
  return {
    holder: line.holder, command: line.command.join(" "), cwd: process.cwd(), ref: line.ref, "budget-bytes": String(budgetBytes),
    "c-free": free === null ? "" : String(free), load: String(facts.load()), cores: String(facts.cores()),
    ancestry: ancestryOf(facts.pid, facts).join(" "), gone: goneAmong(holds, facts).join(" "), asked: String(asked),
  };
}

/** `lares floor run`: ask, wait, run, meter, answer. Answers the exit code. */
export async function floorRun(line: FloorLine, deps: RunDeps): Promise<number> {
  const { house, facts = LIVE_FACTS, say = (s) => console.error(s), holdMs = 25000, judgeMs = holdMs } = deps;
  const env = deps.env ?? process.env;
  const key = keyOf(facts.pid, facts) ?? `${facts.pid}-0`;

  // INSIDE: an ancestor holds a run, so this one runs at once under that hold, with no ask and no ledger write (a nested
  // ask would wait on its own ancestor). The C: stop still holds; it needs no house.
  const inside = insideKeyOf(env, facts);
  if (inside) say(`floor: run ${key} rides inside ${inside}`);

  const configFields = inside ? null : await house.get(`${FLOOR_ROOT}/config`);
  let config: FloorConfig = FLOOR_DEFAULTS;
  try { config = floorConfigOf(configFields ?? {}); } catch (err) { say(`floor: the config reads malformed (${(err as Error).message}); the defaults stand`); }
  const budgetBytes = budgetBytesOf(line, config);
  const floorBytes = config.diskMinCGb * GB;

  // THE ASK. A put no door answers runs dark; a put that lands waits for the wiki's judgment.
  let asked = 1;
  let band: "admitted" | "inside" | "dark" = inside ? "inside" : "dark";
  let lit = !inside && await house.put(askTitle(key), await factsOf(line, budgetBytes, facts, house, asked), { create: true });
  if (lit) {
    let told = "";
    let unjudged = 0;
    for (;;) {
      const ask = await house.get(askTitle(key));
      if (ask === undefined) { say("floor: the door went dark mid-ask; the run proceeds dark"); break; }
      const status = ask?.["status"] ?? "";
      if (status === "admitted" || status === "inside") { band = status; if (status === "inside") say(`floor: run ${key} rides inside ${ask?.["inside-of"] ?? "a held ancestor"}`); break; }
      if (status === "refused") { say(`floor: the judge refused the ask (${ask?.["reason"] ?? "no reason"}); the run proceeds dark`); break; }
      if (status === "waiting") {
        unjudged = 0;
        const why = ask?.["reason"] ?? "";
        if (why !== told) { say(`floor: run ${key} waits: ${why}`); told = why; }
      } else if ((unjudged += holdMs) > judgeMs) {
        say("floor: no judge answered the ask (the house carries no floor module yet); the run proceeds dark");
        // The gate withdraws its own ask, so no unjudged ask stands in the ledger after it; the record lands dark instead.
        if (await house.delete?.(askTitle(key))) lit = false;
        break;
      }
      await house.wait(askTitle(key), holdMs);
      if (status === "waiting") {
        asked += 1;
        await house.put(askTitle(key), await factsOf(line, budgetBytes, facts, house, asked));
      }
    }
  } else if (!inside) {
    say("floor: no door answers; the run proceeds as a metered lone run, marked dark");
  }

  // THE RUN, metered; a stop ask on its hold kills the group.
  const ended = new AbortController();
  const never = new Promise<void>(() => undefined);
  const stopAsked = band === "admitted" ? (async () => {
    while (!ended.signal.aborted) {
      await house.wait(holdTitle(key), holdMs, ended.signal);
      if (ended.signal.aborted) return never;
      const hold = await house.get(holdTitle(key));
      if (hold?.["stop"] === "asked") return;
    }
    return never;
  })() : undefined;
  let bench = "";
  let command = line.command;
  if (line.ref) {
    if (!deps.root || !deps.provisioner) { say("floor: ref= needs a checkout and its provisioner"); return 2; }
    bench = mkdtempSync(join(tmpdir(), `floor-bench-${key}-`));
    rmSync(bench, { recursive: true, force: true });
    command = benchCommand(deps.root, bench, line.ref, line.command, deps.provisioner);
  }
  let r: RunResult;
  try {
    r = await meteredRun(command, {
      floorBytes, meterStepBytes: config.meterStepGb * GB, readFree: () => facts.cFree(), say, ...deps.meter,
      ...(stopAsked ? { stopAsked } : {}),
      env: inside ? env : { ...env, [FLOOR_KEY_ENV]: key },
      onMeter: (now) => { if (band === "admitted") void house.put(holdTitle(key), { "c-free-now": String(now) }); },
    });
  } finally {
    ended.abort();
    if (bench && deps.root) removeBench(deps.root, bench);
  }

  // THE ANSWER.
  const verdict = verdictOf(r);
  const done = { done: "1", code: String(r.code), verdict, "wrote-bytes": Number.isFinite(r.wroteBytes) ? String(r.wroteBytes) : "", "c-drop-bytes": Number.isFinite(r.cDropBytes) ? String(r.cDropBytes) : "" };
  if (lit) {
    // The wiki folds the done ask: the hold leaves, last/<holder> takes the verdict, the ask leaves.
    const landed = await house.put(askTitle(key), done);
    if (!landed && band === "admitted") band = "dark";
  }
  if (band === "dark") {
    const record = { title: lastTitleOf(line.holder), holder: line.holder, key, command: line.command.join(" "), ref: line.ref, verdict, code: done.code, "wrote-bytes": done["wrote-bytes"], "c-drop-bytes": done["c-drop-bytes"], band: "dark" };
    if (deps.houseRoot) {
      try { say(`floor: the dark run's record lands at ${writeProjected(deps.houseRoot, record)}`); } catch (err) { say(`floor: the dark run's record could not land (${(err as Error).message})`); }
    }
  }
  // THE GAUGE: every run leaves its bytes-written as one record in the herm, so a later read can compare gates run over run.
  // An admitted run puts it through the record door into the herm's working layer; only where no door takes it does it fall to the
  // herm's projection, as the dark record does. A failed write says so and never changes the run's verdict.
  const gauge = { title: gaugeTitleOf(key), holder: line.holder, key, command: line.command.join(" "), ref: line.ref, verdict, code: done.code, "wrote-bytes": done["wrote-bytes"], "c-drop-bytes": done["c-drop-bytes"] };
  const { title: gaugeTitle, ...gaugeFields } = gauge;
  const doorTook = band === "admitted" && await house.put(gaugeTitle, gaugeFields).catch(() => false);
  if (!doorTook && deps.houseRoot) {
    try { writeProjected(deps.houseRoot, gauge); } catch (err) { say(`floor: the gauge could not land (${(err as Error).message})`); }
  }
  say(verdictLine(key, r, line, band));
  return r.stopped === "floor" ? STOPPED_EXIT : r.code;
}

/** `lares floor stop key=`: put `stop=asked` on a held run; its own gate kills its group. */
export async function floorStop(key: string, house: FloorHouse, say = (s: string) => console.error(s)): Promise<number> {
  const hold = await house.get(holdTitle(key));
  if (hold === undefined) { say("floor: no door answers; a stop needs the house standing"); return 64; }
  if (hold === null) { say(`floor: no run holds key ${key} (lares floor reads the holds)`); return 2; }
  await house.put(holdTitle(key), { stop: "asked" });
  say(`floor: asked run ${key} (${hold["holder"] ?? "?"}) to stop`);
  return 0;
}

/** `lares floor ledger`: the holds, the waiting asks, each holder's last verdict, as lines. */
export async function floorLedger(house: FloorHouse, print = (s: string) => console.log(s)): Promise<number> {
  const all = await house.titles(`${FLOOR_ROOT}/`);
  if (all === undefined) { print("floor: no door answers; the ledger reads dark"); return 0; }
  const read = async (prefix: string): Promise<Fields[]> => {
    const out: Fields[] = [];
    for (const t of all.filter((x) => x.startsWith(prefix))) { const f = await house.get(t); if (f) out.push(f); }
    return out;
  };
  const holds = await read(`${FLOOR_ROOT}/hold/`);
  const asks = (await read(`${FLOOR_ROOT}/ask/`)).filter((a) => a["status"] === "waiting").sort((a, b) => Number(a["arrival"] ?? 0) - Number(b["arrival"] ?? 0));
  const lasts = await read(`${FLOOR_ROOT}/last/`);
  print(`holds (${holds.length}):`);
  for (const h of holds) print(`  ${h["gate"] ?? "?"} ${h["holder"] ?? "?"} budget=${gb(Number(h["budget-bytes"]))}G${h["stop"] ? " stop=asked" : ""} · ${h["command"] ?? ""}`);
  print(`waiting (${asks.length}):`);
  for (const a of asks) print(`  ${a["title"]?.slice(`${FLOOR_ROOT}/ask/`.length) ?? "?"} ${a["holder"] ?? "?"} · ${a["reason"] ?? ""} · ${a["command"] ?? ""}`);
  print(`last (${lasts.length}):`);
  for (const l of lasts) print(`  ${l["holder"] ?? "?"} ${l["verdict"] ?? "?"} exit=${l["code"] ?? "?"} · ${l["command"] ?? ""}`);
  return 0;
}

/** The live house: the record and watch doors reached through this same CLI, one call per act, stdout kept clean. */
export function liveHouse(bin: readonly string[] = [process.execPath, process.argv[1] ?? "lares"]): FloorHouse {
  const call = (argv: readonly string[]): Promise<{ code: number; out: string }> => new Promise((res) => {
    const child = spawn(bin[0]!, [...bin.slice(1), ...argv, `recipe=${FLOOR_RECIPE}`, "json=true"], { stdio: ["ignore", "pipe", "ignore"] });
    let out = "";
    child.stdout.on("data", (d: Buffer) => { out += d.toString(); });
    child.on("exit", (c) => res({ code: c ?? 1, out }));
    child.on("error", () => res({ code: 127, out: "" }));
  });
  const json = (out: string): { ok?: boolean; data?: Record<string, unknown> } | null => {
    try { return JSON.parse(out.trim().split("\n").filter(Boolean).pop() ?? "") as { ok?: boolean; data?: Record<string, unknown> }; } catch { return null; }
  };
  return {
    async put(title, fields, opts) {
      const r = await call(["put", `title=${title}`, `fields=${JSON.stringify(fields)}`, ...(opts?.create ? ["create=true"] : [])]);
      return json(r.out)?.ok === true;
    },
    async get(title) {
      const r = await call(["get", `title=${title}`]);
      const j = json(r.out);
      if (!j) return undefined;
      const t = j.data?.["tiddler"] as { fields?: Record<string, unknown> } | null | undefined;
      if (!t?.fields) return null;
      return Object.fromEntries(Object.entries(t.fields).map(([k, v]) => [k, Array.isArray(v) ? v.join(" ") : String(v)]));
    },
    async titles(prefix) {
      const r = await call(["get", `filter=[prefix[${prefix}]sort[title]]`]);
      const j = json(r.out);
      if (!j?.ok) return undefined;
      return (j.data?.["titles"] as string[] | undefined) ?? [];
    },
    async delete(title) {
      const r = await call(["delete", `title=${title}`]);
      return json(r.out)?.ok === true;
    },
    wait(title, holdMs, signal) {
      // One held watch call: it answers when the record moves or its hold runs out; the gate then re-reads.
      return new Promise((res) => {
        const child = spawn(bin[0]!, [...bin.slice(1), "watch", `filter=[[${title}]]`, `hold=${Math.max(1000, Math.min(110000, holdMs))}`, `recipe=${FLOOR_RECIPE}`, "json=true"], { stdio: ["ignore", "pipe", "ignore"] });
        let lines = 0;
        const done = (): void => { clearTimeout(timer); try { child.kill("SIGTERM"); } catch { /* gone */ } res(); };
        // The first line answers the bind; the next names a move.
        child.stdout.on("data", (d: Buffer) => { lines += d.toString().split("\n").filter(Boolean).length; if (lines >= 2) done(); });
        child.on("exit", () => done());
        signal?.addEventListener("abort", done, { once: true });
        const timer = setTimeout(done, holdMs + 2000);
      });
    },
  };
}
