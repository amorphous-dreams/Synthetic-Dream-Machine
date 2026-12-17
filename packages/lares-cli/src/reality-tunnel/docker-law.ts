/**
 * reality-tunnel/docker-law — the house's docker law: one list of argv prefixes, rendered the same way for every body.
 *
 * The house runs its containers as the compose project `lares-surface` from `docker-compose.surface.yml`, and the host shim
 * `tools/lares-container.sh` drives the engine. House state lives in the LARES_HOUSE host binds (hearth, sensoriums, projections,
 * library, config), which no docker prune reaches; the one named volume that holds custody is `lares-pulama-device`.
 *
 * ONE LAW, ONE GRAMMAR. Spirit streams hold parity: a Codex body may wear the same familiar pet-name as a Claude body, so no body
 * carries a fence the other lacks. Each rule names an argv prefix and a decision; Claude renders it as `Bash(<prefix>:*)` and
 * Codex as a `prefix_rule`, each from this list alone. Both bodies match a prefix word by word and read the strictest decision
 * (a forbid beats an allow). A gap a prefix leaves (a flag spelling no entry names, a stop spelled inside a compound shell script,
 * a bare compose stop's carve-out) stands identically unruled in both bodies.
 *
 *   ALLOW  docker ps, logs, inspect, stats (reads stay broad: they harm nothing, and the house rules hospitality over permission
 *          anxiety); compose ps, logs, config, up, restart, build in the forms the shim emits (`-p lares-surface`, `-f <file>`,
 *          `--env-file <env> -f <file>`, each with or without `--profile pulama`); `docker builder prune` and `docker image prune`
 *          (the operator ruled cache-only prunes after each kukulu, and VHD space crashed the host twice); `docker restart` of a house
 *          container; `docker stop` and `rm` of a stateless container (forge, herm, terminator, resolver, records, issuer,
 *          zone-owner, offline), which holds no shore and restands from the image.
 *          The vessel's custody containers (`lares-surface-lares-1` and the pulama keepers) take `docker stop|kill|rm`, and
 *          the house project takes compose stop, kill, rm and down: the operator ruled 2026-12-17 that the familiar holds full
 *          house affordances over a stalled vessel. A raw stop still locks a rite that follows it (the rite begins on an open
 *          vessel, lar:///ha.ka.ba/memory/claude/feedback/never-stop-before-kukulu), so a hand that stops the vessel raises it
 *          back through `lares rite hoala` before `lares rite kukulu`.
 *   FORBID two kapu:
 *     the device key  `docker volume rm`, `docker volume prune`, `docker system prune`: the named volume `lares-pulama-device`
 *          holds the hoala lei device key, and losing it re-founds the house. A compose down that names `-v` or `--volumes`
 *          takes it the same way. A bare `system prune` also reaches stopped house containers and overlaps the targeted prunes.
 *     the rollback image  `docker image prune -a` and `--all`: they take the prior revision image that
 *          `lares rite kukulu rollback=<rev>` raises.
 *
 * `lares home tend` seats the Claude rendering in `permissions.allow` and `permissions.deny` and the Codex rendering as one
 * execpolicy rules file.
 */

export const HOUSE_PROJECT = "lares-surface";
export const HOUSE_COMPOSE_FILE = "docker-compose.surface.yml";
/** The first line of the Codex rules file; a file without it belongs to another hand. */
export const CODEX_MARKER = "# written by lares home tend";

export interface Where { readonly home: string; readonly clone: string }
/** One argv word, or a list of words any one of which fits. */
export type Tok = string | readonly string[];
export interface Rule { readonly decision: "allow" | "forbidden"; readonly argv: readonly Tok[]; readonly why: string }

const containerOf = (svc: string): string => `${HOUSE_PROJECT}-${svc}-1`;
/** The services that hold the shore or the custody: the vessel and the two pūlama keepers. */
const VESSEL = ["lares", "pulama", "pulama-b"].map(containerOf);
/** The services that hold no shore and restand from the image. */
const STATELESS = ["forge-node", "herm", "terminator", "resolver", "records", "issuer", "zone-owner", "offline"].map(containerOf);

/** Flag runs a stop, kill or rm may carry before its container: none, or one named form. Any other spelling stands unruled in both bodies. */
const FLAGS: Record<string, string[][]> = {
  rm: [[], ["-f"], ["--force"], ["-v"], ["-fv"], ["-f", "-v"]],
  stop: [[], ["-t", "0"], ["-t", "10"], ["-t", "30"]],
  kill: [[], ["-s", "KILL"], ["-s", "9"]],
};
const PRUNE_ALL = [["-a"], ["--all"], ["-af"], ["-fa"], ["-f", "-a"], ["-f", "--all"], ["--force", "-a"], ["--force", "--all"]];

