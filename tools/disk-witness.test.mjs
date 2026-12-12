import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { configHouse } from './floor-test-kit.mjs';

const witness = join(dirname(fileURLToPath(import.meta.url)), 'disk-witness.sh');
// The limits below sit at extremes no real disk or worktree list reaches, so the verdict never rides the real disk's state.
const loose = { 'min-c-gb': '0', 'min-root-gb': '0', 'max-spirits': '100000', 'max-codex': '100000' };
const house = settings => configHouse(Object.fromEntries(Object.entries(settings).map(([k, v]) => [`$:/config/lares/disk/${k}`, v])));
const { CI: _ci, ...OFF_CI } = process.env;
const run = (settings, env = OFF_CI) => spawnSync('bash', [witness], { encoding: 'utf8', env: { ...env, LAR_ROOT: house(settings) } });

test('the witness reads RED under an impossible floor and names the reason', () => {
  const r = run({ ...loose, 'min-root-gb': '999999999' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /RED: \/ has .*G available, under the 999999999G floor/);
});

test('the witness reads green under loose limits, and prints the counts it weighs', () => {
  const r = run(loose);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /VHD size:/);
  assert.match(r.stdout, /active spirit lanes \d+\/100000 · Codex worktrees \d+\/100000 · prunable records \d+/);
  assert.match(r.stdout, /disk-guard: ok/);
});

test('on CI the / floor drops to zero by name', () => {
  const { 'min-root-gb': _floor, ...rest } = loose;
  const r = run(rest, { ...OFF_CI, CI: 'true' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /\/ floor: 0G on CI/);
});
