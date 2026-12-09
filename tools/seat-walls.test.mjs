import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { superviseChild, checkTimeoutMs, openRootFarm, INSTALL_RUN_WALL } from './seat-walls.mjs';
import { DOOR_RUN_MAX_MS, DOOR_SILENCE_MS } from './relay-claim.mjs';

const child = (script) => spawn(process.execPath, ['-e', script], { detached: true, stdio: ['ignore', 'pipe', 'pipe'] });

test('superviseChild collects the output and the exit, and beats once per chunk the child speaks', async () => {
  let beats = 0;
  const ran = await superviseChild(child('process.stdout.write("a"); setTimeout(() => { process.stderr.write("b"); }, 20)'), { silenceMs: 2000, runMaxMs: 5000, onBeat: () => { beats++; } });
  assert.equal(ran.code, 0);
  assert.equal(ran.output, 'ab');
  assert.equal(ran.silent, false); assert.equal(ran.overran, false);
  assert.ok(beats >= 2, `a beat per chunk (${beats})`);
});




test('root farm refuses when a checked directory loses its handle', () => {
  const result = openRootFarm(0, () => null, () => ({ isDirectory: () => true }));
  assert.match(result.refusal ?? '', /root node_modules/);
});

test('root farm refuses a link appearing after an absent name', () => {
  const absent = () => { const error = new Error('absent'); error.code = 'ENOENT'; throw error; };
  for (const code of ['ELOOP', 'ENOTDIR']) {
    const result = openRootFarm(0, () => { const error = new Error(code); error.code = code; throw error; }, absent);
    assert.match(result.refusal ?? '', /root node_modules/);
  }
});

test('install wall masks host run sockets', () => {
  assert.deepEqual(INSTALL_RUN_WALL, ['--tmpfs', '/run']);
});



