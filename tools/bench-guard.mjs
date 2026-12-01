#!/usr/bin/env node
/**
 * bench-guard — a Claude Code PreToolUse(Bash) hook: A SPIRIT CHECKS ITS OWN WORK, AND THE FLOOR PACES THE CHURN. A tasked
 * spirit runs the checks that write little (operator, 2026-11-28: "Spirits checking their own work. APPROVED"); the runs that
 * churn the host's virtual disk (the cause of both WSL VHD crashes, 2026-11-25) still go through the floor, and their refusal
 * names that cure. mandate/floor-gate-1; research/test-floor-proposal §1b.
 *
 * WHERE IT RUNS: `lares home tend` seats it for every Claude session (the reality tunnel's `claude.bench-guard-hook` row runs
 * packages/lares-cli/.claude-plugin/hooks/lares-bench-guard-hook.mjs, which hands each Bash call to the guard of the
 * checkout the session works in); `lares rite tend` seats the Codex and Copilot rows the same way.
 *
 * ── WHAT A SPIRIT RUNS ITSELF (each writes little or nothing) ───────────────────────────────────
 *   typecheck      `tsc --noEmit …` (no build, no `--incremental` but `false`, no watch), through `npx`/`pnpm exec` too, and
 *                  one package's `typecheck` / `typecheck:tests` script (`pnpm --filter <pkg> typecheck`, `pnpm -C <dir> …`,
 *                  or bare inside a package): every package config sets `--noEmit` and none sets `incremental`, so tsc
 *                  writes no byte; `tools/typecheck-witness.sh` and `tools/typecheck-tests-witness.sh` walk the packages
 *                  ONE AT A TIME the same way.
 *   syntax         `node --check <file>`: reads one file.
 *   tool tests     `node --test tools/<file>.test.mjs …` over named files: a tool test writes its fixtures under the OS temp
 *                  dir; the VESSEL ones (`tools/vessel-tests.json`) stand real houses and stay paced.
 *   unit tests     one package's vitest over named files (`npx vitest run <a.test.ts …>` inside the package, `pnpm exec vitest
 *                  run …`, `pnpm --filter <pkg> test -- <files>`), at most MAX_FILES, never e2e, coverage or watch: the run
 *                  writes vitest's small cache and each worker's scratch house (tools/vitest-scratch-house.mjs).
 *   reads          `--list`, `--help`, `--version`, `--lock-path`, `provision-worktree.mjs --source-only`, and
 *                  `tree-clean-witness.sh --plan`/`--control`.
 * ── WHAT THE FLOOR PACES (refused here with the cure: `node tools/bench-run.mjs -- <command>`, or the landing door
 *    `node tools/door.mjs <sha> land=true`) ──────────────────────────────────────────────────
 *   builds (`pnpm build`, `tsc` that emits, `vite`), installs (`pnpm install`, `npm ci`), whole-package or recursive suites
 *   (`pnpm test`, `vitest run` with no files, `pnpm -r typecheck`), e2e and playwright, `node --test` with no file or a VESSEL
 *   file, provisioning a whole worktree, the battery, the bench gate, `witness-all.sh`, image builds and kūkulu.
 *
 * ── WHO IT REFUSES ──────────────────────────────────────────────────────────────────────────────
 * Claude Code's hook input carries `agent_id` ONLY when the hook fires inside a sub-agent (an Agent-tool worker); the main
 * thread never carries it, even in an `--agent` session (read off the installed harness, 2.1.332: "Use this field (not
 * agent_type) to distinguish subagent calls from main-thread calls"). So a call carrying a non-empty `agent_id` stands a
 * tasked spirit's, and a paced verb in it refuses; a main-thread call (the familiar) passes. A seat the harness never wraps
 * (a Codex seat, a hand-typed shell, a headless `claude -p` lane) meets the TOOL WALL instead: the heaviest tools refuse to
 * run outside a held run on the floor (`tools/bench-lock.mjs`), so this hook stays the early, polite wall and never the only one.
 *
 * ── HOW IT READS A COMMAND ──────────────────────────────────────────────────────────────────────
 * stash-guard's quote-aware lexer: every word, `bash -c`, `eval`, `$( )`, backticks, heredocs fed to a shell. EVERY word
 * position that RUNS a program opens a check: the lead word, the program a wrapper runs (`xargs pnpm test`, `sudo docker
 * build`, `timeout 600 node --test`, `flock <file> pnpm build`) and the program `find -exec` runs; a word elsewhere
 * (`git log --grep vitest`, `cat node_modules/.bin/tsc`) names data and passes. A quoted string stays one word (`rg 'pnpm
 * test'`, a commit message, pass). A `cd <dir>` earlier in the line moves the directory a bare `pnpm typecheck` reads: at a
 * workspace root (a `pnpm-workspace.yaml` stands there) it runs every package, so it paces.
 *
 * ── WHICH WAY IT FAILS ──────────────────────────────────────────────────────────────────────────
 * For a sub-agent, toward refusal: a command the lexer cannot read refuses where its raw text names a heavy program, and so
 * does a fault inside the guard. For the main thread it always passes: the familiar's floor never jams on the guard.
 * Exit 2 hands the one stderr reason (with its cure) back to the model; exit 0 lets the call run.
 */
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, join, resolve, relative, isAbsolute } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { lex, commandsOf, Unreadable } from './stash-guard.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);
const READ_FLAGS = new Set(['--list', '--help', '-h', '--version', '-v', '-V', '--lock-path']);
/** pnpm options that take the next word as their value. */
const PNPM_VALUED = new Set(['--filter', '-F', '-C', '--dir', '--workspace-concurrency', '--reporter', '--loglevel', '--filter-prod']);
const HEAVY_SCRIPT = /^(build|test|typecheck|vitest|tsc|playwright|e2e)([:._-].*)?$/;
const TYPECHECK_SCRIPT = /^typecheck(:tests)?$/;
const HEAVY_BIN = new Set(['vitest', 'tsc', 'playwright', 'vite', 'tsx']);
const HEAVY_TOOLS_MJS = new Set(['provision-worktree.mjs', 'bench-gate.mjs', 'door.mjs', 'battery-legs.mjs', 'bench-run.mjs']);
const HEAVY_TOOLS_SH = new Set(['battery.sh', 'witness-all.sh', 'tree-clean-witness.sh', 'browser-ci.sh']);
/** A raw command naming any of these, when the lexer cannot read it, refuses for a sub-agent. */
const HEAVY_RAW = /\b(pnpm|npm|npx|vitest|tsc|playwright|docker|kukulu|provision-worktree|bench-gate|bench-run|battery|witness-all)\b|\bdoor\.mjs|node\s+--test/;

