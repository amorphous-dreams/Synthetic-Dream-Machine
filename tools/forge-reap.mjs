#!/usr/bin/env node
// Reap registered forge and scratch worktrees only after their recorded work closes.
import { wikiTitle } from '../packages/lararium-mesh/src/wiki-title.ts';
import { execFile, spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { existsSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stopIfIdle } from './forge-lifecycle.mjs';
import { isGenerated } from '../packages/lararium-tw5/src/generated-paths.ts';
import { STAGE_ROOT, FORGE_BRANCH, stageTitleOf } from "./stage-root.mjs";
import { readBench } from "./forge-bodies.mjs";
import { BENCH_CUT_REF } from "./talos-land.mjs";
import { surfaceValue } from "./host-house.mjs";
import { decide, vulcanPass, vulcanWakes, memoryWiki, proposalOf, wakesOf, benchFactTitle, BENCH_FACT, DISK, KILO_POINTER, PROPOSAL, STREAMS } from "../packages/lararium-tw5/src/vulcan-pass.ts";
// The body reader stands builtins-only in forge-bodies, so the raise pipes it into a standing forge; forge-reap re-exports it.
export { bodyEvidence, readBench, liveBodies } from "./forge-bodies.mjs";

// THE SUMMONED STREAMS HOLD THE BENCHES (wake.burns.into-the-stream): each stream tiddler a summons or kilo landed carries the msg
// fields (`subscribable: om`) and, once its keeper answered, the `bench` its body stands in and the `returned` its hum wrote.
const STREAM_FILTER = `[prefix[${STREAMS}]field:subscribable[om]!field:breath[refused]]`;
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
    // The mark reads as the forge's only while untracked: a staged, committed or edited one carries someone's hand.
    if (paths.some(path => !isGenerated(path) || (path === '.forge-owner' && code !== '??'))) return true;
  }
  return false;
}
// An arm's bench branch (`bench/<pet>/<bearing>`) lands into trunk: the arms converge at the Spirit's crest, which lands whole.
export function landingTargets(_branch) {
  return ['origin/develop'];
}
/** Every patch the head carries reads `-` in `git cherry <trunk> <head>`, so develop holds each under another sha; an empty or unreadable answer lands nothing. */
export function patchesLanded(git, repo, head, trunk) {
  for (const target of trunk) {
    try {
      const said = git(['cherry', target, head], repo).split('\n').map((l) => l.trim()).filter(Boolean);
      if (said.length > 0 && said.every((l) => l.startsWith('-'))) return true;
    } catch { /* unreadable: keep */ }
  }
  return false;
}
/** The branch tracks an origin branch the mirror's pruning fetch finds nowhere: git reads its upstream `[gone]`. */
export function leftOrigin(git, repo, name) {
  try { return git(['for-each-ref', '--format=%(upstream:track)', `refs/heads/${name}`], repo).trim() === '[gone]'; } catch { return false; }
}
/** Git's own calls: local reads and writes, run in place. A house call never comes this way (`askHouse`). */
export function call(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (r.status !== 0) throw new Error((r.stderr || r.error?.message || `${cmd} exit ${r.status}`).trim());
  return r.stdout;
}
/**
 * A HOUSE CALL NEVER HOLDS THE FORGE (seen live 2026-12-20, kīnā one-hung-read-froze-the-forge): the call waits off the forge's one
 * loop, so every other hand goes on while the house keeps silent. Past the bound the child ends and the call refuses. A refusal
 * carries what it means for the sweep: `missing` (the house answered that no record stands), else `unanswered`, and `timedOut`
 * where the bound ran out.
 */
