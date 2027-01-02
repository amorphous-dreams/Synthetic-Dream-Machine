#!/usr/bin/env node
// The bodies a forge holds, read by the kernel's word on each pid. Node builtins alone, so the raise pipes this one file from the
// host checkout into a standing forge (`docker exec -i <forge> node --input-type=module - < tools/forge-bodies.mjs`): the code that
// asks always matches the code that answers, whatever checkout the running forge carries. forge-reap re-exports it.
import { readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

// Body evidence from the held logs a bench keeps (`.lares/body-*.log`): a start line with no exit line and a living pid names a live body.
// An exit line other than `code=0 signal=none` names a FAILED breath (`failed`, its own words): the reaper keeps that bench, since
// its log holds the body's only testimony (lar:///ha.ka.ba/course/reaper-burns-failed-body-testimony).
export function bodyEvidence(texts, alive) {
  // `starts` counts every body the logs name: a bench reused for a second body reads its first one's lines too.
  const evidence = { live: false, closed: false, starts: 0 };
  for (const text of texts) {
    const started = new Map();
    for (const line of text.split('\n')) {
      const start = /^== body start (\S+) .*pid=(\d+)/.exec(line);
      if (start) { started.set(start[1], Number(start[2])); evidence.starts++; }
      const exit = /^== body exit (\S+)(?: (code=\S+ signal=\S+))?/.exec(line);
      if (exit) {
        started.delete(exit[1]); evidence.closed = true;
        if (exit[2] && exit[2] !== 'code=0 signal=none' && evidence.failed === undefined) evidence.failed = exit[2];
      }
    }
    for (const pid of started.values()) { if (alive(pid)) evidence.live = true; else evidence.closed = true; }
  }
  return evidence;
}
/**
 * Does a pid answer the kernel? The piped reader travels as one file, so it asks only this; the tick-aware owner law (pid and
 * start tick, `processLives`) stands once, in `packages/lararium-mesh/src/owner-lives.ts`, and every other reader passes it in.
 */
/** A process that ended and waits for its parent to read it (Z, X) still answers a probe; it runs nothing. */
const pidEnded = pid => { try { const stat = readFileSync(`/proc/${pid}/stat`, 'utf8'); return /^[ZX]$/.test(stat.slice(stat.lastIndexOf(')') + 2, stat.lastIndexOf(')') + 3)); } catch { return false; } };
const pidLives = pid => { try { process.kill(pid, 0); } catch (e) { if (e.code !== 'EPERM') return false; } return !pidEnded(pid); };
// Real readers of a bench: its held logs and its provisioning marker. The marker records the provisioner's pid; that pid answering names a bench still under construction.
const proc = { list: () => readdirSync('/proc'), cwd: pid => readlinkSync(`/proc/${pid}/cwd`) };
export function readBench(bench, alive = pidLives, processes = proc) {
  let standing = false;
  try {
    for (const pid of processes.list().filter(p => /^\d+$/.test(p))) {
      try {
        const rel = relative(resolve(bench), processes.cwd(pid));
        if (rel === '' || (!rel.startsWith('..' + '/') && rel !== '..' && !isAbsolute(rel))) { standing = true; break; }
      } catch { /* process exited or denied access */ }
    }
  } catch { /* no proc available */ }
  const dir = resolve(bench, '.lares');
  let names = [];
  try { names = readdirSync(dir).filter(n => /^body-.*\.log$/.test(n)); } catch { /* no body ever stood */ }
  const texts = names.map(n => { try { return readFileSync(resolve(dir, n), 'utf8'); } catch { return ''; } });
  const evidence = bodyEvidence(texts, alive);
  let provisioning = false;
  try {
    const raw = readFileSync(resolve(bench, '.forge-owner'), 'utf8');
    let rec = null;
    try { rec = JSON.parse(raw); } catch { /* an unreadable marker holds the bench */ }
    provisioning = typeof rec?.pid === 'number' ? alive(rec.pid, rec.start ?? null) : true;
  } catch { /* no marker */ }
  // `body` names a launched body alone (or one its forge still builds for), whose end tends the bench; a hand's own run stands `live`
  // with no end anybody hears.
  return { ...evidence, body: evidence.live || provisioning, live: evidence.live || provisioning || standing, closed: standing ? false : evidence.closed, logged: names.length > 0 };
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
