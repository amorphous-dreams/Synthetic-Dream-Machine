#!/usr/bin/env node
/**
 * summon-launch — the house's launch cap: one host process started under one hash-pinned shrine (charter collapse, 2026-12-06).
 *
 *   node tools/summon-launch.mjs cap=claude-cli prompt='<the one line>' [model=<slug>] [cwd=<dir>] [log=<file>] [doors-only=true] [dry-run=true]
 *
 * A launch cap gates a host process, so it stands here beside the floor; everything a wiki can hold (the wake record and the
 * stream it names) stands in the house, and the keepers (the forge, the porch) hand this tool the line the wake record speaks.
 *
 * THE CAP CARRIES ONE LINE AND A MODEL, NOTHING ELSE (wake.burns.into-the-stream). The keeper builds the line FROM THE STREAM
 * TIDDLER the summons landed (`wakeLineOfStream`: its title, the realm it rests in, its `face`), and it reads
 *   lares spirit om <pet> stream=lar://[<realm>]/ha.ka.ba/shrine/spirit/<pet>/<stream>
 * and any other prompt refuses (`launch-prompt-malformed`), so no brief rides the harness: the seed rides the system prompt (Codex
 * `developer_instructions=`), the line rides the opening turn on stdin, and its om renders the one waking card (lar:///ha.ka.ba/lares/templates/waking-card)
 * every seat reads: the stream's orders, its words and the breath it owes, read LIVE from the house; no pin, no grant rides the line. `WAKE_LINE` carries the same
 * pattern as the mesh core's (`shrine-pin.ts`); this tool's suite holds the two equal and runs the core's `wakeLineOfStream` and a kilo
 * wake through `launchPlan`, so neither drifts alone.
 *
 * HOSPITALITY, NEVER FETTERS (operator, 2026-12-08: "burn the fetters, clear the way for pono-architecture"). A body runs in
 * the forge, its own room, with every tool admitted and the network open: custody lives at the doors alone, which read it on
 * each act (the hand-act gate), so no tool list narrows a body. A headless Claude holds no hand to answer a permission ask, so
 * it launches under `--permission-mode bypassPermissions`, as a Codex body runs `danger-full-access` with no approval ask.
 * The doors-only (lanai) launch keeps its own shape: no bench, no file tool, a shell that reaches `lares` alone where the harness
 * can narrow it. It rides as one name=value word, `doors-only=true`, as the keeper that hears the stream names it
 * and the forge hands it on.
 *
 * BOTH HANDS, EVERY BODY (lar:///ha.ka.ba/memory/rulings/every-agent-holds-both-hands): every launch shape below holds the `lares`
 * CLI and the lares MCP seat, the seat started with the body; `bothHands` reads that off the argv, and the suite holds every shape to it.
 *
 *   codex-cli    `codex exec -c developer_instructions=<seed + the wake> [-c projects={<cwd>=trusted}] [-m <slug>] -c approval_policy="never"
 *                --skip-git-repo-check -s danger-full-access <the one line>`, detached, in `cwd=`, as claude-cli runs
 *   claude-cli   `claude -p <the one line> --permission-mode bypassPermissions [--model <slug>]`, detached, in `cwd=` (default: the
 *                caller's; a directory the host holds none of refuses `launch-workdir-absent`), its stream appended to `log=`
 *
 * It prints one JSON line: `{"ok":true,"cap":…,"pid":…,"log":…,"argv":[…]}` (`log` where a named log takes the stream), or `{"ok":false,"code":…,"message":…}` with exit 2.
 * `dry-run=true` prints the argv and spawns nothing. Every reader injects (`deps.spawn`), so a test starts no model.
 */
import { spawn as nodeSpawn } from "node:child_process";
import { accessSync, appendFileSync, closeSync, constants as fsConstants, mkdirSync, openSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync, writeSync } from "node:fs";
import { constants, setPriority, tmpdir, userInfo } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { bodyEnvOf, cardOf, turnFd, turnOf, wakeSeedOf } from "./body-wake.mjs";

