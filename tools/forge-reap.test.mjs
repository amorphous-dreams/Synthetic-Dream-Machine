import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { decide, parseWorktrees, reap } from './forge-reap.mjs';

test('the recorded decision table keeps dirty or open benches and reaps closed or landed ones', () => {
  assert.deepEqual(decide({ dirty: true, edges: [{ handback: 'record' }], merged: true }), ['kept', 'uncommitted work']);
  assert.deepEqual(decide({ dirty: false, edges: [{ handback: '' }], merged: true }), ['kept', 'summons edge open']);
  assert.deepEqual(decide({ dirty: false, edges: [{ handback: 'record' }], merged: false }), ['reap', 'summons handed back']);
  assert.deepEqual(decide({ dirty: false, edges: [], merged: true }), ['reap', 'head contained in origin/develop']);
  assert.deepEqual(decide({ dirty: false, edges: [], merged: false }), ['kept', 'no closed summons or landed head']);
  assert.equal(decide({ dirty: false, edges: [], merged: true, readable: false })[0], 'kept');
});
test('registered benches alone reach removal and a failed house read keeps every bench', () => {
  const list = 'worktree /repo\0HEAD a\0\0worktree /scratch/a\0HEAD b\0branch refs/heads/a\0\0worktree /scratch/b\0HEAD c\0\0';
  assert.equal(parseWorktrees(list).length, 3);
  const calls = [], lines = [];
  const git = (args, cwd) => { calls.push([args, cwd]); if (args[0] === 'worktree' && args[1] === 'list') return list; if (args[0] === 'status') return ''; return ''; };
  reap({ cwd: '/repo', roots: ['/scratch'], git, edges: () => [{ dir: '/scratch/a', handback: '' }, { dir: '/scratch/b', handback: 'record' }], out: x => lines.push(x) });
  assert.match(lines[0], /kept · summons edge open/);
  assert.match(lines[1], /reaped · summons handed back/);
  assert.deepEqual(calls.filter(([args]) => args[1] === 'remove').map(([args]) => args[2]), ['/scratch/b']);
  calls.length = 0; lines.length = 0;
  reap({ cwd: '/repo', roots: ['/scratch'], git, edges: () => { throw Error('offline'); }, out: x => lines.push(x) });
  assert.equal(calls.filter(([args]) => args[1] === 'remove').length, 0);
  assert.equal(lines.length, 2);
  assert.ok(lines.every(line => line.includes('kept · offline')));
});
