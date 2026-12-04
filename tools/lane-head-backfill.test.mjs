import test from 'node:test';
import assert from 'node:assert/strict';
import { backfill, candidates, mergeCandidates } from './lane-head-backfill.mjs';
test('backfill lists only valid heads proved in develop', () => {
  const a = 'a'.repeat(40), b = 'b'.repeat(40);
  const out = candidates([{lane:'ferry',sha:a},{lane:'ahead',sha:b},{lane:'bad/name',sha:a}], sha => sha === a);
  assert.deepEqual(out.map(f => f.about), [`spirit/ferry@${a}`]);
});
test('only unambiguous merges into develop supply deleted branch facts', () => {
  const sha = 'a'.repeat(40);
  const log = `${sha} Merge branch 'spirit/gone' into develop\n${sha} Merge origin/develop into spirit/wrong\n`;
  assert.deepEqual(mergeCandidates(log).map(f => f.about), [`develop@${sha}`]);
});
test('existence reads through the put\'s own answer: `exists` skips the head, a landed put lists it, any other answer stops the run', () => {
  const a = 'a'.repeat(40);
  const facts = [{ title: 'lar:///ha.ka.ba/kahua/memory/lane-head/held', about: `spirit/held@${a}` }, { title: 'lar:///ha.ka.ba/kahua/memory/lane-head/fresh', about: `spirit/fresh@${a}` }];
  const asked = [];
  const landed = backfill(facts, fact => { asked.push(fact.title); return { decision: fact.title.endsWith('/held') ? 'exists' : 'put' }; });
  assert.deepEqual(asked, facts.map(f => f.title));
  assert.deepEqual(landed.map(f => f.title), ['lar:///ha.ka.ba/kahua/memory/lane-head/fresh']);
  assert.throws(() => backfill(facts, () => ({ decision: 'conflict' })), /conflict/);
});