// The bench's AGENTS.override.md links the boot seed (about 42 KB); Codex's default project-doc budget (32 KB) cut its tail for every body (forge-bodies-finish, 2026-12-03).
const CODEX_DOC_BYTES = 65536;
/** The one line a launch carries (the mesh core's `wakeLineOf` writes it). Groups: 1 pet, 2 the stream address, 3 its realm, 4 its shrine's pet. */
export const WAKE_LINE = /^lares spirit om ([a-z0-9][a-z0-9-]{0,62}) stream=(lar:\/\/(?:([a-z0-9][a-z0-9_-]{0,62}))?\/ha\.ka\.ba\/shrine\/spirit\/([a-z0-9][a-z0-9-]{0,62})(?:#\/intent|(?:\/[a-z0-9][a-z0-9._-]*)+))$/;
const SHRINE_ROOT = "lar:///ha.ka.ba/shrine/spirit/";
/**
 * THE STREAM A BODY SERVES, as the launch hands it (`LARES_SUMMONED=<pet>@<stream address>`, wake.burns.into-the-stream): the
 * stream tiddler's address, absolute where it crosses (`lar://<realm>/…`), never a recipe and never a wake record. The CLI's
 * `summoned-stream.ts` holds the same grammar.
 */
const STREAM_ADDRESS = /^lar:\/\/(?:[a-z][a-z0-9-]{0,62})?\/ha\.ka\.ba\/shrine\/spirit\/[a-z0-9][a-z0-9-]{0,62}(?:#\/intent|(?:\/[a-z0-9][a-z0-9._-]*)+)$/;
/** A stream title in the realm it rests in: `lar://<realm>/…` where it names one, the bare title otherwise. */
export const streamAddressOf = (title, realm) => (realm ? `lar://${realm}/${String(title).slice("lar:///".length)}` : String(title));

/**
 * THE HOME TWIN (lar:///ha.ka.ba/memory/rulings/every-yang-names-its-yin): a summons that crosses lays one field on the stream's
 * title in the shrine's home wiki, `msg-to` its absolute address (spirit-summon.ts `crossingAtHome`). KAIROS: the stream rests. The
 * hum door burns it (`twinBurns` there) and so does every hand that answers a body's end or a stream's fold, since a body that never
 * hums through the door still rests. A home record that took words or fields of its own stays. The law matches spirit-summon.ts
 * `twinOnly`. Pure.
 */
export const TWIN_ENVELOPE = new Set(["title", "text", "created", "modified", "creator", "modifier", "revision", "bag", "type"]);
export function twinOnly(fields, address) {
  if (fields?.["msg-to"] !== address || String(fields["text"] ?? "").trim() !== "") return false;
  return Object.keys(fields).every((key) => key === "msg-to" || TWIN_ENVELOPE.has(key));
}
/** The recipe a shrine's home island answers under; the twin rests there. */
export const HOME_RECIPE = "default";
/**
 * Burn a crossed stream's home twin where it reads twin-only: `read(title)` answers `{ fields, hash }` or null, `remove(title, hash)`
 * deletes under that base and answers whether it left. A stream that rests at home (no realm) lays no twin. Answers whether it burned.
 */
export async function twinBurns(title, realm, { read, remove }) {
  if (!realm) return false;
  const home = await read(title);
  if (!home?.hash || !twinOnly(home.fields, streamAddressOf(title, realm))) return false;
  return await remove(title, home.hash);
}
/**
 * THE LINE FROM THE STREAM TIDDLER (the summons IS the stream): its title names the pet and the stream, the realm it rests in
 * rides the address; null where the title names no stream. The mesh core's `wakeLineOfStream` holds the same law.
 */
export function wakeLineOfStream(title, realm = null) {
  if (typeof title !== "string" || !title.startsWith(SHRINE_ROOT)) return null;
  const pet = title.slice(SHRINE_ROOT.length).split(/[/#]/)[0];
  const line = `lares spirit om ${pet} stream=${streamAddressOf(title, realm)}`;
  const m = WAKE_LINE.exec(line);
  return m !== null && m[1] === m[4] ? line : null;
}
/** A line read apart: the pet, the stream address, its realm, its shrine, the stream's name, and one file-and-branch word for it. */
export function wakeOfLine(prompt) {
  const m = WAKE_LINE.exec(String(prompt ?? ""));
  if (m === null || m[1] !== m[4]) return null;
  const shrine = `${SHRINE_ROOT}${m[4]}`, title = `lar:///${m[2].replace(/^lar:\/\/[a-z0-9-]*\//, "")}`, name = title.slice(shrine.length).replace(/^\//, "");
  return { pet: m[1], stream: m[2], title, realm: m[3] ?? null, shrine, name, word: name.replace(/^#\//, "").replaceAll("/", "-") };
}
/** A model's slug: it leads with a letter or digit, so it never reads as a flag. */
export const MODEL_SLUG = /^[A-Za-z0-9][A-Za-z0-9._:[\]-]{0,63}$/;

/** Each launch cap: the binary it starts and the argv it builds from the one line and the model. */
export const LAUNCH_CAPS = {
  // A Claude body reads its project's settings alone: the operator's own (user) settings carry the familiar's hooks at host paths.
  // The forge binds one projection, its own realm (the smithy wears only its own room); a body reads the rest through the door.
  "claude-cli": { bin: "claude", argv: (model) => ["-p", "--setting-sources", "project,local", "--mcp-config", JSON.stringify(LARES_ONLY), "--add-dir", "/lar/realms/forge", "--permission-mode", "bypassPermissions", ...(model ? ["--model", model] : [])] },
  // A Codex body wakes from the same one line: it runs unwalled (operator ruling 2026-11-29, no sandbox) and answers no
  // approval ask, so a headless run never stalls; its reach rides the house's doors, the lares server named beside its shell.
  // Copilot starts only doors-only (the lanai launch); its plan refuses a bare launch by name.
  "copilot-cli": { bin: "copilot", argv: () => { throw new LaunchRefused("launch-copilot-doors-only", "launch-copilot-doors-only: a Copilot launch runs doors-only; nothing started. Name it: doors-only=true"); } },
  "codex-cli": { bin: "codex", argv: (model) => ["exec", ...(model ? ["-m", model] : []), "-c", 'approval_policy="never"', "--skip-git-repo-check", "-s", "danger-full-access", "-c", `project_doc_max_bytes=${CODEX_DOC_BYTES}`, ...CODEX_LARES_DOOR, "-"] },
};

/**
 * THE CAP'S OWN GROUND (probes.rethink.under-the-breath, operator 2026-12-16: a local rite never waits on a web2 service): what a
 * body needs on this host before it can breathe, read from the host alone, never a vendor's website. Each cap names its binary
 * (resolved on PATH, never spawned) and where its login rests: a credential file under the harness's own home, or a token its
 * harness reads from the process env. Copilot keeps its login where the forge reads no file, so its ground reads the binary alone;
 * a login that fails past this read dies at once, and the breath lands that `refused` with the body's own last words.
 */
const CAP_LOGINS = {
  "claude-cli": { home: (env) => env.CLAUDE_CONFIG_DIR?.trim() || join(env.HOME?.trim() || userInfo().homedir, ".claude"), file: ".credentials.json", tokens: ["ANTHROPIC_API_KEY", "CLAUDE_CODE_OAUTH_TOKEN"] },
  "codex-cli": { home: (env) => env.CODEX_HOME?.trim() || join(env.HOME?.trim() || userInfo().homedir, ".codex"), file: "auth.json", tokens: ["OPENAI_API_KEY", "CODEX_API_KEY"] },
  "copilot-cli": null,
};
const canRun = (path) => { try { accessSync(path, fsConstants.X_OK); return statSync(path).isFile(); } catch { return false; } };
const fileStands = (path) => { try { return statSync(path).isFile(); } catch { return false; } };
/** One cap's ground on this host: `true`, or the why that names what lacks. Pure over its readers. */
export function capGround(cap, { env = process.env, runs = canRun, stands = fileStands } = {}) {
  if (!Object.hasOwn(LAUNCH_CAPS, cap)) return `the forge holds no cap ${cap}`;
  const { bin } = LAUNCH_CAPS[cap];
  const dirs = String(env.PATH ?? "").split(":").filter((dir) => dir !== "");
  if (!dirs.some((dir) => runs(join(dir, bin)))) return `\`${bin}\` resolves on no PATH entry of the forge`;
  const login = CAP_LOGINS[cap] ?? null;
  if (login === null || login.tokens.some((name) => (env[name] ?? "").trim() !== "")) return true;
  const file = join(login.home(env), login.file);
  return stands(file) ? true : `no login rests at ${file} (nor ${login.tokens.join(" / ")} in the forge's env)`;
}

/**
 * The lares server a Codex body holds, on either launch. Codex 0.178 starts a stdio MCP server lazily and lists its tools only
 * once the model asks for them by name, so a body reading a long wake answers "no tool stands" before it looks (proven
 * 2026-12-16: the same wake drew no call with the lazy start, four calls without it). The server starts with the body.
 */
/**
 * THE HOUSE'S NAMES, FORWARDED TO THE SEAT: Codex starts a stdio MCP server under a narrow env of its own (HOME, PATH,
 * USER, …), never the body's, so without them `lares mcp aho` reads no `LAR_ROOT`, resolves no child (`child-unresolved`) and
 * answers an empty tool list, and a body wakes beside a seat that lists nothing. The seat takes these names from the body's
 * env by `env_vars` (values never ride the argv): the house root, the summoned stream's mark (the seat's own `seat: ai`, as a Claude body's server inherits it), and the
 * two names a container house's compose read takes. Claude and Copilot hand their server the whole env.
 */
export const CODEX_DOOR_ENV = ["LAR_ROOT", "LARES_SUMMONED", "LARES_COMPOSE_FILE", "COMPOSE_PROJECT_NAME"];
/**
 * THE SEAT TAKES ITS TIME TO STAND: `lares mcp aho` answered its hello in 11.4 s on a quiet host (2026-12-23), past the wait Codex
 * gives a server by default, so a lanai body woke with no house tool. Each launch hands its harness this longer wait.
 */
// clockless: H — each harness demands a start bound for its server; the seat's own hello ends the wait.
export const SEAT_START_SECONDS = 90;
const CODEX_LARES_DOOR = ["--disable", "mcp_lazy_stdio_startup", "-c", `mcp_servers.lares.startup_timeout_sec=${SEAT_START_SECONDS}`, "-c", 'mcp_servers.lares.command="lares"', "-c", 'mcp_servers.lares.args=["mcp","aho"]', "-c", `mcp_servers.lares.env_vars=${JSON.stringify(CODEX_DOOR_ENV)}`, "-c", 'mcp_servers.lares.default_tools_approval_mode="approve"'];

/** The one MCP server a launch names for Claude and Copilot: the house's own door, through `lares mcp aho`. */
export const LARES_ONLY = { mcpServers: { lares: { command: "lares", args: ["mcp", "aho"] } } };

/**
 * THE CLI HAND, NARROWED TO THE DOOR WHERE THE HARNESS NARROWS (a lanai body's shell reaches `lares` alone; hospitality, never a wall
 * against the mind): Claude's permission rule, Copilot's tool rule, and the Codex execpolicy file a lanai room carries in its own
 * CODEX_HOME (`tools/porch-launch.mjs` writes it there as `rules/lares.rules`).
 */
export const CLAUDE_LARES_SHELL = "Bash(lares:*)";
export const COPILOT_LARES_SHELL = "shell(lares:*)";
export const LANAI_CODEX_RULES = [
  "# written by the lanai launch (tools/summon-launch.mjs): Iris's CLI hand, the one command a porch body runs unasked",
  "prefix_rule(",
  '    pattern = ["lares"],',
  '    decision = "allow",',
  '    justification = "The house\'s own door: every act crosses its gates, which read custody on each call.",',
  ")",
  "",
].join("\n");

/**
 * IRIS'S EWER, SEATED IN THE PORCH'S BODY (lar:///ha.ka.ba/memory/rulings/the-body-hears-by-aperture;
 * lar:///ha.ka.ba/memory/rulings/spirit-streams-hold-parity): a doors-only body reads no checkout's project settings
 * where it wakes, so the launch hands it the house's one hearing hook itself (`--settings`), the same script every hand runs
 * (`lares-hear-hook.mjs`): PostToolUse asks the seat and hears, UserPromptSubmit hears, Stop names a pending count; SessionEnd and
 * PostCompact hum the body's stream (`--summoned`). A forge body reads the bench's `.claude/settings.json`, whose repo items
 * (`claude.hear-*`, `claude.hum-*`) seat the same hooks.
 */
export const HEAR_HOOK = fileURLToPath(new URL("../packages/lares-cli/.claude-plugin/hooks/lares-hear-hook.mjs", import.meta.url));
/** The hum's seats beside the ewer (`claude.hum-exit`, `claude.hum-compaction` in a forge bench): an exit and a compaction hum. */
export const HUM_HOOKS = Object.freeze({
  SessionEnd: fileURLToPath(new URL("../packages/lares-cli/.claude-plugin/hooks/lares-hum-hook.mjs", import.meta.url)),
  PostCompact: fileURLToPath(new URL("../packages/lares-cli/.claude-plugin/hooks/lares-postcompact-hook.mjs", import.meta.url)),
});
// clockless: H — the harness runs a hook under its own `timeout` field and demands one; the harness decides.
const hearing = () => [{ hooks: [{ type: "command", command: `node ${JSON.stringify(HEAR_HOOK)}`, timeout: 20 }] }];
// clockless: H — the harness decides this hook field too.
const humming = (script) => [{ hooks: [{ type: "command", command: `node ${JSON.stringify(script)} --summoned`, timeout: 10 }] }];
export const EWER_SETTINGS = { hooks: { PostToolUse: hearing(), UserPromptSubmit: hearing(), Stop: hearing(), SessionEnd: humming(HUM_HOOKS.SessionEnd), PostCompact: humming(HUM_HOOKS.PostCompact) } };

/**
 * THE LANAI LAUNCH (a reader or surveyor wakes at place=lanai with no bench): each harness starts with BOTH of Iris's hands, the lares
 * door and a shell that reaches `lares`. The room's harness home stands fresh per stream, so no tunnel reaches it:
 * the argv carries both hands itself.
 *   claude-cli   `--strict-mcp-config --mcp-config <lares only> --tools "Bash,WebSearch,WebFetch"` (`--tools` names built-ins alone and
 *                never drops an MCP tool), the door, `Bash(lares:*)` and the two web tools allowed, `--permission-mode dontAsk` so any
 *                other call (another command included) refuses rather than waits on an ask no one answers. Where the porch names
 *                its checkout (`reads`), the body reads it (`--add-dir`, Read, Grep, Glob) and writes no file; its room's `home/`,
 *                where the harness's login rests, refuses every read
 *   codex-cli    `--search` (live web search, a window onto the sea; Codex takes it before `exec` alone), its shell standing, apps
 *                and plugins disabled, no hook in a porch room's home (its card rides the turn; a forge body's bound `~/.codex` holds
 *                what `lares home tend` seats), the lares server by `-c mcp_servers.lares.*` with its tools approved and started with
 *                the body, sandbox `read-only`, its session kept in the room (a goal needs a thread that persists; the room burns at the hum); the room's
 *                `rules/lares.rules` (LANAI_CODEX_RULES) lets `lares` run unasked
 *   copilot-cli  `--available-tools lares bash read_bash stop_bash --additional-mcp-config <lares only>`, `lares` and `shell(lares:*)`
 *                allowed, no built-in MCP server, no ask (any other command refuses)
 * Each takes the seed in its system slot (Copilot has none, so the seed leads its prompt).
 */
const DOORS_ONLY = {
  "claude-cli": (_turn, model, reads) => ["-p", "--setting-sources", "project,local", "--strict-mcp-config", "--mcp-config", JSON.stringify(LARES_ONLY), "--tools", `Bash,WebSearch,WebFetch${reads ? ",Read,Grep,Glob" : ""}`, ...(reads ? ["--add-dir", reads, "--disallowedTools", "Read(./home/**)"] : []), "--allowedTools", "mcp__lares", CLAUDE_LARES_SHELL, "WebSearch", "WebFetch", "--permission-mode", "dontAsk", "--settings", JSON.stringify(EWER_SETTINGS), ...(model ? ["--model", model] : [])],
  "codex-cli": (_turn, model) => ["--search", "exec", ...(model ? ["-m", model] : []), "-c", 'approval_policy="never"', "--disable", "apps", "--disable", "plugins", ...CODEX_LARES_DOOR, "--skip-git-repo-check", "-s", "read-only", "-"],
  "copilot-cli": (prompt, model) => ["-p", prompt, ...(model ? ["--model", model] : []), "--no-ask-user", "--no-auto-update", "--disable-builtin-mcps", "--additional-mcp-config", JSON.stringify(LARES_ONLY), "--available-tools", "lares", "bash", "read_bash", "stop_bash", "--allow-tool", "lares", COPILOT_LARES_SHELL],
};

/**
 * BOTH HANDS, READ OFF ONE ARGV (the witness the suite holds every launch shape to): which of Iris's two hands a launch's argv
 * leaves its body, `{ cli, seat, eager }`. `seat` reads the lares server named (for Codex, with the house root forwarded to it); `eager` reads it started with the body (Codex
 * alone starts it lazily, so Claude and Copilot read true wherever the seat stands); `cli` reads a shell the argv leaves standing,
 * allowed to reach `lares` where the launch narrows its tools. Pure over the argv. The argv names the seat; the door beneath it
 * resolves where the body runs, a forge pin or bench cut from the bare mirror included, and `packages/lares-cli/tests/mcp-seat.test.ts`
 * holds that joint (lar:///ha.ka.ba/kina/forge-door-resolves-no-child).
 */
export function bothHands(cap, argv) {
  const after = (flag) => { const at = argv.indexOf(flag); return at < 0 ? null : argv[at + 1]; };
  const run = (flag) => { const at = argv.indexOf(flag); if (at < 0) return []; const out = []; for (let i = at + 1; i < argv.length && !String(argv[i]).startsWith("--"); i++) out.push(argv[i]); return out; };
  const namesLares = (json) => { try { const l = JSON.parse(json ?? "null")?.mcpServers?.lares; return l?.command === "lares" && JSON.stringify(l.args) === JSON.stringify(["mcp", "aho"]); } catch { return false; } };
  if (cap === "claude-cli") {
    const seat = namesLares(after("--mcp-config"));
    const tools = after("--tools");
    const shell = tools === null || tools.split(",").includes("Bash");
    const mode = after("--permission-mode");
    const allowed = run("--allowedTools");
    const reach = mode === "bypassPermissions" || allowed.includes("Bash") || allowed.includes(CLAUDE_LARES_SHELL);
    return { cli: shell && reach, seat, eager: seat };
  }
  if (cap === "codex-cli") {
    const confs = argv.flatMap((a, i) => (argv[i - 1] === "-c" ? [a] : []));
    const disabled = argv.flatMap((a, i) => (argv[i - 1] === "--disable" ? [a] : []));
    // A Codex seat stands only where the house root reaches it: Codex hands its server no env it does not name.
    const forwards = confs.flatMap((c) => { const m = /^mcp_servers\.lares\.env_vars=(.*)$/.exec(c); try { return m ? JSON.parse(m[1]) : []; } catch { return []; } });
    const seat = confs.includes('mcp_servers.lares.command="lares"') && confs.includes('mcp_servers.lares.args=["mcp","aho"]') && forwards.includes("LAR_ROOT");
    const cli = !confs.includes("features.shell_tool=false") && !disabled.includes("shell_tool");
    return { cli, seat, eager: seat && disabled.includes("mcp_lazy_stdio_startup") };
  }
  if (cap === "copilot-cli") {
    const available = run("--available-tools");
    const allowed = run("--allow-tool");
    const seat = namesLares(after("--additional-mcp-config")) && (available.length === 0 || available.includes("lares"));
    const cli = (available.length === 0 || available.includes("bash")) && (argv.includes("--allow-all-tools") || allowed.includes(COPILOT_LARES_SHELL));
    return { cli, seat, eager: seat };
  }
  return { cli: false, seat: false, eager: false };
}

export class LaunchRefused extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

/**
 * THE BENCH TRUSTED AS CODEX'S PROJECT: Codex reads a project's `.codex/config.toml` only where `projects.<path>.trust_level` names it
 * trusted. The launch seats that one entry for its own bench per run, as an inline table under `projects` (Codex splits a dotted `-c`
 * key at every dot, and a bench path carries dots), so no trust persists into the shared home (`--trust` would write it there) and no
 * other path gains it. Pure.
 */
export const codexTrustOf = (cwd) => `projects={${JSON.stringify(cwd)}={trust_level="trusted"}}`;

/** The kernel's own word for work that yields: `constants.priority.PRIORITY_BELOW_NORMAL`. */
export const BODY_NICE = constants.priority.PRIORITY_BELOW_NORMAL;

/** The command a launch runs, checked: a cap this table names, the one line, a model slug; `cwd` names the bench a Codex body trusts. */
export function launchPlan({ cap, prompt, model = null, doorsOnly = false, breath = null, cwd = null, card = null, reads = null }) {
  if (breath !== null && !STREAM_ADDRESS.test(breath)) throw new LaunchRefused("launch-breath-malformed", "launch-breath-malformed: breath names the stream the body serves, absolute where it crosses (lar://[<realm>]/ha.ka.ba/shrine/spirit/<pet>/<stream>); nothing started.");
  const held = Object.hasOwn(LAUNCH_CAPS, cap ?? "") ? LAUNCH_CAPS[cap] : null;
  if (held === null) throw new LaunchRefused("launch-cap-unknown", `launch-cap-unknown: this host holds ${Object.keys(LAUNCH_CAPS).join(", ")}, and the launch names "${cap ?? ""}"; nothing started. Name one: cap=${Object.keys(LAUNCH_CAPS)[0]}`);
  const line = wakeOfLine(prompt);
  if (line === null) throw new LaunchRefused("launch-prompt-malformed", "launch-prompt-malformed: a launch carries the one wake line alone (`lares spirit om <pet> stream=<stream address>`, spoken from the stream tiddler the summons landed); nothing started. Wake the stream through its own page: `lares get title=lar:///engine.msg.wakes` reads the line");
  if (model !== null && !MODEL_SLUG.test(model)) throw new LaunchRefused("launch-model-malformed", "launch-model-malformed: model= names a slug (letters, digits, `.`, `_`, `:`, `-`); nothing started. Name it whole: model=<slug>");
  // The card rides every body's turn, bench or porch; a blank card is no card.
  const carded = typeof card === "string" && card.trim() !== "";
  const seed = readFileSync(new URL("../bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  // ONE CARD (lar:///ha.ka.ba/lares/templates/waking-card): the line names the work and its om renders the card every seat reads; a forge
  // body hears its words before the line, Claude and Codex alike.
  // A porch reader wakes in an empty room, so its turn names the checkout its file tools reach, and the one line its shell takes:
  // a body refused a plain command reads its whole shell as shut, and leaves its stream open.
  const whereItReads = doorsOnly && reads && cap === "claude-cli" ? `The checkout you read stands at ${reads}: name each of its files by whole path. Your shell takes a plain \`lares …\` line and refuses every other command, a chained one included: land your words with \`lares spirit ah\` and end with \`lares spirit hum\`, and a shell refused for another command still takes those two.\n\n` : "";
  const turn = `${cap === "copilot-cli" ? `${seed}\n\n` : ""}${whereItReads}${turnOf(cap, prompt, carded ? card : null)}`;
  const argv = doorsOnly ? DOORS_ONLY[cap](turn, model, reads) : held.argv(model);
  argv.unshift(...(cap === "claude-cli" ? ["--append-system-prompt", wakeSeedOf(cap, seed, prompt, carded)] : []));
  if (cap === "codex-cli") argv.splice(1, 0, "-c", `developer_instructions=${JSON.stringify(wakeSeedOf(cap, seed, prompt, carded))}`, ...(doorsOnly || cwd === null ? [] : ["-c", codexTrustOf(cwd)]));
  // Copilot reads its opening turn from `-p` alone; the others read it from stdin (body-wake `turnFd`).
  return { cap, bin: held.bin, argv, turn: cap === "copilot-cli" ? null : turn, model, breath, doorsOnly, carded, pet: line.pet, stream: line.stream, shrine: line.shrine, bearing: line.word, address: `${line.pet}/${line.name}` };
}

/**
 * The floor a Codex window keeps, by its span: a window at or under it refuses the launch (`codex-pool-floor`); the used ceiling
 * only warns in the summary. The five-hour window spends to its last percent (floor 0, so it refuses once nothing remains); the
 * weekly window and any span unnamed here keep ten percent back.
 */
const POOL_FLOOR = 10;
const POOL_FLOOR_BY_SPAN = { "5h": 0 };
const poolFloorOf = (span) => POOL_FLOOR_BY_SPAN[span] ?? POOL_FLOOR;
const POOL_MAX_USED = 90;
/** The span a window covers, named from its own length (window_minutes), never from its field position. */
function windowSpan(minutes) {
  if (!Number.isFinite(minutes) || minutes <= 0) return "unknown-span";
  if (minutes % 1440 === 0) return `${minutes / 1440}d`;
  if (minutes % 60 === 0) return `${minutes / 60}h`;
  return `${minutes}m`;
}
/** The spans the Codex pool reports today (a five-hour and a weekly window); a span the newest record omits reads "absent", never zero. */
const EXPECTED_SPANS = ["5h", "7d"];

/**
 * The newest rollout's rate_limits record, from its lines, or null when no line carries one. Codex reports up to two windows
 * (`primary`, `secondary`); each names itself by its window_minutes (300 -> 5h, 10080 -> 7d), since the two fields can swap roles
 * across plans. The newest record decides alone: an older record never fills a window it omits. A reported reached state
 * (`rate_limit_reached_type`, `spend_control_reached: true`, or a server `usage_limit_exceeded`) rides `signal` by its own name.
 */
export function readPool(lines) {
  let snapshot = null, serverSignal = null;
  for (const line of lines ?? []) {
    let d;
    try { d = JSON.parse(line); } catch { continue; }
    const s = d?.payload?.rate_limits ?? d?.payload?.info?.rate_limits;
    const reports = (w) => w && typeof w.used_percent === "number";
    if (s && typeof s === "object" && (reports(s.primary) || reports(s.secondary) || s.rate_limit_reached_type || s.spend_control_reached === true)) { snapshot = s; serverSignal = null; }
    const error = d?.payload?.type === "error" ? d.payload : d?.type === "error" ? d : null;
    const detail = error && JSON.stringify(error);
    if (detail && /usage_limit_exceeded/.test(detail)) {
      const credit = detail.match(/workspace_(?:owner|member)_credits_deplet(?:e|ed)/)?.[0];
      serverSignal = `server refusal=usage_limit_exceeded${credit ? ` (${credit})` : ""}`;
    }
  }
  if (!snapshot && !serverSignal) return null;
  snapshot ??= {};
  const windows = [snapshot.primary, snapshot.secondary].filter((w) => w && typeof w.used_percent === "number").map((w) => {
    const left = 100 - w.used_percent;
    const span = windowSpan(w.window_minutes), floor = poolFloorOf(span);
    return { span, used: w.used_percent, left, reset: Number.isFinite(w.resets_at) ? w.resets_at : null, floor, crossed: left <= floor ? "floor" : w.used_percent > POOL_MAX_USED ? "ceiling" : null, exhausted: w.used_percent >= 100 };
  });
  const signal = serverSignal ?? (snapshot.rate_limit_reached_type ? `rate_limit_reached_type=${snapshot.rate_limit_reached_type}` : snapshot.spend_control_reached === true ? "spend_control_reached=true" : null);
  const shown = windows.map((w) => {
    const reset = w.reset === null ? "unknown" : `${new Date(w.reset * 1000).toISOString().slice(0, 16)}Z`;
    const verdict = serverSignal ? "PLAN WINDOW (server refused separately)" : w.exhausted ? "EXHAUSTED" : w.crossed === "floor" ? "AT OR BELOW FLOOR" : w.crossed === "ceiling" ? `PAST THE ${POOL_MAX_USED}% USED CEILING (WARNING)` : "ABOVE FLOOR";
    return `${w.span} ${w.used.toFixed(1)}% used, resets ${reset}; ${w.left.toFixed(1)}% left, floor ${w.floor}% -> ${verdict}`;
  });
  const absent = EXPECTED_SPANS.filter((s) => !windows.some((w) => w.span === s)).map((s) => `${s} absent`);
  return { windows, signal, summary: `codex pool: ${[...shown, ...absent].join(" | ")}${signal ? ` | ${signal}` : ""}` };
}

/** Every rollout file under the Codex home's sessions, by path alone (no file's time orders them). */
function rolloutFiles(home) {
  const files = [];
  const walk = (d, depth) => {
    let es; try { es = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of es) {
      const p = join(d, e.name);
      if (e.isDirectory() && depth < 5) walk(p, depth + 1);
      else if (e.isFile() && /^rollout-.*\.jsonl$/.test(e.name)) files.push(p);
    }
  };
  walk(join(home, ".codex", "sessions"), 0);
  return files;
}

const rateLines = (file) => { try { return readFileSync(file, "utf8").split("\n").filter((line) => line.includes('"rate_limits"') || line.includes("usage_limit_exceeded")); } catch { return []; } };

/** How tightly a reading binds: a signal binds hardest, then the window with the least left. */
const tightness = (pool) => (pool.signal ? Infinity : Math.max(0, ...pool.windows.map((w) => 100 - w.left)));

/**
 * THE POOL READS BY ARRIVAL (no global now): the reading that stands is the one carried by rollouts this launcher had not seen
 * at its last look, and where several arrived together the tightest binds. No rollout arrived: the reading held from the last
 * look stands. No file's time and no clock picks among them; the launcher's own memory of what it saw does
 * (`<home>/.codex/lares-pool-seen.json`, the set of rollout paths and the held lines).
 */
export function arrivedLines(files, seen, read = rateLines) {
  const known = new Set(seen.files ?? []);
  let lines = null, tight = -1;
  for (const file of files) {
    if (known.has(file)) continue;
    const got = read(file), pool = readPool(got);
    if (pool && tightness(pool) > tight) { lines = got; tight = tightness(pool); }
  }
  return { lines: lines ?? seen.held ?? null, seen: { files: [...new Set([...known, ...files])], held: lines ?? seen.held ?? null } };
}

/** The probe turn: one word through the lightest Codex model, so Codex itself writes a fresh pool reading. */
export const PROBE_MODEL = "gpt-6-luna";

/** The Codex readers a preflight takes, under `home` (the forge names LARES_FORGE_HOME; else the passwd home). */
export function realReaders(home = userInfo().homedir) {
  return {
    modelsCache: () => { try { return readFileSync(join(home, ".codex", "models_cache.json"), "utf8"); } catch { return null; } },
    config: () => { try { return readFileSync(join(home, ".codex", "config.toml"), "utf8"); } catch { return null; } },
    rolloutLines: () => {
      const at = join(home, ".codex", "lares-pool-seen.json");
      let seen; try { seen = JSON.parse(readFileSync(at, "utf8")); } catch { seen = {}; }
      const got = arrivedLines(rolloutFiles(home), seen);
      try { writeFileSync(at, JSON.stringify(got.seen)); } catch { /* an unwritable home reads every rollout as arrived next time */ }
      return got.lines;
    },
    // The probe ends when Codex answers it: the vendor holds the pool, so its answer (a reading or a refusal) decides.
    probe: () => new Promise((done) => {
      const child = nodeSpawn("codex", ["exec", "--skip-git-repo-check", "-m", PROBE_MODEL, "Answer with the one word: ok"], { cwd: tmpdir(), env: { ...process.env, HOME: home }, stdio: "ignore" });
      child.once("error", () => done());
      child.once("exit", () => done());
    }),
  };
}

/**
 * THE WAKE HOOK A FORGE CODEX BODY NEEDS (codex.reads.its-stream): a forge body's one line (`lares spirit om …`) reaches its card through
 * the SessionStart om hook its bound `~/.codex/config.toml` seats (`codex.om-hook`, the one script every hand wakes through). A home
 * tended before one-hook-per-event (2026-12-16) still names `lares-codex-om-hook.mjs`, burned there; its guard exits 0 on the absent
 * file, so the body woke with no card and read its line as an unknown tool call (live 2026-12-17 04:50Z, with the seat standing).
 * Answers null where some SessionStart hook names the om script, else why. Pure over the config's text.
 */
export const CODEX_WAKE_SCRIPT = "lares-om-hook.mjs";
export function codexWakeHookWhy(text) {
  if (typeof text !== "string") return "no Codex config.toml stands in the forge's home";
  const commands = [];
  let table = "";
  for (const line of text.split("\n")) {
    const header = /^\s*(\[\[?[^\]]+\]\]?)\s*(#.*)?$/.exec(line);
    if (header) { table = header[1].replace(/\s+/g, ""); continue; }
    if (table !== "[[hooks.SessionStart.hooks]]") continue;
    const m = /^\s*command\s*=\s*("(?:[^"\\]|\\.)*")\s*$/.exec(line);
    if (m) { try { commands.push(JSON.parse(m[1])); } catch { commands.push(m[1]); } }
  }
  if (commands.some((c) => c.includes(`/${CODEX_WAKE_SCRIPT}`))) return null;
  const named = [...new Set(commands.flatMap((c) => c.match(/[A-Za-z0-9._-]+\.mjs/g) ?? []))];
  return named.length === 0 ? "its SessionStart seats no hook" : `its SessionStart hook names ${named.join(", ")}, never ${CODEX_WAKE_SCRIPT}`;
}

/** Read the Codex pool and model cache immediately before launch; refuses by name, else answers nothing. */
export async function codexPreflight(model, readers) {
  // A reader set that holds no config read (a lanai room's home holds no hook) reads no wake hook.
  if (typeof readers.config === "function") {
    const why = codexWakeHookWhy(readers.config());
    if (why !== null) throw new LaunchRefused("codex-wake-hook-unseated", `codex-wake-hook-unseated: ${why}, so a Codex body would wake on its bare line with no card and land nothing; nothing started. The operator tends the home: \`lares home tend item=codex.om-hook,codex.hum-exit,codex.hum-compaction\``);
  }
  if (model !== null) {
    let cache;
    try { cache = JSON.parse(readers.modelsCache() ?? "null"); } catch { cache = null; }
    if (!cache?.models?.some((entry) => entry.slug === model)) throw new LaunchRefused("codex-model-unknown", `codex-model-unknown: the cache names no model ${model}; nothing started. Refresh Codex's models cache or name a model it holds.`);
  }
  let pool;
  try { pool = readPool(readers.rolloutLines()); } catch { pool = null; }
  if (!pool) throw new LaunchRefused("codex-pool-unavailable", "codex-pool-unavailable: no readable pool record answered; nothing started. Wait for a recorded Codex pool reading.");
  // A reading that refuses gets one probe turn: Codex writes a fresh reading, and that arrival alone decides. A probe that
  // writes none leaves the held reading standing, so the refusal stands; no clock ever reads a window as past.
  const refuses = (p) => p.signal !== null || p.windows.some((window) => window.left <= window.floor);
  if (refuses(pool) && typeof readers.probe === "function") {
    await readers.probe();
    let fresh;
    try { fresh = readPool(readers.rolloutLines()); } catch { fresh = null; }
    if (fresh) pool = fresh;
  }
  const low = pool.windows.find((window) => window.left <= window.floor);
  if (pool.signal || low) throw new LaunchRefused("codex-pool-floor", `codex-pool-floor: ${pool.summary}; nothing started. Wait for the affected window to reset.`);
}


/** A bearing as one file or branch word: its dots read `_`, which no term carries, so two bearings never collide. */
export const bearingWord = (bearing) => String(bearing).replaceAll(".", "_");

/**
 * Start the process, detached, and answer once it stands or fails to: `{pid}` on the child's `spawn` event, a refusal
 * (`launch-cap-absent`) where the host holds no such binary, (`launch-workdir-absent`) where it holds no such directory,
 * (`launch-log-unwritable`) where the log takes no append. The child outlives this tool; its output appends to `log` where one
 * rides (its directory made where absent; the forge names the bench's own), else lands nowhere. A named log opens with a start
 * line and closes with the body's exit code and signal, written while this launcher stands (the forge's server always does), so no
 * body exits silently.
 */
/**
 * ONE CLAUDE PROJECT PER REPO (operator, 2026-12-14): every claude-cli body on one repo keys its transcripts under one project,
 * never one per bench. A bench stands as a worktree of the forge realm's mirror, so its `.git` file names the mirror
 * (`gitdir: …/repos/<slug>.git/worktrees/<bench>`), and the mirror's slug names the project. Claude Code keys by that name only
 * when the launch sets both `CLAUDE_CONFIG_DIR` (the shared home the forge binds) and `CLAUDE_CODE_PROJECT_DIR_NAME` (1-64 of
 * letters, digits, `-`, `_`), read once from the shell env (probed on 2.1.346: the name alone keys nothing). Auto memory runs off
 * for bodies: memory lives in the Lararium, and a body's carry lands in its shrine. These ride as the harness's own variables,
 * no knob the house tends. A cwd that holds no mirror worktree (a host launch) keys as Claude Code always does, by its cwd.
 */
// The body's Claude home follows the process's own HOME (the forge sets /home/forge, where its login rests); the passwd entry
// names the image user's empty home (/home/node), and a body launched there wakes logged out.
export function claudeProjectEnv(cwd, { readGitFile = (dir) => readFileSync(join(dir, ".git"), "utf8"), home = process.env.HOME?.trim() || userInfo().homedir } = {}) {
  let pointer;
  try { pointer = readGitFile(cwd); } catch { return {}; }
  const mirror = /^gitdir:\s*(.+?)\/worktrees\/[^/]+\s*$/m.exec(pointer)?.[1];
  const slug = mirror?.split("/").pop()?.replace(/\.git$/, "").replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 64);
  if (!slug) return {};
  return { CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR?.trim() || join(home, ".claude"), CLAUDE_CODE_PROJECT_DIR_NAME: slug, CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" };
}

export async function launch(plan, opts = {}, deps = {}) {
  if (plan.cap === "codex-cli") {
    // A lanai room's Codex home holds no hook (its card rides the turn): the forge home's hook is read for a forge body alone.
    const readers = deps.codexReaders ?? realReaders(process.env.LARES_FORGE_HOME || undefined);
    await codexPreflight(plan.model, plan.doorsOnly ? { ...readers, config: undefined } : readers);
  }
  return start(plan, opts, deps);
}

/** Why a start failed, named for what the kernel said: words too long for one command, or a binary that answers nothing. Pure. */
export function startRefusal(bin, error) {
  const said = String(error?.message ?? error);
  if (error?.code === "E2BIG" || /\bE2BIG\b/.test(said)) return new LaunchRefused("launch-words-too-long", `launch-words-too-long: \`${bin}\` started nothing: its command carries more words than this host takes (${said}). The binary stands well; shorten what rides the command.`);
  return new LaunchRefused("launch-cap-absent", `launch-cap-absent: \`${bin}\` started nothing on this host (${said}). Check the binary: \`command -v ${bin}\``);
}

function start(plan, { cwd = process.cwd(), log = null } = {}, deps = {}) {
  const spawn = deps.spawn ?? nodeSpawn;
  const holdsDir = deps.holdsDir ?? ((dir) => { try { return statSync(dir).isDirectory(); } catch { return false; } });
  const openLog = deps.openLog ?? ((file) => { mkdirSync(dirname(file), { recursive: true }); return openSync(file, "a"); });
  if (!holdsDir(cwd)) return Promise.reject(new LaunchRefused("launch-workdir-absent", `launch-workdir-absent: this host holds no directory at ${cwd}, so nothing started. Make it, or wake it again so the forge cuts a bench: \`lares get title=lar:///engine.msg.wakes\` reads the line`));
  let out = "ignore";
  if (log !== null) {
    try { out = openLog(log); }
    catch (error) { return Promise.reject(new LaunchRefused("launch-log-unwritable", `launch-log-unwritable: the log ${log} took no append (${String(error?.message ?? error)}), so nothing started. Name a file this host writes: log=/absolute/file`)); }
  }
  // An injected spawn answers a pid that may name a stranger on this host, so only a real spawn reaches the kernel by default.
  const yieldTo = deps.setPriority ?? (deps.spawn ? () => {} : setPriority);
  return new Promise((resolve, reject) => {
    let child;
    let words = "ignore";
    const done = () => { for (const fd of [words, out]) if (typeof fd === "number") closeSync(fd); };
    const startless = (error) => { done(); reject(startRefusal(plan.bin, error)); };
    try { words = plan.turn === null ? "ignore" : turnFd(plan.turn); child = spawn(plan.bin, plan.argv, { cwd, detached: true, stdio: [words, out, out], env: { ...process.env, ...(plan.cap === "claude-cli" ? claudeProjectEnv(cwd, deps.projectReaders) : {}), ...bodyEnvOf(plan) } }); }
    catch (error) { startless(error); return; }
    child.once("error", startless);
    child.once("spawn", () => {
      // A CREST OUTRANKS A BODY: everyone waits on a landing and nobody on one stream's test run, so a body and all it starts take
      // the processor only where the forge and its crest leave it free. A host that refuses the word leaves the body as it stands.
      try { yieldTo(child.pid, BODY_NICE); } catch { /* the body runs on at the launcher's own priority */ }
      if (typeof out === "number") writeSync(out, `== body start ${plan.address} cap=${plan.cap} pid=${child.pid ?? "unknown"}\n`);
      done();
      if (log !== null) child.once("exit", (code, signal) => { try { appendFileSync(log, `== body exit ${plan.address} code=${code ?? "none"} signal=${signal ?? "none"}\n`); } catch { /* the log took no append; the stream above stands */ } });
      // THE FORGE WAITS ON ITS OWN CHILDREN: the launcher standing (the forge always does) hears the body end, and says so.
      if (typeof deps.exited === "function") child.once("exit", (code, signal) => deps.exited(code, signal));
      child.unref?.();
      resolve({ pid: child.pid ?? null, log });
    });
  });
}

/** The bench's own path as Codex keys it (its real path), or the path as named where none resolves. */
const benchPathOf = (dir) => { try { return realpathSync(dir); } catch { return dir; } };

/** The launch's words, each `name=value` (alpha law: no `--flag` rides a house tool); a value keeps every `=` after the first. */
const LAUNCH_WORDS = { cap: "cap", prompt: "prompt", model: "model", cwd: "cwd", log: "log", breath: "breath" };
const USAGE = "usage: node tools/summon-launch.mjs cap=<cap> prompt='<the one line>' [model=<slug>] [cwd=<dir>] [log=<file>] [doors-only=true] [dry-run=true]";

function parse(argv) {
  const o = { cap: null, prompt: null, model: null, cwd: null, log: null, breath: null, doorsOnly: false, dryRun: false };
  for (const a of argv) {
    const eq = a.indexOf("=");
    const name = eq > 0 ? a.slice(0, eq) : null;
    const value = eq > 0 ? a.slice(eq + 1) : null;
    if ((name === "doors-only" || name === "dry-run") && (value === "true" || value === "false")) {
      o[name === "doors-only" ? "doorsOnly" : "dryRun"] = value === "true";
      continue;
    }
    if (name === null || !Object.hasOwn(LAUNCH_WORDS, name)) throw new LaunchRefused("usage", `${USAGE} (got "${a}")`);
    o[LAUNCH_WORDS[name]] = value;
  }
  return o;
}

export async function run(argv, deps = {}) {
  const say = deps.out ?? ((line) => process.stdout.write(`${line}\n`));
  try {
    const o = parse(argv);
    // A dry run spawns nothing and reads nothing.
    const card = o.dryRun || wakeOfLine(o.prompt) === null ? null : await cardOf(o.prompt, deps.card ?? {});
    const plan = launchPlan({ ...o, card, cwd: benchPathOf(o.cwd ?? process.cwd()) });
    if (o.dryRun) { say(JSON.stringify({ ok: true, dryRun: true, cap: plan.cap, argv: [plan.bin, ...plan.argv], turn: plan.turn })); return 0; }
    const started = await launch(plan, { cwd: o.cwd ?? process.cwd(), log: o.log }, deps);
    say(JSON.stringify({ ok: true, cap: plan.cap, pid: started.pid, ...(started.log == null ? {} : { log: started.log }), argv: [plan.bin, ...plan.argv] }));
    return 0;
  } catch (error) {
    if (!(error instanceof LaunchRefused)) throw error;
    say(JSON.stringify({ ok: false, code: error.code, message: error.message }));
    return 2;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await run(process.argv.slice(2));
