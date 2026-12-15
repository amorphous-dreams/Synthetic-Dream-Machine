import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './shrine-split.mjs';
const root = 'lar:///ha.ka.ba/shrine/spirit/pet';
const side = 'lar:///ha.ka.ba/memory/stream/pet-abc';
function fake(fail) {
  const calls = [];
  const call = (args, input) => {
    calls.push({args, input});
    if (fail?.(args)) throw Error('refused');
    if (args[0] !== 'get') return {};
    const f = args.find(x => x.startsWith('filter='));
    if (f) return {titles: f.includes('/shrine/spirit/') ? [root, root + '/existing'] : f.includes('/stream/') ? [side] : [], next: null};
    if (args.includes('slot=#/work-drives')) return {meme:{slotText:'<<~ ahu slot=`#/work-drives`>>\n\n[work] alice · hello\nplain\n<<~/ahu>>\n', canonicalHash:'partial:base'}};
    return {tiddler:{hash:'sha256-side', fields:{title:side, stream:'alice', note:'hello', text:'a sidecar line'}}};
  };
  return {call,calls};
}
test('dry defaults to listing without writes, groups signed and unsigned lines and sidecars', () => {
  const f = fake(), out = [];
  assert.deepEqual(run({call:f.call, log:x=>out.push(x)}), {shrines:1, streams:2, lines:2, sidecars:1});
  assert.match(out.join('\n'), /alice: 1 lines, 1 sidecars/);
  assert.ok(f.calls.every(c => c.args[0] === 'get'));
});
test('apply creates copies before base-guarded empty and delete', () => {
  const f = fake(); run({apply:true, call:f.call, log:()=>{}});
  const writes = f.calls.filter(c=>c.args[0] !== 'get');
  assert.equal(writes.length,4);
  assert.ok(writes[0].args.includes('create=true'));
  assert.ok(writes[0].args.some(a => a.startsWith('append=') && a.includes('a sidecar line')), 'a sidecar folds in as its own plain words');
  assert.ok(writes[2].args.includes('base=partial:base'));
  assert.ok(writes[3].args.includes('base=sha256-side'));
});
test('a failed create never empties or deletes originals', () => {
  const f = fake(a => a[0] === 'put');
  assert.throws(()=>run({apply:true,call:f.call,log:()=>{}}), /refused/);
  assert.ok(!f.calls.some(c=>c.args[0] === 'delete' || c.args.includes('text=')));
});
