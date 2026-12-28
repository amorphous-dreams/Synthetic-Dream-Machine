import { waitForHouse } from "@lararium/mesh/house-wait";
import { restOnDoor } from "./door-wait.js";
/**
 * host-bridge — the host `lares` hands a vessel verb to the container house when no house root stands here.
 *
 * THE HOUSE ANSWERS FROM ONE PLACE. A host shell that names `LAR_ROOT` runs every verb in this process, against that
 * root, exactly as before. A host shell that names none, while the operator's container house stands
 * (`~/.lares/lares-surface.env`, the file `tools/lares-container.sh` and the MCP seat's resolver both read), FORWARDS
 * every vessel verb to the checkout's shim with the same argv: the shim execs the CLI inside the standing vessel, or
 * refuses on Iris's void band when none stands (its content rests on disk; iris#/outbox). A RECORD CALL never forwards (house-door.ts): it runs here and rides the vessel's
 * own socket through a relay `docker exec` starts, or refuses by name with its cure; the daemon's UDS stays in the vessel's
 * own /tmp, and only bytes cross.
 *
 * HOST VERBS STAY HOME. `home` and `repo` edit this machine's homes and checkout; `help` (and every `lares help <door>`)
 * renders from the table; `mempalace` tends the guest comparator in this home;
 * `meme normalize|check` and `meme project <file> to=md` run over a file with no daemon; `surface` keeps the face pools,
 * which rest on this disk, and asks the vessel only for the face no label settles. They never forward.
 *
 * NEVER INSIDE THE VESSEL. The image sets `LAR_ROOT=/lar` and `LARES_VESSEL_IMAGE=1`; either keeps the route local, so
 * a vessel whose environment lost its root refuses by name instead of looping (and the vessel holds neither the env
 * file, under its own HOME, nor the shim's docker). `/.dockerenv` reads nothing here: a CI job or a devcontainer that
 * drives docker stands in a container too, and it is a host.
 *
 * THE BRIDGE ADDS TWO CODES AND NO OTHER: {@link HOUSE_ABSENT_EXIT} (no root, no container house) and
 * {@link SHIM_ABSENT_EXIT} (the container house stands, its shim does not). Everything else returns the shim's own
 * code, and stdout passes through untouched, so `lares … json=true | jq` reads the vessel's bytes. A credential verb with
 * no terminal refuses by name before docker runs ({@link CREDENTIAL_TTY_EXIT}, the usage code the CLI's own refusal
 * reads): the forwarder never runs it detached from a TTY.
 *
 * WINDOWS. Windows runs `lares` inside WSL first. A native PowerShell front-end, when one comes, calls
 * `wsl.exe lares …` with an argv array (no .cmd shim), and the house root stays on WSL ext4.
 */

import { answerHouseDown } from "./house-down-get.js";
import { locateShim, SHIM_ABSENT_EXIT } from "./shim-locate.js";
export { locateShim, SHIM_ABSENT_EXIT };
import { spawn } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join, posix, resolve } from "node:path";
import { parseArgs, ArgsError, isAddressWord, isCallWord, type ParsedArgs } from "./parse-args.js";
import { envValue, VESSEL_IMAGE_ENV, surfaceEnvPath } from "./surface-env.js";
import { ownPeerKind } from "@lararium/node/door";
import { openDoor, seatHouseDoor } from "./house-door.js";
type PeerKind = ReturnType<typeof ownPeerKind>;

export { envValue, VESSEL_IMAGE_ENV, surfaceEnvPath };

/** No house root here, and no container house stands to answer (sysexits EX_CONFIG). */
export const HOUSE_ABSENT_EXIT = 78;
/** The container house stands and the checkout's shim does not (sysexits EX_UNAVAILABLE). */
/** A credential verb with no terminal on both ends: the usage code the CLI's CredentialTtyRefusal reads. */
export const CREDENTIAL_TTY_EXIT = 2;

/** By name: the node and the mempalace packages each raise their own HouseRootUnnamed class. */
export function houseRootUnnamed(err: unknown): boolean {
  return err instanceof Error && err.name === "HouseRootUnnamed";
}

/**
 * What an uncaught failure prints at either entry. An unnamed house root names its cure in two lines, never a stack trace;
 * `LARES_DEBUG=1` prints the whole error, stack and all, for every failure.
 */
