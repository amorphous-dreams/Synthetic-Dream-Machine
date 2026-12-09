#!/usr/bin/env node
/**
 * summon-launch — the house's launch cap: one host process started under one hash-pinned shrine (charter collapse, 2026-12-06).
 *
 *   node tools/summon-launch.mjs --cap claude-cli --prompt '<the one line>' [--model <slug>] [--allowed-tools <rules>] [--cwd <dir>] [--log <file>] [--dry-run]
 *
 * A launch cap gates a host process, so it stands here beside the floor; everything a wiki can hold (the shrine pin, the launch
 * envelope on the stream's first entry, the edge) stands in `@lararium/mesh/spirit-summons` and `lares spirit summon`, which
 * hands this tool the values that entry carries.
 *
 * THE CAP CARRIES ONE LINE AND A MODEL, NOTHING ELSE. The prompt reads
 *   wake as <pet> (<pet>:<grant>/<bearing>): lares spirit om <pet> shrine=<lar uri>@<64 hex> bearing=<bearing> [face=<N>]
 * and any other prompt refuses (`launch-prompt-malformed`), so no brief rides the harness: the instance reads its seed, its card
 * and its affordances from the house. `WAKE_LINE` carries the same pattern as the mesh core's (`spirit-summons.ts`); this
 * tool's suite reads that source and the core's suite runs its `wakeLine` through `launchPlan`, so neither drifts alone.
 *
 * THE REACH RIDES IN FROM THE HOUSE. A headless process holds no hand to answer a permission ask, so a tool its settings never
 * allowed gets denied. `lares spirit summon` resolves the instance's reach (the guest's reach, the one table `GUEST_REACH` in
 * the mesh core, as the summons's `allowed-tools` narrowed or widened it) and hands it here as
 * `--allowed-tools <rules>`, which passes through to the binary exactly; this tool keeps no table of its own, so the reach
 * widens in one place. A bare run naming none passes no permission flag. A value outside `ALLOWED_TOOLS` refuses
 * `launch-allowed-tools-malformed`. The cap passes no permission mode and skips no check.
 *
 *   codex-cli    `codex exec [-m <slug>] -c approval_policy="never" --skip-git-repo-check -s danger-full-access <the one line>`,
 *                detached, in `--cwd`, as claude-cli runs
 *   claude-cli   `claude -p <the one line> [--allowedTools <rules>] [--model <slug>]`, detached, in `--cwd` (default: the
 *                caller's; a directory the host holds none of refuses `launch-workdir-absent`), its stream appended to `--log`
 *
 * It prints one JSON line: `{"ok":true,"cap":…,"pid":…,"log":…,"argv":[…]}` (`log` where a named or held log takes the stream), or `{"ok":false,"code":…,"message":…}` with exit 2.
 * `--dry-run` prints the argv and spawns nothing. Every reader injects (`deps.spawn`), so a test starts no model.
 */
import { spawn as nodeSpawn } from "node:child_process";
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, statSync, writeFileSync, writeSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readPool, realReaders } from "./launch-codex.mjs";

// The bench's AGENTS.override.md links the boot seed (about 42 KB); Codex's default project-doc budget (32 KB) cut its tail for every body (forge-bodies-finish, 2026-12-03).
const CODEX_DOC_BYTES = 65536;
// A seated body treated its handback as the finish line and left edits uncommitted or the work unstarted (forge-bodies-finish, 2026-12-03).
/** An unseated body's last line: its orders name its task, never the environment sheet read just before (three Opus wakes took
 * that sheet for their task, 2026-12-08). */
