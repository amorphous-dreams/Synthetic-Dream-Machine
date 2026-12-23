// forge-config — a host hand reads each repo's trunk and Talos's era off the forge wiki, through a read port; the real port
// rides the house's door, so these fakes name every port and no runner reads a house.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { waitsThroughRestand, NODE_FORGE, TALOS_ERA_TITLE, TrunkUnnamed, forgeRecord, forgeRepoTitle, readForgeEra, readForgeTrunk, seatOf } from './forge-config.mjs';
import { HOUSE_REPO } from '../packages/lararium-mesh/src/config-defaults.ts';

const wiki = (records) => async (title) => records[title] ?? null;

test('RED each (forge, repo) reads its own entry: two repos on one forge name two trunks, and no entry refuses by title', async () => {
  const sdm = { forge: NODE_FORGE, repo: HOUSE_REPO };
  const tw5 = { forge: NODE_FORGE, repo: 'amorphous-dreams-TiddlyWiki5' };
  const read = wiki({ [forgeRepoTitle(sdm)]: { trunk: 'develop' }, [forgeRepoTitle(tw5)]: { trunk: 'lares' } });
  assert.equal(await readForgeTrunk(sdm, read), 'develop');
  assert.equal(await readForgeTrunk(tw5, read), 'lares');
  await assert.rejects(readForgeTrunk({ forge: NODE_FORGE, repo: 'someone-else' }, read), TrunkUnnamed);
  await assert.rejects(readForgeTrunk({ forge: 'python', repo: HOUSE_REPO }, read), /forge\/python\/repo\/amorphous-dreams-Synthetic-Dream-Machine/);
});

test('a checkout, mirror or bench seats its origin repo on the node forge', async () => {
  const git = async (args) => { assert.deepEqual(args, ['-C', '/b', 'remote', 'get-url', 'origin']); return 'git@github.com:amorphous-dreams/Synthetic-Dream-Machine.git\n'; };
  assert.deepEqual(await seatOf('/b', git), { forge: NODE_FORGE, repo: HOUSE_REPO });
});

test('RED a forge wiki holding no record answers the shipped layer this tree carries, as its shadow will once a raise lays it', async () => {
  // a hand on this tree reads a live wiki whose plugin lacks the entry; the tree's own shadow answers.
  assert.equal(await readForgeTrunk({ forge: NODE_FORGE, repo: HOUSE_REPO }, wiki({})), 'develop');
  // an override the operator wrote in the wiki answers above the shipped layer
  assert.equal(await readForgeTrunk({ forge: NODE_FORGE, repo: HOUSE_REPO }, wiki({ [forgeRepoTitle({ forge: NODE_FORGE, repo: HOUSE_REPO })]: { trunk: 'next' } })), 'next');
  // a repo no layer names still refuses
  await assert.rejects(readForgeTrunk({ forge: NODE_FORGE, repo: 'someone-else' }, wiki({})), TrunkUnnamed);
});

test('the era reads the forge wiki record: alpha where none stands, beta where it names beta', async () => {
  assert.equal(await readForgeEra(wiki({})), 'alpha');
  assert.equal(await readForgeEra(wiki({ [TALOS_ERA_TITLE]: { text: 'beta\n' } })), 'beta');
});

test('RED a stood-down house answers no record and no shadow: its await refuses by name, never reading as a wiki that holds none', async () => {
  // A door that answers the house-down envelope speaks for no wiki, so the shipped shadow never stands in for the operator's entry.
  const down = JSON.stringify({ ok: true, data: { 'house-down': true, await: { why: 'the house stands down', read: 'read x', command: 'lares get title=x' } } });
  const cmd = () => [process.execPath, ['-e', `process.stdout.write(${JSON.stringify(down)})`]];
  await assert.rejects(forgeRecord('x', cmd), /stands down/);
  const found = JSON.stringify({ ok: true, data: { tiddler: { fields: { trunk: 'develop' } } } });
  assert.deepEqual(await forgeRecord('x', () => [process.execPath, ['-e', `process.stdout.write(${JSON.stringify(found)})`]]), { trunk: 'develop' });
});

