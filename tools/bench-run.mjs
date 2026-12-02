#!/usr/bin/env node
/**
 * bench-run — A FORWARDING SHIM (lar:///ha.ka.ba/kahua/memory/work/floor-in-the-wiki): its words hand off to
 * `lares floor run holder=… [ref=…] [budget=…] -- <command…>`, where the herm's one judge admits by headroom and the host
 * gate meters, stops below the disk floor and stands the `ref=` bench. The fold it once held (admission, the meter, the stop,
 * the bench) moved to `@lararium/tw5/floor-core` and `packages/lares-cli/src/floor-gate.ts`; the battery's door, its lock
 * files and `--admit` burned with it. Callers turn to `lares floor run` directly; this shim burns once none call it.
 *
 *   node tools/bench-run.mjs [--holder <name>] [--budget-gb <n>] [--ref <ref>] -- <command…>
 *
 * Exit: the command's own code · 65 STOPPED below the disk floor · 64 where no lares answers · 2 usage.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { userInfo } from 'node:os';
import { fileURLToPath } from 'node:url';
import { floorRunArgv, laresBin } from './floor-held.mjs';

export const DEFAULT_BUDGET_GB = 4;
/** What one ephemeral bench writes, rounded up from the 1.71G a built bench measured (node_modules 1.25G of it). */
export const BENCH_GB = 2;
export const STOPPED_EXIT = 65;

export function parseArgs(argv) {
  const at = argv.indexOf('--');
  if (at < 0 || at === argv.length - 1) throw new Error('name the command after --');
  const opts = { holder: userInfo().username, budgetGb: 0, ref: '', command: argv.slice(at + 1) };
  const head = argv.slice(0, at);
  for (let i = 0; i < head.length; i += 2) {
    const [k, v] = [head[i], head[i + 1]];
    if (v === undefined) throw new Error(`${k} wants a value`);
    if (k === '--holder') opts.holder = v;
    else if (k === '--ref') opts.ref = v;
    else if (k === '--budget-gb') { const n = Number(v); if (!(n > 0)) throw new Error(`--budget-gb wants a positive number; got "${v}"`); opts.budgetGb = n; }
    else throw new Error(`unknown argument ${k}`);
  }
  if (!opts.budgetGb) opts.budgetGb = DEFAULT_BUDGET_GB + (opts.ref ? BENCH_GB : 0);
  return opts;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const raw = process.argv.slice(2);
  let opts;
  try { opts = parseArgs(raw); } catch (error) { console.error(`bench-run: ${error.message}\nusage: bench-run.mjs [--holder <name>] [--budget-gb <n>] [--ref <ref>] -- <command…>`); process.exit(2); }
  // THE SHIM: the floor lives in the wiki now (`lares floor run`); these words forward there, one landing, so callers and
  // briefs keep working while they turn. A budget no caller named stays unnamed, so the floor's config decides it.
  const named = raw.slice(0, raw.indexOf('--')).includes('--budget-gb');
  const bin = laresBin();
  if (!existsSync(bin)) { console.error(`bench-run: REFUSED, no lares answers at ${bin} (build the checkout, or name LARES_BIN); nothing ran`); process.exit(64); }
  const r = spawnSync(process.execPath, floorRunArgv({ holder: opts.holder, ref: opts.ref, budgetGb: named ? opts.budgetGb : 0, command: opts.command }, bin), { stdio: 'inherit' });
  if (r.error) { console.error(`bench-run: REFUSED, lares floor run could not start (${r.error.message})`); process.exit(64); }
  process.exit(r.status ?? (r.signal ? 128 : 1));
}
