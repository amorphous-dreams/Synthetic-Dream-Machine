/**
 * reality-tunnel/docker-law — the house's docker law, written once and rendered for each body that tends the house.
 *
 * The house runs its containers as the compose project `lares-surface` from `docker-compose.surface.yml`, and the host shim
 * `tools/lares-container.sh` drives the engine. House state lives in the LARES_HOUSE host binds (hearth, sensoriums, projections,
 * library, config), which no docker prune reaches; the one named volume that holds custody is `lares-pulama-device`. The law
 * follows that shim and the operator's rulings:
 *
 *   reads    ps, logs, inspect, stats, and the house project's compose ps, logs, config
 *   tends    the house project's compose up, restart, build, and a restart of a house container
 *   cache    `docker builder prune` and `docker image prune` without -a/--all: the operator ruled cache-only prunes after each
 *            kukulu, and VHD space crashed the host twice, so dangling images and build cache go freely
 *   stateless  stop, kill and rm of forge, herm, terminator, resolver, records, issuer, zone-owner and offline stay open: they
 *            hold no shore and restand from the image
 *
 * Four kapu stand shut, each for its own reason:
 *   1  stop, kill, rm, and compose stop/kill/rm/down of the vessel (`lares`) or the pūlama keepers: a raw stop ahead of `lares
 *      rite kukulu` locks the rite (it must BEGIN on an open vessel), and SIGKILL skips the graceful shore flush; route a stop
 *      through `lares down` or `lares rite kukulu`. A bare compose `down` takes the vessel, so it stays shut too.
 *   2  `down -v`, `volume rm`, `volume prune`, `system prune --volumes`: the named volume `lares-pulama-device` holds the hoala
 *      lei device key (custody), and losing it re-founds the house.
 *   3  `image prune -a` and `system prune -a`: they take the prior revision image that the rite's rollback
 *      (`lares rite kukulu rollback=<rev>`) raises.
 *   4  a bare `system prune`: it reaches stopped house containers and overlaps the targeted prunes. Container and network
 *      prune stay shut beside it.
 *
 * `lares home tend` seats the Claude rendering in `permissions.allow` and `permissions.deny` and the Codex rendering as one
 * execpolicy rules file; both read this one list, so the bodies never drift apart. The one divergence: Codex shuts every compose
 * stop/kill/rm/down (see codexDockerRuleSet), since a prefix rule cannot carve the stateless exception and its approval policy never asks.
 */

export const HOUSE_PROJECT = "lares-surface";
export const HOUSE_COMPOSE_FILE = "docker-compose.surface.yml";
/** The container-name prefix compose gives every service of the house project. */
export const HOUSE_CONTAINERS = `${HOUSE_PROJECT}-`;
/** The services that hold the shore or the custody: the vessel and the two pūlama keepers. */
const VESSEL_SERVICES = ["lares", "pulama", "pulama-b"];
/** The services that hold no shore and restand from the image. */
const STATELESS_SERVICES = ["forge", "herm", "terminator", "resolver", "records", "issuer", "zone-owner", "offline"];
const containerOf = (svc: string): string => `${HOUSE_CONTAINERS}${svc}-1`;

/** The first line of the Codex rules file; a file without it belongs to another hand. */
export const CODEX_MARKER = "# written by lares home tend";