/** The operator's environment sheet, read through the door: the forge binds no herm projection. */
export const ENVIRONMENT_LINE = "lares get title=lar:///ha.ka.ba/herm/operator-environment recipe=herm";
// Orders address the Spirit, never a number or a stream: the body works the shrine's newest block (spirit-names#3, addendum).
const ORDERS_LINE = "Then read your shrine's #/orders and work the newest block on it: the orders, never the environment sheet above, name your task.";
const FINISH_LINE = "Finish the work before any handback: edit, build the package you touch, run the focused test, commit on the bench branch, push without force, and queue the crest; a handback before landing names its external blocker.";
/** The one line a launch carries (the mesh core's `wakeLine` writes it). */
export const WAKE_LINE = /^wake as ([a-z0-9][a-z0-9-]{0,62}) \(([a-z0-9][a-z0-9-]{0,62}):(writer|reader|surveyor)\/([a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*)\): lares spirit om ([a-z0-9][a-z0-9-]{0,62}) shrine=(lar:\/\/\/[^\s@]+)@([0-9a-f]{64}) bearing=([a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*)(?: face=(0|[1-9][0-9]{0,5}))?$/;
/** A model's slug: it leads with a letter or digit, so it never reads as a flag. */
export const MODEL_SLUG = /^[A-Za-z0-9][A-Za-z0-9._:[\]-]{0,63}$/;

/** The tool rules a summons names (the mesh core carries the same pattern): comma-joined `Tool` or `Tool(spec)`, so the value rides one argv word and never reads as a flag. */
export const ALLOWED_TOOLS = /^[A-Za-z][A-Za-z0-9_]{0,63}(?:\([^(),\n]{1,200}\))?(?:,[A-Za-z][A-Za-z0-9_]{0,63}(?:\([^(),\n]{1,200}\))?){0,63}$/;

/** Each launch cap: the binary it starts and the argv it builds from the one line and the model. */
export const LAUNCH_CAPS = {
  // A Claude body reads its project's settings alone: the operator's own (user) settings carry the familiar's hooks at host paths.
  // The forge binds one projection, its own realm (the smithy wears only its own room); a body reads the rest through the door.
  "claude-cli": { bin: "claude", argv: (prompt, model, allowedTools) => ["-p", prompt, "--setting-sources", "project,local", "--add-dir", "/lar/projections/realms/forge", ...(allowedTools ? ["--allowedTools", allowedTools] : []), ...(model ? ["--model", model] : [])] },
  // A Codex seat wakes from the same one line: it runs unwalled (operator ruling 2026-11-29, no sandbox) and answers no
  // approval ask, so a headless run never stalls; its reach rides the house's doors, never a tool list (Codex reads none).
  // Copilot starts only doors-only (the lanai launch); its plan refuses a bare launch by name.
  "copilot-cli": { bin: "copilot", argv: () => { throw new LaunchRefused("launch-copilot-doors-only", "launch-copilot-doors-only: a Copilot launch runs doors-only; nothing started. Name it: --doors-only"); } },
  "codex-cli": { bin: "codex", argv: (prompt, model) => ["exec", ...(model ? ["-m", model] : []), "-c", 'approval_policy="never"', "--skip-git-repo-check", "-s", "danger-full-access", "-c", `project_doc_max_bytes=${CODEX_DOC_BYTES}`, prompt] },
};

/** The one MCP server a doors-only body mounts: the house's own door, through `lares mcp aho`. */
export const LARES_ONLY = { mcpServers: { lares: { command: "lares", args: ["mcp", "aho"] } } };

/**
 * THE LANAI LAUNCH (a reader or surveyor seats at place=lanai with no bench): each harness starts with the lares door and no shell or file tool.
 *   claude-cli   `--strict-mcp-config --mcp-config <lares only> --tools ""`, the door's tools allowed as `mcp__lares`
 *   codex-cli    `-c features.shell_tool=false` plus the lares server by `-c mcp_servers.lares.*`, sandbox `read-only`
 *   copilot-cli  `--available-tools lares --additional-mcp-config <lares only>`, no built-in MCP server, no ask
 * Each takes the seed in its system slot (Copilot has none, so the seed leads its prompt).
 */
const DOORS_ONLY = {
  "claude-cli": (prompt, model) => ["-p", prompt, "--setting-sources", "project,local", "--strict-mcp-config", "--mcp-config", JSON.stringify(LARES_ONLY), "--tools", "", "--allowedTools", "mcp__lares", ...(model ? ["--model", model] : [])],
  "codex-cli": (prompt, model) => ["exec", ...(model ? ["-m", model] : []), "-c", 'approval_policy="never"', "-c", "features.shell_tool=false", "-c", 'mcp_servers.lares.command="lares"', "-c", 'mcp_servers.lares.args=["mcp","aho"]', "--skip-git-repo-check", "-s", "read-only", prompt],
  "copilot-cli": (prompt, model) => ["-p", prompt, ...(model ? ["--model", model] : []), "--no-ask-user", "--no-auto-update", "--disable-builtin-mcps", "--additional-mcp-config", JSON.stringify(LARES_ONLY), "--available-tools", "lares", "--allow-tool", "lares"],
};

export class LaunchRefused extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

/** The command a launch runs, checked: a cap this table names, the one line, a model slug. */
export function launchPlan({ cap, prompt, model = null, allowedTools = null, doorsOnly = false, seated = false }) {
  const held = Object.hasOwn(LAUNCH_CAPS, cap ?? "") ? LAUNCH_CAPS[cap] : null;
  if (held === null) throw new LaunchRefused("launch-cap-unknown", `launch-cap-unknown: this host holds ${Object.keys(LAUNCH_CAPS).join(", ")}, and the launch names "${cap ?? ""}"; nothing started. Name one: --cap ${Object.keys(LAUNCH_CAPS)[0]}`);
  const m = WAKE_LINE.exec(prompt ?? "");
  if (m === null || m[1] !== m[2] || m[1] !== m[5] || m[4] !== m[8]) throw new LaunchRefused("launch-prompt-malformed", "launch-prompt-malformed: a launch carries the one wake line alone (`wake as <pet> (<pet>:<grant>/<bearing>): lares spirit om <pet> shrine=<uri>@<hash> bearing=<bearing>`); nothing started. Start a stream under a pinned shrine: `lares spirit summon <pet> shrine=<uri>@<hash> bearing=<ha.ka.ba>`");
  if (model !== null && !MODEL_SLUG.test(model)) throw new LaunchRefused("launch-model-malformed", "launch-model-malformed: --model names a slug (letters, digits, `.`, `_`, `:`, `-`); nothing started. Name the model as the summons does: --model <slug>");
  if (allowedTools !== null && !ALLOWED_TOOLS.test(allowedTools)) throw new LaunchRefused("launch-allowed-tools-malformed", "launch-allowed-tools-malformed: --allowed-tools names comma-joined tool rules (`Tool` or `Tool(spec)`, no blank line, no nested parenthesis); nothing started. Summon again naming them: `lares spirit summon <pet> shrine=<uri>@<hash> bearing=<ha.ka.ba> allowed-tools='Bash(lares:*)'`");
  const seed = readFileSync(new URL("../bags/lares/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  const ref = `${m[6]}@${m[7]}`;
  const aim = `<<~ set lares=` + "`aim`" + ` from=` + "`" + ref + "`" + ` to=` + "`" + m[6] + "`" + ` ooda-ha=` + "`5/declare-glyphs`" + ` drift-ward=` + "`the shrine's orders name the work to read`" + `>>`;
  // A seated body with a shell reads its card first: the card answers at once, while the om read runs past ten seconds and a
  // tool that yields early (Codex's exec at 10s) would leave the body unaware of its seat (forge-body-runs, 2026-12-03).
  const card = seated && !doorsOnly ? `cat "$LARES_SEAT_CARD"\n` : "";
  const wake = `${aim}\n${card}${prompt.slice(prompt.indexOf(": ") + 2)}\n${ENVIRONMENT_LINE}\n${seated && !doorsOnly ? FINISH_LINE : ORDERS_LINE}`;
  const argv = doorsOnly ? DOORS_ONLY[cap](cap === "copilot-cli" ? `${seed}\n\n${wake}` : wake, model) : held.argv(wake, model, allowedTools);
  argv.unshift(...(cap === "claude-cli" ? ["--append-system-prompt", seed] : []));
  if (cap === "codex-cli") argv.splice(1, 0, "-c", `instructions=${JSON.stringify(seed)}`);
  return { cap, bin: held.bin, argv, model, pet: m[1], bearing: m[4], address: `${m[1]}:${m[3]}/${m[4]}`, shrine: ref };
}

/** Read the existing Codex pool and model cache immediately before launch. */
export function codexPreflight(model, readers) {
  if (model !== null) {
    let cache;
    try { cache = JSON.parse(readers.modelsCache() ?? "null"); } catch { cache = null; }
    if (!cache?.models?.some((entry) => entry.slug === model)) throw new LaunchRefused("codex-model-unknown", `codex-model-unknown: the cache names no model ${model}; nothing started. Refresh Codex's models cache or name a model it holds.`);
  }
  let pool;
  try { pool = readPool(readers.rolloutLines()); } catch { pool = null; }
  if (!pool) throw new LaunchRefused("codex-pool-unavailable", "codex-pool-unavailable: no readable pool record answered; nothing started. Wait for a recorded Codex pool reading.");
  const low = pool.windows.find((window) => window.left <= window.floor);
  if (pool.signal || low) throw new LaunchRefused("codex-pool-floor", `codex-pool-floor: ${pool.summary}; nothing started. Wait for the affected window to reset.`);
}


/** The seat card a bench holds (`<bench>/.lares/seat`), named as the env a seated body carries (LARES_SEAT_CARD); none where the cwd holds no card. */
export function seatCardEnv(cwd) {
  const card = join(cwd, ".lares", "seat");
  return existsSync(card) ? { LARES_SEAT_CARD: card } : {};
}

/** A bearing as one file or branch word: its dots read `_`, which no term carries, so two bearings never collide. */
export const bearingWord = (bearing) => String(bearing).replaceAll(".", "_");
/** The held log beside a seat: `<card dir>/body-<pet>-<bearing word>.log`, where the launch names a card or its cwd holds one; null otherwise. */
export function heldLogOf(plan, cwd, seatCard = null) {
  const card = seatCard ?? seatCardEnv(cwd).LARES_SEAT_CARD ?? null;
  return card === null ? null : join(dirname(card), `body-${plan.pet}-${bearingWord(plan.bearing)}.log`);
}

/**
 * Start the process, detached, and answer once it stands or fails to: `{pid}` on the child's `spawn` event, a refusal
 * (`launch-cap-absent`) where the host holds no such binary, (`launch-workdir-absent`) where it holds no such directory,
 * (`launch-log-unwritable`) where the log takes no append. The child outlives this tool; its output appends to `log` where one
 * rides (its directory made where absent), else to the held log beside its seat (`heldLogOf`), else lands nowhere. A held or
 * named log opens with a start line and closes with the body's exit code and signal, written while this launcher stands (the
 * forge's server always does), so no seated body exits silently.
 */
export function launch(plan, { cwd = process.cwd(), log = null, seatCard = null, seatCardText = null } = {}, deps = {}) {
  if (plan.cap === "codex-cli") {
    try { codexPreflight(plan.model, deps.codexReaders ?? realReaders(process.env.LARES_FORGE_HOME)); }
    catch (error) { return Promise.reject(error); }
  }
  const spawn = deps.spawn ?? nodeSpawn;
  const holdsDir = deps.holdsDir ?? ((dir) => { try { return statSync(dir).isDirectory(); } catch { return false; } });
  const openLog = deps.openLog ?? ((file) => { mkdirSync(dirname(file), { recursive: true }); return openSync(file, "a"); });
  if (!holdsDir(cwd)) return Promise.reject(new LaunchRefused("launch-workdir-absent", `launch-workdir-absent: this host holds no directory at ${cwd}, so nothing started. Make it, or summon again so the forge cuts a bench: \`lares spirit summon <pet> shrine=<uri>@<hash> bearing=<ha.ka.ba>\``));
  let out = "ignore";
  if (seatCard !== null && seatCardText !== null) {
    try { mkdirSync(dirname(seatCard), { recursive: true }); writeFileSync(seatCard, Buffer.from(seatCardText, "base64url").toString("utf8")); }
    catch (error) { return Promise.reject(new LaunchRefused("launch-seat-card-unwritable", `launch-seat-card-unwritable: the card ${seatCard} took no write (${String(error?.message ?? error)}), so nothing started. Name a path this host writes: --seat-card /absolute/path`)); }
  }
  const held = log === null ? heldLogOf(plan, cwd, seatCard) : null;
  if (held !== null) {
    try { out = openLog(held); log = held; }
    catch (error) { return Promise.reject(new LaunchRefused("launch-held-log-unwritable", `launch-held-log-unwritable: the held log ${held} beside the seat took no append (${String(error?.message ?? error)}), so nothing started. Make its directory writable, or name the card where a bench stands: --seat-card /absolute/path`)); }
  } else if (log !== null) {
    try { out = openLog(log); }
    catch (error) { return Promise.reject(new LaunchRefused("launch-log-unwritable", `launch-log-unwritable: the log ${log} took no append (${String(error?.message ?? error)}), so nothing started. Summon again naming a file this host writes: \`lares spirit summon <pet> shrine=<uri>@<hash> bearing=<ha.ka.ba> log=/absolute/file\``)); }
  }
  return new Promise((resolve, reject) => {
    let child;
    const done = () => { if (typeof out === "number") closeSync(out); };
    try { child = spawn(plan.bin, plan.argv, { cwd, detached: true, stdio: ["ignore", out, out], env: { ...process.env, LARES_SUMMONED: plan.pet, ...seatCardEnv(cwd), ...(seatCard === null ? {} : { LARES_SEAT_CARD: seatCard }) } }); }
    catch (error) { done(); reject(new LaunchRefused("launch-cap-absent", `launch-cap-absent: \`${plan.bin}\` started nothing on this host (${String(error?.message ?? error)}). Check the binary: \`command -v ${plan.bin}\``)); return; }
    child.once("error", (error) => { done(); reject(new LaunchRefused("launch-cap-absent", `launch-cap-absent: \`${plan.bin}\` started nothing on this host (${String(error?.message ?? error)}). Check the binary: \`command -v ${plan.bin}\``)); });
    child.once("spawn", () => {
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

function parse(argv) {
  const o = { cap: null, prompt: null, model: null, allowedTools: null, cwd: null, log: null, seatCard: null, seatCardText: null, doorsOnly: false, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") { o.dryRun = true; continue; }
    if (a === "--doors-only") { o.doorsOnly = true; continue; }
    const key = { "--cap": "cap", "--prompt": "prompt", "--model": "model", "--allowed-tools": "allowedTools", "--cwd": "cwd", "--log": "log", "--seat-card": "seatCard", "--seat-card-text": "seatCardText" }[a];
    if (key === undefined || i + 1 >= argv.length) throw new LaunchRefused("usage", `usage: node tools/summon-launch.mjs --cap <cap> --prompt '<the one line>' [--model <slug>] [--allowed-tools <rules>] [--cwd <dir>] [--log <file>] [--doors-only] [--seat-card <path> [--seat-card-text <base64url>]] [--dry-run] (got "${a}")`);
    o[key] = argv[++i];
  }
  return o;
}

export async function run(argv, deps = {}) {
  const say = deps.out ?? ((line) => process.stdout.write(`${line}\n`));
  try {
    const o = parse(argv);
    if (o.seatCard !== null && !/^\/[^\s\n]*$/.test(o.seatCard)) throw new LaunchRefused("launch-seat-card-malformed", "launch-seat-card-malformed: --seat-card names an absolute path with no blank (`<bench>/.lares/seat`); nothing started. Name the card the seat holds: --seat-card /absolute/path");
    const plan = launchPlan({ ...o, seated: o.seatCard !== null || seatCardEnv(o.cwd ?? process.cwd()).LARES_SEAT_CARD !== undefined });
    if (o.dryRun) { say(JSON.stringify({ ok: true, dryRun: true, cap: plan.cap, argv: [plan.bin, ...plan.argv] })); return 0; }
    const started = await launch(plan, { cwd: o.cwd ?? process.cwd(), log: o.log, seatCard: o.seatCard, seatCardText: o.seatCardText }, deps);
    say(JSON.stringify({ ok: true, cap: plan.cap, pid: started.pid, ...(started.log == null ? {} : { log: started.log }), argv: [plan.bin, ...plan.argv] }));
    return 0;
  } catch (error) {
    if (!(error instanceof LaunchRefused)) throw error;
    say(JSON.stringify({ ok: false, code: error.code, message: error.message }));
    return 2;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await run(process.argv.slice(2));
