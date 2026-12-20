#!/usr/bin/env node
// VULCAN READS DISK BY KIND (lar:///ha.ka.ba/shrine/sprite/vulcan #/intent): the forge's benches, the pnpm store, docker's images,
// volumes and build cache, and the mirrors' git objects, each one gauge in the forge wiki's temp/state plane
// (`$:/state/lares/vulcan/disk/<kind>`, vulcan-pass.ts `diskGaugeOf`), overwritten whole at each read: never a time series. A kind
// this place cannot read (no docker inside the forge, say) lays its gauge unreadable with the cause, so the house sees the gap.
// The hand reads and lays; the pass clears a gauge whose kind left the list. No clock runs it: a hand or a sweep asks.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { defaultSources } from './forge-reap.mjs';
import { wikiTitle } from '../packages/lararium-mesh/src/wiki-title.ts';
import { diskGaugeOf, dockerDfOf, duOf, gitObjectsOf, DISK_KINDS } from '../packages/lararium-tw5/src/vulcan-pass.ts';

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 10 * 60 * 1000 });
  if (r.error) throw new Error(r.error.code === 'ENOENT' ? `${cmd} absent here` : r.error.message);
  if (r.status !== 0) throw new Error((r.stderr || `${cmd} exit ${r.status}`).trim().split('\n').at(-1));
  return r.stdout;
}

/** Every kind's reading, by the ports a test may stand in. Each kind reads alone: one refusal never darkens another. */
export function readDisk({ cwd = process.cwd(), sources = defaultSources({ cwd }), sh = (cmd, args) => run(cmd, args, cwd) } = {}) {
  const readings = {};
  const take = (kind, of, read) => { try { const bytes = read(); readings[kind] = bytes === null ? { why: 'reading unparsed', of } : { bytes, of }; } catch (e) { readings[kind] = { why: String(e.message).replace(/\s+/g, ' '), of }; } };
  const benchRoots = [...new Set(sources.flatMap((s) => s.roots))];
  const mirrors = [...new Set(sources.map((s) => s.repo).filter((r) => r.endsWith('.git')))];
  take('benches', benchRoots.join(' '), () => benchRoots.reduce((sum, root) => { try { return sum + (duOf(sh('du', ['-sb', root])) ?? 0); } catch { return sum; } }, 0));
  let store = '';
  take('pnpm-store', 'pnpm store path', () => { store = sh('pnpm', ['store', 'path']).trim(); return duOf(sh('du', ['-sb', store])); });
  if (store) readings['pnpm-store'] = { ...readings['pnpm-store'], of: store };
  let df = null, dfWhy = '';
  try { df = dockerDfOf(sh('docker', ['system', 'df', '--format', '{{json .}}'])); } catch (e) { dfWhy = String(e.message).replace(/\s+/g, ' '); }
  for (const kind of ['docker-images', 'docker-volumes', 'build-cache']) readings[kind] = df && df[kind] !== undefined ? { bytes: df[kind], of: 'docker system df' } : { why: dfWhy || 'docker named no such type', of: 'docker system df' };
  take('git-objects', mirrors.join(' ') || 'no mirror', () => { if (mirrors.length === 0) throw new Error('no mirror under this house'); return mirrors.reduce((sum, m) => sum + (gitObjectsOf(sh('git', ['-C', m, 'count-objects', '-v'])) ?? 0), 0); });
  return readings;
}

/** The gauges a reading lays, one per kind, in the kinds' order. Pure. */
export const gaugesOf = (readings, place = '') => DISK_KINDS.map((kind) => diskGaugeOf(kind, readings[kind] ?? { why: 'unread' }, place));

/** Lay each gauge whole: every field named, so an overwrite leaves nothing stale behind. */
export function layGauges(gauges, { cwd = process.cwd(), put = (title, fields) => run('lares', ['put', `title=${wikiTitle('forge', title)}`, `fields=${JSON.stringify(fields)}`], cwd), out = console.log } = {}) {
  for (const { title, ...fields } of gauges) {
    try { put(title, fields); out(`${fields.kind} · ${fields.readable === 'yes' ? `${fields.bytes} bytes` : `unread (${fields.why})`}`); }
    catch (e) { out(`${fields.kind} · gauge unlaid (${String(e.message).replace(/\s+/g, ' ')})`); }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.slice(2).includes('--help')) console.log('Run node tools/vulcan-disk.mjs to read disk by kind and lay one gauge per kind in the forge wiki.');
  else layGauges(gaugesOf(readDisk(), (process.env.LARES_FORGE_HOME ?? '').trim() ? 'forge-node' : 'host'));
}
