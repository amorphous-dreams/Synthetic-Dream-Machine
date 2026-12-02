#!/usr/bin/env node
// Package scripts share the floor; the original shell and working directory keep their arguments.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const [command, ...args] = process.argv.slice(2);
if (!command) { console.error('floor-script: missing command'); process.exit(2); }
const shell = ['sh', '-c', `${command} "$@"`, 'floor-script', ...args];
// An image build and a CI runner stand on no floor (the Dockerfile sets LARES_IMAGE_BUILD=1; GitHub sets CI=true): the
// script runs bare there, and loads its floor only on a host that keeps one.
if (process.env.LARES_IMAGE_BUILD === '1' || process.env.CI === 'true') {
  const bare = spawnSync(shell[0], shell.slice(1), { stdio: 'inherit' });
  if (bare.error) console.error(`floor-script: ${bare.error.message}`);
  process.exit(bare.status ?? 1);
}
const { floorDir, heldRun } = await import('./bench-lock.mjs');
let held;
try { held = heldRun({ dir: floorDir() }); } catch (error) { console.error(`floor-script: ${error.message}`); process.exit(64); }
const runner = fileURLToPath(new URL('./bench-run.mjs', import.meta.url));
const r = held ? spawnSync(shell[0], shell.slice(1), { stdio: 'inherit' }) : spawnSync(process.execPath, [runner, '--', ...shell], { stdio: 'inherit' });
if (r.error) console.error(`floor-script: ${r.error.message}`);
process.exit(r.status ?? 1);