// The engine's reads stay broad on purpose: ps, logs, inspect and stats across every container harm nothing, and the house
// rules hospitality over permission anxiety (operator ruling), so no read scopes to the house project.
const READS = ["ps", "logs", "inspect", "stats"];
const COMPOSE_READS = ["ps", "logs", "config"];
const COMPOSE_TENDS = ["up", "restart", "build"];
const CONTAINER_TENDS = ["restart"];
/** `docker <noun> <verb>` pairs that stay shut whatever flags ride along (kapu 2, 4). */
const KAPU_PRUNES: Array<[string, string]> = [["system", "prune"], ["volume", "prune"], ["volume", "rm"], ["container", "prune"], ["network", "prune"]];
/** The cache prunes the operator ruled open (`image prune` shuts again under -a/--all, kapu 3). */
const CACHE_PRUNES: Array<[string, string]> = [["builder", "prune"], ["image", "prune"]];
const STOPS = ["stop", "kill", "rm"];
/** Compose verbs that take a service down; `down` reaches the whole project and stays shut (kapu 1, 2). */
const COMPOSE_STOPS = ["stop", "kill", "rm"];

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
    ...CACHE_PRUNES.map(([n, v]) => `Bash(docker ${n} ${v}:*)`),
    // A glob cannot carve an exception from a deny, so each stateless service stands named; deny wins where a vessel service rides along.
    ...scopes.flatMap((s) => COMPOSE_STOPS.flatMap((v) => STATELESS_SERVICES.map((svc) => `Bash(docker compose ${s}${v} *${svc}*)`))),
    ...STOPS.flatMap((v) => STATELESS_SERVICES.map((svc) => `Bash(docker ${v} *${containerOf(svc)}*)`)),
  ];
  const deny = [
    ...KAPU_PRUNES.map(([n, v]) => `Bash(docker ${n} ${v}:*)`),
    // -a and --all both hold "-a": an image prune that takes the prior revision image shuts.
    "Bash(docker image prune *-a*)",
    ...scopes.flatMap((s) => [
      `Bash(docker compose ${s}*down*)`,
      ...COMPOSE_STOPS.flatMap((v) => [`Bash(docker compose ${s}${v})`, ...VESSEL_SERVICES.map((svc) => `Bash(docker compose ${s}${v} *${svc}*)`)]),
    ]),
    ...STOPS.flatMap((v) => VESSEL_SERVICES.flatMap((svc) => [`Bash(docker ${v} *${containerOf(svc)}*)`, `Bash(docker container ${v} *${containerOf(svc)}*)`])),
  ];
  return { allow, deny };
}

/** One Codex `prefix_rule`: an argv prefix whose tokens each name one word or a list of alternatives. */
export interface CodexRule { readonly pattern: ReadonlyArray<string | readonly string[]>; readonly decision: "allow" | "forbidden"; readonly why: string }
export interface CodexWhere { readonly home: string; readonly clone: string }

const STOP_WHY = "Never stop the vessel or the pulama ahead of `lares rite kukulu`: the rite begins on an open vessel, and a kill skips the shore flush. Stop through `lares down` or the rite.";
const VOLUME_WHY = "The named volume lares-pulama-device holds the hoala lei device key (custody); losing it re-founds the house.";
const ROLLBACK_WHY = "A prune of every image takes the prior revision image that `lares rite kukulu rollback=<rev>` raises.";
/** The flag runs a stop, kill or rm carries before its container: none, or one flag form (Codex matches argv prefixes, so each form stands by name). */
const FLAG_RUNS: Record<string, string[][]> = {
  rm: [[], ["-f"], ["--force"], ["-v"], ["--volumes"], ["-fv"], ["-vf"], ["-f", "-v"], ["-v", "-f"], ["--force", "--volumes"]],
  stop: [[], ...["0", "1", "5", "10", "30", "60"].flatMap((n) => [["-t", n], ["--time", n]])],
  kill: [[], ...["KILL", "TERM", "9", "15"].flatMap((n) => [["-s", n], ["--signal", n]])],
};
/** Flag spellings that make an image prune take every image. */
const PRUNE_ALL = [["-a"], ["--all"], ["-af"], ["-fa"], ["-f", "-a"], ["-f", "--all"], ["--force", "-a"], ["--force", "--all"]];

/**
 * Codex's rules as data. A compose scope reaches every argv the shim and the tools build: `-p lares-surface`, `-f <file>` and
 * `--env-file <env> -f <file>` (the env a home's `~/.lares/lares-surface.env` or `/dev/null`, the file the main clone's compose
 * file or its bare name), each with or without `--profile pulama`. A prefix rule cannot carve an exception from a broader one, and
 * Codex bodies run with approval_policy never, so an unruled bare compose stop would simply run: Codex forbids every compose
 * stop, kill, rm and down outright (a Codex familiar tends a stateless service through `compose restart <svc>` or `up -d
 * --force-recreate <svc>`, both allowed), while Claude keeps the finer law (stateless services open, the vessel and pulama shut).
 */