export function crashReading(err: unknown, env: Record<string, string | undefined> = process.env): unknown {
  if (env["LARES_DEBUG"] === "1" || !houseRootUnnamed(err)) return err;
  return "lares: no house root: LAR_ROOT names none here\n" +
    "lares: set LAR_ROOT to a house root, or stand the container house (~/.lares/lares-surface.env) and run tools/lares-container.sh up";
}

/** A record call no door answers (no container running, or its socket silent): the CLI's daemon-unreachable code. */
export const DOOR_REFUSED_EXIT = 3;

/** A host path in a forwarded argv that rests under no mount the container house binds. */
export const PATH_OUTSIDE_EXIT = 64;

/** The names the shim hands into the vessel by `-e NAME`: display and debug alone, never a credential. */
export const FORWARDED_ENV: readonly string[] = ["NO_COLOR", "TERM", "COLORTERM", "LARES_DEBUG"];


/**
 * THE SHIM'S OWN VERBS, each with the entry `lares help <verb>` reads: no CLI command answers them, and the shim does
 * (`tools/lares-container.sh`, whose header keeps the long account). A help ask stays on this machine (`help` stands a host
 * command), so the dispatcher reads these entries where its own table holds none.
 */
const SHIM_VERB_HELP: Readonly<Record<string, { readonly usage: string; readonly about: readonly string[] }>> = {
  up:    { usage: "lares up [capture=<dir>]... [workspace=<name>=<dir>]...", about: ["Stand the vessel's container (detached) and wait until it answers healthy. Under a pūlama it stands the keeper first and takes an authorized waking answer where one stands. If it stays dark, run `lares pulama light admit=true` in your terminal or glass and enter your password there; up asks no route. The vessel then dials its pūlama for custody and wears the face last worn (`lares wear N` wears another lit face).", "A vessel stands holding no key: every start returns it to the floor until its pūlama serves it again."] },
  down:  { usage: "lares down [compose-down args]", about: ["Stop the vessel and remove its container; the house stays in LARES_HOUSE.", "It asks the standing vessel first what a stop would drop (`vessel census`) and refuses on any item, naming the act that lands it; a save at rest under the vessel's key reads kept and stops with the house.", "To close the whole house (porch keeper, vessel, forge, key keeper), run `lares rite down`."] },
  reset: { usage: "lares reset", about: ["Clear a stopped vessel's hearth (LARES_HOUSE/hearth alone) after confirmation at a terminal.", "Sensoriums, faces, realms, library and config stay."] },
  logs:  { usage: "lares logs [compose-logs args]", about: ["Read the vessel's log (`-f` follows it)."] },
  build: { usage: "lares build [at=<rev>] [compose-build args]", about: ["Rebuild the vessel image from one commit (HEAD unless `at=` names another) and stamp that revision as its label.", "An uncommitted or untracked file never rides it: a dirty tree warns, names what it left out and builds from HEAD. A build without a git checkout refuses because the revision label must name a real commit."] },
  pulama: { usage: "lares pulama status | light [<N>…] [admit=true] | lock [<N>…] | admit | unadmit <digest> | rekey vessel|<N> | name-successor [<rev>] | down | …", about: ["The pūlama's hand verbs, on this terminal (the shim reads no route; the pūlama does). Faces hold one reach state, LIT: `light [<N>…]` lights the faces named (none named: every face the route fits) from your route, and `admit=true` admits the image the keeper hears under that same route; `lock [<N>…]` darkens the faces named live, a bare `lock` every face at every keeper standing; a seat wearing a dark face refuses `face-dark`.", "`admit` trusts the image the keeper hears, naming no face; `unadmit <digest>` ends one image's admission under your route. `status` reads each face sealed · lit · worn beside one image line.", "`rekey vessel|<N>` moves one slot (the vessel's tree, or face N's) to a new passphrase: the pūlama reads the current route and the new one twice on this terminal, and every other slot keeps its own.", "`name-successor [<rev>]` names the keeper's successor (PANI, the one who fills a place): it prints the successor closure D′ and the source tree, offers the clean-tree re-check (tools/pulama-closure.mjs on a fresh archive), then the pūlama proves your route; the next `lares rite kukulu` then hands the living fire to it unattended.", "A standing kukulu lei with returns left on the line licenses that successor itself: a no-terminal `lares rite kukulu` rests it with no route, over a revision reachable from origin, built into an image whose closure label matches (the bench verdict and CI annotate the commit and block nothing; the live raise judges), and the rite's own return spends on it; every face the vessel holds of one device.", "`status` closes on the kūkulu reading, one line read off the checkout's closure against the running pūlama's, the pūlama's own status and the kukulu lei on the checkout's branch: `runs alone`, `keeper vests under …`, or `needs your hand: <why>`, through the gates a no-terminal `lares rite kukulu` walks."] },
  rebuild: { usage: "lares rebuild [at=<rev> | prior=true] [image=true]", about: ["The restand `lares rite kukulu` walks (run that one verb): the image of the revision (the tag, a kept image, or a build), then down (keep, census), the pūlama re-stood and lit on this terminal where its code moved or it stands unlit, up, its admit where owed, and the last face worn.", "It reads where the house stands each run, so a stopped run picks up from there; with no terminal, a light or admit owed stops it before anything moves. `image=true` stops after the image and prints the reading."] },
};
/**
 * Every verb the shim answers itself. `found` rides beside the help entries: the CLI table holds it at the root (its help reads its
 * carrier, lar:///engine.vessel.founds), and on a host the shim runs that same word inside the keeper on the terminal.
 */