const VESSEL_HAND = "The operator ruled 2026-12-17: the familiar holds full house affordances over a stalled vessel. A stop locks the custody cycle, so the vessel restands through `lares rite hoala` before `lares rite kukulu`.";
const KAPU_KEY = "The named volume lares-pulama-device holds the hoala lei device key; losing it re-founds the house.";
const KAPU_ROLLBACK = "A prune of every image takes the prior revision image that `lares rite kukulu rollback=<rev>` raises.";

/** The law as argv prefixes. */
export function dockerLaw(where: Where): Rule[] {
  const files = [HOUSE_COMPOSE_FILE, `${where.clone}/${HOUSE_COMPOSE_FILE}`];
  const envs = [`${where.home}/.lares/lares-surface.env`, "/dev/null"];
  const scopes: Tok[][] = [
    ["-p", HOUSE_PROJECT], ["-f", files], ["-f", files, "--profile", "pulama"],
    ["--env-file", envs, "-f", files], ["--env-file", envs, "-f", files, "--profile", "pulama"],
  ];
  const compose = (verbs: readonly string[]): Tok[][] => scopes.map((s) => ["docker", "compose", ...s, verbs]);
  const withFlags = (verb: string, names: readonly string[]): Tok[][] => (FLAGS[verb] ?? [[]]).map((f) => ["docker", verb, ...f, names]);
  const rules: Rule[] = [];
  const add = (decision: Rule["decision"], argvs: Tok[][], why: string): void => { for (const argv of argvs) rules.push({ decision, argv, why }); };
  const reads = "Reads of the engine change nothing.";
  add("allow", [["docker", ["ps", "logs", "inspect", "stats"]], ["docker", "image", "inspect"]], reads);
  add("allow", compose(["ps", "logs", "config", "up", "restart", "build"]), `The house project (${HOUSE_PROJECT}) tends its own services.`);
  add("allow", [["docker", "restart", [...VESSEL, ...STATELESS]]], "A restart of a house container counts as house tending.");
  add("allow", [["docker", "builder", "prune"], ["docker", "image", "prune"]], "Cache-only prunes after each kukulu keep the VHD from filling.");
  add("allow", [...withFlags("stop", STATELESS), ...withFlags("rm", STATELESS)], "A stateless service holds no shore and restands from the image.");
  add("forbidden", [["docker", "volume", ["rm", "prune"]], ["docker", "system", "prune"]], KAPU_KEY);
  add("allow", [...compose(["stop", "kill", "rm", "down"])], VESSEL_HAND);
  add("allow", [...withFlags("stop", VESSEL), ...withFlags("kill", VESSEL), ...withFlags("rm", VESSEL)], VESSEL_HAND);
  add("forbidden", [...compose(["down"]).flatMap((argv) => [[...argv, "-v"], [...argv, "--volumes"]])], KAPU_KEY);
  add("forbidden", PRUNE_ALL.map((f) => ["docker", "image", "prune", ...f]), KAPU_ROLLBACK);
  return rules;
}

/** Every concrete argv a prefix names: each list of alternatives multiplies out. */
export function expand(argv: readonly Tok[]): string[][] {
  return argv.reduce<string[][]>((acc, t) => acc.flatMap((p) => (typeof t === "string" ? [[...p, t]] : t.map((x) => [...p, x]))), [[]]);
}

export interface Rendered { readonly allow: string[]; readonly deny: string[] }

/** Claude Code's Bash rule syntax: one `Bash(<prefix>:*)` per concrete prefix. */
export function claudeDockerRules(where: Where): Rendered {
  const out: Rendered = { allow: [], deny: [] };
  for (const r of dockerLaw(where)) {
    for (const p of expand(r.argv)) (r.decision === "allow" ? out.allow : out.deny).push(`Bash(${p.join(" ")}:*)`);
  }
  return out;
}

const tok = (t: Tok): string => (typeof t === "string" ? JSON.stringify(t) : t.length === 1 ? JSON.stringify(t[0]) : `[${t.map((x) => JSON.stringify(x)).join(", ")}]`);

/** Codex's execpolicy file, one `prefix_rule` per rule (alternatives ride a list). */
export function codexDockerRules(where: Where): string {
  const rules = dockerLaw(where).map((r) =>
    `prefix_rule(\n    pattern = [${r.argv.map(tok).join(", ")}],\n    decision = "${r.decision}",\n    justification = ${JSON.stringify(r.why)},\n)\n`);
  return [
    CODEX_MARKER,
    "# The house's docker law (packages/lares-cli/src/reality-tunnel/docker-law.ts): the same argv prefixes Claude's permissions carry.",
    "",
    ...rules,
  ].join("\n");
}
