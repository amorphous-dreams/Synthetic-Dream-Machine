/**
 * thin-call — the host bridge's warm road for the call verbs (lar:///ha.ka.ba/kahua/memory/work/thin-client, act 2).
 *
 * A `get`, `put`, `delete`, `rename` or `msg` from a host shell with no LAR_ROOT, while the container house stands, runs in
 * THIS process: its plan, its render, its exit code stay the CLI's own, and its one line rides the vessel's rendezvous
 * through the relay (`vessel-dial.ts`), the socket the MCP seat speaks. No CLI boots inside the vessel for it.
 *
 * WHAT STAYS ON THE COLD ROAD (the shim's exec): every other verb; a call that reads stdin (`lares -`, `file=`, `append=-`),
 * a host file (`file=`) or a bench's code (`get work=`); a held `watch`; a house whose container stands down; and a
 * rendezvous the relay's probe could not reach.
 *
 * THE HOUSE THIS PROCESS READS. A call's plan reads the vessel's public key off its identity dir (the `requested-by` its line
 * carries); the host reads the same bytes at the bind's host side, so this process names `LAR_ROOT` as the house root the
 * container binds at `/lar` (LARES_HOUSE), and `LARES_THIN_HOUSE` beside it, so a child this process spawns (the residue
 * tally's put) reads that root as the bridge's own and takes the bridge again, never a local road with no socket.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { callWalk } from "./commands/call.js";
import { relayReached, relaySocket, seatRelay, RELAY_SOURCE, type RelaySpawn } from "./vessel-dial.js";

/** The name a bridged process carries beside LAR_ROOT: the root the thin road named, never one a person set. */
export const THIN_HOUSE_ENV = "LARES_THIN_HOUSE";
/** The vessel's working directory (the image's `WORKDIR`): the seat walk reads from it, as the vessel's own CLI did. */
export const VESSEL_WORKDIR = "/app";
/** The names the shim hands into the vessel by `-e NAME` (`pass_env`): display, debug and the seat marks the door reads. */
export const RELAY_ENV: readonly string[] = ["NO_COLOR", "TERM", "COLORTERM", "LARES_DEBUG", "CLAUDECODE", "CODEX_SANDBOX", "CODEX_SANDBOX_NETWORK_DISABLED", "LARES_SEAT", "LARES_SUMMONED"];

const THIN_HEADS: ReadonlySet<string> = new Set(["get", "put", "delete", "rename", "msg"]);

/** True where this argv rides the warm road: a call verb whose every byte crosses as argv. */
export function thinCallable(argv: readonly string[]): boolean {
  const head = argv[0] ?? "";
  if (!THIN_HEADS.has(head)) return false;
  for (const token of argv.slice(1)) {
    if (token === "--" || token === "-") return false;
    if (token.startsWith("file=") || token === "append=-") return false;
    if (head === "get" && token.startsWith("work=")) return false;
  }
  return true;
}

/** True where LAR_ROOT names the root the thin road named (a bridged parent's), so the bridge still owns the route. */
export function thinHouseNamed(env: Readonly<Record<string, string | undefined>>): boolean {
  const root = (env["LAR_ROOT"] ?? "").trim();
  return root !== "" && root === (env[THIN_HOUSE_ENV] ?? "").trim();
}

/** The compose project a compose file names (`name:` at its top level), or null where it names none. */
export function composeProject(text: string): string | null {
  const m = /^name:\s*["']?([A-Za-z0-9_.-]+)["']?\s*$/m.exec(text);
  return m ? m[1]! : null;
}

/** The running `lares` service container of `project`, or null where none runs (or docker answers nothing). */
export function runningVessel(project: string, run: typeof spawnSync = spawnSync): string | null {
  const r = run("docker", ["ps", "-q", "--filter", `label=com.docker.compose.project=${project}`, "--filter", "label=com.docker.compose.service=lares", "--filter", "status=running"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  if (r.status !== 0) return null;
  const id = String(r.stdout ?? "").trim().split("\n")[0]?.trim() ?? "";
  return id === "" ? null : id;
}

/** The relay's spawn: `docker exec -i` into the vessel, the seat marks this process carries crossing by name. */
export function relaySpawnFor(container: string, env: Readonly<Record<string, string | undefined>>): RelaySpawn {
  const named = RELAY_ENV.filter((name) => env[name] !== undefined).flatMap((name) => ["-e", name]);
  return { command: "docker", args: ["exec", "-i", ...named, container, "node", "-e", RELAY_SOURCE], env: env as NodeJS.ProcessEnv };
}

export interface ThinInput {
  readonly argv: readonly string[];
  /** The compose file the shim runs (`LARES_COMPOSE_FILE`, else the checkout's surface file). */
  readonly composeFile: string;
  /** The house root on this disk the container binds at `/lar` (LARES_HOUSE, resolved). */
  readonly house: string;
  /** This process's environment as the forward would hand it on (the seat mark set where the chain reads no hand). */
  readonly env: NodeJS.ProcessEnv;
}

/**
 * Seat the warm road for this process where it stands open: the argv qualifies, the vessel's container runs, and the relay's
 * probe reached its rendezvous. True where the call now runs here; false where the cold road keeps it.
 */
export async function seatThinCall(input: ThinInput, run: typeof spawnSync = spawnSync): Promise<boolean> {
  if (!thinCallable(input.argv) || !input.house.startsWith("/")) return false;
  let project: string | null = null;
  try { project = composeProject(readFileSync(input.composeFile, "utf8")); } catch { return false; }
  if (project === null) return false;
  const container = runningVessel(project, run);
  if (container === null) return false;
  const how = relaySpawnFor(container, input.env);
  const probe = relaySocket(how);
  if (!(await relayReached(probe))) return false;
  seatRelay(how, probe);
  for (const name of RELAY_ENV) { if (input.env[name] !== undefined) process.env[name] = input.env[name]; }
  process.env["LAR_ROOT"] = input.house;
  process.env[THIN_HOUSE_ENV] = input.house;
  callWalk.from = () => VESSEL_WORKDIR;
  return true;
}
