#!/usr/bin/env node
// The bodies a forge holds, read by the kernel's word on each pid. Node builtins alone, so the raise pipes this one file from the
// host checkout into a standing forge (`docker exec -i <forge> node --input-type=module - < tools/forge-bodies.mjs`): the code that
// asks always matches the code that answers, whatever checkout the running forge carries. forge-reap re-exports it.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Seat evidence from the held logs a bench keeps (`.lares/body-*.log`): a start line with no exit line and a living pid names a live body.
export function seatEvidence(texts, alive) {
  const evidence = { live: false, closed: false };
  for (const text of texts) {
    const started = new Map();
    for (const line of text.split('\n')) {
      const start = /^== body start (\S+) .*pid=(\d+)/.exec(line);
      if (start) started.set(start[1], Number(start[2]));
      const exit = /^== body exit (\S+)/.exec(line);
      if (exit) { started.delete(exit[1]); evidence.closed = true; }
    }
    for (const pid of started.values()) { if (alive(pid)) evidence.live = true; else evidence.closed = true; }
  }
  return evidence;
}
/** The start tick the kernel gave a pid (`/proc/<pid>/stat` field 22); null where no /proc answers. A fact of the process, never a clock reading. */
export function startOf(pid) {
  try { const stat = readFileSync(`/proc/${pid}/stat`, 'utf8'); return stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19] ?? null; } catch { return null; }
}
/** The kernel's word on a process: its pid answers, and where a start tick rides, that tick still names it (a recycled pid reads dead). */
export function processLives(pid, start = null) {
  try { process.kill(pid, 0); } catch (e) { if (e.code !== 'EPERM') return false; }
  if (start === null) return true;
  const now = startOf(pid);
  return now === null || now === String(start);
}
const pidLives = pid => processLives(pid);
// Real readers of a bench: its held logs and its provisioning marker. The marker records the provisioner's pid; that pid answering names a bench still under construction.
export function readBench(bench, alive = pidLives) {
  const dir = resolve(bench, '.lares');
  let names = [];
  try { names = readdirSync(dir).filter(n => /^body-.*\.log$/.test(n)); } catch { /* no seat ever stood */ }
  const texts = names.map(n => { try { return readFileSync(resolve(dir, n), 'utf8'); } catch { return ''; } });
  const evidence = seatEvidence(texts, alive);
  let provisioning = false;
  try {
    const raw = readFileSync(resolve(bench, '.forge-owner'), 'utf8');
    let rec = null;
    try { rec = JSON.parse(raw); } catch { /* an unreadable marker holds the bench */ }
    provisioning = typeof rec?.pid === 'number' ? alive(rec.pid, rec.start ?? null) : true;
  } catch { /* no marker */ }
  return { ...evidence, live: evidence.live || provisioning, carded: names.length > 0 || existsSync(resolve(dir, 'seat')) };
}
// The benches a live body (or a provisioner) works in now, by name: the raise reads it inside the forge, where the kernel answers
// for each pid, and holds a forge recreate while any stands (lar:///ha.ka.ba/memory/state/held-out-map/2026-12-08-forge-rebuild-orphans).
// No benches dir names no body; any other failure to list it throws, so the raise reads a cause, never a guess.
export function liveBodies(benches = '/forge/benches', alive = pidLives) {
  let names;
  try { names = readdirSync(benches, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name).sort(); }
  catch (e) { if (e.code === 'ENOENT') return []; throw new Error(`benches unreadable at ${benches}: ${e.code ?? e.message}`); }
  return names.filter(name => readBench(resolve(benches, name), alive).live);
}
// Run piped (`node -`, argv[1] reads `-`) or as a file: print the live benches comma-joined; a failure prints its cause and exits 1.
if (process.argv[1] === '-' || process.argv[1] === fileURLToPath(import.meta.url)) {
  try { process.stdout.write(liveBodies(process.argv[2] || undefined).join(',')); }
  catch (e) { process.stderr.write(`forge-bodies: ${e.message}\n`); process.exitCode = 1; }
}
