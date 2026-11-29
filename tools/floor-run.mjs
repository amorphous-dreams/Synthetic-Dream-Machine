#!/usr/bin/env node
/**
 * floor-run — a thin shim at the old path: it runs tools/bench-run.mjs with the same words and passes its exit through.
 * It stays while tools/floor-guard.mjs and tools/floor-lock.mjs (the hook that paces what a spirit runs, which keeps its
 * names until the operator moves it) match and name this path; the tool itself lives at tools/bench-run.mjs.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const run = spawnSync(process.execPath, [fileURLToPath(new URL('./bench-run.mjs', import.meta.url)), ...process.argv.slice(2)], { stdio: 'inherit' });
if (run.error) { console.error(`floor-run: tools/bench-run.mjs failed to start (${run.error.message})`); process.exit(2); }
process.exit(run.status ?? 1);
