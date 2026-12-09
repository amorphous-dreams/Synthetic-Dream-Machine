#!/usr/bin/env node
/**
 * git-guard — a Claude Code PreToolUse hook that refuses any Bash call reaching one of the three git
 * acts the lane law forbids a body: `git stash` in any form, a push that forces, a push that deletes a
 * remote branch.
 *
 * ── THE FAILURES THIS CLOSES ────────────────────────────────────────────────────────────────────
 * The stash stack lives at one `refs/stash` shared by every worktree and session over one repository,
 * so a bare `git stash` moves another hand's uncommitted work; four hands still chained `git stash list`
 * onto read commands in one night. A body holds the SSH agent (the forge's key), so a push that forces
 * (`--force`, `-f`, `--force-with-lease`, a `+` refspec, `--mirror`) rewrites history another lane
 * built on, and a push that deletes (`--delete`, `-d`, a `:branch` refspec, `--prune`, `--mirror`)
 * removes a branch another lane reads; only the host's branch protection stood behind either. Git
 * offers no pre-stash hook and a pre-push hook rides `--no-verify`, so the guard stands in front of
 * the shell, in the harness.
 *
 * ── HOW IT READS A COMMAND ──────────────────────────────────────────────────────────────────────
 * A quote-aware lexer turns the command into words. EVERY word that names git (any path, a leading
 * backslash, any position) opens a git invocation: global options get skipped, attached values
 * included, and the first remaining word names the subcommand. `stash` refuses; `push` refuses when
 * its arguments force or delete (a short cluster like `-fu` included, a refspec read after `--` too).
 * An alias resolving to either (set by `-c alias.x=…` or read from git config) expands and reads the
 * same way; a `!` alias reads as a script. Reading every word rather than argv0 alone covers
 * `xargs git …`, `find -exec git …`, `sudo`, `env`, `nice` and their kin in one rule. Strings a shell
 * runs get read as scripts in turn: `bash -c`/`sh -c`/`zsh -c`, `eval`, `$( )`, backticks, and a
 * heredoc fed to a shell. A quoted string stays one word, so `rg 'git stash'` and a commit message
 * holding `git push --force` pass.
 *
 * ── WHICH WAY IT FAILS ──────────────────────────────────────────────────────────────────────────
 * Toward refusal. A command the lexer cannot read (an unterminated quote or substitution) refuses
 * whenever its raw text names git beside stash, or git push beside a force or delete mark, and a
 * fault inside the guard does the same. An unquoted `echo git stash` refuses too: the safe direction,
 * and the cure reads as quoting it.
 *
 * The harness runs it with the hook JSON on stdin (`tool_input.command`, `cwd`); exit 2 blocks the
 * call and hands the reason (its last line a `pono:` procedure) back to the model; exit 0 lets it run.
 */
import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);
/** Git global options that take their value as the NEXT word when written bare. */
const TAKES_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--super-prefix', '--config-env', '--exec-path', '--list-cmds']);
/** Push options that take their value as the NEXT word when written bare (a short `-o` too, read in the cluster walk). */
const PUSH_TAKES_VALUE = new Set(['--repo', '--receive-pack', '--exec', '--push-option']);
/** The three refusals, each closing on the procedure a body takes instead. */
export const REASONS = {
  stash: "git-guard: refused — never `git stash` in any form, `stash list` included (lane law): the stash stack spans every worktree and session over this repository.\npono: read the tree with git status, git diff or git log",
  force: "git-guard: refused — never a push that forces (`--force`, `-f`, `--force-with-lease`, a `+` refspec, `--mirror`) (lane law): another lane may have built on the history it rewrites.\npono: merge the remote branch (git fetch, then git merge) and push without force",
  delete: "git-guard: refused — never a push that deletes a remote branch (`--delete`, `-d`, a `:branch` refspec, `--prune`, `--mirror`) (lane law): another lane may read the branch it removes.\npono: leave the remote branch standing and hand its removal back to the operator",
};

export class Unreadable extends Error {}

