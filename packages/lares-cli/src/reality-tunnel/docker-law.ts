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
  const scopes = [`-p ${HOUSE_PROJECT} `, `*${HOUSE_COMPOSE_FILE} `];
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

const list = (xs: readonly string[]): string => `[${xs.map((x) => JSON.stringify(x)).join(", ")}]`;
const alt = (xs: readonly string[]): string => (xs.length === 1 ? JSON.stringify(xs[0]) : list(xs));

/** Codex's execpolicy file: `prefix_rule` rows over argv prefixes (alternatives ride a list; a house container name stays a prefix of nothing, so each stands by name). */
export function codexDockerRules(containers: readonly string[] = HOUSE_CONTAINER_NAMES): string {
  const rule = (pattern: string, decision: "allow" | "forbidden", why: string): string =>
    `prefix_rule(\n    pattern = ${pattern},\n    decision = "${decision}",\n    justification = ${JSON.stringify(why)},\n)\n`;
  const scopes = [["-p", HOUSE_PROJECT], ["-f", HOUSE_COMPOSE_FILE]];
  const compose = (s: string[], verbs: readonly string[]): string => `["docker", "compose", ${s.map((t) => JSON.stringify(t)).join(", ")}, ${alt(verbs)}]`;
  const out: string[] = [
    CODEX_MARKER,
    "# The house's docker law (packages/lares-cli/src/reality-tunnel/docker-law.ts), the same list Claude's permissions carry.",
    "# Codex compares argument prefixes and splits only simple chains: a spelling inside a compound shell script can slip past a rule.",
    "",
    rule(`["docker", ${alt(READS)}]`, "allow", "Reads of the engine change nothing."),
    rule(`["docker", "image", "inspect"]`, "allow", "Reads of the engine change nothing."),
    ...scopes.map((s) => rule(compose(s, [...COMPOSE_READS, ...COMPOSE_TENDS]), "allow", `The house project (${HOUSE_PROJECT}) tends its own services.`)),
    rule(`["docker", ${alt(CONTAINER_TENDS)}, ${alt(containers)}]`, "allow", "A restart of a house container counts as house tending."),
    ...DESTROYS.map(([n, v]) => rule(`["docker", "${n}", "${v}"]`, "forbidden", "This destroys house state; the operator runs it by hand.")),
    ...scopes.map((s) => rule(compose(s, COMPOSE_STOPS), "forbidden", "Never stop the house ahead of `lares rite kukulu`: the rite begins on an open vessel. Stop through `lares down` or the rite.")),
    ...CONTAINER_STOPS.map((v) => rule(`["docker", "${v}", ${alt(containers)}]`, "forbidden", "Never stop the house ahead of `lares rite kukulu`: the rite begins on an open vessel. Stop through `lares down` or the rite.")),
  ];
  return out.join("\n");
}
