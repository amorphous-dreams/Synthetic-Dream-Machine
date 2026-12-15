import { test } from 'node:test';
import assert from 'node:assert/strict';
import { porchAskOf } from './porch-keeper.mjs';

const wake = {title:'lar:///ha.ka.ba/memory/wake/abc', tags:'wake', breath:'ask', cap:'codex-cli', prompt:'wake', 'doors-only':'true'};
test('default and explicitly placed lanai wakes retain the wake title as breath', () => {
  for (const place of [undefined, 'herm-lanai']) {
    const result = porchAskOf({...wake, place});
    assert.equal(result.title, wake.title);
    assert.equal(result.ask.breath, wake.title);
    assert.equal(result.ask.doorsOnly, true);
    assert.equal(result.ask.realm, 'herm');
  }
});
test('other places, non-wakes, and answered wakes never enter the porch', () => {
  for (const fields of [{...wake,place:'forge-node'}, {...wake,tags:'land'}, {...wake,breath:'om'}, {...wake,breath:'hum'}, {...wake,om:'already taken'}, {...wake,title:''}]) assert.equal(porchAskOf(fields), null);
});
test('an omitted doors-only field never silently downgrades the request', () => {
  const ask = porchAskOf({...wake, 'doors-only':undefined});
  assert.equal(ask.ask.doorsOnly, false);
});

// THE STANDING KEEPER: a shore of projected wake records, a fake launch, a captured put; no clock, no body.
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { porchKeeper, wakesMoved } from './porch-keeper.mjs';

async function shoreWith(t, records) {
  const shore = await mkdtemp(join(tmpdir(), 'porch-shore-'));
  t.after(() => rm(shore, {recursive:true, force:true}));
  await mkdir(join(shore, 'ha.ka.ba/memory/wake'), {recursive:true});
  for (const [name, fields] of Object.entries(records))
    await writeFile(join(shore, 'ha.ka.ba/memory/wake', `${name}.tid`), Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n') + '\n\n');
  return shore;
}
const quiet = () => {};
const settle = () => new Promise(r => setImmediate(r));

test('the standing keeper starts one body per lanai wake, once per asked moment, and leaves the forge its own', async t => {
  const shore = await shoreWith(t, {
    lanai: {...wake, title:'lar:///ha.ka.ba/memory/wake/lanai', asked:'1'},
    forge: {...wake, title:'lar:///ha.ka.ba/memory/wake/forge', place:'forge-node'},
  });
  const started = [], puts = [];
  const launch = async (ask, {put}) => { started.push(ask); await put({breath:'om', pid:'7'}); return {ok:true, pid:7, finished:Promise.resolve()}; };
  const keeper = porchKeeper({shore, launch, put: async (title, fields) => { puts.push([title, fields]); }, say: quiet});
  await keeper.reconcile(); await settle();
  await keeper.reconcile(); await settle();
  assert.deepEqual(started.map(a => a.breath), ['lar:///ha.ka.ba/memory/wake/lanai']);
  assert.deepEqual(puts, [['lar:///ha.ka.ba/memory/wake/lanai', {breath:'om', pid:'7'}]]);
});

test('a refused launch lands refused on its wake, naming why', async t => {
  const shore = await shoreWith(t, {lanai: {...wake, title:'lar:///ha.ka.ba/memory/wake/lanai'}});
  const puts = [];
  const launch = async () => ({ok:false, code:'porch-auth-absent', message:'Host harness auth file unavailable'});
  const keeper = porchKeeper({shore, launch, put: async (title, fields) => { puts.push([title, fields]); }, say: quiet});
  await keeper.reconcile(); await settle();
  assert.deepEqual(puts, [['lar:///ha.ka.ba/memory/wake/lanai', {breath:'refused', refused:'porch-auth-absent', why:'Host harness auth file unavailable'}]]);
});

test('an answer that did not land stays owed and lands at the next shore event', async t => {
  const shore = await shoreWith(t, {lanai: {...wake, title:'lar:///ha.ka.ba/memory/wake/lanai'}});
  let fail = true; const landed = [];
  const launch = async (ask, {put}) => { await put({breath:'om'}).catch(() => {}); return {ok:true, finished:Promise.resolve()}; };
  const put = async (title, fields) => { if (fail) throw new Error('door down'); landed.push([title, fields]); };
  const keeper = porchKeeper({shore, launch, put, say: quiet});
  await keeper.reconcile(); await settle();
  assert.equal(landed.length, 0);
  fail = false;
  await keeper.reconcile(); await settle();
  assert.deepEqual(landed, [['lar:///ha.ka.ba/memory/wake/lanai', {breath:'om'}]]);
});

test('only the wake shore wakes the porch', () => {
  assert.equal(wakesMoved('ha.ka.ba/memory/wake/abc.tid'), true);
  assert.equal(wakesMoved('ha.ka.ba/memory/land/abc.tid'), false);
  assert.equal(wakesMoved('ha.ka.ba/memory/owed/abc.tid'), false);
});
