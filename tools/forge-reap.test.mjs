import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { decide, parseWorktrees, reap, reapThenRest, landingTargets } from './forge-reap.mjs';

test('the recorded decision table keeps dirty or open benches and reaps closed or landed ones', () => {
  assert.deepEqual(decide({ dirty: true, edges: [{ handback: 'record' }], merged: true }), ['kept', 'uncommitted work']);
  assert.deepEqual(decide({ dirty: false, edges: [{ handback: '' }], merged: true }), ['kept', 'summons edge open']);
  assert.deepEqual(decide({ dirty: false, edges: [{ handback: 'record' }], merged: false }), ['kept', 'seat closed, branch unlanded']);
  assert.deepEqual(decide({ dirty: false, edges: [{ handback: 'record' }], merged: true }), ['reap', 'seat closed and branch landed']);
  assert.deepEqual(decide({ dirty: false, edges: [], merged: true }), ['kept', 'no seat record closes this bench']);
  assert.equal(decide({ dirty: false, edges: [], merged: true, readable: false })[0], 'kept');
});
test('registered benches alone reach removal and a failed house read keeps every bench', () => {
  const list = 'worktree /repo\0HEAD a\0\0worktree /scratch/a\0HEAD b\0branch refs/heads/a\0\0worktree /scratch/b\0HEAD c\0\0';
  assert.equal(parseWorktrees(list).length, 3);
  const calls = [], lines = [];
  const git = (args, cwd) => { calls.push([args, cwd]); if (args[0] === 'worktree' && args[1] === 'list') return list; return ''; };
  reap({ cwd: '/repo', roots: ['/scratch'], git, edges: () => [{ dir: '/scratch/a', handback: '' }, { dir: '/scratch/b', handback: 'record' }], out: x => lines.push(x) });
  assert.match(lines[0], /kept · summons edge open/);
  assert.match(lines[1], /reaped · seat closed and branch landed/);
  assert.deepEqual(calls.filter(([args]) => args[1] === 'remove').map(([args]) => args[2]), ['/scratch/b']);
  calls.length = 0; lines.length = 0;
  reap({ cwd: '/repo', roots: ['/scratch'], git, edges: () => { throw Error('offline'); }, out: x => lines.push(x) });
  assert.equal(calls.filter(([args]) => args[1] === 'remove').length, 0);
  assert.equal(lines.length, 2);
  assert.ok(lines.every(line => line.includes('kept · offline')));
});

test('a sub-branch lands into its Spirit branch or trunk; a branch unlanded stays', () => {
  assert.deepEqual(landingTargets('refs/heads/spirit/p.2'), ['spirit/p', 'origin/develop']);
  assert.deepEqual(landingTargets('spirit/p'), ['origin/develop']);
  assert.deepEqual(landingTargets(undefined), ['origin/develop']);
  const list = 'worktree /scratch/s\0HEAD h\0branch refs/heads/spirit/p.2\0\0';
  const asked = [], lines = [];
  const git = (args) => { if (args[0] === 'worktree' && args[1] === 'list') return list; if (args[0] === 'merge-base') { asked.push(args[3]); if (args[3] === 'origin/develop') throw Error('no'); } return ''; };
  reap({ cwd: '/repo', roots: ['/scratch'], git, edges: () => [{ dir: '/scratch/s', handback: 'record' }], out: x => lines.push(x) });
  assert.deepEqual(asked, ['spirit/p']);
  assert.match(lines[0], /reaped · seat closed and branch landed/);
});
test('after a reap the forge rests through stopIfIdle only when the doors stand', async () => {
  const none = await reapThenRest({ cwd: '/repo', roots: ['/scratch'], git: () => '', edges: () => [], out: () => {} });
  assert.deepEqual(none.rested, { decision: 'no doors' });
  const log = [];
  const doors = { read: async () => ({ phase: 'stopped' }), openEdges: async () => 0, cas: async () => null, stop: async () => log.push('stop') };
  const rested = await reapThenRest({ forge: 'f', doors, cwd: '/repo', roots: ['/scratch'], git: () => '', edges: () => [], out: () => {} });
  assert.deepEqual(rested.rested, { decision: 'stopped' });
  assert.deepEqual(log, []);
});
