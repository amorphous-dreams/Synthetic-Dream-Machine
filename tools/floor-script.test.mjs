import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { floorEnv } from './floor-test-kit.mjs';

const script = fileURLToPath(new URL('./floor-script.mjs', import.meta.url));
test('package entry takes the floor, keeps cwd and arguments, and returns the command status', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'floor-script-'));
  const env = floorEnv(join(cwd, 'lock'));
  const result = spawnSync(process.execPath, [script, 'printf "%s\\n" "$PWD"; printf "%s\\n"', 'one argument'], { cwd, env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, `${cwd}\none argument\n`);
  assert.match(result.stderr, /floor: GREEN/);
  const failed = spawnSync(process.execPath, [script, 'exit 7'], { cwd, env, encoding: 'utf8' });
  assert.equal(failed.status, 7, failed.stderr);
});