export const HOUSE_CALL_BOUND_MS = 30_000;
const unanswered = (message, more = {}) => Object.assign(new Error(message), { unanswered: true, ...more });
const saysMissing = (stdout) => { try { return JSON.parse(stdout)?.error?.code === 'not-found'; } catch { return false; } };
export function askHouse(args, cwd, bound = HOUSE_CALL_BOUND_MS, cmd = 'lares') {
  return new Promise((done, fail) => {
    let over = false, timer = null;
    const child = execFile(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      if (!error) return done(stdout);
      const words = (stderr || stdout || error.message || `${cmd} exit ${error.code}`).trim();
      fail(saysMissing(stdout) ? Object.assign(new Error(words), { missing: true }) : unanswered(words));
    });
    // clockless: P — the bound ends one wait; the sweep's own rule over an unread answer decides, never the clock.
    timer = setTimeout(() => {
      over = true;
      // The pipes close here too: a grandchild holding one open must not hold the answer.
      child.kill('SIGKILL'); child.stdout?.destroy(); child.stderr?.destroy();
      fail(unanswered(`${cmd} ${args[0] ?? ''} gave no answer inside ${bound} ms, and its process ended`, { timedOut: true }));
    }, bound);
    // No words go in: the child reads end-of-file at once.
    child.stdin?.on('error', () => {});
    child.stdin?.end();
  });
}
// The summoned streams rest in the forge wiki (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle): the reaper reads them there.
async function house(args, cwd, recipe = 'forge', bound) {
  const [first, ...rest] = args;
  const asked = first.startsWith('title=') ? [`title=${wikiTitle(recipe, first.slice('title='.length))}`] : [`title=${wikiTitle(recipe)}`, first];
  const raw = await askHouse(['get', ...asked, ...rest, 'json=true'], cwd, bound);
  let answer;
  try { answer = JSON.parse(raw); } catch { throw unanswered('house answered no JSON'); }
  if (answer?.data?.['house-down']) throw unanswered(`the house stands down (${answer.data.await?.why ?? 'no await named'})`);
  if (!answer?.ok) throw unanswered('house refused record');
  return answer.data;
}
async function readEdges(cwd, bound) {
  const page = await house([`filter=${STREAM_FILTER}`, 'all=true'], cwd, 'forge', bound);
  if (!Array.isArray(page.titles) || page.next) throw new Error('stream list incomplete');
  const edges = [];
  // One read at a time, so the first silence ends the walk after one bound.
  for (const title of page.titles) {
    const fields = (await house([`title=${title}`, 'aperture=arc'], cwd, 'forge', bound)).tiddler?.fields;
    if (!fields) throw new Error(`stream unreadable: ${title}`);
    // An unlocated open stream could hold any bench: the pass keeps every bench while it stands, never guessing it away.
    edges.push({ title, dir: fields.bench, returned: fields.returned, breath: fields.breath });
  }
  return edges;
}
// VULCAN'S RECORDS IN THE FORGE WIKI (lar:///ha.ka.ba/shrine/sprite/vulcan #/kulana): the hand reads them once a sweep into a
// snapshot and writes each change through its doors, so the pass (kilo's, or this hand's where no pointer names it) reads one
// view. Every record here rests in the temp/state plane and carries its yin (vulcan-pass.ts).
const HOUSE_KEEPS = new Set(['title', 'text', 'tags', 'type', 'created', 'modified', 'creator', 'modifier', 'revision', 'bag']);
export async function houseVulcanWiki(cwd = process.cwd(), { bound, read = (args) => house(args, cwd, 'forge', bound), run = (args) => askHouse(args, cwd, bound), streams = [] } = {}) {
  const wiki = memoryWiki();
  const load = async (title) => { const fields = (await read([`title=${title}`, 'aperture=arc'])).tiddler?.fields; if (fields) wiki.store.set(title, Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, String(v)]))); };
  for (const prefix of [BENCH_FACT, PROPOSAL, DISK]) {
    const page = await read([`filter=[prefix[${prefix}]sort[title]]`, 'all=true']);
    if (!Array.isArray(page.titles) || page.next) throw new Error(`vulcan records unread under ${prefix}`);
    for (const title of page.titles) await load(title);
  }
  // A house that answers "no pointer" leaves this hand to run the pass; a house that answers nothing refuses the whole read.
  try { await load(KILO_POINTER); } catch (e) { if (e.unanswered) throw e; }
  seedStreams(wiki, streams);
  // THE PASS WRITES WITHOUT WAITING (it reads and writes one snapshot): each write stands in the snapshot at once, goes to the
  // house in order, and leaves the snapshot again where the house refuses it. `settle` waits for them all. After one silence the
  // rest refuse at once, so a dark house costs one bound, never one a write.
  let tail = Promise.resolve(), silent = null, pending = [];
  const write = (args, title, apply) => {
    const was = wiki.get(title);
    apply();
    const done = tail.then(() => { if (silent) throw silent; return run(args); }).catch((e) => {
      if (e.timedOut) silent = e;
      if (was === undefined) wiki.store.delete(title); else wiki.store.set(title, was);
      throw e;
    });
    tail = done.catch(() => {});
    pending.push(done);
    return done;
  };
  return {
    ...wiki,
    put(fields) {
      const was = wiki.get(fields.title) ?? {};
      const unset = Object.keys(was).filter((k) => !HOUSE_KEEPS.has(k) && !(k in fields));
      const own = Object.fromEntries(Object.entries(fields).filter(([k]) => k !== 'title'));
      return write(['put', `title=${wikiTitle('forge', fields.title)}`, `fields=${JSON.stringify(own)}`, ...(unset.length ? [`unset=${unset.join(' ')}`] : [])], fields.title, () => wiki.put(fields));
    },
    remove(title) { return write(['delete', `title=${wikiTitle('forge', title)}`], title, () => wiki.remove(title)); },
    async settle() {
      const due = pending;
      pending = [];
      const refused = (await Promise.allSettled(due)).find((r) => r.status === 'rejected');
      if (refused) throw silent ?? refused.reason;
    },
  };
}
/** The streams the hand already read stand in its snapshot as the pass reads them (a snapshot's store alone; nothing writes through). */
export function seedStreams(wiki, streams) {
  for (const s of streams) if (s.title) wiki.store.set(s.title, { title: s.title, subscribable: 'om', breath: s.breath ?? '', bench: s.dir ?? '', returned: s.returned ?? '' });
  return wiki;
}
const sameFact = (was, fact) => was !== undefined && Object.keys({ ...was, ...fact }).filter((k) => !HOUSE_KEEPS.has(k)).every((k) => (was[k] ?? '') === (fact[k] ?? ''));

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
  // A forge source sweeps its orphan dirs too (`orphans`); the scratch root holds the operator's own dirs, so it never does.
  if (repos && benches) for (const mirror of mirrorsIn(repos)) sources.push({ repo: mirror, roots: [benches], orphans: true });
  // The scratch worktrees belong to the host's repository; inside the forge the cwd stands in /app, the image's code tree and
  // no repository, so the forge reaps only its own mirrors' benches.
  if (!inForge) sources.push({ repo: cwd, roots: [resolve(home, '.lares-scratch')] });
  return sources;
}
// THE CREST CLOSES THE CIRCLE (the ʻĀlana Circle, #/spirit-ontology): an arm's bench head that reads inside develop, merged in off
// develop's first-parent chain (a bench still at its cut base sits on that chain and carries no crest), lands the lane's landing
// half: `lane-head/<pet>` names the arm's head (hum's fold, o-takiage `scope=landed` and kilo's proposals pass read it), and each wake the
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
function put(title, fields, recipe, cwd, bound) { return askHouse(["put", `title=${wikiTitle(recipe, title)}`, `fields=${JSON.stringify(fields)}`], cwd, bound); }
/**
 * Land one crest: the lane-head (merged over the arms already landed) and `cut` on each stream it served. Best effort per write,
 * each refusal naming itself. A SILENT HOUSE THROWS, so the sweep keeps the bench for a later crest: an unanswered read would
 * write one arm over all the others.
 */
