import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './shrine-split.mjs';
const root = 'lar:///ha.ka.ba/shrine/spirit/pet';
const side = 'lar:///ha.ka.ba/memory/stream/pet-abc';
const stream = `${root}/reader.cold.reads`;
function fake(fail) {
  const calls = [];
  const call = args => {
    calls.push(args);
    if (fail?.(args)) throw Error('refused');
    if (args[0] !== 'get') return {};
    const f = args.find(x => x.startsWith('filter='));
    if (f) return {titles: f === `filter=[prefix[${root}/]]` ? [stream] : f.includes('/shrine/spirit/') ? [root, stream] : f.includes('/stream/') ? [side] : [], next: null};
    if (args.includes(`title=${stream}`)) return {tiddler:{title:stream, text:Array.from({length:12},(_,i)=>`line ${i}`).join('\n'), hash:'sha256-stream'}};
    return {tiddler:{hash:'sha256-side'}};
  };
  return {call,calls};
}
test('dry lists streams, bytes, last ten lines and sidecar count without writes', () => {
  const f = fake(), out = [];
  assert.deepEqual(run({call:f.call, log:x=>out.push(x)}), {shrines:1, sidecars:1});
  assert.match(out[0], /1 streams, 85 bytes, 1 sidecars/);
  assert.deepEqual(out.slice(1,11), Array.from({length:10},(_,i)=>`  line ${i+2}`));
  assert.ok(f.calls.every(c => c[0] === 'get'));
  assert.ok(!f.calls.some(c => c.some(a => a.includes('#/'))), 'no slot read: the streams view holds no text');
});
test('clear deletes the sidecars alone, guarded by their hash, and never writes a stream or a slot', () => {
  const f = fake(); run({clear:true, call:f.call, log:()=>{}});
  const writes = f.calls.filter(c=>c[0] !== 'get');
  assert.equal(writes.length,1);
  assert.deepEqual(writes[0].slice(0,3), ['delete', `title=${side}`, 'base=sha256-side']);
});
test('a refused sidecar delete stops the clear', () => {
  const f = fake(a => a[0] === 'delete');
  assert.throws(()=>run({clear:true,call:f.call,log:()=>{}}), /refused/);
});
