import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { landingsOf, lineNamed, lineOf, readForgeLines } from './forge-lines.mjs';
import { FORGE_LINES, HOUSE_REPO, NODE_FORGE, forgeRepoTitle, trunkFactTitle } from '../packages/lararium-mesh/src/config-defaults.ts';
import { landingAt, pushedReadies } from './talos-land.mjs';
import { landingTarget } from './forge-reap.mjs';

const seat = { forge: NODE_FORGE, repo: HOUSE_REPO };
const founding = { line: 'founding', trunk: 'found' };

/** A repo with a trunk, a line past it, and one bench of each kind; `ref` names a commit under origin's refs. */
function world() {
  const dir = mkdtempSync(join(tmpdir(), 'forge-lines-'));
  const git = (...args) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8' }).trim();
  const commit = (word) => { git('commit', '-q', '--allow-empty', '-m', word); return git('rev-parse', 'HEAD'); };
  const at = (rev) => git('checkout', '-q', '--detach', rev);
  const ref = (name, rev) => git('update-ref', `refs/remotes/origin/${name}`, rev);
  git('init', '-q');
  const w = { dir, git, commit, at, ref, port: async (args) => git(...args), free: () => rmSync(dir, { recursive: true, force: true }) };
  w.root = commit('root'); w.develop = commit('develop'); ref('develop', w.develop);
  at(w.root); w.line1 = commit('line one'); w.line2 = commit('line two'); ref('found', w.line2);
  at(w.develop); w.hot = commit('a hotfix'); ref('bench/p/hot.fix.lands', w.hot);
  at(w.line1); w.deep = commit('founding work'); ref('bench/p/founding.work.lands', w.deep);
  return w;
}
const ask = { trunk: 'develop', lines: [founding] };

test('a head rides the line whose own commits it holds, and the trunk where it holds none', async () => {
  const w = world();
  try {
    assert.equal((await lineOf(w.port, w.deep, ask))?.line, 'founding');
    assert.equal((await lineOf(w.port, w.line2, ask))?.line, 'founding', "the line's own head rides it");
    assert.equal(await lineOf(w.port, w.hot, ask), null);
    // a hotfix the line merged first still lands on the trunk: it entered the line as a second parent
    w.at(w.line2); w.git('merge', '-q', '--no-ff', '-m', 'take the hotfix', w.hot); w.ref('found', w.git('rev-parse', 'HEAD'));
    assert.equal(await lineOf(w.port, w.hot, ask), null);
    // the trunk takes the line whole: every head reads as the trunk's again
    w.at(w.develop); w.git('merge', '-q', '--no-ff', '-m', 'founding day', 'refs/remotes/origin/found'); w.ref('develop', w.git('rev-parse', 'HEAD'));
    assert.equal(await lineOf(w.port, w.line2, ask), null);
  } finally { w.free(); }
});

test('a line with no commit of its own, or no trunk on origin, claims no head', async () => {
  const w = world();
  try {
    w.ref('new', w.root);
    assert.equal(await lineOf(w.port, w.hot, { trunk: 'develop', lines: [{ line: 'new', trunk: 'new' }, { line: 'gone', trunk: 'gone' }] }), null);
  } finally { w.free(); }
});

test('a line nobody could read stops the head, and never sends it to the trunk', async () => {
  const w = world();
  const failing = (word) => async (args) => { if (args.includes(word)) throw new Error('origin did not answer'); return w.git(...args.filter((a, i) => a !== '-C' && args[i - 1] !== '-C')); };
  const hands = { dir: w.dir, trunk: async () => 'develop', lines: async () => [founding], fetch: true };
  try {
    await assert.rejects(lineOf(failing('rev-list'), w.deep, ask), /did not answer/);
    w.git('update-ref', '-d', 'refs/remotes/origin/found');
    const silent = async (args) => { if (args.includes('fetch') && String(args.at(-1)).includes('develop')) return ''; return failing('ls-remote')(args); };
    await assert.rejects(landingAt(seat, w.deep, { git: silent, ...hands }), /did not answer/);
  } finally { w.free(); }
});

test('of two lines a head holds, the one it holds more of takes it', async () => {
  const w = world();
  try {
    w.at(w.line1); const side = w.commit('a line cut from the line'); w.ref('side', side);
    const lines = [founding, { line: 'side', trunk: 'side' }];
    assert.equal((await lineOf(w.port, side, { trunk: 'develop', lines }))?.line, 'side');
    assert.equal((await lineOf(w.port, w.line2, { trunk: 'develop', lines }))?.line, 'founding');
  } finally { w.free(); }
});

test('the pushed walk readies each head for its own trunk', async () => {
  const w = world();
  try {
    const readied = [];
    const git = async (args) => w.git(...args.slice(args[0] === '-C' ? 2 : 0));
    const walk = (records = []) => pushedReadies(seat, { git, mirror: w.dir, held: async () => false, records: async () => records, ready: async (r) => { readied.push(r); }, lift: async () => {}, trunk: async () => 'develop', lines: async () => [founding], era: async () => 'alpha' });
    await walk();
    assert.deepEqual(readied.map((r) => [r.branch, r.line]).sort(), [['bench/p/founding.work.lands', 'founding'], ['bench/p/hot.fix.lands', '']]);
    // the line takes its bench: the head reads landed there, so nothing readies it again
    w.at(w.line2); w.git('merge', '-q', '--no-ff', '-m', 'land', w.deep); w.ref('found', w.git('rev-parse', 'HEAD'));
    readied.length = 0;
    await walk();
    assert.deepEqual(readied.map((r) => r.branch), ['bench/p/hot.fix.lands']);
    assert.equal((await landingAt(seat, w.hot, { git, dir: w.dir, trunk: async () => 'develop', lines: async () => [founding] })).trunk, 'develop');
  } finally { w.free(); }
});

test('the reap asks the trunk a bench lands on, never another', async () => {
  const w = world();
  try {
    const git = (args) => w.git(...args);
    assert.equal(await landingTarget(git, w.dir, w.deep, ask), 'origin/found');
    assert.equal(await landingTarget(git, w.dir, w.hot, ask), 'origin/develop');
    assert.equal(await landingTarget(git, w.dir, undefined, ask), 'origin/develop');
  } finally { w.free(); }
});

test('the wiki adds a line and rests a shipped one by a blank trunk', async () => {
  const shipped = FORGE_LINES.find((l) => l.line === 'founding');
  const extra = `${forgeRepoTitle(seat)}/line/spring`;
  const wiki = new Map([[extra, { trunk: 'spring.stands' }]]);
  const read = async (t) => wiki.get(t) ?? null, titles = async () => [...wiki.keys()];
  assert.deepEqual(await readForgeLines(seat, { read, titles }), [{ line: 'founding', trunk: shipped.trunk }, { line: 'spring', trunk: 'spring.stands' }]);
  wiki.set(forgeRepoTitle(shipped), { trunk: '' });
  const lines = await readForgeLines(seat, { read, titles });
  assert.deepEqual(lines, [{ line: 'spring', trunk: 'spring.stands' }]);
  assert.throws(() => lineNamed(lines, 'founding'), /forge-line-unnamed: no line founding .*\(spring\)/);
});

test('each keeper of trunks hears a seat and every line beneath it, each on its own fact', async () => {
  const seats = (await landingsOf(async () => [{ at: seat, mirror: '/m' }], async () => [founding])()).map((m) => trunkFactTitle(m.at));
  assert.deepEqual(seats, [trunkFactTitle(seat), `${trunkFactTitle(seat)}/line/founding`]);
});
