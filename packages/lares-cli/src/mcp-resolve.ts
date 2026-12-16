/**
 * mcp-resolve — resolve the LARES MCP seat the harness-wire modules register, plus the shared
 * WireAction vocabulary.
 *
 * A harness reaches memory through the LARES surface (`lares_mcp.py` — FastMCP over the sensorium
 * lifecycle), and that surface holds NO STORE: every verb rides the daemon cap-wire (`lares_uds.py`)
 * to the one process that owns the palace holders.
 *
 * THE TOOL LIST LIVES IN `lares_mcp.py` AND NOWHERE ELSE. This header once named nine verbs while the
 * surface carried thirty — a hand-written list cannot notice what it missed, and it read as
 * authoritative to whoever found it. `tools/surface-parity-witness.sh` derives the count and holds the
 * invariant that matters: every MCP tool answers to a CLI door.
 *
 * THE CONVERSE IS A RULING, NOT A GAP. The CLI carries the KEY-HOLDING ceremonies — founding, persona
 * minting, the charter quorum, the vault past a status read, the raise — and MCP carries none of them.
 * MCP speaks stdio-per-client, so N sessions run N processes; handing that surface a signing verb would
 * put N unsynchronised holders on one operator's keys. The operator's hand keeps those.
 *
 * MCP speaks stdio-per-client, so N sessions run N of these processes. A surface that opened a chroma
 * client would therefore put N unsynchronized writers on one index — and no lock cures that, because
 * the serve-holders speak NDJSON on raw stdin and answer only their spawning parent. Exactly ONE OWNER
 * holds the palace, and everyone else asks it. All the compute stays py; the daemon only routes.
 *
 * The guest `~/.mempalace` holds no seat here. An operator raises it deliberately (`lares mempalace
 * setup`) and imports FROM it (`guest-import.ts`); the vessel never binds into it.
 */

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveLaresMcpSpawn } from "@lararium/mempalace";
import { HouseRootUnnamed, larHouseRoot, memorySensoriumDir } from "@lararium/node";
import { udsSocketPresent } from "./local-connector.js";

export type WireAction = "wired" | "present" | "missing-script";

/** The resolved MCP server command a harness config records: argv + the env its import needs. */
export interface LaresMcpCommand {
  readonly command: string;
  readonly args: string[];
  readonly env: Record<string, string>;
}

/** The surface env the operator's `~/.lares` holds when the hearth stands in the surface container. */
export const SURFACE_ENV = "lares-surface.env";
/** The surface deployment's compose file, at the clone's root. */
export const SURFACE_COMPOSE = "docker-compose.surface.yml";
/** The compose service the aho's child execs into; its environment names the root the child forwards. */
export const LARES_SERVICE = "lares";
/** The seat inside the product image: the image's working root (`WORKDIR /app`) plus the repo-relative path. */
export const IMAGE_SEAT = "/app/packages/lararium-sensorium/scripts/lares_mcp.py";

/** The house root LAR_ROOT names, or null while it names none. A seat binds one house, so an unnamed root
 *  resolves no seat at all, and {@link seatAbsentCause} says so. */
function namedRoot(): string | null {
  try {
    return larHouseRoot();
  } catch (err) {
    if (err instanceof HouseRootUnnamed) return null;
    throw err;
  }
}

/** The surface env (`~/.lares/lares-surface.env`, outside every bind of the house) when the hearth stands in the
 *  surface container, else null. The ONE signal the resolver and the catalog's refusal both read
 *  (`tools/lares-container.sh` reads the same file). It names host config, never house state, so it reads the
 *  operator's home whether or not this shell names a house root. */
export function hearthSurfaceEnv(): string | null {
  const file = join(homedir(), ".lares", SURFACE_ENV);
  return existsSync(file) ? file : null;
}

/** The house root when it reads RELATIVE, else null. A seat a harness spawns resolves a relative path against
 *  that harness's own cwd, a project the house never chose, so a relative root names no seat at all. */
function relativeHearth(): string | null {
  const root = namedRoot();
  return root === null || isAbsolute(root) ? null : root;
}