export async function landCrest(crest, cwd = process.cwd(), { bound, read = async (title) => (await house([`title=${title}`, "aperture=arc"], cwd, LANE_HEAD_RECIPE, bound)).tiddler?.fields, write = (title, fields, recipe) => put(title, fields, recipe, cwd, bound) } = {}) {
  const said = [];
  let was = {};
  try { was = (await read(`${LANE_HEAD}${crest.pet}`)) ?? {}; } catch (e) { if (e.unanswered) throw e; /* no fact yet: this arm opens it */ }
  const fact = laneHeadOf(crest, was);
  try { await write(fact.title, fact.fields, LANE_HEAD_RECIPE); said.push(`crest ${fact.fields.about}`); } catch (e) { if (e.timedOut) throw e; said.push(`crest ${fact.fields.about} unlanded (${e.message.replace(/\s+/g, " ")})`); }
  for (const wake of crest.wakes) {
    try { await write(wake, { breath: "cut", crest: fact.fields.about }, "forge"); said.push(`${wake} cut`); } catch (e) { if (e.timedOut) throw e; said.push(`${wake} uncut (${e.message.replace(/\s+/g, " ")})`); }
  }
  return said;
}
export async function reap({ cwd = process.cwd(), bound = HOUSE_CALL_BOUND_MS, sources = defaultSources({ cwd }), git = (args, where) => call('git', args, where), edges = () => readEdges(cwd, bound), bench = readBench, lock = (_repo, work) => work(), held = () => false, crest = (c) => landCrest(c, cwd, { bound }), house = (streams) => houseVulcanWiki(cwd, { streams, bound }), out = console.log } = {}) {
  // THE SWEEP WAITS WHILE THE FORGE WORKS, so a body may start and end between its reads and its remove: each bench's count of
  // body starts, taken before the first house read, tells at the remove whether one did.
  const startsAtOpen = new Map();
  for (const { repo, roots } of sources) {
    let trees = [];
    try { trees = parseWorktrees(git(['worktree', 'list', '--porcelain', '-z'], repo)); } catch { /* the walk below names it */ }
    for (const { worktree } of trees) {
      if (!worktree || !roots.some(root => inside(root, worktree))) continue;
      try { startsAtOpen.set(resolve(worktree), bench(worktree).starts ?? 0); } catch { /* unread: counts from none */ }
    }
  }
  // NO REAP ON A MISSING ANSWER: the open streams hold benches, so a stream list unread keeps every one of them.
  let records;
  try { records = await edges(); }
  catch (e) { out(`wake records unread (${e.message.replace(/\s+/g, ' ')}); every bench kept`); return 0; }
  // THE HAND READS, THE PASS DECIDES, THE HAND ACTS: each bench's host facts land as one record in the forge wiki beside the wake
  // streams, and Vulcan's one rule (`proposalOf`, pure over the fact and the wakes) says reap or keep. The hand runs that rule on the
  // reads it just took; the pass writes the same answer into the wiki for people to read. Waiting for that copy kept every bench: it
  // rests in the island's passing state, so most sweeps met none.
  // Every edge reads as a stream title, so the hand's digest and the pass's read the same holds.
  const streams = records.map((edge, i) => ({ ...edge, title: String(edge.title ?? '').startsWith(STREAMS) ? edge.title : `${STREAMS}${edge.title || `unnamed-${i}`}` }));
  let wiki;
  try { wiki = await house(streams); }
  catch (e) { out(`vulcan records unread (${e.message.replace(/\s+/g, ' ')}); every bench kept`); return 0; }
  const wakes = wakesOf(wiki);
  const seen = [], listed = new Set();
  let count = 0, silent = null;
  const lay = async (fact) => { try { if (!sameFact(wiki.get(fact.title), fact)) await wiki.put(fact); return true; } catch (e) { if (e.timedOut) silent = e; out(`${fact.bench} · kept · fact unlaid (${e.message.replace(/\s+/g, ' ')})`); return false; } };
  // A write the house never answered ends the sweep: every bench left stays for the next one.
  const dark = () => { if (silent) out(`house silent (${silent.message.replace(/\s+/g, ' ')}); every bench kept`); return silent !== null; };
  for (const { repo, roots } of sources) {
    let trees;
    // A dot dir under a root holds the forge's own trees (its pins, tools/forge-pin.mjs), which their keeper burns: the reap passes them by, as the orphan sweep does.
    try { trees = parseWorktrees(git(['worktree', 'list', '--porcelain', '-z'], repo)).filter(tree => tree.worktree && roots.some(root => inside(root, tree.worktree) && !relative(resolve(root), resolve(tree.worktree)).startsWith('.'))); }
    catch (e) { out(`${repo} · kept · ${e.message.replace(/\s+/g, ' ')}`); continue; }
    listed.add(repo);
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
        // THE BENCH NAMES ITS CUT (talos-land.mjs `BENCH_CUT_REF`): a head still at its cut carried no commit, so its verdict names
        // nothing landed and it crests nothing.
        let cut = null;
        if (tree.HEAD) { try { cut = git(['rev-parse', '--verify', '-q', `${BENCH_CUT_REF}^{commit}`], tree.worktree).trim() || null; } catch { /* no cut named */ } }
        const atCut = cut !== null && cut === tree.HEAD;
        // A HAND CUT THIS ONE (kīnā the-sweep-takes-a-bench-before-its-first-write): no forge cut it and no body logged here, so no pid
        // shows whose it stays between two commands. It leaves once develop holds commits of its own, never at its first base and
        // never for a push alone.
        const handCut = cut === null && !body.closed;
        let landed = false;
        if (!dirty && !body.live && tree.HEAD && !(handCut && onTrunkChain(tree.HEAD))) {
          const name = fact.branch ? fact.branch.replace(/^refs\/heads\//, '') : null;
          const trunk = landingTargets(tree.branch);
          for (const target of [...trunk, ...(name && !handCut ? [`origin/${name}`] : [])]) {
            try { git(['merge-base', '--is-ancestor', tree.HEAD, target], repo); landed = true; intoTrunk = trunk.includes(target); break; } catch { /* unmerged or unreadable: keep */ }
          }
          // THE BENCH LEAVES WHEN ITS STRAND LANDS (kīnā forge-benches-never-reap): develop may carry the strand's patches under
          // other shas (a rebased landing), and a branch that left origin names a strand its keeper burned or landed.
          if (!landed) landed = patchesLanded(git, repo, tree.HEAD, trunk) || (name !== null && leftOrigin(git, repo, name));
        }
        Object.assign(fact, { readable: 'yes', dirty: dirty ? 'yes' : 'no', held: held(tree.worktree, body) ? 'yes' : 'no', body: body.live ? 'live' : body.closed ? 'closed' : 'none', landed: landed ? 'yes' : 'no', ...(atCut ? { 'at-cut': 'yes' } : {}), ...(body.failed ? { exit: body.failed } : {}) });
        if (atCut) intoTrunk = false;
      } catch (e) { Object.assign(fact, { readable: 'no', why: e.message.replace(/\s+/g, ' ') }); }
      if (await lay(fact)) seen.push({ tree, repo, fact, intoTrunk, onTrunkChain });
      else if (dark()) return 0;
    }
  }
  // THE FACT'S YIN: a fact whose bench stands in no worktree list this sweep read whole leaves, and its proposal with it.
  const present = new Set(seen.map(({ fact }) => fact.title));
  for (const title of wiki.titles(BENCH_FACT)) {
    const was = wiki.get(title);
    if (!present.has(title) && was && listed.has(was.repo)) { try { await wiki.remove(title); } catch (e) { if (e.timedOut) silent = e; out(`${was.bench} · fact uncleared (${e.message.replace(/\s+/g, ' ')})`); } }
    if (dark()) return 0;
  }
  // Where no kilo pointer names the pass, this hand runs it over the same view; a pass that fails keeps every bench.
  if (!vulcanWakes(wiki)) { try { vulcanPass(wiki); await wiki.settle?.(); } catch (e) { if (e.timedOut) silent = e; out(`vulcan pass refused (${e.message.replace(/\s+/g, ' ')})`); } }
  if (dark()) return 0;
  for (const { tree, repo, fact, intoTrunk, onTrunkChain } of seen) {
    const proposal = proposalOf(fact, wakes);
    const result = [proposal.subscribable === 'reap' ? 'reap' : 'kept', proposal.why];
    try {
      const arm = intoTrunk && proposal['wake-open'] === 'no' ? armOf(tree.branch) : null;
      if (arm && !onTrunkChain(tree.HEAD)) for (const line of (await crest({ ...arm, sha: tree.HEAD, wakes: wakesCut(records, tree.worktree) })) ?? []) out(`${tree.worktree} · ${line}`);
      if (result[0] === 'reap') {
        // The mirror's own lock (the forge's cut takes it too) covers each remove and prune.
        await lock(repo, async () => {
          // The fact read before this lock: a launch that took the bench up since then holds it now.
          const now = bench(tree.worktree);
          if (now.live || held(tree.worktree, now)) throw new Error('a launch took the bench up while the sweep read');
          if ((now.starts ?? 0) > (startsAtOpen.get(resolve(tree.worktree)) ?? 0)) throw new Error('a body started in the bench while the sweep read');
          const head = git(['log', '-1', '--format=%H', 'HEAD'], tree.worktree).trim();
          if ((head && tree.HEAD && head !== tree.HEAD) || dirtyOutsideGenerated(git(['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=all'], tree.worktree))) throw new Error('the bench changed while the sweep read');
          git(['worktree', 'remove', '--force', tree.worktree], repo);
          try { git(['worktree', 'prune', '--expire=never'], repo); }
          catch (e) { result[1] += `; prune failed: ${e.message.replace(/\s+/g, ' ')}`; }
        });
        result[0] = 'reaped';
        // THE PROPOSAL'S YIN: the reaped bench's fact leaves, and the pass clears its proposal.
        try { await wiki.remove(fact.title); if (!vulcanWakes(wiki)) { vulcanPass(wiki); await wiki.settle?.(); } } catch (e) { if (e.timedOut) silent = e; result[1] += `; fact uncleared: ${e.message.replace(/\s+/g, ' ')}`; }
      }
    } catch (e) { if (e.timedOut) silent = e; result[0] = 'kept'; result[1] = e.message.replace(/\s+/g, ' '); }
    out(`${tree.worktree} · ${result[0]} · ${result[1]}`);
    if (dark()) return 0;
  }
  await sweepOrphans({ sources, listed, bench, held, lock, out });
  return count;
}
/**
 * THE ORPHAN DIR LEAVES (lar:///ha.ka.ba/kina/forge-benches-never-reap): a bench dir under a forge root that holds no `.git` names
 * no worktree of any mirror, so no worktree list ever reaps it; where no body breathes in it and no cut of this forge claims it,
 * it leaves whole. The mirror's lock covers each removal, and the `.git` read runs again under it, since a cut makes its dir
 * (mkdtemp) and adds the worktree under that same lock. Dot dirs (the build cache) stay. Each dir speaks one line.
 */