/** Quote-aware lexer: words, operators, and the scripts nested inside substitutions and heredocs. */
export function lex(src) {
  const words = []; const scripts = []; const heredocs = [];
  let i = 0; let cur = null; let pendingHeredoc = null;
  const flush = () => { if (cur !== null) { words.push(cur); cur = null; } };
  const add = (s) => { cur = (cur ?? '') + s; };
  const readUntilClose = (open, close, start) => {
    let depth = 1; let j = start;
    while (j < src.length) {
      const ch = src[j];
      if (ch === '\\') { j += 2; continue; }
      if (ch === "'" ) { const k = src.indexOf("'", j + 1); if (k < 0) throw new Unreadable(); j = k + 1; continue; }
      if (ch === open && open !== close) depth++;
      else if (ch === close) { depth--; if (depth === 0) return j; }
      j++;
    }
    throw new Unreadable();
  };
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\') { if (i + 1 >= src.length) throw new Unreadable(); if (src[i + 1] !== '\n') add(src[i + 1]); i += 2; continue; }
    if (ch === "'") { const k = src.indexOf("'", i + 1); if (k < 0) throw new Unreadable(); add(src.slice(i + 1, k)); i = k + 1; continue; }
    if (ch === '"') {
      let j = i + 1; let s = '';
      while (j < src.length && src[j] !== '"') {
        if (src[j] === '\\' && j + 1 < src.length) { s += src[j + 1]; j += 2; continue; }
        if (src[j] === '$' && src[j + 1] === '(') { const k = readUntilClose('(', ')', j + 2); scripts.push(src.slice(j + 2, k)); s += src.slice(j, k + 1); j = k + 1; continue; }
        if (src[j] === '`') { const k = src.indexOf('`', j + 1); if (k < 0) throw new Unreadable(); scripts.push(src.slice(j + 1, k)); j = k + 1; continue; }
        s += src[j++];
      }
      if (j >= src.length) throw new Unreadable();
      add(s); i = j + 1; continue;
    }
    if (ch === '$' && src[i + 1] === '(') { const k = readUntilClose('(', ')', i + 2); scripts.push(src.slice(i + 2, k)); add(src.slice(i, k + 1)); i = k + 1; continue; }
    if ((ch === '<' || ch === '>') && src[i + 1] === '(') { const k = readUntilClose('(', ')', i + 2); scripts.push(src.slice(i + 2, k)); flush(); i = k + 1; continue; }
    if (ch === '`') { const k = src.indexOf('`', i + 1); if (k < 0) throw new Unreadable(); scripts.push(src.slice(i + 1, k)); i = k + 1; continue; }
    if (ch === '<' && src[i + 1] === '<' && src[i + 2] !== '<') {
      flush(); let j = i + 2; if (src[j] === '-') j++;
      while (src[j] === ' ' || src[j] === '\t') j++;
      let delim = ''; while (j < src.length && !/[\s;&|<>()]/.test(src[j])) delim += src[j++];
      delim = delim.replace(/['"\\]/g, '');
      if (!delim) throw new Unreadable();
      pendingHeredoc = { delim, owner: words.length }; i = j; continue;
    }
    if (ch === '\n') {
      flush(); words.push(';');
      if (pendingHeredoc) {
        const lines = src.slice(i + 1).split('\n'); const body = []; let used = i + 1; let closed = false;
        for (const line of lines) { used += line.length + 1; if (line.replace(/^\t+/, '') === pendingHeredoc.delim) { closed = true; break; } body.push(line); }
        if (!closed) throw new Unreadable();
        heredocs.push({ body: body.join('\n'), owner: pendingHeredoc.owner }); pendingHeredoc = null; i = used; continue;
      }
      i++; continue;
    }
    if (/[;&|()]/.test(ch)) { flush(); words.push(';'); i++; continue; }
    if (/\s/.test(ch)) { flush(); i++; continue; }
    add(ch); i++;
  }
  if (pendingHeredoc) throw new Unreadable();
  flush();
  return { words, scripts, heredocs };
}

export function commandsOf(words) {
  const out = []; let cmd = [];
  for (const w of words) { if (w === ';') { if (cmd.length) out.push(cmd); cmd = []; } else cmd.push(w); }
  if (cmd.length) out.push(cmd);
  return out;
}

const isGit = (w) => basename(w.replace(/^\\/, '')) === 'git';

/** The git invocation starting at `words[at]`: its alias and config assignments, the word that names the subcommand, and where it stands. */
function gitSubcommand(words, at) {
  const aliases = new Map(); const config = []; let j = at + 1;
  const assign = (kv) => { const m = /^([^=]+)=(.*)$/s.exec(kv); if (!m) return; const a = /^alias\.(.+)$/s.exec(m[1]); if (a) aliases.set(a[1], m[2]); else config.push([m[1].toLowerCase(), m[2]]); };
  while (j < words.length && words[j].startsWith('-') && words[j] !== '-') {
    const w = words[j];
    if (w === '-c' && j + 1 < words.length) { assign(words[j + 1]); j += 2; continue; }
    if (w.startsWith('-c') && w.length > 2) { assign(w.slice(2)); j += 1; continue; }
    if (TAKES_VALUE.has(w)) { j += 2; continue; }
    j += 1;
  }
  return { sub: words[j], at: j, aliases, config };
}

const namesStash = (s) => /(^|[\s;&|!])stash(\s|$)/.test(` ${s}`) || /^!?.*\bgit\b.*\bstash\b/s.test(s);

/** What a `git push` with these arguments does past a plain push: `delete`, `force`, or null. Options read anywhere until `--`. */
export function pushAct(args) {
  let force = false; let del = false; let opts = true;
  for (let i = 0; i < args.length; i++) {
    const w = args[i];
    if (opts && w === '--') { opts = false; continue; }
    if (opts && w.startsWith('--')) {
      const name = w.split('=')[0];
      if (name === '--force' || name === '--force-with-lease') force = true;
      else if (name === '--delete' || name === '--prune') del = true;
      else if (name === '--mirror') { force = true; del = true; }
      else if (PUSH_TAKES_VALUE.has(w)) i++;
      continue;
    }
    if (opts && w.startsWith('-') && w.length > 1) {
      // A short cluster (`-fu`, `-vd`): `-o` takes the rest of the word, or the next word, as its value.
      for (let c = 1; c < w.length; c++) {
        if (w[c] === 'f') force = true;
        else if (w[c] === 'd') del = true;
        else if (w[c] === 'o') { if (c === w.length - 1) i++; break; }
      }
      continue;
    }
    // A positional: the remote, then refspecs. `+src:dst` forces; `:dst` (or `+:dst`) deletes.
    if (w.startsWith('+')) force = true;
    if (/^\+?:/.test(w)) del = true;
  }
  return del ? 'delete' : force ? 'force' : null;
}

/** A push refspec or mirror set through `-c remote.<name>.push=…` / `remote.<name>.mirror=…` acts the same as one on the line. */
function configPushAct(config) {
  let act = null;
  for (const [k, v] of config) {
    if (/^remote\..+\.push$/.test(k)) { if (/^\+?:/.test(v)) return 'delete'; if (v.startsWith('+')) act = 'force'; }
    if (/^remote\..+\.mirror$/.test(k) && !/^(false|no|off|0)$/i.test(v)) return 'delete';
  }
  return act;
}

/** What raw text no lexer reads (or a config value) names: the fail-closed read. */
export function rawAct(text, needGit = true) {
  if (needGit && !/\bgit\b/.test(text)) return null;
  if (/\bstash\b/.test(text)) return 'stash';
  if (!/\bpush\b/.test(text)) return null;
  if (/--delete|--mirror|--prune|(^|[\s'"])-[a-zA-Z]*d|(^|[\s'"])\+?:[^\s/]/.test(text)) return 'delete';
  if (/--force|(^|[\s'"])-[a-zA-Z]*f|(^|[\s'"])\+\S/.test(text)) return 'force';
  return null;
}

/** The act a git invocation starting at `cmd[k]` reaches: `stash`, `force`, `delete`, or null. */
function gitAct(cmd, k, configAliases, depth) {
  const { sub, at, aliases, config } = gitSubcommand(cmd, k);
  if (sub === undefined) return null;
  if (sub === 'stash') return 'stash';
  const rest = cmd.slice(at + 1);
  if (sub === 'push') return pushAct(rest) ?? configPushAct(config);
  const alias = aliases.get(sub) ?? configAliases.get(sub);
  if (alias === undefined) return null;
  if (namesStash(alias)) return 'stash';
  if (depth > 8) return rawAct(`git ${alias} ${rest.join(' ')}`);
  // A `!` alias runs as a script with the call's words appended; any other expands in place of the subcommand.
  if (alias.startsWith('!')) return reaches(`${alias.slice(1)} ${rest.join(' ')}`, configAliases, depth + 1);
  let words;
  try { words = lex(alias).words; } catch (e) { if (e instanceof Unreadable) return rawAct(`git ${alias}`); throw e; }
  return gitAct(['git', ...cmd.slice(k + 1, at), ...words, ...rest], 0, configAliases, depth + 1);
}

/** The act the command, read as a shell script, reaches: `stash`, `force`, `delete`, or null where it reaches none. */
export function reaches(src, configAliases = new Map(), depth = 0) {
  if (depth > 8) return rawAct(src);
  let lexed;
  try { lexed = lex(src); } catch (e) { if (e instanceof Unreadable) return rawAct(src); throw e; }
  const { words, scripts, heredocs } = lexed;
  for (const s of scripts) { const act = reaches(s, configAliases, depth + 1); if (act) return act; }
  for (const cmd of commandsOf(words)) {
    // An environment override that carries a stash or a forcing push alias into a git run.
    for (const w of cmd) if (/^GIT_CONFIG_(VALUE|PARAMETERS)/.test(w)) { const act = rawAct(w, false); if (act) return act; }
    for (let k = 0; k < cmd.length; k++) {
      const w = cmd[k]; const name = basename(w.replace(/^\\/, ''));
      if (isGit(w)) { const act = gitAct(cmd, k, configAliases, depth); if (act) return act; }
      if (SHELLS.has(name)) {
        for (let m = k + 1; m < cmd.length; m++) {
          if (/^-[a-zA-Z]*c[a-zA-Z]*$/.test(cmd[m]) && m + 1 < cmd.length) { const act = reaches(cmd[m + 1], configAliases, depth + 1); if (act) return act; break; }
          if (!cmd[m].startsWith('-')) break;
        }
      }
      if (name === 'eval') { const act = reaches(cmd.slice(k + 1).join(' '), configAliases, depth + 1); if (act) return act; }
    }
  }
  // A heredoc fed to a shell runs as a script; one fed to anything else stays data.
  for (const h of heredocs) {
    let start = 0;
    words.slice(0, h.owner).forEach((w, n) => { if (w === ';') start = n + 1; });
    const owner = words.slice(start, h.owner);
    if (owner.some((w) => SHELLS.has(basename(w)) || w === 'eval' || w === 'source' || w === '.')) {
      const act = reaches(h.body, configAliases, depth + 1); if (act) return act;
    }
  }
  return null;
}

/** The repository's own aliases, read once; a read that fails leaves none. */
export function readConfigAliases(cwd) {
  const out = new Map();
  try {
    const text = execFileSync('git', ['config', '--get-regexp', '^alias\\.'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    for (const line of text.split('\n')) { const m = /^alias\.(\S+)\s+(.*)$/.exec(line); if (m) out.set(m[1], m[2]); }
  } catch { /* no aliases, or no repository here */ }
  return out;
}

export function decide(input, aliases) {
  const command = input?.tool_input?.command;
  if (typeof command !== 'string') return { refuse: false, act: null };
  const act = reaches(command, aliases ?? readConfigAliases(input.cwd || process.cwd()));
  return act ? { refuse: true, act, reason: REASONS[act] } : { refuse: false, act: null };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (c) => { raw += c; });
  process.stdin.on('end', () => {
    try {
      const { refuse, reason } = decide(JSON.parse(raw || '{}'));
      if (refuse) { process.stderr.write(`${reason}\n`); process.exit(2); }
      process.exit(0);
    } catch {
      // A fault in the guard fails closed where the raw input names one of the three acts.
      const act = rawAct(raw);
      if (act) { process.stderr.write(`${REASONS[act]}\n`); process.exit(2); }
      process.exit(0);
    }
  });
}
