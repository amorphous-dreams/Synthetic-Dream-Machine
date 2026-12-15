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
