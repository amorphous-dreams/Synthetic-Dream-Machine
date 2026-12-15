import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matchPlaces, parsePlaceRecord } from './place-match.mjs';

const places = ['forge-bench', 'forge-lanai', 'herm-porch'].map(name =>
  parsePlaceRecord(readFileSync(new URL(`../packages/lararium-tw5/tiddlers-lararium/place-${name}.tid`, import.meta.url), 'utf8')));

test('three standing places publish distinct identifiers and evidence', () => {
  assert.equal(new Set(places.map(p => p.title)).size, 3);
  for (const p of places) for (const field of ['realm', 'host-boundary', 'custody-class', 'caps', 'evidence']) assert.ok(p[field], `${p.title}: ${field}`);
});
test('a forge build requiring shell and editing selects the bench', () => {
  const result = matchPlaces({cap:'codex-cli', shell:true, edit:true, toolchain:['git']}, places);
  assert.deepEqual(result.matches.map(p => p.title.split('/').at(-1)), ['forge-bench']);
  assert.equal(result.refused.length, 2);
  assert.ok(result.refused.every(r => r.unmet.some(n => n.need === 'shell' && n.cure)));
});
test('a doors-only web reader that needs the house door places on the herm porch; the forge lanai names its missing door', () => {
  const result = matchPlaces({grant:'reader', cap:'codex-cli', doorsOnly:true, web:true, laresDoor:true}, places);
  assert.deepEqual(result.matches.map(p => p.title.split('/').at(-1)), ['herm-porch']);
  const lanai = result.refused.find(r => r.place.title.endsWith('/forge-lanai'));
  assert.deepEqual(lanai.unmet.map(u => u.need), ['laresDoor'], 'the forge holds no surface for lares mcp aho');
});
test('unknown requirements and unsupported tools refuse with cures rather than downgrade', () => {
  const result = matchPlaces({cap:'missing-cli', toolchain:['unobtainium'], custody:'sealed', quantum:true}, places);
  assert.equal(result.matches.length, 0);
  for (const r of result.refused) {
    assert.deepEqual(r.unmet.map(n => n.need), ['cap', 'toolchain', 'custody', 'quantum']);
    assert.ok(r.unmet.every(n => n.cure));
  }
});
test('grant, act and false-valued explicit requirements are checked', () => {
  const result = matchPlaces({grant:'writer', act:'unknown-act', shell:false}, places);
  assert.equal(result.matches.length, 0);
  assert.ok(result.refused.every(r => r.unmet.some(n => n.need === 'act')));
  assert.ok(result.refused[0].unmet.some(n => n.need === 'shell'));
});
test('unknown custody never satisfies a custody requirement', () => {
  assert.equal(matchPlaces({custody:'unknown'}, places).matches.length, 0);
  assert.equal(matchPlaces({custody:'forge-realm-projection'}, places).matches.length, 1);
});
