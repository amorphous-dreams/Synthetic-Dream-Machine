#!/usr/bin/env node
// Reap registered forge and scratch worktrees only after their recorded work closes.
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stopIfIdle } from './forge-lifecycle.mjs';
import { isGenerated } from '../packages/lararium-tw5/src/generated-paths.ts';
import { STAGE_ROOT, FORGE_BRANCH, stageTitleOf } from "./stage-root.mjs";

const PREFIX = stageTitleOf("summons/");
const inside = (root, path) => { const rel = relative(resolve(root), resolve(path)); return rel !== '' && rel !== '..' && !rel.startsWith('../') && !isAbsolute(rel); };
export function parseWorktrees(text) {
  return text.split('\0\0').filter(Boolean).map(row => Object.fromEntries(row.split('\0').filter(Boolean).map(line => { const i = line.indexOf(' '); return i < 0 ? [line, true] : [line.slice(0, i), line.slice(i + 1)]; })));
}
// One decision per bench, ranked: unsaved work keeps it, a living seat or provisioner keeps it, a held claim keeps it, an unlanded head
// keeps it; past those it goes. No clock decides: liveness reads from pids, the head from refs, the claim from the forge's own cuts.
export function decide({ dirty, live, held = false, closed, landed, readable = true }) {
  if (!readable) return ['kept', 'record or tree unreadable'];
  if (dirty) return ['kept', 'uncommitted work'];
  if (live) return ['kept', 'seat lives'];
  if (held) return ['kept', 'cut by this forge, seat not yet carded'];
  if (!landed) return ['kept', 'head neither landed nor pushed'];
  return ['reap', closed ? 'seat closed and head landed' : 'no seat, head landed'];
}
// Changes outside the generated paths (generated-paths' one list) read as work, a new untracked source file included; generated output and submodule pointers never do.
export function dirtyOutsideGenerated(porcelainZ) {
  const parts = porcelainZ.split('\0').filter(Boolean);
  for (let i = 0; i < parts.length; i++) {
    const code = parts[i].slice(0, 2), paths = [parts[i].slice(3)];
    if (/[RC]/.test(code)) paths.push(parts[++i] ?? '');
    if (paths.some(path => !isGenerated(path))) return true;
  }
  return false;
}
// Seat evidence from the held logs a bench keeps (`.lares/body-*.log`): a start line with no exit line and a living pid names a live body.
export function seatEvidence(texts, alive) {
  const evidence = { live: false, closed: false };
  for (const text of texts) {
    const started = new Map();
    for (const line of text.split('\n')) {
      const start = /^== body start (\S+) .*pid=(\d+)/.exec(line);
      if (start) started.set(start[1], Number(start[2]));
      const exit = /^== body exit (\S+)/.exec(line);
      if (exit) { started.delete(exit[1]); evidence.closed = true; }
    }
    for (const pid of started.values()) { if (alive(pid)) evidence.live = true; else evidence.closed = true; }
  }
  return evidence;
}
// A branch lands into trunk; a sub-branch spirit/<pet>.<instance> also lands into its Spirit's branch (the mini-wave). A pet name holds no dot.
export function landingTargets(branch) {
  const name = typeof branch === 'string' ? branch.replace(/^refs\/heads\//, '') : '';
  const sub = /^(spirit\/[a-z0-9][a-z0-9-]*)\.[a-z0-9_-]+$/.exec(name);
  return sub ? [sub[1], 'origin/develop'] : ['origin/develop'];
}
function call(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (r.status !== 0) throw new Error((r.stderr || r.error?.message || `${cmd} exit ${r.status}`).trim());
  return r.stdout;
}
// The summons edges rest in the forge wiki (lar:///ha.ka.ba/memory/forge/forge-reads-one-shore): the reaper reads them there.
function house(args, cwd) {
  const answer = JSON.parse(call('lares', ['get', ...args, 'recipe=forge', 'json=true'], cwd));
  if (!answer.ok) throw new Error('house refused record');
  return answer.data;
}
function readEdges(cwd) {
  const page = house([`filter=[prefix[${PREFIX}]]`, 'all=true'], cwd);
  if (!Array.isArray(page.titles) || page.next) throw new Error('summons list incomplete');
  return page.titles.map(title => {
    const fields = house([`title=${title}`, 'aperture=arc'], cwd).tiddler?.fields;
    if (!fields) throw new Error(`summons unreadable: ${title}`);
    let dir = fields['launched-in'];
    if (!dir && fields.mandate) dir = house([`title=${fields.mandate}`, 'aperture=arc'], cwd).tiddler?.fields?.workdir;
    // An unlocated open edge could hold any bench; never guess it away.
    if (!dir && !fields.handback) throw new Error(`open summons has no workdir: ${title}`);
    return { dir, handback: fields.handback };
  });
}
/** The start tick the kernel gave a pid (`/proc/<pid>/stat` field 22); null where no /proc answers. A fact of the process, never a clock reading. */
export function startOf(pid) {
  try { const stat = readFileSync(`/proc/${pid}/stat`, 'utf8'); return stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19] ?? null; } catch { return null; }
}
/** The kernel's word on a process: its pid answers, and where a start tick rides, that tick still names it (a recycled pid reads dead). */
export function processLives(pid, start = null) {
  try { process.kill(pid, 0); } catch (e) { if (e.code !== 'EPERM') return false; }
  if (start === null) return true;
  const now = startOf(pid);
  return now === null || now === String(start);
}
const pidLives = pid => processLives(pid);
// Real readers of a bench: its held logs and its provisioning marker. The marker records the provisioner's pid; that pid answering names a bench still under construction.
export function readBench(bench, alive = pidLives) {
  const dir = resolve(bench, '.lares');
  let names = [];
  try { names = readdirSync(dir).filter(n => /^body-.*\.log$/.test(n)); } catch { /* no seat ever stood */ }
  const texts = names.map(n => { try { return readFileSync(resolve(dir, n), 'utf8'); } catch { return ''; } });
  const evidence = seatEvidence(texts, alive);
  let provisioning = false;
  try {
    const raw = readFileSync(resolve(bench, '.forge-owner'), 'utf8');
    let rec = null;
    try { rec = JSON.parse(raw); } catch { /* an unreadable marker holds the bench */ }
    provisioning = typeof rec?.pid === 'number' ? alive(rec.pid, rec.start ?? null) : true;
  } catch { /* no marker */ }
  return { ...evidence, live: evidence.live || provisioning, carded: names.length > 0 || existsSync(resolve(dir, 'seat')) };
}
// The benches a live body (or a provisioner) works in now, by name: the raise reads it inside the forge, where the kernel answers
// for each pid, and holds a forge recreate while any stands (lar:///ha.ka.ba/memory/state/held-out-map/2026-12-08-forge-rebuild-orphans).
export function liveBodies(benches = '/forge/benches', alive = pidLives) {
  let names = [];
  try { names = readdirSync(benches, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name).sort(); } catch { return []; }
  return names.filter(name => readBench(resolve(benches, name), alive).live);
}
// Mirrors the forge cuts from: every bare repo under `repos` (the library mirrors, /lar/library/repos in the container).
export function mirrorsIn(repos) {
  try { return readdirSync(repos).filter(n => n.endsWith('.git')).map(n => resolve(repos, n)); } catch { return []; }
}
// Where this process finds benches: inside the container the library mirrors with /forge/benches; on the host the house root's own
// library and forge, plus the scratch worktrees of the repository it runs in.
export function defaultSources({ cwd = process.cwd(), env = process.env, home = homedir() } = {}) {
  const sources = [];
  const house = env.LAR_ROOT?.trim();
  const inBox = env.LARES_IN_CONTAINER === '1';
  const repos = inBox ? '/lar/library/repos' : house ? resolve(house, 'library', 'repos') : null;
  const benches = inBox ? '/forge/benches' : house ? resolve(house, 'forge', 'benches') : null;
  if (repos && benches) for (const mirror of mirrorsIn(repos)) sources.push({ repo: mirror, roots: [benches] });
  sources.push({ repo: cwd, roots: [resolve(home, '.lares-scratch')] });
  return sources;
}
export async function reap({ cwd = process.cwd(), sources = defaultSources({ cwd }), git = (args, where) => call('git', args, where), edges = () => readEdges(cwd), bench = readBench, lock = (_repo, work) => work(), held = () => false, out = console.log } = {}) {
  let records = [], edgeError = null;
  try { records = edges(); } catch (e) { edgeError = e.message; }
  let count = 0;
  for (const { repo, roots } of sources) {
    let trees;
    try { trees = parseWorktrees(git(['worktree', 'list', '--porcelain', '-z'], repo)).filter(tree => tree.worktree && roots.some(root => inside(root, tree.worktree))); }
    catch (e) { out(`${repo} · kept · ${e.message.replace(/\s+/g, ' ')}`); continue; }
    for (const tree of trees) {
      count++;
      let result;
      try {
        if (inside(tree.worktree, cwd) || resolve(tree.worktree) === resolve(cwd)) throw new Error('current worktree');
        const dirty = dirtyOutsideGenerated(git(['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=all'], tree.worktree));
        const seat = bench(tree.worktree);
        const open = records.some(edge => !edge.handback && edge.dir && (resolve(edge.dir) === resolve(tree.worktree) || inside(tree.worktree, edge.dir) || inside(edge.dir, tree.worktree)));
        const handed = records.some(edge => edge.handback && edge.dir && (resolve(edge.dir) === resolve(tree.worktree) || inside(tree.worktree, edge.dir)));
        let landed = false;
        if (!dirty && !open && !seat.live && tree.HEAD) {
          const name = typeof tree.branch === 'string' ? tree.branch.replace(/^refs\/heads\//, '') : null;
          for (const target of [...landingTargets(tree.branch), ...(name ? [`origin/${name}`] : [])]) {
            try { git(['merge-base', '--is-ancestor', tree.HEAD, target], repo); landed = true; break; } catch { /* unmerged or unreadable: keep */ }
          }
        }
        result = decide({ dirty, live: open || seat.live, held: held(tree.worktree, seat), closed: seat.closed || handed, landed });
        if (result[0] === 'reap') {
          // The mirror's own lock (the forge's cut takes it too) covers each remove and prune.
          await lock(repo, async () => {
            git(['worktree', 'remove', '--force', tree.worktree], repo);
            try { git(['worktree', 'prune', '--expire=never'], repo); }
            catch (e) { result[1] += `; prune failed: ${e.message.replace(/\s+/g, ' ')}`; }
          });
          result[0] = 'reaped';
        }
      } catch (e) { result = ['kept', e.message.replace(/\s+/g, ' ')]; }
      out(`${tree.worktree} · ${result[0]} · ${result[1]}`);
    }
  }
  if (edgeError) out(`summons edges unread (${edgeError.replace(/\s+/g, ' ')}); seat logs decided alone`);
  return count;
}
// After the reap, a forge with no open edge rests: the decision lives in stopIfIdle, the doors stand host-side.
export async function reapThenRest({ forge, doors, ...rest } = {}) {
  const count = await reap(rest);
  const rested = doors ? await stopIfIdle(forge, doors) : { decision: 'no doors' };
  return { count, rested };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // The entry hands the sweep to forge-launch (its mirror lock, its held claims). No top-level await: forge-launch imports this
  // module, so the entry waits until this module has finished evaluating, or the two would wait on each other.
  if (process.argv.slice(2).includes('--help')) console.log('Run node tools/forge-reap.mjs from the repository to reap closed forge and scratch benches.');
  else void import('./forge-launch.mjs').then((m) => m.sweepBenches()).catch((e) => { console.error(`forge-reap: ${e.message}`); process.exitCode = 1; });
}