export const SHIM_VERBS: ReadonlySet<string> = new Set([...Object.keys(SHIM_VERB_HELP), "found"]);

/** The help lines of one shim verb, or null for a name the shim does not own. */
export function shimHelpLines(verb: string): string[] | null {
  const entry = SHIM_VERB_HELP[verb];
  if (entry === undefined) return null;
  return [
    `usage: ${entry.usage}`, "", ...entry.about.map((l) => `  ${l}`), "",
    `  The host shim answers this verb (tools/lares-container.sh ${verb}); it runs on this machine, outside the vessel.`,
    "  The shim's own header keeps the full account of every verb it answers.",
  ];
}

/** Commands that run on this machine whole. `floor` holds the host's body of the work floor (C: free, the load, `/proc`, the
 *  spawn), and reaches the house through its own forwarded `put`/`get`/`watch` calls. */
const HOST_COMMANDS: ReadonlySet<string> = new Set(["home", "repo", "help", "ddate", "mempalace", "mcp", "surface", "floor"]);

/** Commands with some sub-verbs local and the rest in the vessel. */
const MIXED_COMMANDS: ReadonlySet<string> = new Set(["meme", "rite"]);

export type CommandScope = "host" | "vessel" | "mixed";

/** Where a command answers, as `lares help` marks it. */
export function commandScope(name: string): CommandScope {
  if (HOST_COMMANDS.has(name)) return "host";
  if (MIXED_COMMANDS.has(name)) return "mixed";
  return "vessel";
}

export interface FsProbe { exists(path: string): boolean }

export interface RouteInput {
  readonly argv: readonly string[];
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly fsProbe: FsProbe;
  /** A terminal on stdin AND stdout: the shim attaches (`-t`) on the same reading. */
  readonly tty: boolean;
  /** The checkout's `tools/lares-container.sh`, or null when no checkout holds this CLI. */
  readonly shim: string | null;
  /** The CLI's command names: an unknown name stays local, where the dispatcher names it. */
  readonly commands: readonly string[];
}

export interface RouteError { readonly code: number; readonly lines: readonly string[] }
export type Route = "local" | "forward" | { readonly error: RouteError };


/** `meme`'s local seats: the file laws, and `project` over a file to md. */
function memeLocal(args: ParsedArgs): boolean {
  const sub = args.positional[0];
  if (sub === "normalize" || sub === "check") return true;
  if (sub !== "project") return false;
  const source = args.positional[1] ?? "";
  return !source.startsWith("lar:") && args.options["to"]?.trim() === "md";
}

/** A verb that reads a credential: it needs a terminal end to end. */
function readsCredential(args: ParsedArgs): boolean {
  const sub = args.positional[0];
  if (args.command === "found") return true;
  // A recard reads the face's own route at the terminal (`vault recard face=N`; under a pūlama it asks none, the route proving at the pūlama's hand door).
  if (args.command === "vault") return sub === "bind" || sub === "unbind" || sub === "recard";
  if (args.command === "vessel") return sub === "rotate";
  // A face founds under its own ward route, read at the terminal (`persona new N`, the face's custody born under it).
  if (args.command === "persona") return sub === "new";
  return false;
}

/**
 * Local, forward, or a named refusal — from argv, env and a file probe alone.
 */
