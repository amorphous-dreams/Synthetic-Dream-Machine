/**
 * thin-call — ONE HOUSE, ONE ENGINE, ONE DOOR (lar:///ha.ka.ba/kahua/memory/work/thin-client.2).
 *
 * A RECORD CALL (get, put, delete, rename, msg, watch, a call by `lar:///` address, `lares -`) from a host shell, while the
 * container house stands, runs in THIS process: its plan, its render, its exit code stay the CLI's own, and its lines ride the
 * vessel's rendezvous through the relay (`vessel-dial.ts`), the socket the MCP seat speaks. Whatever the call reads on the host
 * (its stdin, a `file=`, a bench's `work=`) this process reads and sends as the call's own fields. A watch holds one session
 * on the door's watch carrier (lar:///engine.filter.watches) through one relay.
 *
 * A record call never opens a second engine. With no container running it refuses by name (cure: `lares up`); with the
 * container up and its socket silent it refuses naming the daemon's own standing (cure: `lares vessel stand`). A `get` alone
 * answers both from the plaintext projection while the house stands down (`house-down-get.ts`): the bare file path, or an await.
 *
 * THE LIFECYCLE FAMILY stands apart, by name: founding, raising and keying the house (`found`, `up`, `down`, `rebuild`,
 * `vessel found|stand|stop|rotate`, `vault unlock|bind|unbind|rehive|recard`, `persona new`, the kūkulu) ride the shim,
 * which holds docker's hand; the ash restore stays its host tool (`node tools/memory-ash.mjs restore`).
 *
 * THE HOUSE THIS PROCESS READS. A call's plan reads the place's public name off its identity dir (the `requested-by` its line
 * carries); the host reads the same bytes at the bind's host side, so this process names `LAR_ROOT` as the house root the
 * container binds at `/lar` (LARES_HOUSE), and `LARES_THIN_HOUSE` beside it, so a child this process spawns (the residue
 * tally's put) reads that root as the bridge's own and takes the door again.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { locateShim } from "./shim-locate.js";
import { envValue, IN_CONTAINER_ENV, surfaceEnvPath } from "./surface-env.js";
import { callWalk } from "./call-walk.js";
import { relayReached, relaySocket, seatRelay, RELAY_SOURCE, type RelaySpawn, type RendezvousSocket } from "./vessel-dial.js";

/** The name a bridged process carries beside LAR_ROOT: the root the door road named, never one a person set. */
export const THIN_HOUSE_ENV = "LARES_THIN_HOUSE";
/** The vessel's working directory (the image's `WORKDIR`): the seat walk reads from it, as the vessel's own CLI did. */
export const VESSEL_WORKDIR = "/app";
/** The names the shim hands into the vessel by `-e NAME` (`pass_env`): display, debug and the seat marks the door reads. */
export const RELAY_ENV: readonly string[] = ["NO_COLOR", "TERM", "COLORTERM", "LARES_DEBUG", "CLAUDECODE", "CODEX_SANDBOX", "CODEX_SANDBOX_NETWORK_DISABLED", "LARES_SEAT", "LARES_SUMMONED"];

/** The record family's heads: the call words, and a call by sigil (an address heads one too). */
export const RECORD_HEADS: ReadonlySet<string> = new Set(["get", "put", "delete", "rename", "msg", "watch", "-"]);

/** True where this argv names a record call: it rides the house door, or refuses by name. */
export function recordCall(argv: readonly string[]): boolean {
  const head = argv[0] ?? "";
  return RECORD_HEADS.has(head) || head.startsWith("lar:///");
}

/** The lifecycle family, by name: the verbs that found, raise, stop or key the house, each riding the shim's hand. */
export function lifecycleCall(argv: readonly string[]): string | null {
  const [head = "", sub = ""] = argv;
  if (["found", "up", "down", "reset", "build", "rebuild", "pulama", "logs"].includes(head)) return head;
  if (head === "vessel" && ["found", "stand", "stop", "rotate"].includes(sub)) return `vessel ${sub}`;
  if (head === "vault" && ["unlock", "bind", "unbind", "rehive", "recard"].includes(sub)) return `vault ${sub}`;
  if (head === "persona" && sub === "new") return "persona new";
  if (head === "rite" && (sub === "kukulu" || sub === "kūkulu")) return "rite kukulu";
  return null;
}

/** True where LAR_ROOT names the root the door road named (a bridged parent's), so the bridge still owns the route. */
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

export interface DoorInput {
  readonly argv: readonly string[];
  /** The compose file the shim runs (`LARES_COMPOSE_FILE`, else the checkout's surface file). */
  readonly composeFile: string;
  /** The house root on this disk the container binds at `/lar` (LARES_HOUSE, resolved). */
  readonly house: string;
  /** This process's environment as the bridge hands it on (the seat mark set where the chain reads no hand). */
  readonly env: NodeJS.ProcessEnv;
}