/** Why no seat resolves, in the form the hearth stands in: the refusal a missing seat reads. */
export function seatAbsentCause(): string {
  if (hearthSurfaceEnv() !== null) {
    const named = composeOverride();
    return named === null
      ? `the hearth stands in the surface container (${SURFACE_ENV}), and the clone's ${SURFACE_COMPOSE} stands absent, or its \`${LARES_SERVICE}\` service names no LAR_ROOT`
      : `the hearth stands in the surface container (${SURFACE_ENV}), and the compose file LARES_COMPOSE_FILE names (${named}) stands absent, or its \`${LARES_SERVICE}\` service names no LAR_ROOT`;
  }
  if (namedRoot() === null) return new HouseRootUnnamed().message;
  const relative = relativeHearth();
  if (relative !== null) return `LAR_ROOT names a relative hearth (${relative}); name it by an absolute path`;
  return "lares_mcp.py, python or the sensorium stands absent; `lares mempalace install` and `lares sense setup` lay them down";
}

/**
 * THE SHIM'S TWO OVERRIDES, read exactly as `tools/lares-container.sh` reads them, so the aho's child reaches the house the
 * shim reaches and never a neighbour's:
 *
 *   LARES_COMPOSE_FILE     names the compose file in place of the clone's (the shim: `${LARES_COMPOSE_FILE:-$ROOT/…}`); a
 *                          relative one reads from the working directory and travels absolute
 *   COMPOSE_PROJECT_NAME   names the project; the shim passes no `-p`, so compose reads this name from the environment (or
 *                          the env file), else the compose file's own `name:`. The child passes none either: it carries the
 *                          name in its env where one stands
 */
const composeOverride = (): string | null => {
  const named = (process.env["LARES_COMPOSE_FILE"] ?? "").trim();
  return named === "" ? null : resolve(named);
};
const projectOverride = (): string | null => {
  const named = (process.env["COMPOSE_PROJECT_NAME"] ?? "").trim();
  return named === "" ? null : named;
};
/** The overrides as env a harness entry and the child both carry; empty where the shell names neither. */
function shimOverrides(): Record<string, string> {
  const file = composeOverride(), project = projectOverride();
  return { ...(file === null ? {} : { LARES_COMPOSE_FILE: file }), ...(project === null ? {} : { COMPOSE_PROJECT_NAME: project }) };
}