/** The most test files one spirit's vitest run names; past it the run reads as a suite and paces. */
export const MAX_FILES = 10;
/** The tool tests that stand real houses (the bench gate's roster, read as data). */
export const VESSEL = (() => {
  try { return new Set(JSON.parse(readFileSync(join(HERE, 'vessel-tests.json'), 'utf8')).vessel.map((v) => v.file)); } catch { return new Set(); }
})();

export const REASON_HEAD = 'bench-guard: paced — this run churns the disk past what a spirit runs alone, so the floor paces it (operator, 2026-11-25; a spirit checks its own work with the light runs, 2026-11-28)';
const OWN_EYES = 'your own eyes: `pnpm --filter <pkg> typecheck` (or `tsc --noEmit -p <tsconfig>`), `node --check <file>`, `node --test tools/<file>.test.mjs`, `npx vitest run <tests/a.test.ts …>` inside one package (named files, at most ' + MAX_FILES + ')';

const name = (w) => basename(String(w).replace(/^\\/, ''));
const rest = (cmd, k) => cmd.slice(k + 1);
const hasRead = (words) => words.some((w) => READ_FLAGS.has(w));
const expandHome = (p) => (p === '~' ? homedir() : p.startsWith('~/') ? join(homedir(), p.slice(2)) : p);
const atWorkspaceRoot = (dir) => { try { return existsSync(join(dir, 'pnpm-workspace.yaml')); } catch { return false; } };

/** A `tsc` argument list that writes nothing: `--noEmit`, no build mode, no watch, no incremental but `false`. */
export function tscLight(args) {
  if (!args.some((w) => w === '--noEmit' || w === '--noEmit=true')) return false;
  for (let i = 0; i < args.length; i++) {
    const w = args[i];
    if (w === '-b' || w === '--build' || w === '-w' || w === '--watch' || w === '--composite' || w === '--composite=true') return false;
    if (w === '--incremental' && args[i + 1] !== 'false') return false;
    if (w === '--incremental=true') return false;
  }
  return true;
}

