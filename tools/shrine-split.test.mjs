import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './shrine-split.mjs';
const root = 'lar:///ha.ka.ba/shrine/spirit/pet';
const side = 'lar:///ha.ka.ba/memory/stream/pet-abc';
function fake(fail) {
  const calls = [];
  const call = args => {
    calls.push(args);
    if (fail?.(args)) throw Error('refused');
    if (args[0] !== 'get') return {};
    const f = args.find(x => x.startsWith('filter='));
    if (f) return {titles: f.includes('/shrine/spirit/') ? [root, root + '/existing'] : f.includes('/stream/') ? [side] : [], next: null};
    if (args.includes('slot=#/work-drives')) return {meme:{slotText:`<<~ ahu slot=\`#/work-drives\`>>\n\n${Array.from({length:12},(_,i)=>`line ${i}`).join('\n')}\n<<~/ahu>>\n`, canonicalHash:'partial:base'}};
    return {tiddler:{hash:'sha256-side'}};
  };
  return {call,calls};
}
test('dry lists bytes, last ten lines and sidecar count without writes', () => {
  const f = fake(), out = [];
  assert.deepEqual(run({call:f.call, log:x=>out.push(x)}), {shrines:1, sidecars:1});
  assert.match(out[0], /85 bytes, 1 sidecars/);
  assert.deepEqual(out.slice(1,11), Array.from({length:10},(_,i)=>`  line ${i+2}`));
  assert.ok(f.calls.every(c => c[0] === 'get'));
});
test('clear guards slot and deletes sidecars without creating trails', () => {
  const f = fake(); run({clear:true, call:f.call, log:()=>{}});
  const writes = f.calls.filter(c=>c[0] !== 'get');
  assert.equal(writes.length,2);
  assert.ok(writes[0].includes('base=partial:base') && writes[0].includes('text='));
  assert.ok(writes[1].includes('base=sha256-side'));
});
test('a refused slot clear never deletes sidecars', () => {
  const f = fake(a => a[0] === 'put');
  assert.throws(()=>run({clear:true,call:f.call,log:()=>{}}), /refused/);
  assert.ok(!f.calls.some(c=>c[0] === 'delete'));
});