/** One compose line read for its shape: indent, then the text with a trailing ` # comment` cut. Blank and comment lines drop. */
type ComposeLine = { indent: number; text: string };
function composeLines(text: string): ComposeLine[] {
  const out: ComposeLine[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const body = raw.replace(/\s+#.*$/, "");
    const text = body.trim();
    if (text === "" || text.startsWith("#")) continue;
    out.push({ indent: body.length - body.trimStart().length, text });
  }
  return out;
}
/** The lines nested under the line at `at`: every following line indented deeper, up to the first that is not. */
function childrenOf(lines: ComposeLine[], at: number): Array<{ line: ComposeLine; index: number }> {
  const out: Array<{ line: ComposeLine; index: number }> = [];
  for (let i = at + 1; i < lines.length && lines[i]!.indent > lines[at]!.indent; i += 1) out.push({ line: lines[i]!, index: i });
  return out;
}
/** The direct children of the line at `at` (the shallowest indent beneath it). */
function directChildren(lines: ComposeLine[], at: number): Array<{ line: ComposeLine; index: number }> {
  const kids = childrenOf(lines, at);
  const depth = Math.min(...kids.map((k) => k.line.indent));
  return kids.filter((k) => k.line.indent === depth);
}
const keyOf = (text: string): { key: string; value: string } | null => {
  const m = /^([^\s:'"][^:]*?|"[^"]*"|'[^']*'):(?:\s+(.*))?$/.exec(text);
  return m === null ? null : { key: m[1]!.replace(/^(["'])(.*)\1$/, "$2"), value: (m[2] ?? "").trim() };
};
const unquote = (value: string): string => value.replace(/^(["'])(.*)\1$/, "$2");

/** LAR_ROOT in the mapping under the line at `at`: its own key first, else each `<<:` merge's anchor in the order named. */
function rootInMapping(lines: ComposeLine[], at: number, depth = 0): string | null {
  if (depth > 8) return null;
  const merges: string[] = [];
  for (const { line } of directChildren(lines, at)) {
    const listed = /^-\s*LAR_ROOT=(.*)$/.exec(line.text);
    if (listed !== null) return unquote(listed[1]!.trim());
    const kv = keyOf(line.text);
    if (kv === null) continue;
    if (kv.key === "LAR_ROOT") return kv.value === "" ? null : unquote(kv.value);
    if (kv.key === "<<") merges.push(...kv.value.replace(/^\[|\]$/g, "").split(",").map((a) => a.trim()).filter((a) => a.startsWith("*")).map((a) => a.slice(1)));
  }
  for (const anchor of merges) {
    const at2 = lines.findIndex((l) => keyOf(l.text)?.value === `&${anchor}`);
    const found = at2 === -1 ? null : rootInMapping(lines, at2, depth + 1);
    if (found !== null) return found;
  }
  return null;
}

/**
 * The vessel's root inside the surface container: the `lares` service's own `environment` names it (the service the child
 * execs into), its `<<: *anchor` merges followed. Read by indent, by name, never as the first `LAR_ROOT:` in the file, so an
 * anchor or a sibling service standing above it never moves the root the child forwards. Null while the service or the key
 * stands absent.
 */
function containerRoot(compose: string): string | null {
  if (!existsSync(compose)) return null;
  const lines = composeLines(readFileSync(compose, "utf8"));
  const services = lines.findIndex((l) => l.indent === 0 && keyOf(l.text)?.key === "services");
  if (services === -1) return null;
  const service = directChildren(lines, services).find((c) => keyOf(c.line.text)?.key === LARES_SERVICE);
  if (service === undefined) return null;
  const env = directChildren(lines, service.index).find((c) => keyOf(c.line.text)?.key === "environment");
  return env === undefined ? null : rootInMapping(lines, env.index);
}

/** The verb a harness config records: the bare `lares` on PATH and its `mcp aho` door, with nothing beneath it. */
export const AHO_VERB: readonly string[] = ["mcp", "aho"];

/**
 * THE ENTRY A HARNESS CONFIG RECORDS: `lares mcp aho`, and no more. The `lares` verb stands as the CLI's unchanging surface,
 * so the entry names no clone path, no interpreter, no compose file and no container: the aho resolves its own child at each
 * spawn (`resolveLaresSurface`, read through `mcp-aho-child.ts`), and everything beneath the verb may change with no config
 * rewritten. The env carries what a harness's own environment lacks: the native hearth's root; or, for a container house
 * that stands under another compose file or project than the clone's own, the shim's two overrides (`LARES_COMPOSE_FILE`,
 * `COMPOSE_PROJECT_NAME`). A container house under the clone's own file names itself through the operator's surface env, so
 * its entry carries none.
 *
 * Null while no surface resolves, so a missing seat still reads its cause (`seatAbsentCause`).
 */
export function resolveLaresMcp(clone: string): LaresMcpCommand | null {
  if (resolveLaresSurface(clone) === null && resolveLaresDoor() === null) return null;
  // A container house may stand under another compose file and project than the clone's own: the entry carries the two
  // names the resolving shell held, since a harness's own environment holds neither.
  if (hearthSurfaceEnv() !== null) return { command: "lares", args: [...AHO_VERB], env: shimOverrides() };
  const hearth = namedRoot();
  return { command: "lares", args: [...AHO_VERB], env: hearth === null ? {} : { LAR_ROOT: hearth } };
}

/**
 * Resolve the SURFACE the aho spawns as its child: the `lares` MCP server invocation that binds THE HEARTH, or null when its
 * pieces stand absent.
 *
 * THE ENTRY NAMES THE HEARTH'S ROOT. The seat routes every verb over the daemon socket, and `lares_uds.py`
 * derives that socket from `LAR_ROOT`. A harness spawns the seat with its own environment, which names no
 * root, so an entry without one binds no house at all. The house root reads `larHouseRoot()` (`LAR_ROOT`
 * alone; unnamed resolves no seat), and the entry carries it in BOTH forms:
 *
 *   container  the operator's `~/.lares` holds the surface env (`lares-surface.env`), so the hearth stands in the
 *              surface container. The surface execs the image's seat through the clone's compose file and
 *              forwards `LAR_ROOT` by name (`exec -e LAR_ROOT`), its value the container's own root as the
 *              compose file names it. The image carries its own interpreter and pinned `mcp`.
 *   native     the entry spawns the clone's `lares_mcp.py` on THE venv (`~/.venv`, or `LARES_PYTHON`),
 *              with `LAR_ROOT` and the mempalace import root in its env; null while no sensorium stands
 *              under the hearth (`lares sense setup` stands it) or no interpreter holds mempalace.
 *
 * `clone` names the MAIN clone (`mainCloneOf`), never the worktree a command runs from, so a lane's removal
 * strands no seat. Every path runs absolute: a harness spawns this with no venv active and no cwd guarantee.
 */
export function resolveLaresSurface(clone: string): LaresMcpCommand | null {
  const surfaceEnv = hearthSurfaceEnv();
  if (surfaceEnv !== null) {
    // The file the shim would read, and the project compose resolves as it does for the shim (`composeOverride`).
    const compose = composeOverride() ?? join(clone, SURFACE_COMPOSE);
    const root = containerRoot(compose);
    if (root === null) return null;
    const project = projectOverride();
    return {
      command: "docker",
      args: ["compose", "--env-file", surfaceEnv, "-f", compose, "exec", "-T", "-e", "LAR_ROOT", LARES_SERVICE, "python3", IMAGE_SEAT],
      env: { LAR_ROOT: root, ...(project === null ? {} : { COMPOSE_PROJECT_NAME: project }) },
    };
  }
  // NATIVE: the seat binds the house root this shell names, absolute.
  const hearth = namedRoot();
  if (hearth === null || relativeHearth() !== null) return null;
  const { python, script, submoduleRoot, scriptPresent } = resolveLaresMcpSpawn(clone);
  if (python === null || !scriptPresent) return null;
  if (!existsSync(memorySensoriumDir())) return null; // no sensorium stood — `lares sense setup` stands it
  return {
    command: python,
    args: [script],   // ROUTED: no --palace. The surface opens no store; it speaks to the daemon.
    env: { PYTHONPATH: submoduleRoot, LAR_ROOT: hearth },
  };
}

/** The door child's entry: `dist/src/mcp-door.js` beside this module in a build; from source (a test), the package's own build. */
export function doorEntry(): string {
  const beside = fileURLToPath(new URL("./mcp-door.js", import.meta.url));
  return /[\\/]dist[\\/]src[\\/]mcp-door\.js$/.test(beside) ? beside : join(beside, "..", "..", "dist", "src", "mcp-door.js");
}

/** The ports the door child's resolution reads; a test plants its own. */
export interface DoorProbe { readonly socket: () => boolean; readonly entry: () => string }
const LIVE_DOOR_PROBE: DoorProbe = {
  socket: () => { try { return udsSocketPresent(); } catch { return false; } },
  entry: doorEntry,
};

/**
 * THE DOOR-RIDING CHILD (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/iris.stands.in-the-forge-surface): where no python
 * seat stands (no surface container, no venv holding `mcp`) and this disk holds the house's socket (a forge bench, a native
 * hearth with no sensorium seat laid down), the aho's child serves the lares tools over the CLI's own door (`mcp-door.ts`):
 * this Node, that module, the hearth's root in its env. Null where LAR_ROOT names no absolute root or no socket stands, so a
 * missing seat still reads its cause.
 */
export function resolveLaresDoor(probe: DoorProbe = LIVE_DOOR_PROBE): LaresMcpCommand | null {
  if (hearthSurfaceEnv() !== null) return null; // a container house: the image's seat, through compose
  const hearth = namedRoot();
  if (hearth === null || relativeHearth() !== null) return null;
  if (!probe.socket()) return null;
  const entry = probe.entry();
  if (!existsSync(entry)) return null;
  return { command: process.execPath, args: [entry], env: { LAR_ROOT: hearth } };
}
