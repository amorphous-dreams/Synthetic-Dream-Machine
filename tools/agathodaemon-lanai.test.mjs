import { test } from 'node:test';
import assert from 'node:assert/strict';
import { porchAskOf } from './agathodaemon-lanai.mjs';

// THE SUMMONS IS THE STREAM (wake.burns.into-the-stream): kilo lays the msg fields on the owed stream, and the porch answers on it.
const STREAM = 'lar:///ha.ka.ba/shrine/spirit/serpent/abc';
const streamOf = name => `lar:///ha.ka.ba/shrine/spirit/serpent/${name}`;
const fileOf = name => `ha.ka.ba/shrine/spirit/serpent/${name}.tid`;
const wake = {title:STREAM, 'msg-to':STREAM, 'msg-from':'lar:///ha.ka.ba/lararium/kilo/placement', 'caused-by':`${STREAM}@0123`, listenable:'owed', subscribable:'om', breath:'ask', cap:'codex-cli', prompt:'wake', 'doors-only':'true'};
test('default and explicitly placed lanai streams carry their address as breath, the island the porch reads leading it', () => {
  for (const place of [undefined, 'herm-lanai']) {
    const result = porchAskOf({...wake, place});
    assert.equal(result.title, wake.title);
    assert.equal(result.ask.breath, 'lar://forge/ha.ka.ba/shrine/spirit/serpent/abc');
    assert.equal(result.ask.prompt, 'lares spirit om serpent stream=lar://forge/ha.ka.ba/shrine/spirit/serpent/abc', 'the line speaks from the stream, never the prompt it carries');
    assert.equal(result.ask.doorsOnly, true);
    assert.equal(result.ask.island, 'forge', 'the porch answers on the island its shore holds, never a herm realm gate');
  }
  assert.equal(porchAskOf(wake, 'herm').ask.breath, 'lar://herm/ha.ka.ba/shrine/spirit/serpent/abc');
});
test('other places, streams subscribing no body, and answered streams never enter the porch', () => {
  for (const fields of [{...wake,place:'forge-node'}, {...wake,subscribable:'land'}, {...wake,subscribable:undefined}, {...wake,breath:'om'}, {...wake,breath:'hum'}, {...wake,om:'already taken'}, {...wake,title:''}]) assert.equal(porchAskOf(fields), null);
});
test('an omitted doors-only field never silently downgrades the request', () => {
  const ask = porchAskOf({...wake, 'doors-only':undefined});
  assert.equal(ask.ask.doorsOnly, false);
});

// THE STANDING KEEPER: a shore of projected wake records, a fake launch, a captured put; no clock, no body.
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { porchKeeper, porchShores, islandOfShore, wakesMoved } from './agathodaemon-lanai.mjs';

async function shoreWith(t, records) {
  const shore = await mkdtemp(join(tmpdir(), 'porch-shore-'));
  t.after(() => rm(shore, {recursive:true, force:true}));
  await mkdir(join(shore, 'ha.ka.ba/shrine/spirit/serpent'), {recursive:true});
  for (const [name, fields] of Object.entries(records))
    await writeFile(join(shore, fileOf(name)), Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n') + '\n\n');
  return shore;
}
const quiet = () => {};
const settle = () => new Promise(r => setImmediate(r));

test('the standing keeper starts one body per lanai stream, once per asked moment, and leaves the forge its own', async t => {
  const shore = await shoreWith(t, {
    lanai: {...wake, title:streamOf('lanai'), asked:'1'},
    forge: {...wake, title:streamOf('forge'), place:'forge-node'},
  });
  const started = [], puts = [];
  const launch = async (ask, at) => { started.push([ask.breath, at.title]); return {ok:true, pid:7}; };
  const keeper = porchKeeper({shore, launch, put: async (title, fields) => { puts.push([title, fields]); }, say: quiet});
  await keeper.reconcile(); await settle();
  await keeper.reconcile(); await settle();
  assert.deepEqual(started, [['lar://forge/ha.ka.ba/shrine/spirit/serpent/lanai', streamOf('lanai')]]);
  assert.deepEqual(puts, [], 'the witness lands the breath; the keeper writes a refusal alone');
});

test('a refused launch lands refused on its stream, naming why', async t => {
  const shore = await shoreWith(t, {lanai: {...wake, title:streamOf('lanai')}});
  const puts = [];
  const launch = async () => ({ok:false, code:'porch-auth-absent', message:'Host harness auth file unavailable'});
  const keeper = porchKeeper({shore, launch, put: async (title, fields) => { puts.push([title, fields]); }, say: quiet});
  await keeper.reconcile(); await settle();
  assert.deepEqual(puts, [[streamOf('lanai'), {breath:'refused', refused:'porch-auth-absent', why:'Host harness auth file unavailable'}]]);
});

test('an answer that did not land stays owed and lands at the next shore event', async t => {
  const shore = await shoreWith(t, {lanai: {...wake, title:streamOf('lanai')}});
  let fail = true; const landed = [];
  const launch = async () => ({ok:false, code:'porch-witness-refused', message:'no room'});
  const put = async (title, fields) => { if (fail) throw new Error('door down'); landed.push([title, fields]); };
  const keeper = porchKeeper({shore, launch, put, say: quiet});
  await keeper.reconcile(); await settle();
  assert.equal(landed.length, 0);
  fail = false;
  await keeper.reconcile(); await settle();
  assert.deepEqual(landed, [[streamOf('lanai'), {breath:'refused', refused:'porch-witness-refused', why:'no room'}]]);
});

test('only the streams wake the porch, and a shore names the island (the space) it holds', () => {
  assert.equal(wakesMoved(fileOf('abc')), true);
  assert.equal(wakesMoved('ha.ka.ba/memory/wake/abc.tid'), false, 'the wake shore burned');
  assert.equal(islandOfShore('/lar/realms/forge/wikis/forge'), 'forge');
  assert.equal(islandOfShore('/home/x/.lares/realms/elyncia/wikis/elyncia-referee'), 'elyncia-referee', 'the space names the island, never its realm');
  assert.equal(islandOfShore('/tmp/porch-shore-x'), 'forge');
  assert.deepEqual(porchShores('/h'), [{ shore: '/h/realms/herm/wikis/herm', island: 'herm' }, { shore: '/h/realms/forge/wikis/forge', island: 'forge' }],
    'the herm, where the sprite places a summons, and the forge both wake the porch');
  assert.deepEqual(porchShores('/h', { shore: '/x/wikis/lone', island: 'named' }), [{ shore: '/x/wikis/lone', island: 'named' }]);
  assert.equal(wakesMoved('ha.ka.ba/memory/land/abc.tid'), false);
  assert.equal(wakesMoved('ha.ka.ba/memory/owed/abc.tid'), false);
});

// A HAND NEVER FALLS ON ONE REFUSED CALL: each refusal lands on its stream, and the keeper stands.
for (const [name, launch, want] of [
  ['the launch rejects', async () => { throw new Error('the door refused'); }, {breath:'refused', refused:'porch-act-refused', why:'the door refused'}],
]) test(`a hand that rejects (${name}) leaves the keeper standing, the refusal on the stream`, async t => {
  const shore = await shoreWith(t, {lanai: {...wake, title:streamOf('lanai'), asked:'1'}});
  const puts = [];
  const keeper = porchKeeper({shore, launch, put: async (title, fields) => { puts.push([title, fields]); }, say: quiet});
  await keeper.reconcile(); await settle(); await settle();
  assert.deepEqual(puts, [[streamOf('lanai'), want]]);
});