test('RED twenty-seven askers of one entry run two reads, one after the other, and each late asker hears the wiki as it stood at its ask', async () => {
  // Live 2026-12-23: twenty-seven crests asked for one entry at once, filled the forge's memory, and held a raise with the house down.
  const dir = mkdtempSync(join(tmpdir(), 'one-ask-')), wikiFile = join(dir, 'wiki'), log = join(dir, 'log');
  writeFileSync(wikiFile, 'old'); writeFileSync(log, '');
  const door = `const fs = require('fs'); const [wiki, log] = process.argv.slice(1); const trunk = fs.readFileSync(wiki, 'utf8'); fs.appendFileSync(log, '+');
    setTimeout(() => { fs.appendFileSync(log, '-'); process.stdout.write(JSON.stringify({ ok: true, data: { tiddler: { fields: { trunk } } } })); }, 200);`;
  const cmd = () => [process.execPath, ['-e', door, wikiFile, log]];
  try {
    const first = forgeRecord('x', cmd);
    while (readFileSync(log, 'utf8') === '') await new Promise((r) => setTimeout(r, 5));
    writeFileSync(wikiFile, 'new');
    const late = await Promise.all(Array.from({ length: 26 }, () => forgeRecord('x', cmd)));
    assert.equal((await first).trunk, 'old');
    assert.deepEqual(new Set(late.map((r) => r.trunk)), new Set(['new']));
    assert.equal(readFileSync(log, 'utf8'), '+-+-');
    // The question rests once answered: the next asker reads afresh, and a broken read breaks for its own askers alone.
    assert.equal((await forgeRecord('x', cmd)).trunk, 'new');
    rmSync(wikiFile);
    const broken = forgeRecord('x', cmd), after = forgeRecord('x', cmd).catch(() => 'broke');
    await assert.rejects(broken, /did not answer/);
    assert.equal(await after, 'broke');
    writeFileSync(wikiFile, 'back');
    assert.equal((await forgeRecord('x', cmd)).trunk, 'back');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// THE READERS WAIT THROUGH A RESTAND (lar:///vulcan.the-readers.wait-through-a-restand): the door answers before the house loads
// its wikis, so a read can meet "the house stands down" under an answering door. Every forge reader waits that window out on ONE
// paced wait (2s doubling to a 60s cap) and resumes once the wiki reads; any other refusal passes straight through.
const STOOD_DOWN = 'the forge wiki did not answer $:/config/lares/talos/era: the house stands down (no projection holds it)';

test('a stood-down read waits for the house, then answers', async () => {
  const paces = [], seen = []; let downFor = 100;
  const answer = await waitsThroughRestand(async () => { if (downFor-- > 0) throw new Error(STOOD_DOWN); return 'beta'; },
    { where: 'era', who: 'the crest pass', sleep: async (ms) => paces.push(ms), say: line => seen.push(line) });
  assert.equal(answer, 'beta'); assert.equal(paces.length, 100); assert.equal(seen.length, 2);
});

test('RED a read the house answers at once spends no wait and says nothing; any other refusal throws through unwaited', async () => {
  const { waitsThroughRestand } = await import('./forge-config.mjs');
  const paces = [], seen = [];
  const hands = { where: 'x', who: 'a reader', sleep: async (ms) => { paces.push(ms); }, say: (line) => seen.push(line) };
  assert.equal(await waitsThroughRestand(async () => null, hands), null);
  await assert.rejects(waitsThroughRestand(async () => { throw new Error('the forge wiki refused x: torn'); }, hands), /torn/);
  assert.deepEqual([paces, seen], [[], []]);
});

test('RED a reader that already met the stood-down house starts on a pace; the title reader waits per title', async () => {
  const { waitsThroughRestand, readsThroughRestand } = await import('./forge-config.mjs');
  const paces = [], seen = [];
  const sleep = async (ms) => { paces.push(ms); };
  assert.equal(await waitsThroughRestand(async () => 'walked', { where: 'r', who: 'the pushed walk', met: true, sleep, say: (line) => seen.push(line) }), 'walked');
  assert.deepEqual(paces, [1000]);
  assert.equal(seen[1], 'r: the forge wiki reads after 1 waits; the pushed walk resumes');
  let down = 1;
  const read = readsThroughRestand(async (title) => { if (down-- > 0) throw new Error(STOOD_DOWN); return { title }; }, { who: 'Talos', sleep, say: (line) => seen.push(line) });
  assert.deepEqual(await read('$:/t'), { title: '$:/t' });
  assert.match(seen[2], /^\$:\/t: the forge wiki stands down/);
});

test("a read the door dropped mid-raise asks again and answers; a long dark door waits for its answer (talos-hand-broken, 2026-12-20)", async () => {
  // A child that dies with no answer on stdout: the reader names the door's words and marks the read unanswered.
  const dead = (title) => forgeRecord(title, () => [process.execPath, ["-e", "console.error('noise'); console.error('the local socket closed'); process.exit(1)"]]);
  await assert.rejects(dead("$:/t"), (error) => error.unanswered === true && /did not answer \$:\/t: the local socket closed$/.test(error.message));
  const hands = { where: "$:/t", who: "a reader", sleep: async () => {}, say: () => {} };
  let reads = 0;
  assert.equal(await waitsThroughRestand(async () => (++reads < 3 ? dead("$:/t") : "answered"), hands), "answered");
  assert.equal(reads, 3);
  reads = 0;
  assert.equal(await waitsThroughRestand(async () => { reads++; if (reads <= 10) throw Object.assign(new Error("dark"), { unanswered: true }); return "back"; }, hands), "back");
  assert.equal(reads, 11);
  reads = 0;
  await assert.rejects(waitsThroughRestand(async () => { reads++; throw new Error("the forge wiki refused $:/t: cap-denied"); }, hands), /cap-denied/);
  assert.equal(reads, 1, "CONTROL: a real refusal throws at once");
});
