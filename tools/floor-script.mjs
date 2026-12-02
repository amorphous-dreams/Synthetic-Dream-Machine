#!/usr/bin/env node
// Package scripts share the floor; the original shell and working directory keep their arguments.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { floorDir, heldRun } from './bench-lock.mjs';
const [command, ...args] = process.argv.slice(2);
if (!command) { console.error('floor-script: missing command'); process.exit(2); }
let held;
try { held = heldRun({ dir: floorDir() }); } catch (error) { console.error(`floor-script: ${error.message}`); process.exit(64); }
const runner = fileURLToPath(new URL('./bench-run.mjs', import.meta.url));
const shell = ['sh', '-c', `${command} "$@"`, 'floor-script', ...args];
const r = held ? spawnSync(shell[0], shell.slice(1), { stdio: 'inherit' }) : spawnSync(process.execPath, [runner, '--', ...shell], { stdio: 'inherit' });
if (r.error) console.error(`floor-script: ${r.error.message}`);
process.exit(r.status ?? 1);