/**
 * THE HOST'S DOOR INPUT for a line this process runs itself (a host door): the container house's root and compose file, read
 * as the record road reads them; null where no container house stands (no env file, no shim, no absolute house root).
 */
export function hostDoorInput(argv: readonly string[], env: NodeJS.ProcessEnv = process.env): DoorInput | null {
  if ((env["LAR_ROOT"] ?? "").trim() !== "" || (env[IN_CONTAINER_ENV] ?? "").trim() !== "") return null;
  const envFile = surfaceEnvPath(env);
  if (envFile === null || !existsSync(envFile)) return null;
  const shim = locateShim();
  if (shim === null) return null;
  let envFileText: string | null = null;
  try { envFileText = readFileSync(envFile, "utf8"); } catch { return null; }
  const house = envValue("LARES_HOUSE", env, envFileText);
  if (!house.startsWith("/")) return null;
  let root = house;
  try { root = realpathSync(house); } catch { /* the bind reads the named root */ }
  const composeFile = env["LARES_COMPOSE_FILE"]?.trim() || join(dirname(dirname(shim)), "docker-compose.surface.yml");
  return { argv, composeFile, house: root, env };
}

/** The door's reading: seated, or a refusal's line naming its cure. */
export type DoorReading = { readonly seated: true } | { readonly refused: string };

/** An opened door: the relay's spawn and the probe that reached the rendezvous; nothing in this process moved. */
export interface OpenDoor { readonly how: RelaySpawn; readonly probe: RendezvousSocket }

/** The relay's own words where it reached no daemon: its fault and the standing the vessel published. */
export function relayFault(stderr: string): { readonly fault: string; readonly standing: string } {
  return {
    fault: /^fault: (.*)$/m.exec(stderr)?.[1]?.trim() || "the relay said nothing",
    standing: /^standing: (.*)$/m.exec(stderr)?.[1]?.trim() || "unread",
  };
}

/** The ports a door reading takes; a test plants its own relay. */
export interface DoorPorts {
  readonly run?: typeof spawnSync;
  readonly relay?: (container: string, env: NodeJS.ProcessEnv) => RelaySpawn;
}

/**
 * Open the house door: the vessel's container runs and the relay's probe reached its rendezvous. Every other reading refuses
 * by name, its cure named. Opening moves nothing in this process; a caller holds the door for one call, or seats it.
 */
export async function openDoor(input: DoorInput, ports: DoorPorts = {}): Promise<{ readonly door: OpenDoor } | { readonly refused: string }> {
  const verb = `lares ${input.argv[0] ?? ""}`;
  let project: string | null = null;
  try { project = composeProject(readFileSync(input.composeFile, "utf8")); } catch { project = null; }
  if (project === null || !input.house.startsWith("/")) {
    return { refused: `${verb}: no-house: the compose file ${input.composeFile} names no project, or LARES_HOUSE names no absolute root; cure: run lares from the checkout that stands the house (or set LARES_COMPOSE_FILE), then \`lares up\`` };
  }
  const container = runningVessel(project, ports.run);
  if (container === null) return { refused: `${verb}: no-vessel: no container of the house (${project}) runs, so no door answers; cure: \`lares up\`` };
  const how = (ports.relay ?? relaySpawnFor)(container, input.env);
  let said = "";
  let ended: () => void = () => undefined;
  const heard = new Promise<void>((resolve) => { ended = resolve; });
  const probe = relaySocket(how, (stderr) => { said = stderr; ended(); });
  if (!(await relayReached(probe))) {
    await heard;
    const { fault, standing } = relayFault(said);
    return { refused: `${verb}: door-silent: the vessel (${project}) runs and its socket answers nothing (${fault}); the daemon's standing: ${standing}; cure: \`lares vessel stand\`` };
  }
  return { door: { how, probe } };
}

/**
 * Seat the house door for this process (a record call: the whole process rides the door): open it, then seat its relay, the
 * house root and the walk's start. A record call never falls to a second engine.
 */
export async function seatDoor(input: DoorInput, ports: DoorPorts = {}): Promise<DoorReading> {
  const opened = await openDoor(input, ports);
  if ("refused" in opened) return opened;
  seatRelay(opened.door.how, opened.door.probe);
  for (const name of RELAY_ENV) { if (input.env[name] !== undefined) process.env[name] = input.env[name]; }
  process.env["LAR_ROOT"] = input.house;
  process.env[THIN_HOUSE_ENV] = input.house;
  callWalk.from = () => VESSEL_WORKDIR;
  return { seated: true };
}
