#!/usr/bin/env node
/**
 * floor-guard — a thin shim at the old path: it runs tools/bench-guard.mjs over the same stdin and passes its exit and stderr
 * through. It stays while the checkout's .claude/settings.json still names this path (the operator's hand moves that entry;
 * `lares home tend` seats the bench guard through lares-bench-guard-hook.mjs). Once that entry moves, this file burns.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { raw += c; });
process.stdin.on('end', () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('./bench-guard.mjs', import.meta.url))], { input: raw, stdio: ['pipe', 'inherit', 'inherit'] });
  // a guard that never ran fails closed for a sub-agent alone, as the guard's own faults do; the main thread passes
  process.exit(r.status ?? (/"agent_id"\s*:\s*"[^"]+"/.test(raw) ? 2 : 0));
});
