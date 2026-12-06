/**
 * reality-tunnel/docker-law — the house's docker law, written once and rendered for each body that tends the house.
 *
 * The house runs its containers as the compose project `lares-surface` from `docker-compose.surface.yml` (lares, forge, the
 * pūlama keepers), and the host shim `tools/lares-container.sh` drives the engine. The law this module carries follows that
 * shim and the operator's rulings:
 *
 *   reads    ps, logs, inspect, stats, and the house project's compose ps, logs, config
 *   tends    the house project's compose up, restart, build, and a restart of a house container: a recreate or restart of the
 *            house's own containers counts as house tending
 *   denies   what destroys house state (every prune, a volume rm) and every raw stop of the house (stop, kill, rm, compose
 *            down or stop): a stop ahead of `lares rite kukulu` leaves the new vessel locked, since the rite must BEGIN on an
 *            open vessel, so a stop rides the rite, or `lares down`, which reads the census first
 *
 * `lares home tend` seats the Claude rendering in `permissions.allow` and `permissions.deny` and the Codex rendering as one
 * execpolicy rules file; both read this one list, so the bodies never drift apart.
 */

export const HOUSE_PROJECT = "lares-surface";
export const HOUSE_COMPOSE_FILE = "docker-compose.surface.yml";
/** The container-name prefix compose gives every service of the house project. */
export const HOUSE_CONTAINERS = `${HOUSE_PROJECT}-`;
/** The services the house keeps standing (the compose file's lares, forge and the two pūlama keepers). */
const HOUSE_SERVICES = ["lares", "forge", "pulama", "pulama-b"];
const HOUSE_CONTAINER_NAMES = HOUSE_SERVICES.map((s) => `${HOUSE_CONTAINERS}${s}-1`);

/** The first line of the Codex rules file; a file without it belongs to another hand. */
export const CODEX_MARKER = "# written by lares home tend";

// The engine's reads stay broad on purpose: ps, logs, inspect and stats across every container harm nothing, and the house
// rules hospitality over permission anxiety (operator ruling), so no read scopes to the house project.
const READS = ["ps", "logs", "inspect", "stats"];
const COMPOSE_READS = ["ps", "logs", "config"];
const COMPOSE_TENDS = ["up", "restart", "build"];
const CONTAINER_TENDS = ["restart"];
/** `docker <noun> <verb>` pairs that destroy house state, whatever they aim at. */
const DESTROYS: Array<[string, string]> = [
  ["system", "prune"], ["volume", "prune"], ["volume", "rm"], ["image", "prune"], ["container", "prune"], ["builder", "prune"], ["network", "prune"],
];
const COMPOSE_STOPS = ["down", "stop", "kill", "rm"];
const CONTAINER_STOPS = ["stop", "kill", "rm"];

export interface Rendered { readonly allow: string[]; readonly deny: string[] }

/** Claude Code's Bash rule syntax (`Bash(prefix:*)` and glob forms). A compose scope names the project or reaches the file by any path. */
export function claudeDockerRules(): Rendered {
  // The shim emits `docker compose --env-file <env> -f <file> [--profile pulama] <verb>`, so the file scope reaches past the env-file
  // and the profile; the project scope covers `-p lares-surface <verb>`.
  const scopes = [`-p ${HOUSE_PROJECT} `, `*${HOUSE_COMPOSE_FILE} `, `*${HOUSE_COMPOSE_FILE} --profile pulama `];
  const allow = [
    ...READS.map((v) => `Bash(docker ${v}:*)`),
    ...scopes.flatMap((s) => [...COMPOSE_READS, ...COMPOSE_TENDS].map((v) => `Bash(docker compose ${s}${v}*)`)),
    ...CONTAINER_TENDS.map((v) => `Bash(docker ${v} ${HOUSE_CONTAINERS}*)`),
  ];
  const deny = [
    ...DESTROYS.map(([n, v]) => `Bash(docker ${n} ${v}:*)`),
    ...scopes.flatMap((s) => COMPOSE_STOPS.map((v) => `Bash(docker compose ${s}*${v}*)`)),
    ...CONTAINER_STOPS.flatMap((v) => [`Bash(docker ${v} ${HOUSE_CONTAINERS}*)`, `Bash(docker ${v} *${HOUSE_CONTAINERS}*)`, `Bash(docker container ${v} *${HOUSE_CONTAINERS}*)`]),
  ];
  return { allow, deny };
}

