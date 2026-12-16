#!/usr/bin/env node
// Reap registered forge and scratch worktrees only after their recorded work closes.
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { readdirSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stopIfIdle } from './forge-lifecycle.mjs';
import { isGenerated } from '../packages/lararium-tw5/src/generated-paths.ts';
import { STAGE_ROOT, FORGE_BRANCH, stageTitleOf } from "./stage-root.mjs";
import { readBench } from "./forge-bodies.mjs";
import { surfaceValue } from "./host-house.mjs";
import { decide, vulcanPass, memoryWiki, benchFactTitle, proposalTitle, WAKE } from "../packages/lararium-tw5/src/vulcan-pass.ts";
// The body reader stands builtins-only in forge-bodies, so the raise pipes it into a standing forge; forge-reap re-exports it.
export { bodyEvidence, startOf, processLives, readBench, liveBodies } from "./forge-bodies.mjs";

// THE SUMMONED STREAMS HOLD THE BENCHES (wake.burns.into-the-stream): each stream tiddler a summons or kilo landed carries the msg
// fields (`subscribable: om`) and, once its keeper answered, the `bench` its body stands in and the `returned` its hum wrote.
const STREAMS = "lar:///ha.ka.ba/shrine/spirit/";
const STREAM_FILTER = `[prefix[${STREAMS}]field:subscribable[om]!field:breath[refused]]`;
/** The key a stream holds in Vulcan's pass (its wake-hold law reads the holds under WAKE): the stream's path past the shrines. Pure. */
export const holdKeyOf = (title) => `${WAKE}${String(title).startsWith(STREAMS) ? String(title).slice(STREAMS.length) : String(title)}`;
const inside = (root, path) => { const rel = relative(resolve(root), resolve(path)); return rel !== '' && rel !== '..' && !rel.startsWith('../') && !isAbsolute(rel); };
export function parseWorktrees(text) {
  return text.split('\0\0').filter(Boolean).map(entry => Object.fromEntries(entry.split('\0').filter(Boolean).map(line => { const i = line.indexOf(' '); return i < 0 ? [line, true] : [line.slice(0, i), line.slice(i + 1)]; })));
}
// One decision per bench, ranked, stands in Vulcan's pass (packages/lararium-tw5/src/vulcan-pass.ts): this hand lays the bench facts
// as records, runs the pass, and acts on its proposals. No clock decides: liveness reads from pids, the head from refs, the claim from
// the forge's own cuts.
export { decide };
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
// An arm's bench branch (`bench/<pet>/<bearing>`) lands into trunk: the arms converge at the Spirit's crest, which lands whole.
export function landingTargets(_branch) {
  return ['origin/develop'];
}
function call(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (r.status !== 0) throw new Error((r.stderr || r.error?.message || `${cmd} exit ${r.status}`).trim());
  return r.stdout;
}
// The summoned streams rest in the forge wiki (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle): the reaper reads them there.
function house(args, cwd, recipe = 'forge') {
  const answer = JSON.parse(call('lares', ['get', ...args, `recipe=${recipe}`, 'json=true'], cwd));
  if (!answer.ok) throw new Error('house refused record');
  return answer.data;
}
function readEdges(cwd) {
  const page = house([`filter=${STREAM_FILTER}`, 'all=true'], cwd);
  if (!Array.isArray(page.titles) || page.next) throw new Error('stream list incomplete');
  return page.titles.map(title => {
    const fields = house([`title=${title}`, 'aperture=arc'], cwd).tiddler?.fields;
    if (!fields) throw new Error(`stream unreadable: ${title}`);
    const dir = fields.bench;
    // An unlocated open stream could hold any bench; never guess it away.
    if (!dir && !fields.returned) throw new Error(`open stream has no bench: ${title}`);
    return { title, dir, returned: fields.returned, breath: fields.breath };
  });
}
// Mirrors the forge cuts from: every bare repo under `repos` (the forge realm's mirrors, /lar/realms/forge/repos in the container).
export function mirrorsIn(repos) {
  try { return readdirSync(repos).filter(n => n.endsWith('.git')).map(n => resolve(repos, n)); } catch { return []; }
}
// Where this process finds benches: inside the forge (its compose names LARES_FORGE_HOME) the forge realm's mirrors with /forge/benches;
// on the host the house the host shim names (LARES_HOUSE, the environment else ~/.lares/lares-surface.env: `surfaceValue`, the
// shim's own law), its forge realm and forge, plus the scratch worktrees of the repository it runs in.
export function defaultSources({ cwd = process.cwd(), env = process.env, home = homedir() } = {}) {
  const sources = [];
  const house = surfaceValue("LARES_HOUSE", { HOME: home, ...env }).trim();
  const inForge = (env.LARES_FORGE_HOME ?? '').trim() !== '';
  const repos = inForge ? '/lar/realms/forge/repos' : house ? resolve(house, 'realms', 'forge', 'repos') : null;
  const benches = inForge ? '/forge/benches' : house ? resolve(house, 'forge', 'benches') : null;
  if (repos && benches) for (const mirror of mirrorsIn(repos)) sources.push({ repo: mirror, roots: [benches] });
  sources.push({ repo: cwd, roots: [resolve(home, '.lares-scratch')] });
  return sources;
}
// THE CREST CLOSES THE CIRCLE (the ʻĀlana Circle, #/spirit-ontology): an arm's bench head that reads inside develop, merged in off
// develop's first-parent chain (a bench still at its cut base sits on that chain and carries no crest), lands the lane's landing
// half: `lane-head/<pet>` names the arm's head (hum's fold, o-takiage `scope=landed` and herm-eyes read it), and each wake the
// bench answered breathes `cut`, the one breath that frees the circle the pet holds.
export const LANE_HEAD = stageTitleOf("lane-head/");
const ARM = /^(?:refs\/heads\/)?bench\/([a-z0-9][a-z0-9-]{0,79})\/([a-z0-9][a-z0-9.-]{0,159})$/;
/** The pet and bearing an arm's bench branch names, or null for any other ref. Pure. */
export function armOf(branch) {
  const m = typeof branch === "string" ? ARM.exec(branch) : null;
  return m ? { pet: m[1], bearing: m[2], branch: `bench/${m[1]}/${m[2]}` } : null;
}
/** The lane-head fact a landed arm writes: `about` its own head, `arms` every landed arm of the pet (one per bearing, the latest head). Pure. */
export function laneHeadOf({ pet, branch, sha }, was = {}) {
  const head = `${branch}@${sha}`;
  const arms = new Map(String(was?.arms ?? "").split(/\s+/).filter(Boolean).map((a) => [a.slice(0, a.lastIndexOf("@")), a]));
  arms.set(branch, head);
  return { title: `${LANE_HEAD}${pet}`, fields: { ancestry: "in-develop", about: head, arms: [...arms.values()].sort().join(" "), lane: pet } };
}
/** The streams a crest cuts: each that this bench answered, not yet breathing `cut`. Pure. */
export function wakesCut(records, worktree) {
  return records.filter((edge) => edge.title && edge.dir && edge.breath !== "cut" && (resolve(edge.dir) === resolve(worktree) || inside(worktree, edge.dir))).map((edge) => edge.title);
}
/** The recipe the lane-head fact rests in: hum, o-takiage and the stage readers read the memory stage through it. */
export const LANE_HEAD_RECIPE = "default";
function put(title, fields, recipe, cwd) { call("lares", ["put", `title=${title}`, `recipe=${recipe}`, `fields=${JSON.stringify(fields)}`], cwd); }
/** Land one crest: the lane-head (merged over the arms already landed) and `cut` on each stream it served. Best effort per write; each refusal names itself. */
export function landCrest(crest, cwd = process.cwd(), { read = (title) => house([`title=${title}`, "aperture=arc"], cwd, LANE_HEAD_RECIPE).tiddler?.fields, write = (title, fields, recipe) => put(title, fields, recipe, cwd) } = {}) {
  const said = [];
  let was = {};
  try { was = read(`${LANE_HEAD}${crest.pet}`) ?? {}; } catch { /* no fact yet: this arm opens it */ }
  const fact = laneHeadOf(crest, was);
  try { write(fact.title, fact.fields, LANE_HEAD_RECIPE); said.push(`crest ${fact.fields.about}`); } catch (e) { said.push(`crest ${fact.fields.about} unlanded (${e.message.replace(/\s+/g, " ")})`); }
  for (const wake of crest.wakes) {
    try { write(wake, { breath: "cut", crest: fact.fields.about }, "forge"); said.push(`${wake} cut`); } catch (e) { said.push(`${wake} uncut (${e.message.replace(/\s+/g, " ")})`); }
  }
  return said;
}
export async function reap({ cwd = process.cwd(), sources = defaultSources({ cwd }), git = (args, where) => call('git', args, where), edges = () => readEdges(cwd), bench = readBench, lock = (_repo, work) => work(), held = () => false, crest = (c) => landCrest(c, cwd), out = console.log } = {}) {
  let records = [], edgeError = null;
  try { records = edges(); } catch (e) { edgeError = e.message; }
  // THE HAND READS, THE PASS DECIDES, THE HAND ACTS: each bench's host facts land as a record beside the wake msgs, Vulcan's pass
  // proposes reap or keep for each, and this hand reaps only what the pass proposed.
  const wiki = memoryWiki(records.map((edge, i) => ({ title: edge.title ? holdKeyOf(edge.title) : `${WAKE}unnamed-${i}`, bench: edge.dir ?? '', returned: edge.returned ?? '' })));
  const seen = [];
  let count = 0;
  for (const { repo, roots } of sources) {
    let trees;
    try { trees = parseWorktrees(git(['worktree', 'list', '--porcelain', '-z'], repo)).filter(tree => tree.worktree && roots.some(root => inside(root, tree.worktree))); }
    catch (e) { out(`${repo} · kept · ${e.message.replace(/\s+/g, ' ')}`); continue; }
    // develop's first-parent chain, read once per mirror: a head on it came in by no merge (a bench at its cut base), so it crests nothing.
    let chain = null;
    const onTrunkChain = (sha) => { try { chain ??= new Set(git(['rev-list', '--first-parent', 'origin/develop'], repo).split('\n').filter(Boolean)); } catch { return true; } return chain.has(sha); };
    for (const tree of trees) {
      count++;
      const fact = { title: benchFactTitle(tree.worktree), bench: tree.worktree, repo, head: tree.HEAD ?? '', branch: typeof tree.branch === 'string' ? tree.branch : '' };
      let intoTrunk = false;
      try {
        if (inside(tree.worktree, cwd) || resolve(tree.worktree) === resolve(cwd)) throw new Error('current worktree');
        const dirty = dirtyOutsideGenerated(git(['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=all'], tree.worktree));
        const body = bench(tree.worktree);
        let landed = false;
        if (!dirty && !body.live && tree.HEAD) {
          const name = fact.branch ? fact.branch.replace(/^refs\/heads\//, '') : null;
          const trunk = landingTargets(tree.branch);
          for (const target of [...trunk, ...(name ? [`origin/${name}`] : [])]) {
            try { git(['merge-base', '--is-ancestor', tree.HEAD, target], repo); landed = true; intoTrunk = trunk.includes(target); break; } catch { /* unmerged or unreadable: keep */ }
          }
        }
        Object.assign(fact, { readable: 'yes', dirty: dirty ? 'yes' : 'no', held: held(tree.worktree, body) ? 'yes' : 'no', body: body.live ? 'live' : body.closed ? 'closed' : 'none', landed: landed ? 'yes' : 'no' });
      } catch (e) { Object.assign(fact, { readable: 'no', why: e.message.replace(/\s+/g, ' ') }); }
      wiki.put(fact);
      seen.push({ tree, repo, intoTrunk, onTrunkChain });
    }
  }
  vulcanPass(wiki);
  for (const { tree, repo, intoTrunk, onTrunkChain } of seen) {
    const proposal = wiki.get(proposalTitle(tree.worktree));
    const result = [proposal?.subscribable === 'reap' ? 'reap' : 'kept', proposal?.why ?? 'no proposal stands'];
    try {
      const arm = intoTrunk && proposal?.['wake-open'] === 'no' ? armOf(tree.branch) : null;
      if (arm && !onTrunkChain(tree.HEAD)) for (const line of crest({ ...arm, sha: tree.HEAD, wakes: wakesCut(records, tree.worktree) }) ?? []) out(`${tree.worktree} · ${line}`);
      if (result[0] === 'reap') {
        // The mirror's own lock (the forge's cut takes it too) covers each remove and prune.
        await lock(repo, async () => {
          git(['worktree', 'remove', '--force', tree.worktree], repo);
          try { git(['worktree', 'prune', '--expire=never'], repo); }
          catch (e) { result[1] += `; prune failed: ${e.message.replace(/\s+/g, ' ')}`; }
        });
        result[0] = 'reaped';
      }
    } catch (e) { result[0] = 'kept'; result[1] = e.message.replace(/\s+/g, ' '); }
    out(`${tree.worktree} · ${result[0]} · ${result[1]}`);
  }
  if (edgeError) out(`wake records unread (${edgeError.replace(/\s+/g, ' ')}); body logs decided alone`);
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
