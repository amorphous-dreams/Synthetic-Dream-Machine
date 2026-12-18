// forge-config — a host hand reads each repo's trunk and Talos's era off the forge wiki, through a read port; the real port
// rides the house's door, so these fakes name every port and no runner reads a house.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NODE_FORGE, TALOS_ERA_TITLE, TrunkUnnamed, forgeRepoTitle, readForgeEra, readForgeTrunk, seatOf } from './forge-config.mjs';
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
  // the bootstrap: a hand on new code reads a live wiki whose plugin carries no such entry; the tree's own shadow answers.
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