/** One Codex `prefix_rule`: an argv prefix whose tokens each name one word or a list of alternatives. */
export interface CodexRule { readonly pattern: ReadonlyArray<string | readonly string[]>; readonly decision: "allow" | "forbidden"; readonly why: string }
export interface CodexWhere { readonly home: string; readonly clone: string }

const STOP_WHY = "Never stop the house ahead of `lares rite kukulu`: the rite begins on an open vessel. Stop through `lares down` or the rite.";
/** The flag runs a stop, kill or rm carries before its container: none, or one flag form (Codex matches argv prefixes, so each form stands by name). */
const FLAG_RUNS: Record<string, string[][]> = {
  rm: [[], ["-f"], ["--force"], ["-v"], ["--volumes"], ["-fv"], ["-vf"], ["-f", "-v"], ["-v", "-f"], ["--force", "--volumes"]],
  stop: [[], ...["0", "1", "5", "10", "30", "60"].flatMap((n) => [["-t", n], ["--time", n]])],
  kill: [[], ...["KILL", "TERM", "9", "15"].flatMap((n) => [["-s", n], ["--signal", n]])],
};

/**
 * Codex's rules as data. A compose scope reaches every argv the shim and the tools build: `-p lares-surface`, `-f <file>` and
 * `--env-file <env> -f <file>` (the env a home's `~/.lares/lares-surface.env` or `/dev/null`, the file the main clone's compose
 * file or its bare name), each with or without `--profile pulama`.
 */
export function codexDockerRuleSet(where: CodexWhere, containers: readonly string[] = HOUSE_CONTAINER_NAMES): CodexRule[] {
  const files = [HOUSE_COMPOSE_FILE, `${where.clone}/${HOUSE_COMPOSE_FILE}`];
  const envs = [`${where.home}/.lares/lares-surface.env`, "/dev/null"];
  const scopes: Array<Array<string | readonly string[]>> = [
    ["-p", HOUSE_PROJECT], ["-f", files], ["-f", files, "--profile", "pulama"],
    ["--env-file", envs, "-f", files], ["--env-file", envs, "-f", files, "--profile", "pulama"],
  ];
  const compose = (scope: Array<string | readonly string[]>, verbs: readonly string[]) => ["docker", "compose", ...scope, verbs] as const;
  const stops = CONTAINER_STOPS.flatMap((v) => (FLAG_RUNS[v] ?? [[]]).map((flags) => ({
    pattern: ["docker", v, ...flags, containers] as CodexRule["pattern"], decision: "forbidden" as const, why: STOP_WHY,
  })));
  return [
    { pattern: ["docker", READS], decision: "allow", why: "Reads of the engine change nothing." },
    { pattern: ["docker", "image", "inspect"], decision: "allow", why: "Reads of the engine change nothing." },
    ...scopes.map((s) => ({ pattern: compose(s, [...COMPOSE_READS, ...COMPOSE_TENDS]), decision: "allow" as const, why: `The house project (${HOUSE_PROJECT}) tends its own services.` })),
    { pattern: ["docker", CONTAINER_TENDS, containers], decision: "allow", why: "A restart of a house container counts as house tending." },
    ...DESTROYS.map(([n, v]) => ({ pattern: ["docker", n, v] as CodexRule["pattern"], decision: "forbidden" as const, why: "This destroys house state; the operator runs it by hand." })),
    ...scopes.map((s) => ({ pattern: compose(s, COMPOSE_STOPS), decision: "forbidden" as const, why: STOP_WHY })),
    ...stops,
  ];
}

const tok = (t: string | readonly string[]): string => (typeof t === "string" ? JSON.stringify(t) : t.length === 1 ? JSON.stringify(t[0]) : `[${t.map((x) => JSON.stringify(x)).join(", ")}]`);

/** Codex's execpolicy file, one `prefix_rule` per rule. */
export function codexDockerRules(where: CodexWhere, containers: readonly string[] = HOUSE_CONTAINER_NAMES): string {
  const rules = codexDockerRuleSet(where, containers).map((r) =>
    `prefix_rule(\n    pattern = [${r.pattern.map(tok).join(", ")}],\n    decision = "${r.decision}",\n    justification = ${JSON.stringify(r.why)},\n)\n`);
  return [
    CODEX_MARKER,
    "# The house's docker law (packages/lares-cli/src/reality-tunnel/docker-law.ts), the same list Claude's permissions carry.",
    "# Codex compares argument prefixes and splits only simple chains: a spelling inside a compound shell script can slip past a rule.",
    "",
    ...rules,
  ].join("\n");
}