export function codexDockerRuleSet(where: CodexWhere, containers: readonly string[] = VESSEL_SERVICES.map(containerOf)): CodexRule[] {
  const files = [HOUSE_COMPOSE_FILE, `${where.clone}/${HOUSE_COMPOSE_FILE}`];
  const envs = [`${where.home}/.lares/lares-surface.env`, "/dev/null"];
  const scopes: Array<Array<string | readonly string[]>> = [
    ["-p", HOUSE_PROJECT], ["-f", files], ["-f", files, "--profile", "pulama"],
    ["--env-file", envs, "-f", files], ["--env-file", envs, "-f", files, "--profile", "pulama"],
  ];
  const compose = (scope: Array<string | readonly string[]>, verbs: readonly string[]) => ["docker", "compose", ...scope, verbs] as const;
  const names = (svcs: readonly string[]): string[] => svcs.map(containerOf);
  const stopsOf = (containersOf: readonly string[], decision: "allow" | "forbidden", why: string): CodexRule[] => [
    ...STOPS.flatMap((v) => (FLAG_RUNS[v] ?? [[]]).map((flags) => ({ pattern: ["docker", v, ...flags, containersOf] as CodexRule["pattern"], decision, why }))),
  ];
  return [
    { pattern: ["docker", READS], decision: "allow", why: "Reads of the engine change nothing." },
    { pattern: ["docker", "image", "inspect"], decision: "allow", why: "Reads of the engine change nothing." },
    ...scopes.map((s) => ({ pattern: compose(s, [...COMPOSE_READS, ...COMPOSE_TENDS]), decision: "allow" as const, why: `The house project (${HOUSE_PROJECT}) tends its own services.` })),
    { pattern: ["docker", CONTAINER_TENDS, [...containers, ...names(STATELESS_SERVICES)]], decision: "allow", why: "A restart of a house container counts as house tending." },
    ...CACHE_PRUNES.map(([n, v]) => ({ pattern: ["docker", n, v] as CodexRule["pattern"], decision: "allow" as const, why: "Cache-only prunes after each kukulu keep the VHD from filling." })),
    ...PRUNE_ALL.map((f) => ({ pattern: ["docker", "image", "prune", ...f] as CodexRule["pattern"], decision: "forbidden" as const, why: ROLLBACK_WHY })),
    ...KAPU_PRUNES.map(([n, v]) => ({ pattern: ["docker", n, v] as CodexRule["pattern"], decision: "forbidden" as const, why: n === "volume" || n === "system" ? VOLUME_WHY : "This reaches stopped house containers; the operator runs it by hand." })),
    ...scopes.map((s) => ({ pattern: compose(s, COMPOSE_STOPS), decision: "forbidden" as const, why: `${STOP_WHY} A Codex familiar tends a stateless service through compose restart or up -d --force-recreate.` })),
    ...scopes.map((s) => ({ pattern: compose(s, ["down"]), decision: "forbidden" as const, why: `${STOP_WHY} ${VOLUME_WHY}` })),
    ...stopsOf(containers, "forbidden", STOP_WHY),
    ...stopsOf(names(STATELESS_SERVICES), "allow", "A stateless service holds no shore and restands from the image."),
  ];
}

const tok = (t: string | readonly string[]): string => (typeof t === "string" ? JSON.stringify(t) : t.length === 1 ? JSON.stringify(t[0]) : `[${t.map((x) => JSON.stringify(x)).join(", ")}]`);

/** Codex's execpolicy file, one `prefix_rule` per rule. */
export function codexDockerRules(where: CodexWhere, containers: readonly string[] = VESSEL_SERVICES.map(containerOf)): string {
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
