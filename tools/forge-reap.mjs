#!/usr/bin/env node
// Reap registered forge and scratch worktrees only after their recorded work closes.
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stopIfIdle } from './forge-lifecycle.mjs';

const PREFIX = 'lar:///ha.ka.ba/kahua/memory/summons/';
const inside = (root, path) => { const rel = relative(resolve(root), resolve(path)); return rel !== '' && rel !== '..' && !rel.startsWith('../') && !isAbsolute(rel); };
export function parseWorktrees(text) {
  return text.split('\0\0').filter(Boolean).map(row => Object.fromEntries(row.split('\0').filter(Boolean).map(line => { const i = line.indexOf(' '); return i < 0 ? [line, true] : [line.slice(0, i), line.slice(i + 1)]; })));
}
export function decide({ dirty, edges, merged, readable = true }) {
  if (!readable) return ['kept', 'record or tree unreadable'];
  if (dirty) return ['kept', 'uncommitted work'];
  if (edges.some(edge => !edge.handback)) return ['kept', 'summons edge open'];
  // A bench goes only when its seat closed (a handed-back summons) and its branch landed; a landed head alone
  // names a bench cut a moment ago at trunk, never a finished one.
  if (!edges.length) return ['kept', 'no seat record closes this bench'];
  if (!merged) return ['kept', 'seat closed, branch unlanded'];
  return ['reap', 'seat closed and branch landed'];
}
// A branch lands into trunk; a sub-branch spirit/<pet>.<k> also lands into its Spirit's branch (the mini-wave).
export function landingTargets(branch) {
  const name = typeof branch === 'string' ? branch.replace(/^refs\/heads\//, '') : '';
  const sub = /^(spirit\/[a-z0-9][a-z0-9-]*)\.[1-9][0-9]*$/.exec(name);
  return sub ? [sub[1], 'origin/develop'] : ['origin/develop'];
}
function call(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (r.status !== 0) throw new Error((r.stderr || r.error?.message || `${cmd} exit ${r.status}`).trim());
  return r.stdout;
}
function house(args, cwd) {
  const answer = JSON.parse(call('lares', ['get', ...args, 'json=true'], cwd));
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
export function reap({ cwd = process.cwd(), roots = ['/forge/benches', resolve(homedir(), '.lares-scratch')], git = (args, where = cwd) => call('git', args, where), edges = () => readEdges(cwd), out = console.log } = {}) {
  const trees = parseWorktrees(git(['worktree', 'list', '--porcelain', '-z'])).filter(tree => tree.worktree && roots.some(root => inside(root, tree.worktree)));
  let records, error;
  try { records = edges(); } catch (e) { error = e.message; }
  for (const tree of trees) {
    let result;
    try {
      if (error) throw new Error(error);
      if (inside(tree.worktree, cwd) || resolve(tree.worktree) === resolve(cwd)) throw new Error('current worktree');
      const dirty = git(['status', '--porcelain=v1', '--untracked-files=all'], tree.worktree).length > 0;
      const matching = records.filter(edge => edge.dir && (resolve(edge.dir) === resolve(tree.worktree) || inside(tree.worktree, edge.dir) || (!edge.handback && inside(edge.dir, tree.worktree))));
      let merged = false;
      if (!dirty && matching.length && tree.HEAD) {
        for (const target of landingTargets(tree.branch)) {
          try { git(['merge-base', '--is-ancestor', tree.HEAD, target]); merged = true; break; } catch { /* unmerged or unreadable: keep */ }
        }
      }
      result = decide({ dirty, edges: matching, merged });
      if (result[0] === 'reap') {
        git(['worktree', 'remove', tree.worktree]);
        // Do not prune other missing registrations without their own recorded close.
        result[0] = 'reaped';
        try { git(['worktree', 'prune', '--expire=never']); }
        catch (e) { result[1] += `; prune failed: ${e.message.replace(/\s+/g, ' ')}`; }
      }
    } catch (e) { result = ['kept', e.message.replace(/\s+/g, ' ')]; }
    out(`${tree.worktree} · ${result[0]} · ${result[1]}`);
  }
  return trees.length;
}
// After the reap, a forge with no open edge rests: the decision lives in stopIfIdle, the doors stand host-side.
export async function reapThenRest({ forge, doors, ...rest } = {}) {
  const count = reap(rest);
  const rested = doors ? await stopIfIdle(forge, doors) : { decision: 'no doors' };
  return { count, rested };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.slice(2).includes('--help')) console.log('Run node tools/forge-reap.mjs from the repository to reap closed forge and scratch benches.');
  else try { reap(); } catch (e) { console.error(`forge-reap: ${e.message}`); process.exitCode = 1; }
}
