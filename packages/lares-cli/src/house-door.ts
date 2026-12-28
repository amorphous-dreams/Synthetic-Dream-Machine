/**
 * house-door — ONE HOUSE, ONE ENGINE, ONE DOOR.
 *
 * A process either stands inside the house (the vessel: it holds the engine) or knocks at the house's door; nothing carries a
 * partial house. `LAR_ROOT` names where a house lives, and a root a person names runs here: the store's own claim
 * (`<store>/.holder`, on the shared state) refuses a second engine by name whatever side of the container wall it starts on.
 * A host shell that names no root, while the container house stands, reaches the vessel's rendezvous through a relay
 * `docker exec` starts (`vessel-dial.ts`), the socket the MCP seat speaks.
 *
 * EACH PROCESS OPENS ITS DOOR ONCE, and every asker rides it: a record call (get, put, delete, rename, msg, watch, a call by
 * `lar:///` address, `lares -`), a line's bind (`line-bind.ts`), help's render (`command-help.ts`). The door's hello names the
 * place (its public key), so a call presents the place the door answered as, and the host reads nothing of the house's bytes.
 * Whatever a call reads on the host (its stdin, a `file=`, a bench's `work=`) this process reads and sends as the call's own
 * fields; its plan, its render and its exit code stay the CLI's own.
 *
 * A DOOR THAT ANSWERS NOTHING refuses by name: no container running (cure: `lares up`), or the container up and its socket
 * silent (cure: `lares vessel stand`). A `get` alone answers both from the plaintext projection (`house-down-get.ts`). A door
 * never caches a refusal: the next ask knocks again, so a long-lived process reaches a house raised after it began.
 *
 * Law: lar:///ha.ka.ba/lares/api/pono/affordance · lar:///ha.ka.ba/lares/docs/pono/cli-test-laws#/L1
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { locateShim } from "./shim-locate.js";
import { envValue, VESSEL_IMAGE_ENV, surfaceEnvPath } from "./surface-env.js";
import { udsSocketPresent } from "./local-connector.js";
import { vesselDid } from "./env.js";
import { runVerb } from "./verb-call.js";
import type { SubmitResult } from "./verb-result.js";
import { hermTakes } from "@lararium/mesh/wiki-recipe";
import { parseArgs, splitCall } from "./parse-args.js";
import { relayReached, relaySocket, seatDial, seatRelay, earlySpawn, RELAY_SOURCE, RELAY_WAKING, RELAY_WAKING_EARLY, type RelaySocket, type RelaySpawn } from "./vessel-dial.js";

/** The names the relay hands into the vessel by `-e NAME`: display, debug and the seat marks the door reads. */
export const RELAY_ENV: readonly string[] = ["NO_COLOR", "TERM", "COLORTERM", "LARES_DEBUG", "CLAUDECODE", "CODEX_SANDBOX", "CODEX_SANDBOX_NETWORK_DISABLED", "LARES_SUMMONED"];

