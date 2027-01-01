#!/usr/bin/env node
// Reap registered forge and scratch worktrees only after their recorded work closes.
import { wikiTitle } from '../packages/lararium-mesh/src/wiki-title.ts';
import { spawnSync } from 'node:child_process';
import { askHouse, houseExec, unanswered } from './house-ask.mjs';
import { homedir } from 'node:os';
import { existsSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { basename, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stopIfIdle } from './forge-lifecycle.mjs';
import { isGenerated } from '../packages/lararium-tw5/src/generated-paths.ts';
import { STAGE_ROOT, FORGE_BRANCH, stageTitleOf } from "./stage-root.mjs";
import { readBench } from "./forge-bodies.mjs";
import { BENCH_CUT_REF, OWED_REF } from "./talos-land.mjs";
import { NODE_FORGE, readForgeTrunk } from "./forge-config.mjs";
import { lineOf, readForgeLines } from "./forge-lines.mjs";
import { HOUSE_REPO } from "../packages/lararium-mesh/src/config-defaults.ts";
import { surfaceValue } from "./host-house.mjs";
import { decide, vulcanPass, vulcanWakes, memoryWiki, proposalOf, wakesOf, benchFactTitle, BENCH_FACT, DISK, KILO_POINTER, PROPOSAL, STREAMS } from "../packages/lararium-tw5/src/vulcan-pass.ts";
// The body reader stands builtins-only in forge-bodies, so the raise pipes it into a standing forge; forge-reap re-exports it.
export { bodyEvidence, readBench, liveBodies } from "./forge-bodies.mjs";

// THE SUMMONED STREAMS HOLD THE BENCHES (wake.burns.into-the-stream): each stream tiddler a summons or kilo landed carries the msg
// fields (`subscribable: om`) and, once its keeper answered, the `bench` its body stands in and the `returned` its hum wrote.
const STREAM_FILTER = `[prefix[${STREAMS}]field:subscribable[om]!field:breath[refused]]`;
// THE BENCH A STREAM BREATHES IN OUTLIVES ITS BRANCH'S LANDING (kīnā a-bench-in-use-gets-swept): a familiar's stream rests in the
// HOME wiki and no summons lays a bench on it, so it names its own (`lares spirit om <pet> stream=<address> bench=<dir>`). It holds
// that bench until it hums. No clock decides: its breath alone says whether it still works there.
const HOME_FILTER = `[prefix[${STREAMS}]has[bench]!field:breath[refused]]`;
const HOME_RECIPE = 'default';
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
/**
 * The trunk a bench's head lands on, as its remote ref: the line its history rides (forge-lines.mjs `lineOf`), else the seat's own
 * trunk. A head that reached only another trunk has not landed.
 */
export async function landingTarget(git, repo, head, { trunk, lines }) {
  const line = lines.length && head ? await lineOf((args) => git(args, repo), head, { trunk, lines }) : null;
  return `origin/${line?.trunk ?? trunk}`;
}
/** Each mirror's trunk and lines off the forge wiki; the shipped entries answer for a checkout no seat names. */
export async function trunksOf(repo) {
  const at = repo.endsWith('.git') && !repo.endsWith('/.git') ? { forge: NODE_FORGE, repo: basename(repo).slice(0, -'.git'.length) } : { forge: NODE_FORGE, repo: HOUSE_REPO };
  return { trunk: await readForgeTrunk(at), lines: await readForgeLines(at) };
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
/**
 * The branch tracks its OWN origin copy, and the mirror's pruning fetch finds it nowhere: git reads that upstream `[gone]`. A branch
 * cut from another's origin branch tracks that other one, whose leaving says nothing of this strand (bench ahi-wear, 2026-12-23).
 */
export function leftOrigin(git, repo, name) {
  try { return git(['for-each-ref', '--format=%(upstream) %(upstream:track)', `refs/heads/${name}`], repo).trim() === `refs/remotes/origin/${name} [gone]`; } catch { return false; }
}
/** Git's own calls: local reads and writes, run in place. A house call never comes this way (`askHouse`). */
export function call(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (r.status !== 0) throw new Error((r.stderr || r.error?.message || `${cmd} exit ${r.status}`).trim());
  return r.stdout;
}
// The summoned streams rest in the forge wiki (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle): the reaper reads them there.
async function house(args, cwd, recipe = 'forge') {
  const [first, ...rest] = args;
  const asked = first.startsWith('title=') ? [`title=${wikiTitle(recipe, first.slice('title='.length))}`] : [`title=${wikiTitle(recipe)}`, first];
  const raw = await askHouse(['get', ...asked, ...rest, 'json=true'], cwd);
  let answer;
  try { answer = JSON.parse(raw); } catch { throw unanswered('house answered no JSON'); }
  if (answer?.data?.['house-down']) throw unanswered(`the house stands down (${answer.data.await?.why ?? 'no await named'})`);
  if (!answer?.ok) throw unanswered('house refused record');
  return answer.data;
}
export async function readEdges(cwd, ask = (args, recipe) => house(args, cwd, recipe)) {
  const edges = [];
  const read = async (filter, recipe, edgeOf) => {
    const page = await ask([`filter=${filter}`, 'all=true'], recipe);
    if (!Array.isArray(page.titles) || page.next) throw new Error('stream list incomplete');
    for (const title of page.titles) {
      const fields = (await ask([`title=${title}`, 'aperture=arc'], recipe)).tiddler?.fields;
      if (!fields) throw new Error(`stream unreadable: ${title}`);
      edges.push(edgeOf(title, { dir: fields.bench, returned: fields.returned, breath: fields.breath }));
    }
  };
  // An unlocated open stream could hold any bench: the pass keeps every bench while it stands, never guessing it away.
  await read(STREAM_FILTER, 'forge', (title, edge) => ({ title, ...edge }));
  // One spirit may stand in both wikis under one title, so a home edge takes its own.
  await read(HOME_FILTER, HOME_RECIPE, (title, edge) => ({ title: `${title}@home`, ...edge, home: true }));
  return edges;
}
/**
 * A HOME STREAM NAMES ITS BENCH BY ITS DIRECTORY: a familiar writes the host's path, the forge's, or the name alone, and each names
 * the same bench, so the last part picks it from the trees listed here. A name no listed tree bears holds nothing. Pure.
 */
function placeHomeEdges(records, trees) {
  return records.flatMap((edge) => (edge.home ? trees.filter((tree) => basename(tree) === basename(String(edge.dir ?? ''))).map((dir) => ({ ...edge, dir })) : [edge]));
}
// VULCAN'S RECORDS IN THE FORGE WIKI (lar:///ha.ka.ba/shrine/sprite/vulcan #/kulana): the hand reads them once a sweep into a
// snapshot and writes each change through its doors, so the pass (kilo's, or this hand's where no pointer names it) reads one
// view. Every record here rests in the temp/state plane and carries its yin (vulcan-pass.ts).
const HOUSE_KEEPS = new Set(['title', 'text', 'tags', 'type', 'created', 'modified', 'creator', 'modifier', 'revision', 'bag']);
// The write arms that stand across passes: a held one holds the next write of its title, so a silent house costs one child, never one a pass.
const arms = new Map();
// The crest asks that outlived their sweep, by `<branch>@<head>`: the next sweep reads the standing ask's answer and asks nothing twice.
const crestAsks = new Map();
/**
 * PROGRESS, NEVER TIME: the pass waits for the first answer, then stops where a turn of the loop answers nothing more (siblings
 * finished while an arm made none). That arm stays held, and a later pass reads it. A lone arm waits for its own answer.
 */
export async function armsEnd(waits) {
  if (waits.length === 0) return [];
  const state = waits.map(() => ({ done: false, error: null, value: undefined }));
  let moved = false;
  waits.forEach((wait, i) => wait.then((value) => { state[i] = { done: true, error: null, value }; moved = true; }, (error) => { state[i] = { done: true, error, value: undefined }; moved = true; }));
  await Promise.race(waits.map((wait) => wait.catch(() => {})));
  do { moved = false; await new Promise((turn) => setImmediate(turn)); } while (moved && state.some((s) => !s.done));
  return state;
}
export async function houseVulcanWiki(cwd = process.cwd(), { read = (args) => house(args, cwd), run = async (args) => (await houseExec('lares', args, { cwd })).stdout, streams = [] } = {}) {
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
  // THE PASS WRITES WITHOUT WAITING (it reads and writes one snapshot): each write stands in the snapshot at once, rides as its own
  // arm, and leaves the snapshot again where the house refuses it. Arms of one title keep their order (a held arm holds the next one
  // of its title, across passes too); every other title goes on past a silent one. `settle` waits only where siblings answer.
  let pending = [];
  const write = (args, title, apply) => {
    const was = wiki.get(title);
    apply();
    const done = (arms.get(title) ?? Promise.resolve()).then(() => run(args)).catch((e) => {
      if (was === undefined) wiki.store.delete(title); else wiki.store.set(title, was);
      throw e;
    });
    const tail = done.catch(() => {});
    arms.set(title, tail);
    tail.then(() => { if (arms.get(title) === tail) arms.delete(title); });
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
      const refused = (await armsEnd(due)).find((r) => r.error);
      if (refused) throw refused.error;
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
async function put(title, fields, recipe, cwd) { return (await houseExec('lares', ["put", `title=${wikiTitle(recipe, title)}`, `fields=${JSON.stringify(fields)}`], { cwd })).stdout; }
/** The talos crest record whose `caused-by` names this branch@head, or null where the house holds none. A house that fails to answer throws. */
export async function crestRecordOf({ branch, sha }, cwd, ask = houseExec) {
  const head = `${branch}@${sha}`;
  const { stdout } = await ask('lares', ['get', `title=${wikiTitle('forge')}`, `filter=[tag[crest]search:caused-by[${head}]]`, 'fields=title,breath,why,caused-by', 'json=true'], { cwd });
  const entries = JSON.parse(stdout)?.data?.entries;
  if (!Array.isArray(entries)) throw new Error('the forge did not answer its crest history');
  // One head may ride several crests (a shared batch refused, then landed alone): a landing outranks every other word.
  const named = entries.map((e) => e.fields).filter((f) => String(f['caused-by'] ?? '').split(/\s+/).includes(head));
  return named.find((f) => ['landed', 'answered'].includes(f.breath)) ?? named[0] ?? null;
}
/**
 * Land one crest: the lane-head (merged over the arms already landed) and `cut` on each stream it served. Best effort per write,
 * each refusal naming itself. A SILENT READ HOLDS THIS ARM (the sweep keeps the bench for a later crest): an unanswered read
 * would write one arm over all the others. A crest record already standing for this head speaks first: landed or answered asks
 * nothing, refused or held keeps the bench with its why; only a head with no crest asks.
 */
export async function landCrest(crest, cwd = process.cwd(), { record = (c) => crestRecordOf(c, cwd), read = async (title) => (await house([`title=${title}`, "aperture=arc"], cwd, LANE_HEAD_RECIPE)).tiddler?.fields, write = (title, fields, recipe) => put(title, fields, recipe, cwd) } = {}) {
  const said = [];
  const there = await record(crest);
  if (there && ['landed', 'answered'].includes(there.breath)) return [`crest ${there.breath} for ${crest.branch}@${crest.sha}`];
  if (there?.breath === 'refused' || there?.breath === 'held') throw new Error(`crest ${there.breath} for ${crest.branch}@${crest.sha}${there.why ? `: ${there.why}` : ''}`);
  let was = {};
  try { was = (await read(`${LANE_HEAD}${crest.pet}`)) ?? {}; } catch (e) { if (e.unanswered) throw e; /* no fact yet: this arm opens it */ }
  const fact = laneHeadOf(crest, was);
  try { await write(fact.title, fact.fields, LANE_HEAD_RECIPE); said.push(`crest ${fact.fields.about}`); } catch (e) { said.push(`crest ${fact.fields.about} unlanded (${e.message.replace(/\s+/g, " ")})`); }
  for (const wake of crest.wakes) {
    try { await write(wake, { breath: "cut", crest: fact.fields.about }, "forge"); said.push(`${wake} cut`); } catch (e) { said.push(`${wake} uncut (${e.message.replace(/\s+/g, " ")})`); }
  }
  return said;
}
export async function reap({ cwd = process.cwd(), trunks = trunksOf, sources = defaultSources({ cwd }), git = (args, where) => call('git', args, where), edges = () => readEdges(cwd), bench = readBench, lock = (_repo, work) => work(), held = () => false, asks = crestAsks, crest = (c) => landCrest(c, cwd), house = (streams) => houseVulcanWiki(cwd, { streams }), out = console.log } = {}) {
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
  records = placeHomeEdges(records, [...startsAtOpen.keys()]);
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
  let count = 0;
  // Each fact's put rides as its own arm; the bench's decision reads the answer after the pass has waited on the arms together.
  const laid = new Map();
  const lay = (fact) => { if (!sameFact(wiki.get(fact.title), fact)) laid.set(fact.title, new Promise((done) => done(wiki.put(fact)))); };
  for (const { repo, roots } of sources) {
    let trees;
    // A dot dir under a root holds the forge's own trees (its pins, tools/forge-pin.mjs), which their keeper burns: the reap passes them by, as the orphan sweep does.
    try { trees = parseWorktrees(git(['worktree', 'list', '--porcelain', '-z'], repo)).filter(tree => tree.worktree && roots.some(root => inside(root, tree.worktree) && !relative(resolve(root), resolve(tree.worktree)).startsWith('.'))); }
    catch (e) { out(`${repo} · kept · ${e.message.replace(/\s+/g, ' ')}`); continue; }
    listed.add(repo);
    // NO REAP ON A TRUNK UNREAD: a seat whose trunk did not answer keeps every bench it holds.
    let landing;
    try { landing = await trunks(repo); }
    catch (e) { out(`${repo} · kept · its trunk did not read (${e.message.replace(/\s+/g, ' ')})`); listed.delete(repo); continue; }
    // Each trunk's first-parent chain, read once per mirror: a head on it came in by no merge (a bench at its cut base), so it crests nothing.
    const chains = new Map();
    const onChainOf = (target) => (sha) => { try { if (!chains.has(target)) chains.set(target, new Set(git(['rev-list', '--first-parent', target], repo).split('\n').filter(Boolean))); } catch { return true; } return chains.get(target).has(sha); };
    for (const tree of trees) {
      count++;
      const fact = { title: benchFactTitle(tree.worktree), bench: tree.worktree, repo, head: tree.HEAD ?? '', branch: typeof tree.branch === 'string' ? tree.branch : '' };
      let intoTrunk = false, onTrunkChain = () => true;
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
        const target = await landingTarget(git, repo, tree.HEAD, landing);
        onTrunkChain = onChainOf(target);
        let landed = false;
        let owed = false;
        try { owed = git(['rev-parse', '--verify', '-q', `${OWED_REF}^{commit}`], tree.worktree).trim() !== ''; } catch { /* no owed ref */ }
        if (!owed && !dirty && !body.live && tree.HEAD && !(handCut && onTrunkChain(tree.HEAD))) {
          const name = fact.branch ? fact.branch.replace(/^refs\/heads\//, '') : null;
          for (const onto of [target, ...(name && !handCut ? [`origin/${name}`] : [])]) {
            try { git(['merge-base', '--is-ancestor', tree.HEAD, onto], repo); landed = true; intoTrunk = onto === target; break; } catch { /* unmerged or unreadable: keep */ }
          }
          // THE BENCH LEAVES WHEN ITS STRAND LANDS (kīnā forge-benches-never-reap): develop may carry the strand's patches under
          // other shas (a rebased landing), and a branch that left origin names a strand its keeper burned or landed.
          if (!landed) landed = patchesLanded(git, repo, tree.HEAD, [target]) || (name !== null && leftOrigin(git, repo, name));
        }
        Object.assign(fact, { readable: 'yes', dirty: dirty ? 'yes' : 'no', held: held(tree.worktree, body) ? 'yes' : 'no', body: body.live ? 'live' : body.closed ? 'closed' : 'none', landed: landed ? 'yes' : 'no', ...(atCut ? { 'at-cut': 'yes' } : {}), ...(body.failed ? { exit: body.failed } : {}) });
        if (atCut) intoTrunk = false;
      } catch (e) { Object.assign(fact, { readable: 'no', why: e.message.replace(/\s+/g, ' ') }); }
      lay(fact);
      seen.push({ tree, repo, fact, intoTrunk, onTrunkChain });
    }
  }
  // THE FACT'S YIN: a fact whose bench stands in no worktree list this sweep read whole leaves, and its proposal with it.
  const present = new Set(seen.map(({ fact }) => fact.title));
  const gone = [];
  for (const title of wiki.titles(BENCH_FACT)) {
    const was = wiki.get(title);
    if (!present.has(title) && was && listed.has(was.repo)) gone.push(new Promise((done) => done(wiki.remove(title))).catch((e) => out(`${was.bench} · fact uncleared (${e.message.replace(/\s+/g, ' ')})`)));
  }
  // THE ARMS ANSWER TOGETHER: a put the house leaves unanswered while its siblings answer stays held for a later pass, and its bench stays kept.
  const titles = [...laid.keys()];
  const answered = new Map(titles.map((t, i) => [t, null]));
  (await armsEnd([...laid.values(), ...gone])).slice(0, titles.length).forEach((state, i) => answered.set(titles[i], state));
  const open = [];
  for (const entry of seen) {
    const state = answered.get(entry.fact.title);
    if (state && !state.done) out(`${entry.fact.bench} · kept · fact held: the house has not answered its put`);
    else if (state?.error) out(`${entry.fact.bench} · kept · fact unlaid (${state.error.message.replace(/\s+/g, ' ')})`);
    else open.push(entry);
  }
  // Where no kilo pointer names the pass, this hand runs it over the same view; a pass that fails keeps every bench.
  if (!vulcanWakes(wiki)) { try { vulcanPass(wiki); await wiki.settle?.(); } catch (e) { out(`vulcan pass refused (${e.message.replace(/\s+/g, ' ')})`); } }
  // Each crest rides as its own arm too.
  const plans = open.map((entry) => {
    const proposal = proposalOf(entry.fact, wakes);
    const arm = entry.intoTrunk && proposal['wake-open'] === 'no' ? armOf(entry.tree.branch) : null;
    let crested = null;
    if (arm && !entry.onTrunkChain(entry.tree.HEAD)) {
      const key = `${arm.branch}@${entry.tree.HEAD}`;
      crested = asks.get(key) ?? new Promise((done) => done(crest({ ...arm, sha: entry.tree.HEAD, wakes: wakesCut(records.filter((edge) => !edge.home), entry.tree.worktree) })));
      asks.set(key, crested);
    }
    return { ...entry, proposal, crested, arm };
  });
  // Only a real ask counts as an answer: a bench with nothing to ask settles at once, and once ended the wait before any crest spoke.
  const asking = plans.filter((plan) => plan.crested);
  const ends = new Map((await armsEnd(asking.map((plan) => plan.crested))).map((state, i) => [asking[i], state]));
  for (const [plan, state] of ends) if (state.done) asks.delete(`${plan.arm.branch}@${plan.tree.HEAD}`);
  const crests = plans.map((plan) => ends.get(plan));
  for (const [i, { tree, repo, fact, proposal, crested, arm }] of plans.entries()) {
    const result = [proposal.subscribable === 'reap' ? 'reap' : 'kept', proposal.why];
    try {
      if (crested) {
        if (!crests[i].done) throw new Error(`crest ask unsettled for ${arm.branch}@${tree.HEAD}`);
        if (crests[i].error) throw crests[i].error;
        for (const line of crests[i].value ?? []) out(`${tree.worktree} · ${line}`);
      }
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
        try { await wiki.remove(fact.title); if (!vulcanWakes(wiki)) { vulcanPass(wiki); await wiki.settle?.(); } } catch (e) { result[1] += `; fact uncleared: ${e.message.replace(/\s+/g, ' ')}`; }
      }
    } catch (e) { result[0] = 'kept'; result[1] = e.message.replace(/\s+/g, ' '); }
    out(`${tree.worktree} · ${result[0]} · ${result[1]}`);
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
