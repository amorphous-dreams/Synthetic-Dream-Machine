import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { coreWard, wardCores } from './core-ward.mjs';

test('the ward asks for a one-byte core limit on the named process', () => {
  const calls = [];
  const said = wardCores({ pid: 42, platform: 'linux', run: (bin, argv) => { calls.push([bin, ...argv]); return { status: 0 }; } });
  assert.equal(said, 'warded');
  assert.deepEqual(calls, [['prlimit', '--pid', '42', '--core=1:1']]);
});

test('a host with no prlimit, or no Linux, runs on unwarded', () => {
  assert.equal(wardCores({ platform: 'linux', run: () => ({ error: new Error('ENOENT') }) }), 'absent');
  assert.equal(wardCores({ platform: 'linux', run: () => ({ status: 1 }) }), 'absent');
  assert.equal(wardCores({ platform: 'darwin', run: () => { throw new Error('never asked'); } }), 'absent');
});

test('a process the importing seat starts inherits the limit', { skip: coreWard !== 'warded' }, () => {
  const child = spawnSync('sh', ['-c', 'grep "Max core file size" /proc/self/limits'], { encoding: 'utf8' });
  assert.match(child.stdout, /Max core file size\s+1\s+1\s/);
});