/** The compose project a compose file names (`name:` at its top level), or null where it names none. */
export function composeProject(text: string): string | null {
  const m = /^name:\s*["']?([A-Za-z0-9_.-]+)["']?\s*$/m.exec(text);
  return m ? m[1]! : null;
}

/**
 * THE HOUSE THIS HOME NAMES: the compose project as docker compose and the shim read it, `COMPOSE_PROJECT_NAME` in the environment first,
 * then the home's own env file, then the compose file's `name:`. A scratch home names its own project there, so its lines
 * never reach the operator's house. Null where none answers.
 */
export function houseProject(composeFile: string, env: NodeJS.ProcessEnv): string | null {
  const read = (path: string | null): string | null => { try { return path === null ? null : readFileSync(path, "utf8"); } catch { return null; } };
  return envValue("COMPOSE_PROJECT_NAME", env, read(surfaceEnvPath(env))) || composeProject(read(composeFile) ?? "");
}

/** The islands a container house stands, by the word each answers to. */
export type IslandWord = "house" | "forge" | "pulama";
/** The island a compose service belongs to (`forge-<name>`, and the keeper's two alternating seats `pulama-<a|b>`), or null for a helper. Pure. */
export const islandOfService = (service: string): IslandWord | null =>
  service === "lares" ? "house" : /^forge-/.test(service) ? "forge" : /^pulama-/.test(service) ? "pulama" : null;

/**
 * THE ISLANDS THAT STAND, FROM ONE PLACE (lar:///ha.ka.ba/memory/rulings/the-doors-answer-at-once): each island of `project` whose
 * container runs, with that container's id, off one question to docker. An island missing here sleeps. Null says docker answered
 * nothing, so what stands reads unknown: a caller never calls an island asleep on it.
 */
export function standingIslands(project: string, run: typeof spawnSync = spawnSync): ReadonlyMap<IslandWord, string> | null {
  const r = run("docker", ["ps", "--filter", `label=com.docker.compose.project=${project}`, "--filter", "status=running", "--format", '{{.ID}} {{.Label "com.docker.compose.service"}}'], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  if (r.status !== 0) return null;
  const standing = new Map<IslandWord, string>();
  for (const line of String(r.stdout ?? "").trim().split("\n")) {
    const [id, service] = line.trim().split(" ");
    const island = islandOfService(service ?? "");
    if (id && island !== null && !standing.has(island)) standing.set(island, id);
  }
  return standing;
}

/** The running `lares` service container of `project`, or null where none runs (or docker answers nothing). */
export const runningVessel = (project: string, run: typeof spawnSync = spawnSync): string | null => standingIslands(project, run)?.get("house") ?? null;

/** The relay's spawn: `docker exec -i` into the vessel, the seat marks this process carries crossing by name. */
export function relaySpawnFor(container: string, env: Readonly<Record<string, string | undefined>>): RelaySpawn {
  const named = RELAY_ENV.filter((name) => env[name] !== undefined).flatMap((name) => ["-e", name]);
  return { command: "docker", args: ["exec", "-i", ...named, container, "node", "-e", RELAY_SOURCE], env: env as NodeJS.ProcessEnv };
}

export interface DoorInput {
  readonly argv: readonly string[];
  /** The compose file the shim runs (`LARES_COMPOSE_FILE`, else the checkout's surface file). */
  readonly composeFile: string;
  /** The house root on this disk the container binds at `/lar` (LARES_HOUSE, resolved): it names the house in a refusal. */
  readonly house: string;
  /** This process's environment as the bridge hands it on (the seat mark set where the chain reads no hand). */
  readonly env: NodeJS.ProcessEnv;
}

/**
 * THE HOST'S DOOR INPUT: the container house's root and compose file; null where a root a person named runs here, inside the
 * vessel, or where no container house stands (no env file, no shim, no absolute house root).
 */
export function hostDoorInput(argv: readonly string[], env: NodeJS.ProcessEnv = process.env): DoorInput | null {
  if ((env["LAR_ROOT"] ?? "").trim() !== "" || (env[VESSEL_IMAGE_ENV] ?? "").trim() !== "") return null;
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

/** The relay's own words where it reached no daemon: its fault and the standing the vessel published. */
export function relayFault(stderr: string): { readonly fault: string; readonly standing: string } {
  return {
    fault: /^fault: (.*)$/m.exec(stderr)?.[1]?.trim() || "the relay said nothing",
    standing: /^standing: (.*)$/m.exec(stderr)?.[1]?.trim() || "unread",
  };
}

/** True where a line asks what a waking house's early door takes: a `get` of a herm page or a filter there, by the door's own test. */
function knocksEarly(argv: readonly string[]): boolean {
  try {
    const given = parseArgs(argv);
    const line = splitCall([given.command ?? "", ...given.positional]);
    return line.words.length === 1 && hermTakes(line.words[0], line.params);
  } catch { return false; }
}

/** The ports a door reading takes; a test plants its own relay. */
export interface DoorPorts {
  readonly run?: typeof spawnSync;
  readonly relay?: (container: string, env: NodeJS.ProcessEnv) => RelaySpawn;
}

/** A door that opened nowhere: its words, and `dark` where a house stands named and merely answers nothing (a write may rest in its outbox). */
export interface DoorRefused { readonly refused: string; readonly dark?: true }

/** An opened door: the relay's spawn and the probe that reached the rendezvous, its hello naming the place. */
export interface OpenDoor { readonly how: RelaySpawn; readonly probe: RelaySocket }

/**
 * Open the house door: the vessel's container runs and the relay's probe reached its rendezvous. Every other reading refuses
 * by name, its cure named. Opening moves nothing in this process.
 */
export async function openDoor(input: DoorInput, ports: DoorPorts = {}): Promise<{ readonly door: OpenDoor } | DoorRefused> {
  const verb = `lares ${input.argv[0] ?? ""}`;
  const project = houseProject(input.composeFile, input.env);
  if (project === null || !input.house.startsWith("/")) {
    return { refused: `${verb}: no-house: the compose file ${input.composeFile} names no project, or LARES_HOUSE names no absolute root; cure: run lares from the checkout that stands the house (or set LARES_COMPOSE_FILE), then \`lares up\`` };
  }
  const container = runningVessel(project, ports.run);
  if (container === null) return { refused: `${verb}: no-vessel: no container of the house (${project}) runs, so no door answers; cure: \`lares up\``, dark: true };
  const knock = async (how: RelaySpawn): Promise<{ readonly door: OpenDoor } | { readonly said: string }> => {
    let said = "";
    let ended: () => void = () => undefined;
    const heard = new Promise<void>((resolve) => { ended = resolve; });
    const probe = relaySocket(how, (stderr) => { said = stderr; ended(); });
    if (await relayReached(probe)) return { door: { how, probe } };
    await heard;
    return { said };
  };
  const how = (ports.relay ?? relaySpawnFor)(container, input.env);
  let got = await knock(how);
  // A WAKING HOUSE STILL READS ITS HERM (lar:///front.asks-the.herm-first): that one line knocks again on the early door.
  if ("said" in got && relayFault(got.said).fault === RELAY_WAKING_EARLY && knocksEarly(input.argv)) got = await knock(earlySpawn(how));
  if ("said" in got) {
    const { fault, standing } = relayFault(got.said);
    if (fault === RELAY_WAKING || fault === RELAY_WAKING_EARLY) return { refused: `${verb}: door-silent: the house (${project}) wakes and takes no call yet; a waking runs about two minutes; cure: run the line again then`, dark: true };
    return { refused: `${verb}: door-silent: the vessel (${project}) runs and its socket answers nothing (${fault}); the daemon's standing: ${standing}; cure: \`lares vessel stand\``, dark: true };
  }
  return got;
}

// ── the process's one door ─────────────────────────────────────────────────────────────────────

/** One ask of the house: a vessel verb and its args, answered by the vessel's own result. */
export type HouseAsk = (verb: string, args: Record<string, unknown>, opts?: { readonly requestId?: string }) => Promise<SubmitResult>;

/** The road a host process's door takes; a test plants its own input and ports. */
export const doorRoad = {
  /** A socket this disk holds (the vessel's own, a scratch house's); a host naming no root holds none, and asks the relay. */
  inside: (): boolean => { try { return udsSocketPresent(); } catch { return false; } },
  input: (): DoorInput | null => hostDoorInput([]),
  ports: {} as DoorPorts,
};

/**
 * The door's one ask: the place it presents (the vessel's own key inside, the hello's place through the relay). An ask that throws
 * closes the door it rode, so a process that outlives its vessel reaches the next one.
 */
const askAs = (): HouseAsk => {
  const ask: HouseAsk = async (verb, args, opts) => {
    try { return await runVerb(verb, args, await vesselDid(), opts?.requestId !== undefined ? { requestId: opts.requestId } : {}); }
    catch (why) { if (door === ask) seatHouseAsk(null); throw why; }
  };
  return ask;
};

let door: HouseAsk | null = null;

/** Seat an opened door for this whole process: its relay. */
function seat(opened: OpenDoor, env: NodeJS.ProcessEnv): HouseAsk {
  seatRelay(opened.how, opened.probe);
  for (const name of RELAY_ENV) { if (env[name] !== undefined) process.env[name] = env[name]; }
  door = askAs();
  return door;
}

/**
 * This process's door to its house: the vessel's own socket inside, the relay on the host; opened on the first ask and held
 * after. Null where no house answers, never held: the next ask knocks again.
 */
export async function houseAsk(): Promise<HouseAsk | null> {
  if (door !== null) return door;
  try {
    if (doorRoad.inside()) { door = askAs(); return door; }
    const input = doorRoad.input();
    if (input === null) return null;
    const opened = await openDoor(input, doorRoad.ports);
    return "refused" in opened ? null : seat(opened.door, input.env);
  } catch {
    return null;
  }
}

/** A record call's door: the one this process holds, or opened now; a refusal names its cure. */
export async function seatHouseDoor(input: DoorInput, ports: DoorPorts = doorRoad.ports): Promise<{ readonly seated: true } | DoorRefused> {
  if (door !== null) return { seated: true };
  const opened = await openDoor(input, ports);
  if ("refused" in opened) return opened;
  seat(opened.door, input.env);
  return { seated: true };
}

/** Seat the door a process asks (a test seats its own). Null closes it with its dial, which names one container, so the next ask knocks afresh. */
export function seatHouseAsk(ask: HouseAsk | null): void {
  door = ask;
  if (ask === null) seatDial(null);
}