export function decideRoute(input: RouteInput): Route {
  const { argv, env, fsProbe } = input;
  // A ROOT A PERSON NAMED runs here; the store's own claim refuses a second engine on a house that already holds one.
  if ((env["LAR_ROOT"] ?? "").trim() !== "") return "local";
  if ((env[VESSEL_IMAGE_ENV] ?? "").trim() !== "") return "local";
  const head = argv[0];
  // A CALL BY ADDRESS OR BY SIGIL answers in the vessel (comms-ux-enacts landing 8): `lares lar:///…` and `lares -` forward.
  const called = head === "-" || isAddressWord(head);
  if (head === undefined || (head.startsWith("-") && !called)) return "local";
  // A SHIM VERB CARRIES THE SHIM'S OWN ARGV (`rebuild at=<rev>`, `up workspace=<name>=<dir>`, compose's args): the CLI's
  // token rule never reads it, so compose's dashes forward whole instead of refusing here.
  let args: ParsedArgs;
  if (SHIM_VERBS.has(head)) args = { command: head, positional: argv.slice(1), options: {}, flags: {} };
  else {
    try { args = parseArgs(argv); }
    catch (err) { if (err instanceof ArgsError) return "local"; throw err; }
  }
  const name = args.command as string;
  if (!SHIM_VERBS.has(name) && !called) {
    if (!input.commands.includes(name)) return "local";
    if (HOST_COMMANDS.has(name)) return "local";
    if (name === "meme" && memeLocal(args)) return "local";
    // kūkulu calls the shim, so it runs where the shim stands; its entries forward into the vessel. `rite mempalace` reads and writes this machine's own home; keep's host half runs git in
    // the owner trees and the operator's backup clone the same way, and reaches its vessel half (`rite keep-cut`) as an entry.
    if (name === "rite" && (args.positional[0] === "kukulu" || args.positional[0] === "kūkulu" || args.positional[0] === "keep" || args.positional[0] === "tend" || args.positional[0] === "mempalace")) return "local";
  }

  const envFile = surfaceEnvPath(env);
  const shimShown = input.shim ?? "tools/lares-container.sh";
  if (envFile === null || !fsProbe.exists(envFile)) {
    return { error: { code: HOUSE_ABSENT_EXIT, lines: [
      `lares: no house root: LAR_ROOT names none, and no container house stands (${envFile ?? "~/.lares/lares-surface.env"} stands absent)`,
      `lares: set LAR_ROOT to a host house root, or stand the container house: write ${envFile ?? "~/.lares/lares-surface.env"}, then run ${shimShown} up`,
    ] } };
  }
  if (input.shim === null || !fsProbe.exists(input.shim)) {
    return { error: { code: SHIM_ABSENT_EXIT, lines: [
      `lares: the container house stands (${envFile}), and its shim stands absent at ${shimShown}`,
      "lares: run lares from a checkout that holds tools/lares-container.sh, or set LAR_ROOT to a host house root",
    ] } };
  }
  if (readsCredential(args) && !input.tty) {
    const verb = [name, ...(name === "found" ? [] : [args.positional[0] ?? ""])].join(" ").trim();
    return { error: { code: CREDENTIAL_TTY_EXIT, lines: [
      `lares ${verb}: reads its credential from a terminal, and none stands on stdin and stdout; nothing ran`,
      `lares: run \`lares ${verb}\` in an interactive terminal (no flag, environment variable or pipe carries a credential)`,
    ] } };
  }
  return "forward";
}

// ── host paths in a forwarded argv ──────────────────────────────────────────────────────────────

/**
 * WHICH ARGUMENTS NAME PATHS, declared per command beside its scope. Only a declared argument translates: a bag
 * slug, a `lar:` address or a petname that happens to hold a slash never moves. Read off each verb's parser.
 */
const PATH_OPTIONS: Readonly<Record<string, readonly string[]>> = {
  ingest:  ["source"],
  meme:    ["file", "out", "root"],
  bag:     ["dir", "root"],                         // bag repo add root=<path>; dir=<bags dir>
  vault:   ["out"],
  library: ["out"],
  fleet:   ["out"],
  nexus:   ["out", "carry", "from", "source"],      // from=<partial|anchor file>; publish source=<dir>
  edge:    ["from"],                                // cosign from=<file>
  circle:  ["card"],
  handle:  ["card"],
  found:   ["genesis", "root", "restore", "storage"],
  vessel:  ["genesis", "root", "storage"],
  sense:   ["sensorium-root", "trial-root", "model-home"],
  flow:    ["sensorium-root"],
};
/**
 * THE CALL PARAMS THAT NAME PATHS, per call head: `lares lar:///carriage.bundle.repacks source=<bundle> out=<file>` and
 * `lares lar:///carriage.bag.loads source-uri=<dir>` hand the terminal's door host files, so each such `name=value` token
 * translates as a path option does. A bag, a title or an address never moves.
 */
