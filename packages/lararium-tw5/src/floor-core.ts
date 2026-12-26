/**
 * floor-core — THE FLOOR'S JUDGMENT, folded in the wiki VM (carrier lar:///engine.floor.paces). The host gate (`lares floor run`) hands the facts in (C: free, the
 * load, the cores, its own ancestry as process keys, the keys whose processes have gone); this core hands the verdict out. It
 * reads no disk, no clock and no process, and imports only the mesh's pure band (the Nalu servo), so the daemon wiki's startup
 * module and a test fold it alike.
 *
 * The headroom rule moves here word for word from tools/bench-run.mjs: a lone run always admits (its own stop reads the
 * floor); beside other runs, C: free less this budget and every live run's unspent budget must hold the disk floor, and the
 * load (each live run counting at least one core, since the load average trails a fresh run) must stand under the cores. No
 * count of runs decides. THE LOAD RIDES A BAND (the Nalu servo's `bandHolds`): while an ask waits on the load, the floor reads
 * engaged and re-admits only below the cores' lower edge, so a trailing load never flips a waiter on noise.
 *
 * A run's KEY reads `<pid>-<starttime>`: the kernel's identity for a process (a reused pid carries another start tick).
 */

import { bandHolds, DEADBAND } from "@lararium/mesh/nalu";

const GB = 1024 ** 3;

/** Bytes as gigabytes, two places; `?` where no reading stands. */
export const gb = (bytes: number): string => (Number.isFinite(bytes) ? (bytes / GB).toFixed(2) : "?");

/** One live run's reservation: the C: free it took at admission and the bytes it reserved. */
export interface Reservation {
  readonly free0: number;
  readonly budgetBytes: number;
}

/** The measurements one admission reads. `freeNow` null where no C: stands (a test box, CI): unmetered. */
export interface Reading {
  readonly freeNow: number | null;
  readonly floorBytes: number;
  readonly budgetBytes: number;
  readonly others: readonly Reservation[];
  readonly load?: number;
  readonly cores?: number;
  /** an ask waits on the load now: the band stands engaged. */
  readonly engaged?: boolean;
  /** MemAvailable in bytes; null/absent where no reading stands (a test box): unmetered. */
  readonly memAvailable?: number | null;
  /** the memory floor in bytes: a run beside others waits where MemAvailable reads under it. */
  readonly memFloorBytes?: number;
  /** `/proc/pressure/memory` some avg10, in percent; null/absent where no reading stands: unmetered. */
  readonly memPressure?: number | null;
  /** the pressure ceiling in percent: a run beside others waits where the some avg10 reads at or past it. */
  readonly memPressureMax?: number;
}

/** What another run may still write: its budget less what C: has already lost since its take. */
export const remainingOf = (other: Reservation, freeNow: number): number =>
  Math.max(0, other.budgetBytes - Math.max(0, other.free0 - freeNow));

/** The headroom verdict: null where the run admits, else what it waits on and why. */
export function waitOf({ freeNow, floorBytes, budgetBytes, others, load = 0, cores = Infinity, engaged = false, memAvailable = null, memFloorBytes = 0, memPressure = null, memPressureMax = Infinity }: Reading): { readonly on: "disk" | "load" | "memory"; readonly reason: string } | null {
  if (!others.length) return null;
  if (memAvailable !== null && memAvailable < memFloorBytes) {
    return { on: "memory", reason: `MemAvailable reads ${gb(memAvailable)}G, under the ${gb(memFloorBytes)}G memory floor` };
  }
  if (memPressure !== null && memPressure >= memPressureMax) {
    return { on: "memory", reason: `memory pressure (PSI some avg10) reads ${memPressure.toFixed(2)}%, at or past the ${memPressureMax}% ceiling` };
  }
  if (freeNow !== null) {
    const after = freeNow - budgetBytes - others.reduce((n, o) => n + remainingOf(o, freeNow), 0);
    if (after < floorBytes) return { on: "disk", reason: `the live runs' unspent bytes plus this run's ${gb(budgetBytes)}G budget would carry C: to ${gb(after)}G, past the ${gb(floorBytes)}G floor` };
  }
  const busy = Math.max(load, others.length);
  if (bandHolds(busy, cores, engaged)) {
    return { on: "load", reason: `the load reads ${busy.toFixed(2)} against ${cores} cores${engaged ? `; a waiter re-admits below ${(cores * (1 - DEADBAND)).toFixed(2)}` : ""}` };
  }
  return null;
}

/** The headroom verdict: null where the run admits, else the reason it waits. */
export const headroom = (reading: Reading): string | null => waitOf(reading)?.reason ?? null;

/** True where the measurements admit the run. */
export const admits = (reading: Reading): boolean => headroom(reading) === null;

/** The cores the load reads against: the box's own count times the config's load-per-core. */
export function coresOf(count: number, perCore: number): number {
  if (!Number.isFinite(perCore) || perCore < 0) throw new Error(`load-per-core must read a non-negative number; got "${perCore}"`);
  return count * perCore;
}

/** Only C: below the floor stops a run; the budget governs admission alone. */
/**
 * THE METER'S STOP: C: under its floor stops a run ("floor"); so does memory (the third WSL crash, 2026-12-06: memory pressure with
 * swap on a C:-backed vhdx turned into disk churn while the floor read only C:, lar:///ha.ka.ba/memory/finding/churn-read-2026-12-06).
 * MemAvailable under the memory floor, or PSI `some avg10` at or past its ceiling, stops the run ("memory"). An absent fact stops nothing.
 */
