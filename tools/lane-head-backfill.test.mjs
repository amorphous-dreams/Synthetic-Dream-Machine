import test from 'node:test';
import assert from 'node:assert/strict';
import { candidates, mergeCandidates } from './lane-head-backfill.mjs';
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