const TEST_FILE = /^[^*?{}[\]]+\.(test|spec)\.[cm]?[jt]sx?$/;
const VITEST_VALUED = new Set(['--config', '-c', '--root', '-r', '--dir', '--reporter', '--outputFile', '-t', '--testNamePattern', '--project',
  '--environment', '--pool', '--maxWorkers', '--minWorkers', '--testTimeout', '--hookTimeout', '--retry', '--bail', '--mode', '--exclude', '--shard']);
const VITEST_REFUSED = /^(--watch|-w|--ui|--coverage(\..*)?|--browser(\..*)?)(=.*)?$/;

/** A vitest argument list one spirit runs itself: run mode, 1..MAX_FILES named test files, no e2e, coverage, watch or UI.
 *  `runMode` stands true where a package `test` script (`vitest run`) already names the mode. */
export function vitestLight(args, runMode = false) {
  const files = [];
  for (let i = 0; i < args.length; i++) {
    const w = args[i];
    if (w === '--') continue;
    if (VITEST_REFUSED.test(w)) return false;
    if (w === '--run') { runMode = true; continue; }
    if (w.startsWith('-')) {
      const flag = w.split('=')[0];
      const value = w.includes('=') ? w.slice(w.indexOf('=') + 1) : VITEST_VALUED.has(flag) ? args[++i] : undefined;
      if ((flag === '--config' || flag === '-c') && /e2e|live/.test(String(value))) return false;
      continue;
    }
    if (!runMode && files.length === 0 && w === 'run') { runMode = true; continue; }
    files.push(w);
  }
  if (!runMode || files.length === 0 || files.length > MAX_FILES) return false;
  return files.every((f) => TEST_FILE.test(f) && !/(^|\/)e2e\//.test(f));
}

/** A `node --test` argument list one spirit runs itself: named `tools/<file>.test.mjs` files, none on the VESSEL roster. */
const NODE_VALUED = new Set(['--test-name-pattern', '--test-skip-pattern', '--test-reporter', '--test-reporter-destination', '--test-concurrency',
  '--test-timeout', '--import', '--require', '-r', '--loader', '--experimental-loader']);
export function nodeTestLight(args) {
  const files = [];
  for (let i = 0; i < args.length; i++) {
    const w = args[i];
    if (w.startsWith('-')) { if (!w.includes('=') && NODE_VALUED.has(w)) i++; continue; }
    files.push(w);
  }
  return files.length > 0 && files.every((f) => /(^|\/)tools\/[^/*?{}[\]]+\.test\.mjs$/.test(f) && !VESSEL.has(basename(f)));
}

function pnpmHeavy(words, ctx) {
  let j = 0; let filters = 0; let broad = false; let dir = null;
  while (j < words.length && words[j].startsWith('-')) {
    const w = words[j];
    if (w === '-r' || w === '--recursive') broad = true;
    if (w === '--filter' || w === '-F' || w === '--filter-prod') { filters++; if (/[*]|\.\.\./.test(String(words[j + 1]))) broad = true; }
    if (w.startsWith('--filter=')) { filters++; if (/[*]|\.\.\./.test(w)) broad = true; }
    if (w === '-C' || w === '--dir') dir = words[j + 1];
    j += PNPM_VALUED.has(w) ? 2 : 1;
  }
  const sub = words[j];
  if (sub === undefined) return broad ? 'pnpm -r' : null;
  if (READ_FLAGS.has(sub)) return null;
  if (/^(install|i|add|update|up|rebuild|dlx|ci)$/.test(sub)) return `pnpm ${sub}`;
  // One package: one filter, a `-C <dir>`, or a cwd short of the workspace root (where a script runs every package).
  const cwd = dir ? resolve(ctx.cwd, expandHome(dir)) : ctx.cwd;
  const onePackage = !broad && filters <= 1 && (filters === 1 || !atWorkspaceRoot(cwd));
  let script = sub; let args = words.slice(j + 1); let exec = false;
  if (/^(run|run-script|exec|x)$/.test(sub)) {
    exec = sub === 'exec' || sub === 'x';
    let m = j + 1;
    while (m < words.length && words[m].startsWith('-')) m += PNPM_VALUED.has(words[m]) ? 2 : 1;
    script = words[m];
    if (script === undefined) return null;
    args = words.slice(m + 1);
  }
  const bin = name(script);
  if (exec || HEAVY_BIN.has(bin)) {
    if (bin === 'tsc') return onePackage && tscLight(args) ? null : `pnpm ${sub} tsc`;
    if (bin === 'vitest') return onePackage && vitestLight(args) ? null : `pnpm ${sub} vitest`;
    return HEAVY_BIN.has(bin) ? `pnpm ${sub} ${bin}` : null;
  }
  if (TYPECHECK_SCRIPT.test(script)) return onePackage ? null : `pnpm ${script} (every package)`;
  if (script === 'test' || script === 't') return onePackage && vitestLight(args, true) ? null : `pnpm ${script} (a whole suite)`;
  if (HEAVY_SCRIPT.test(script)) return `pnpm ${sub === script ? '' : `${sub} `}${script}`;
  return null;
}

function npmHeavy(words) {
  const sub = words.find((w) => !w.startsWith('-'));
  if (sub === undefined) return null;
  if (/^(ci|install|i|test|t|rebuild|exec|x)$/.test(sub)) return `npm ${sub}`;
  if (/^(run|run-script)$/.test(sub)) {
    const target = words.slice(words.indexOf(sub) + 1).find((w) => !w.startsWith('-'));
    if (target !== undefined && HEAVY_SCRIPT.test(target)) return `npm run ${target}`;
  }
  return null;
}

function nodeHeavy(words) {
  if (words.some((w) => w === '--test' || w.startsWith('--test='))) return nodeTestLight(words.filter((w) => w !== '--test')) ? null : 'node --test';
  if (words.some((w) => w === '--check' || w === '-c')) return null; // a syntax check reads its file and runs none of it
  for (let j = 0; j < words.length; j++) {
    const w = words[j];
    if (w === '-e' || w === '--eval' || w === '-p' || w === '--print') return null;
    if (w.startsWith('-')) continue;
    const script = name(w);
    if (!HEAVY_TOOLS_MJS.has(script)) return null;
    const args = words.slice(j + 1);
    if (hasRead(args)) return null;
    if (script === 'provision-worktree.mjs' && args.includes('--source-only')) return null;
    return `node ${script}`;
  }
  return null;
}

function dockerHeavy(words) {
  const subs = words.filter((w) => !w.startsWith('-'));
  if (subs[0] === 'build' || subs[0] === 'buildx') return `docker ${subs[0]}`;
  if (subs[0] === 'image' && subs[1] === 'build') return 'docker image build';
  if (subs[0] === 'compose' && (subs.includes('build') || (subs.includes('up') && words.includes('--build')))) return 'docker compose build';
  return null;
}

function scriptHeavy(path, args) {
  const script = name(path);
  if (script === 'tree-clean-witness.sh' && (args[0] === '--plan' || args[0] === '--control')) return null;
  if (HEAVY_TOOLS_SH.has(script) && !hasRead(args)) return script;
  if (script === 'lares-container.sh' && (args[0] === 'build' || args[0] === 'rebuild')) return `lares-container.sh ${args[0]}`;
  return null;
}

function laresHeavy(words) {
  const subs = words.filter((w) => !w.startsWith('-'));
  if (subs[0] === 'rite' && subs[1] === 'kukulu') return 'lares rite kukulu';
  if (subs[0] === 'rebuild') return 'lares rebuild';
  if (subs[0] === 'found') return 'lares found';
  return null;
}

/** The paced verb `cmd[k]` opens, or null. */
function heavyAt(cmd, k, ctx) {
  const n = name(cmd[k]);
  const after = rest(cmd, k);
  if (n === 'pnpm') return pnpmHeavy(after, ctx);
  if (n === 'npm') return npmHeavy(after);
  if (n === 'npx' || n === 'pnpx') {
    const at = after.findIndex((w) => !w.startsWith('-'));
    const bin = at < 0 ? null : name(after[at]);
    if (!bin || !HEAVY_BIN.has(bin) || hasRead(after)) return null;
    const args = after.slice(at + 1);
    if (bin === 'tsc') return tscLight(args) ? null : 'npx tsc';
    if (bin === 'vitest') return vitestLight(args) ? null : 'npx vitest';
    return `npx ${bin}`;
  }
  if (n === 'vitest') return hasRead(after) || vitestLight(after) ? null : 'vitest';
  if (n === 'playwright' && !hasRead(after)) return n;
  if (n === 'tsc') return hasRead(after) || tscLight(after) ? null : 'tsc';
  if (n === 'node' || n === 'nodejs') return nodeHeavy(after);
  if (n === 'docker') return dockerHeavy(after);
  if (n === 'lares' || n === 'lares.mjs' || n === 'lares.js') return laresHeavy(after);
  if (SHELLS.has(n)) { const script = after.find((w) => !w.startsWith('-')); if (script && /\.sh$/.test(script)) return scriptHeavy(script, after.slice(after.indexOf(script) + 1)); return null; }
  // A script in command position: `tools/battery.sh …`, `./tools/witness-all.sh`.
  if (/\.sh$/.test(cmd[k])) return scriptHeavy(cmd[k], after);
  return null;
}

const WRAPPERS = new Set(['sudo', 'env', 'nice', 'ionice', 'command', 'exec', 'time', 'timeout', 'nohup', 'stdbuf', 'xargs', 'flock', 'setsid', 'chrt', 'taskset', 'unbuffer']);
/** Word positions that run a program: the lead past assignments, the program a wrapper (`sudo`, `env`, `xargs`, `timeout 60`,
 *  `flock <file>`) runs, and the program `find -exec` runs. A word elsewhere (`git log --grep vitest`) names data. */
export function commandPositions(cmd) {
  const marks = new Set();
  const isValue = (w) => /^[A-Za-z_][A-Za-z0-9_]*=/.test(w) || /^\{\}$/.test(w) || /^[0-9.]+[smhd]?$/.test(w);
  const markFrom = (i) => {
    while (i < cmd.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(cmd[i])) i++;
    if (i >= cmd.length) return;
    marks.add(i);
    const n = name(cmd[i]);
    if (!WRAPPERS.has(n)) return;
    let j = i + 1;
    while (j < cmd.length && (cmd[j].startsWith('-') || isValue(cmd[j]))) j++;
    // `flock <lockfile> <program>`: the lock file rides before the program.
    if (n === 'flock' && j < cmd.length && /[/.]/.test(cmd[j]) && j + 1 < cmd.length) j++;
    markFrom(j);
  };
  markFrom(0);
  cmd.forEach((w, i) => { if ((w === '-exec' || w === '-execdir' || w === '-ok') && i + 1 < cmd.length) markFrom(i + 1); });
  return marks;
}

/** The first paced verb the command, read as a shell script from `cwd`, reaches; null where none. */
export function heavyVerb(src, cwd = process.cwd(), depth = 0, env = {}) {
  if (depth > 8) return HEAVY_RAW.test(src) ? 'unreadable' : null;
  let lexed;
  try { lexed = lex(src); } catch (e) { if (e instanceof Unreadable) return HEAVY_RAW.test(src) ? 'unreadable' : null; throw e; }
  const { words, scripts, heredocs } = lexed;
  const ctx = { cwd };
  for (const s of scripts) { const v = heavyVerb(s, cwd, depth + 1, env); if (v) return v; }
  for (const cmd of commandsOf(words)) {
    if (cmd[0] === 'cd' && cmd.length === 2) { ctx.cwd = resolve(ctx.cwd, expandHome(cmd[1])); continue; }
    const positions = commandPositions(cmd);
    for (let k = 0; k < cmd.length; k++) {
      if (!positions.has(k)) continue;
      // Only the runner's literal, bounded invocation enters the floor. Its payload stays visible to the raise check.
      if ((name(cmd[k]) === 'node' || name(cmd[k]) === 'nodejs') && name(cmd[k + 1] || '') === 'bench-run.mjs' && env.LARES_SEAT && env.LARES_SEAT_BENCH) {
        const args = cmd.slice(k + 2);
        const at = args.indexOf('--');
        const head = args.slice(0, at);
        const held = at >= 0 && head.length === 2 && head[0] === '--holder' && head[1] === env.LARES_SEAT;
        if (held && withinBench(ctx.cwd, env.LARES_SEAT_BENCH)) {
          const payload = args.slice(at + 1);
          const unsafe = payload.some((w) => /(?:\b(?:kukulu|docker|podman)\b|lares-container\.sh|door\.mjs|land=true)/.test(w));
          if (!unsafe && payload.length) continue;
        }
      }
      const v = heavyAt(cmd, k, ctx);
      if (v) return v;
      const n = name(cmd[k]);
      if (SHELLS.has(n)) {
        for (let m = k + 1; m < cmd.length; m++) {
          if (/^-[a-zA-Z]*c[a-zA-Z]*$/.test(cmd[m]) && m + 1 < cmd.length) { const inner = heavyVerb(cmd[m + 1], ctx.cwd, depth + 1, env); if (inner) return inner; break; }
          if (!cmd[m].startsWith('-')) break;
        }
      }
      if (n === 'eval') { const inner = heavyVerb(cmd.slice(k + 1).join(' '), ctx.cwd, depth + 1, env); if (inner) return inner; }
    }
  }
  for (const h of heredocs) {
    let start = 0;
    words.slice(0, h.owner).forEach((w, i) => { if (w === ';') start = i + 1; });
    const owner = words.slice(start, h.owner);
    if (owner.some((w) => SHELLS.has(name(w)) || w === 'eval' || w === 'source' || w === '.')) { const inner = heavyVerb(h.body, ctx.cwd, depth + 1, env); if (inner) return inner; }
  }
  return null;
}

export function withinBench(cwd, bench) {
  try {
    const rel = relative(realpathSync(bench), realpathSync(cwd));
    return rel === '' || (!rel.startsWith('..' + '/') && rel !== '..' && !isAbsolute(rel));
  } catch { return false; }
}

/** True where the hook fired inside a sub-agent: the harness sets `agent_id` there alone. */
export const isSubAgent = (input) => typeof input?.agent_id === 'string' && input.agent_id !== '';

export function reasonFor(verb, input, env = process.env) {
  const cwd = input?.cwd || process.cwd();
  const command = String(input?.tool_input?.command ?? '').replace(/\s+/g, ' ').trim();
  if (env.LARES_SEAT) return `${REASON_HEAD}: ${verb}.\nA seat enters the floor only from inside its own bench (${env.LARES_SEAT_BENCH || '<bench unavailable>'}), with its own holder; raises still refuse.\npono: cd '${String(env.LARES_SEAT_BENCH || '<bench unavailable>').replaceAll("'", "'\\''")}' && node tools/bench-run.mjs --holder '${String(env.LARES_SEAT).replaceAll("'", "'\\''")}' -- ${command}`;
  return `${REASON_HEAD}: ${verb}.\n${OWN_EYES}.\npono: commit and push your branch, then join a wave (lares msg 'stream=<pet>#<n>' 'to=<host>/<owner>/<repo>@<branch>' 'about=<branch>@<sha>' 'note=wave: <branch>' recipe=default); a heavy run through the door: node tools/bench-run.mjs -- ${command} · in: ${cwd} (a wave's door: node tools/door.mjs <sha> land=true)`;
}

export function decide(input, env = process.env) {
  const command = input?.tool_input?.command;
  if (typeof command !== 'string' || !isSubAgent(input)) return { refuse: false };
  const verb = heavyVerb(command, input?.cwd || process.cwd(), 0, env);
  return verb ? { refuse: true, verb, reason: reasonFor(verb, input, env) } : { refuse: false };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (c) => { raw += c; });
  process.stdin.on('end', () => {
    let input = null;
    try {
      input = JSON.parse(raw || '{}');
      const out = decide(input);
      if (out.refuse) { process.stderr.write(`${out.reason}\n`); process.exit(2); }
      process.exit(0);
    } catch {
      // A fault fails closed only for a sub-agent whose raw input names a heavy program; the main thread always passes.
      const sub = input ? isSubAgent(input) : /"agent_id"\s*:\s*"[^"]+"/.test(raw);
      if (sub && HEAVY_RAW.test(raw)) { process.stderr.write(`${REASON_HEAD}: unreadable.\npono: join a wave, or run it through the door: node tools/bench-run.mjs -- <command>\n`); process.exit(2); }
      process.exit(0);
    }
  });
}
