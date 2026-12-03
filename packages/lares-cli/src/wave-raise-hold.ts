/**
 * wave-raise-hold — THE WAVE HOLDS THE ONE RAISE (lar:///ha.ka.ba/kahua/memory/work/raise-follows, act 1).
 *
 * Two hands once raced a raise: the wave loop (tools/wave.mjs) ran its crest's kūkulu while a hand ran `lares rite kukulu`
 * (or `lares up`), and the nap read failed between them. So the house keeps ONE raise holder: while the wave loop lives and
 * holds a raise, every hand raise reads that first and refuses by name, pointing at `wait` and at the wave's pid.
 *
 * WHAT THE HAND READS, cheapest first:
 *   1. the wave's PID lock (`$LAR_ROOT/run/wave.lock`, or `<tmpdir>/wave.lock` with no house root named: the same rule
 *      tools/wave.mjs follows); no lock, an unparsable one, or a holder that lives no longer (another boot, a dead pid) frees
 *      the raise, and nothing else gets read;
 *   2. the holder's own `raising` mark, which the wave writes into the lock around its kūkulu: a raise flies now;
 *   3. the wave's `$:/config/lares/wave/raise-owed` preference through the house door: a crest owes a raise the wave will run.
 *      An unread preference (the vessel down, a refused door) frees the raise, since the flying mark already covers the
 *      wave's own kūkulu, which downs the vessel.
 * The wave's own kūkulu passes its own hold by ancestry: the raise walks its parent chain (/proc/<pid>/stat), and the lock's
 * raising pid standing among its ancestors names the wave's own raise. No env var carries it.
 *
 * Clocks pace, never decide (no global now): liveness reads the boot id and the pid alone.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** The refusal a hand raise answers while the wave holds the raise. */
export const WAVE_HOLDS_RAISE = "wave-holds-the-raise";
/** The exit a held hand raise answers (sysexits EX_TEMPFAIL: try again once the wave's raise lands). */
export const WAVE_HOLDS_EXIT = 75;
/** The wave's preference naming an owed raise (tools/wave.mjs writes it). */
export const RAISE_OWED_TITLE = "$:/config/lares/wave/raise-owed";

/** The wave's lock file, by the same rule tools/wave.mjs takes it. */
export function waveLockFile(env: Readonly<Record<string, string | undefined>>, tmp: string = tmpdir()): string {
  const root = (env["LAR_ROOT"] ?? "").trim();
  return join(root !== "" ? join(root, "run") : tmp, "wave.lock");
}

/** The holder record the wave's lock carries. */
export interface WaveLockHolder { readonly pid: number; readonly boot: string; readonly as: string; readonly raising?: boolean }

/** What the hold reads; each port stands injectable, so a test fakes the lock and the house. */
export interface RaiseHoldReads {
  /** The lock file's text, or null where none stands. */
  readonly lockText: string | null;
  /** This host's boot id. */
  readonly boot: string;
  readonly alive: (pid: number) => boolean;
  /** The raise-owed preference: true, false, or null where the house answered nothing. Read only behind a live holder. */
  readonly raiseOwed: () => Promise<boolean | null> | boolean | null;
  /** This raise's own pid, where its ancestry walk starts. */
  readonly self: number;
  /** A pid's parent pid, or null where the table answers nothing. */
  readonly parentOf: (pid: number) => number | null;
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

const procParent = (pid: number): number | null => {
  try { return procParentOf(readFileSync(`/proc/${pid}/stat`, "utf8")); } catch { return null; }
};

export type RaiseHold =
  | { readonly holds: false; readonly why: string }
  | { readonly holds: true; readonly code: typeof WAVE_HOLDS_RAISE; readonly message: string; readonly holder: WaveLockHolder };

function holderOf(text: string | null): WaveLockHolder | null {
  if (text === null) return null;
  let held: unknown;
  try { held = JSON.parse(text); } catch { return null; }
  if (typeof held !== "object" || held === null) return null;
  const h = held as Record<string, unknown>;
  if (!Number.isInteger(h["pid"]) || (h["pid"] as number) <= 1 || typeof h["boot"] !== "string") return null;
  return { pid: h["pid"] as number, boot: h["boot"], as: typeof h["as"] === "string" ? h["as"] : "the wave", ...(h["raising"] === true ? { raising: true } : {}) };
}

/** The refusal's one line: what holds, and the cures (wait; release the owed raise to the wave; or stop the wave by its pid). */
export function holdLine(holder: WaveLockHolder, verb: string, flying: boolean): string {
  const what = flying ? "raises now" : "holds an owed raise";
  return `${WAVE_HOLDS_RAISE}: the wave loop ${holder.as} (pid ${holder.pid}) ${what}, and one raise holder stands, so \`${verb}\` refuses; wait for the wave's raise verdict on its stream${flying ? "" : " (or let it run now: `lares lar:///engine.wave.steers control=release-raise`)"}, or stop the wave first (kill ${holder.pid}) and raise by hand`;
}

/** Whether the wave holds the raise against the hand verb `verb`. */
export async function waveRaiseHold(reads: RaiseHoldReads, verb: string): Promise<RaiseHold> {
  const holder = holderOf(reads.lockText);
  if (holder === null) return { holds: false, why: "no wave lock stands" };
  if (holder.boot !== reads.boot || !reads.alive(holder.pid)) return { holds: false, why: "the wave lock's holder lives no longer" };
  if (ancestryOf(reads.self, reads.parentOf).includes(holder.pid)) return { holds: false, why: "the wave's own raise" };
  if (holder.raising === true) return { holds: true, code: WAVE_HOLDS_RAISE, message: holdLine(holder, verb, true), holder };
  const owed = await reads.raiseOwed();
  if (owed === true) return { holds: true, code: WAVE_HOLDS_RAISE, message: holdLine(holder, verb, false), holder };
  return { holds: false, why: owed === false ? "the wave owes no raise" : "the wave's raise-owed reads nothing and no raise flies" };
}

const aliveOnHost = (pid: number): boolean => {
  try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === "EPERM"; }
};

/** The raise-owed preference through the house door (`lares get … json=true`), or null where it answered nothing. */
export function raiseOwedThrough(bin: string, env: NodeJS.ProcessEnv = process.env): boolean | null {
  const r = spawnSync(process.execPath, [bin, "get", `title=${RAISE_OWED_TITLE}`, "fields=text", "recipe=default", "json=true"], { env, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 60_000 });
  if (r.status !== 0) return null;
  try {
    const body = JSON.parse((r.stdout ?? "").trim().split("\n").at(-1) ?? "") as { ok?: boolean; data?: { tiddler?: { fields?: { text?: unknown } } } };
    const text = body.ok === true ? body.data?.tiddler?.fields?.text : undefined;
    return typeof text === "string" ? /^(yes|true|on)$/i.test(text.trim()) : null;
  } catch { return null; }
}

/** The host's reads: the lock file, the boot id, the pid table, and the house door through `bin`. */
export function hostRaiseHoldReads(bin: string, env: NodeJS.ProcessEnv = process.env): RaiseHoldReads {
  let lockText: string | null = null;
  try { lockText = readFileSync(waveLockFile(env), "utf8"); } catch { lockText = null; }
  let boot = "";
  try { boot = readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim(); } catch { boot = ""; }
  return { lockText, boot, alive: aliveOnHost, raiseOwed: () => raiseOwedThrough(bin, env), self: process.pid, parentOf: procParent };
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