export async function sweepOrphans({ sources, listed, bench = readBench, held = () => false, lock = (_repo, work) => work(), out = console.log }) {
  const swept = new Set();
  for (const { repo, roots, orphans } of sources) {
    if (!orphans || !listed.has(repo)) continue;
    for (const root of roots) {
      if (swept.has(resolve(root))) continue;
      swept.add(resolve(root));
      let names;
      try { names = readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name).sort(); }
      catch { continue; }
      for (const name of names) {
        const dir = resolve(root, name);
        if (existsSync(resolve(dir, '.git'))) continue;
        try {
          const body = bench(dir);
          if (body.live) { out(`${dir} · kept · orphan dir, body lives`); continue; }
          if (held(dir, body)) { out(`${dir} · kept · orphan dir, cut by this forge, body not yet logged`); continue; }
          const gone = await lock(repo, async () => { if (existsSync(resolve(dir, '.git'))) return false; rmSync(dir, { recursive: true, force: true }); return true; });
          if (gone) out(`${dir} · removed · orphan: no worktree, no live body`);
        } catch (e) { out(`${dir} · kept · orphan dir unremoved (${e.message.replace(/\s+/g, ' ')})`); }
      }
    }
  }
}
// After the reap, a forge with no open edge rests: the decision lives in stopIfIdle, the doors stand host-side.
export async function reapThenRest({ forge, doors, ...rest } = {}) {
  const count = await reap(rest);
  const rested = doors ? await stopIfIdle(forge, doors) : { decision: 'no doors' };
  return { count, rested };
}
// The forge runs this entry through /app/tools, a link into the checkout bind: argv names the link and import.meta.url the file it
// reaches, so the entry compares real paths (a plain compare once read false there, and the reap exited silent).
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // The entry hands the sweep to forge-launch (its mirror lock, its held claims). No top-level await: forge-launch imports this
  // module, so the entry waits until this module has finished evaluating, or the two would wait on each other.
  if (process.argv.slice(2).includes('--help')) console.log('Run node tools/forge-reap.mjs from the repository to reap closed forge and scratch benches.');
  else void import('./forge-launch.mjs').then((m) => m.sweepBenches()).catch((e) => { console.error(`forge-reap: ${e.message}`); process.exitCode = 1; });
}