const PATH_PARAMS: Readonly<Record<string, readonly string[]>> = {
  "lar:///carriage.bundle.repacks": ["source", "out"],
  "lar:///carriage.bag.loads": ["source-uri"],
};

/** A call head with its realm and wiki set aside (`forge:lar://notes/x.y.z` reads `lar:///x.y.z`): the act itself, whichever wiki it runs in. */
const hostlessHead = (head: string): string => (isAddressWord(head) ? head.replace(/^(?:[a-z0-9-]+:)?lar:\/\/[^/]*\//, "lar:///") : head);

/** A URL's scheme (`https:`, `lar:`): a value that carries one names no host path. */
const URL_SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//;

/** Options that take a path OR inline text: a value translates only when a host file stands there. */
const PATH_OR_TEXT_OPTIONS: Readonly<Record<string, readonly string[]>> = { cabal: ["bundle"] };

/** The positional indexes (past the command) that name paths, and those that take an `@file` carriage. */
function pathPositions(args: ParsedArgs): { paths: number[]; atFiles: number[] } {
  const [p0, p1, p2] = args.positional;
  switch (args.command) {
    case "vault":     return { paths: p0 === "restore" ? [1] : [], atFiles: [] };
    case "library":   return { paths: p0 === "acquire" ? [1] : [], atFiles: [] };
    case "sensorium": return { paths: p0 === "run" || p0 === "open" ? [1] : [], atFiles: [] };
    case "fleet":     return { paths: p0 === "join" && (p1 === "request" || p1 === "answer" || p1 === "land") ? [2] : [], atFiles: [] };
    case "meme":      return { paths: p0 === "project" && !(p1 ?? "").startsWith("lar:") ? [1] : [], atFiles: [] };
    case "handle":    return { paths: [], atFiles: p0 === "verify-attestation" ? [1] : [] };
    case "circle":    return { paths: [], atFiles: p0 === "card" ? [1] : [] };
    case "nexus":
      if (p0 === "admit-take" || p0 === "carry-take") return { paths: [1], atFiles: [] };
      if (p0 === "seal" && p1 === "cofound" && (p2 === "join" || p2 === "seal")) return { paths: [3], atFiles: [] };
      if (p0 === "seal" && p1 === "roll" && (p2 === "join" || p2 === "sign" || p2 === "file")) return { paths: [3], atFiles: [] };
      return { paths: [], atFiles: [] };
    default: return { paths: [], atFiles: [] };
  }
}

/** One host directory the container house binds, and where the vessel reads it. */
export interface Mount { readonly host: string; readonly container: string }

const HOUSE_CLASSES = ["hearth", "sensoriums", "faces", "realms", "config"] as const;
/**
 * Spellings already inside the vessel: they pass unchanged. Only the two roots the house binds (`/lar/**`, `/workspace/**`);
 * the image's own tree (`/app`) holds nothing an operator's argument should name, so a host path there reads as a host path.
 */
const CONTAINER_ROOTS = ["/lar", "/workspace"] as const;


/** The mounts the surface compose file binds: `$LARES_HOUSE/<class>` at `/lar/<class>`, `$LARES_WORKSPACE` at `/workspace`. */
export function mountsOf(env: Readonly<Record<string, string | undefined>>, envFileText: string | null, real: (p: string) => string): Mount[] {
  const mounts: Mount[] = [];
  const house = envValue("LARES_HOUSE", env, envFileText);
  if (house.startsWith("/")) for (const c of HOUSE_CLASSES) mounts.push({ host: real(join(house, c)), container: `/lar/${c}` });
  const workspace = envValue("LARES_WORKSPACE", env, envFileText);
  if (workspace.startsWith("/")) mounts.push({ host: real(workspace), container: "/workspace" });
  return mounts;
}

const under = (path: string, root: string): boolean => path === root || path.startsWith(root.endsWith("/") ? root : `${root}/`);

/** The realpath of the longest prefix that exists, with the rest appended (an output path need not exist yet). */
function realpathPrefix(abs: string, realpath: (p: string) => string): string {
  const rest: string[] = [];
  let at = abs;
  for (;;) {
    try { return join(realpath(at), ...rest.reverse()); }
    catch {
      const up = dirname(at);
      if (up === at) return abs;
      rest.push(basename(at));
      at = up;
    }
  }
}

export interface TranslateInput {
  readonly argv: readonly string[];
  readonly cwd: string;
  readonly home: string;
  readonly mounts: readonly Mount[];
  readonly fs: { exists(path: string): boolean; realpath(path: string): string };
}

/**
 * Rewrite each declared path argument from its host spelling to the vessel's, or refuse naming the one that rests
 * under no mount. A value already spelled inside the vessel (`/lar/…`, `/workspace/…`, `/app/…`), an empty value and
 * `-` (stdin) pass unchanged. `~` expands to HOME, a relative path reads from the cwd, and the longest existing prefix
 * resolves through its symlinks before the mount match.
 */
export function translatePaths(input: TranslateInput): { argv: string[] } | { error: RouteError } {
  const { argv, mounts, fs } = input;
  let args: ParsedArgs;
  try { args = parseArgs(argv); } catch { return { argv: [...argv] }; }
  const name = args.command ?? "";
  const pathOpts = new Set(PATH_OPTIONS[name] ?? []);
  const textOpts = new Set(PATH_OR_TEXT_OPTIONS[name] ?? []);
  const { paths, atFiles } = pathPositions(args);
  const byDepth = [...mounts].sort((a, b) => b.host.length - a.host.length);
  let refusal: RouteError | null = null;

  const toVessel = (value: string): string => {
    if (value === "" || value === "-" || refusal !== null) return value;
    // A SPELLING INSIDE THE VESSEL passes only once normalized: `/lar/../app/x` names /app/x, outside both roots.
    if (value.startsWith("/") && CONTAINER_ROOTS.some((r) => under(posix.normalize(value), r))) return posix.normalize(value);
    const expanded = value === "~" ? input.home : value.startsWith("~/") ? join(input.home, value.slice(2)) : value;
    const real = realpathPrefix(resolve(input.cwd, expanded), fs.realpath);
    const mount = byDepth.find((m) => under(real, m.host));
    if (mount) return real === mount.host ? mount.container : `${mount.container}${real.slice(mount.host.length)}`;
    const config = mounts.find((m) => m.container === "/lar/config");
    const roots = mounts.length === 0
      ? "no mount stands named (LARES_HOUSE and LARES_WORKSPACE read unset)"
      : `${dirname(config?.host ?? mounts[0]!.host)}/{${HOUSE_CLASSES.join(",")}} -> /lar/<class>, ${mounts.find((m) => m.container === "/workspace")?.host ?? "(no workspace)"} -> /workspace`;
    refusal = { code: PATH_OUTSIDE_EXIT, lines: [
      `lares: ${value} rests outside every mount the container house binds, so the vessel cannot reach it; nothing ran`,
      `lares: mounts: ${roots}`,
      `lares: put it under ${config?.host ?? "$LARES_HOUSE/config"} (the vessel reads /lar/config/<name>), or pass a path spelled inside the vessel`,
    ] };
    return value;
  };
  const optionValue = (key: string, value: string): string => {
    if (pathOpts.has(key)) return toVessel(value);
    if (textOpts.has(key)) {
      const expanded = value.startsWith("~/") ? join(input.home, value.slice(2)) : value;
      return fs.exists(resolve(input.cwd, expanded)) ? toVessel(value) : value;
    }
    return value;
  };

  // Walk the raw tokens the way parseArgs reads them, so each value keeps its own spelling and place. A door line's params
  // stand outside its positional count; a call line's params count, since the call door reads them in place.
  const call = isCallWord(name);
  const out: string[] = [argv[0]!];
  let positional = 0;
  let endOfOptions = false;
  for (let i = 1; i < argv.length; i++) {
    const tok = argv[i]!;
    if (!endOfOptions && tok === "--") { endOfOptions = true; out.push(tok); continue; }
    if (!endOfOptions && tok.startsWith("--")) { out.push(tok); continue; }
    const param = endOfOptions ? null : /^([a-z][a-z0-9-]*)=(.*)$/s.exec(tok);
    if (param !== null && !call) { out.push(`${param[1]}=${optionValue(param[1]!, param[2]!)}`); continue; }
    // A VALUE WITH A URL SCHEME (`source-uri=https://…`) names no host file: it rides as written.
    if (param !== null && (PATH_PARAMS[hostlessHead(name)] ?? []).includes(param[1]!)) out.push(`${param[1]}=${URL_SCHEME.test(param[2]!) ? param[2]! : toVessel(param[2]!)}`);
    else if (paths.includes(positional)) out.push(toVessel(tok));
    else if (atFiles.includes(positional) && tok.startsWith("@") && tok !== "@-") out.push(`@${toVessel(tok.slice(1))}`);
    else out.push(tok);
    positional++;
  }
  return refusal !== null ? { error: refusal } : { argv: out };
}


/**
 * Run the shim with the same argv, stdio inherited, and answer its exit code.
 *
 * No shell parses the argv: `/bin/sh` reads the shim's path and each argument rides as its own element, so
 * quoting, spaces, empty strings and `--` arrive as typed. A terminal's Ctrl+C reaches the whole foreground group
 * (this process, the shim, docker), so this process holds SIGINT and SIGQUIT until the child ends and then ends the
 * same way; a SIGTERM or SIGHUP sent to this process alone passes to the child. A child that ended by a signal ends
 * this process by the same signal.
 */
export function forwardToShim(shim: string, argv: readonly string[], env: NodeJS.ProcessEnv = process.env): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn("/bin/sh", [shim, ...argv], { stdio: "inherit", env });
    const hold = (): void => { /* the child got it from the terminal; wait for its end */ };
    const pass = (sig: NodeJS.Signals) => (): void => { child.kill(sig); };
    const handlers: [NodeJS.Signals, () => void][] = [
      ["SIGINT", hold], ["SIGQUIT", hold], ["SIGTERM", pass("SIGTERM")], ["SIGHUP", pass("SIGHUP")],
    ];
    for (const [sig, fn] of handlers) process.on(sig, fn);
    const release = (): void => { for (const [sig, fn] of handlers) process.off(sig, fn); };
    child.on("error", (err) => {
      release();
      console.error(`lares: the shim did not start (${err.message}); run ${shim} directly to read why`);
      resolve(SHIM_ABSENT_EXIT);
    });
    child.on("exit", (code, signal) => {
      release();
      if (signal !== null) { process.kill(process.pid, signal); return; }
      resolve(code ?? 1);
    });
  });
}