export function stopVerdict({ freeNow, floorBytes, memAvailable = null, memFloorBytes = 0, memPressure = null, memPressureMax = Infinity }: {
  readonly freeNow: number | null; readonly floorBytes: number;
  readonly memAvailable?: number | null; readonly memFloorBytes?: number;
  readonly memPressure?: number | null; readonly memPressureMax?: number;
}): "floor" | "memory" | null {
  if (freeNow !== null && freeNow < floorBytes) return "floor";
  if (memAvailable !== null && memAvailable < memFloorBytes) return "memory";
  if (memPressure !== null && memPressure >= memPressureMax) return "memory";
  return null;
}

/** A finished run's verdict word. */
export function verdictOf({ code, stopped }: { readonly code: number; readonly stopped: string | null }): "GREEN" | "RED" | "STOPPED" {
  return stopped ? "STOPPED" : code === 0 ? "GREEN" : "RED";
}

/** The floor's config, in gigabytes and a per-core factor. */
export interface FloorConfig {
  readonly diskMinCGb: number;
  readonly stillLooks: number;
  readonly loadPerCore: number;
  readonly budgetGb: number;
  readonly benchGb: number;
  readonly meterStepGb: number;
  /** the MemAvailable floor in gigabytes (finding churn-read-2026-12-06: memory pressure on a C:-backed vhdx swap crashed WSL). */
  readonly memMinGb: number;
  /** the PSI memory `some avg10` ceiling in percent. */
  readonly memPressureMax: number;
}

/** The defaults the plugin ships at lar:///ha.ka.ba/herm/floor/config; a face may shadow a field in its working layer. */
export const FLOOR_DEFAULTS: FloorConfig = Object.freeze({ diskMinCGb: 30, stillLooks: 150, loadPerCore: 1, budgetGb: 4, benchGb: 2, meterStepGb: 1, memMinGb: 3, memPressureMax: 10 });

const CONFIG_FIELDS: Readonly<Record<keyof FloorConfig, string>> = {
  diskMinCGb: "disk-min-c-gb", stillLooks: "still-looks", loadPerCore: "load-per-core", budgetGb: "budget-gb", benchGb: "bench-gb", meterStepGb: "meter-step-gb", memMinGb: "mem-min-gb", memPressureMax: "mem-pressure-max",
};

/** The config record's fields read over the defaults; a field that reads no non-negative number throws, naming itself. */
export function floorConfigOf(fields: Readonly<Record<string, unknown>>): FloorConfig {
  const out: Record<string, number> = { ...FLOOR_DEFAULTS };
  for (const [key, field] of Object.entries(CONFIG_FIELDS)) {
    const raw = fields[field];
    if (raw === undefined || raw === null || String(raw).trim() === "") continue;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) throw new Error(`floor config field ${field} must read a non-negative number; got "${String(raw)}"`);
    if (key === "stillLooks" && (!Number.isInteger(n) || n < 1)) throw new Error(`floor config field ${field} must read a positive integer; got "${String(raw)}"`);
    out[key] = n;
  }
  return out as unknown as FloorConfig;
}

/** The nearest held ancestor of an ask (its ancestry walks from its parent outward), else null. */
export function insideOf(ancestry: readonly string[], held: readonly string[]): string | null {
  const set = new Set(held);
  return ancestry.find((k) => set.has(k)) ?? null;
}

/** The holds whose gate the facts name gone (the kernel's answer: no such pid with that start tick). */
export function goneOf(holds: readonly { readonly key: string }[], gone: readonly string[]): string[] {
  const set = new Set(gone);
  return holds.filter((h) => set.has(h.key)).map((h) => h.key);
}

/** The waiting asks, oldest arrival first: the order a re-admission pass wakes them in. */
export function admitOrder<T extends { readonly arrival: number; readonly status?: string }>(asks: readonly T[]): T[] {
  return asks.filter((a) => a.status === "waiting").sort((a, b) => a.arrival - b.arrival);
}

/** One ask's facts, as the gate puts them. */
export interface AskFacts {
  readonly key: string;
  readonly ancestry: readonly string[];
  readonly cFree: number | null;
  readonly load: number;
  readonly cores: number;
  readonly budgetBytes: number;
  /** some ask waits on the load now (the ledger reads it): the load band stands engaged. */
  readonly saturated?: boolean;
  /** MemAvailable bytes and PSI memory some avg10 percent; null/absent where unread: unmetered. */
  readonly memAvailable?: number | null;
  readonly memPressure?: number | null;
}

/** A live hold, keyed by its gate. */
export interface Hold extends Reservation {
  readonly key: string;
}

/** The verdict one ask receives. */
export type Judgment =
  | { readonly status: "inside"; readonly insideOf: string }
  | { readonly status: "admitted" }
  | { readonly status: "waiting"; readonly reason: string; readonly on: "disk" | "load" | "memory" };

/** Judge one ask against the live holds: inside where an ancestor holds, else admitted or waiting by the headroom rule. */
export function judge(ask: AskFacts, holds: readonly Hold[], config: FloorConfig): Judgment {
  const others = holds.filter((h) => h.key !== ask.key);
  const parent = insideOf(ask.ancestry, others.map((h) => h.key));
  if (parent !== null) return { status: "inside", insideOf: parent };
  const wait = waitOf({
    freeNow: ask.cFree, floorBytes: config.diskMinCGb * GB, budgetBytes: ask.budgetBytes, others,
    load: ask.load, cores: coresOf(ask.cores, config.loadPerCore), engaged: ask.saturated ?? false,
    memAvailable: ask.memAvailable ?? null, memFloorBytes: config.memMinGb * GB, memPressure: ask.memPressure ?? null, memPressureMax: config.memPressureMax,
  });
  return wait === null ? { status: "admitted" } : { status: "waiting", reason: wait.reason, on: wait.on };
}