/**
 * The bridge as the entry point runs it: null when the verb runs in this process, else the exit code the forward
 * (or its refusal) answers.
 */
/** The record family's heads: the call words, and a call by sigil (an address heads one too). */
export const RECORD_HEADS: ReadonlySet<string> = new Set(["get", "put", "delete", "rename", "msg", "watch", "-"]);

/** True where this argv names a record call: it rides the house door, or refuses by name. */
export function recordCall(argv: readonly string[]): boolean {
  const head = argv[0] ?? "";
  return RECORD_HEADS.has(head) || isAddressWord(head);
}

/** The bridge's answer where the call runs in this process over the vessel's socket: the argv to dispatch. */
export interface DoorDispatch { readonly dispatch: readonly string[] }

export async function bridge(argvIn: readonly string[], commands: readonly string[]): Promise<number | null | DoorDispatch> {
  const argv: readonly string[] = argvIn;
  const shim = locateShim();
  const route = decideRoute({
    argv, env: process.env, commands, shim,
    fsProbe: { exists: existsSync },
    tty: process.stdin.isTTY === true && process.stdout.isTTY === true,
  });
  if (route === "local") return null;
  if (route !== "forward") {
    for (const line of route.error.lines) console.error(line);
    return route.error.code;
  }
  return forwardCall(argv, shim);
}

/** The host waits before invoking the shim, which cannot enter a missing container. */
export async function waitForSummonedSeat<T extends { readonly seated: true } | { readonly refused: string; readonly dark?: true }>(seat: () => Promise<T>, rest: () => Promise<void> = () => restOnDoor(1000)): Promise<T> {
  return (await waitForHouse({
    probe: async () => { const answer = await seat(); return "refused" in answer && answer.dark ? { ready: false } : { ready: true, value: answer }; },
    onWait: () => console.error("lares spirit om: the house stands down; this wake waits for its door"),
    // clockless: P — a fallback paces the seat where the container socket cannot be watched.
    rest,
  }))!;
}

/** The bridge's forward: the path translation, then the vessel's door or the shim (a record call's summons stamp rides `callPlan`). */
async function forwardCall(argv: readonly string[], shim: string | null): Promise<number | DoorDispatch> {
  const envFile = surfaceEnvPath(process.env);
  let envFileText: string | null = null;
  try { envFileText = envFile === null ? null : readFileSync(envFile, "utf8"); } catch { envFileText = null; }
  const real = (p: string): string => { try { return realpathSync(p); } catch { return p; } };
  const translated = translatePaths({
    argv, cwd: process.cwd(), home: process.env["HOME"] ?? "",
    mounts: mountsOf(process.env, envFileText, real),
    fs: { exists: existsSync, realpath: realpathSync },
  });
  if ("error" in translated) {
    for (const line of translated.error.lines) console.error(line);
    return translated.error.code;
  }
  const env = forwardEnvFor(process.env, ownPeerKind(process.env));
  const house = envValue("LARES_HOUSE", process.env, envFileText);
  const composeFile = process.env["LARES_COMPOSE_FILE"]?.trim() || join(dirname(dirname(shim as string)), "docker-compose.surface.yml");
  // ONE HOUSE, ONE ENGINE, ONE DOOR (house-door.ts): a record call rides the vessel's socket from this process, or refuses by
  // name with its cure; it never reaches the shim. The lifecycle family and every other vessel verb ride the shim's hand.
  if (recordCall(translated.argv)) {
    // THE OUTBOX'S SEAT (iris#/outbox): a host shell names no house root, so this process names the one the surface env file holds;
    // a write the house cannot take rests there, and the next record call from any host shell pours it.
    if (house.startsWith("/")) process.env["LARES_HOUSE"] = house;
    const door = await seatHouseDoor({ argv: translated.argv, composeFile, house: house.startsWith("/") ? real(house) : house, env });
    if ("refused" in door) {
      // A HOUSE THAT STANDS DOWN (no vessel, a silent door) ANSWERS A `get` FROM ITS PROJECTION: the bare file path, or the await
      // naming the command to run once the house stands (`house-down-get.ts`); a write rests in the outbox and answers queued
      // (exit 6); every other record call refuses by name.
      const said = house.startsWith("/") ? answerHouseDown(translated.argv, real(house)) : null;
      if (said !== null) return said;
      const rested = door.dark === true ? await (await import("./commands/call.js")).restDark(translated.argv, door.refused) : null;
      if (rested !== null) return rested;
      console.error(door.refused); return DOOR_REFUSED_EXIT;
    }
    return { dispatch: translated.argv };
  }
  // A BREATH NEVER GETS LOST TO A DARK HOUSE: an `ah`/`hum` with no vessel running rests in this host's outbox (the shim would
  // refuse it unread), and a standing one first pours what rests, so an older breath never lands behind a newer one.
  if (translated.argv[0] === "spirit" && (translated.argv[1] === "ah" || translated.argv[1] === "hum")) {
    if (house.startsWith("/")) process.env["LARES_HOUSE"] = house;
    const rested = await (await import("./commands/spirit.js")).restDarkBreath(argv, composeFile);
    if (rested !== null) return rested;
    await (await import("./commands/call.js")).pourOutbox({ kind: "line", argv: translated.argv });
  }
  // A summoned om crosses the shim before cmdSpirit can run; wait at that boundary while the vessel raises.
  if (env["LARES_SUMMONED"] && translated.argv[0] === "spirit" && translated.argv[1] === "om" && translated.argv.some((word) => word.startsWith("stream=") && word.length > 7)) {
    const result = await waitForSummonedSeat(async () => {
      const opened = await openDoor({ argv: translated.argv, composeFile, house: house.startsWith("/") ? real(house) : house, env });
      if ("refused" in opened) return opened;
      opened.door.probe.destroy();
      return { seated: true as const };
    });
    if ("refused" in result) { console.error(result.refused); return DOOR_REFUSED_EXIT; }
  }
  return await forwardToShim(shim as string, translated.argv, env);
}

/**
 * THE HOST CHAIN CROSSES THE WALL AS THE SEAT MARK (hitl-reads-a-hand). Inside the vessel an exec'd process has no parent to
 * walk (its parent pid reads 0), so neither the vessel's own CLI (`readOwnHand`) nor its socket (`peerKindOf`) can see a harness
 * that launched the host `lares`. The forwarder reads its own host chain BEFORE it forwards any command, and anything but a
 * person's hand (`ai`, or `unknown`: an unread chain never reads as a person) sends the forwarded child the seat mark
 * (`CLAUDECODE=1`), which the shim hands into the vessel by name. Every hand verb inside then refuses as it refuses a seat.
 */
/** This process's environment as the bridge hands it on, its own hand read once here (the gate's one reader on the host side). */
export function bridgeEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return forwardEnvFor(env, ownPeerKind(env));
}

export function forwardEnvFor(env: NodeJS.ProcessEnv, kind: PeerKind): NodeJS.ProcessEnv {
  return kind === "hand" ? env : { ...env, CLAUDECODE: "1" };
}
