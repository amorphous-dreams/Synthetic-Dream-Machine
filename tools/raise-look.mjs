#!/usr/bin/env node
/**
 * raise-look: THE HOUSE'S PAGE OPENS ITSELF AFTER A RAISE (lar:///ha.ka.ba/course/a-raise-asks-its-makers-to-look). Every raise
 * stands a new raise keeper (tools/raise-keeper.mjs), and each keeper starts this look once, as a child of its own. The look reads
 * the revision the house stands on; where nobody looked at it yet, it walks the house's page (tools/page-walk.mjs) in a real browser
 * on a fresh profile:
 *
 *   painted            -> one line in the keeper's log
 *   fault              -> a second walk on another fresh profile. Both fault: one msg to each stream whose bench rode in since the
 *                         last revision a look read, carrying the fault line. One of two: a line, and nobody hears.
 *   no word, no walk   -> a line: "neither painted nor faulted"
 *
 * It holds no landing, rolls nothing back and answers nobody: the keeper starts it and goes on. NO CLOCK ENDS A WALK: the keeper's
 * end of this child's stdin closes when the keeper goes, however it goes, and that ends the walk. Since each raise replaces the
 * keeper, the next revision's look never meets this one still walking.
 *
 * A HOUSE THAT MOVED UNDER THE WALK GIVES NO FAULT: a page whose vessel went down reads as a fault, so each fault counts only
 * where the same container still stands, unrestarted.
 *
 * ONE LOOK PER REVISION, ACROSS KEEPERS: `<house>/run/porch/page-look.json` holds `looked` (the revision last looked at), `word`
 * (what the look read; null until one stands) and `read` (the last revision whose look settled, where the next makers' span begins).
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { getPriority, setPriority, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { wikiTitle } from '../packages/lararium-mesh/src/wiki-title.ts';
import { RAISE } from '../packages/lararium-tw5/src/raise/raise-proposal.ts';
import { sameRevision } from '../packages/lararium-tw5/src/raise/raise-revision.ts';
import { laresCall } from './porch-launch.mjs';
import { landedBetween } from './talos-ci.mjs';
import { raiseRunDir } from './kept-run.mjs';
import { containerOf, run } from './vulcan-hands.mjs';

const SELF = fileURLToPath(import.meta.url);
const WALK = fileURLToPath(new URL('./page-walk.mjs', import.meta.url));
export const LOOK_RECORD = 'page-look.json';

const short = (rev) => String(rev).slice(0, 10);
const commitOf = (rev) => String(rev).replace(/-dirty$/, '');
const whyOf = (error) => String(error?.stderr || error?.message || error).replace(/\s+/g, ' ').trim().slice(0, 300);

/** The streams a span's benches name (`bench/<pet>/<t1.t2.t3>@<sha>` each), each once; a bench with no bearing names its pet. Pure. */
export const streamsOf = (landed) => [...new Set([...String(landed ?? '').matchAll(/(?:^|\s)bench\/([a-z0-9][a-z0-9-]*)\/([^\s@/]*)/g)]
  .map(([, pet, word]) => (/^[a-z0-9-]+(\.[a-z0-9-]+){2}$/.test(word) ? `${pet}/${word}` : pet)))];

/** What one walk's end says: page-walk's exit and its own line. An exit it never names, or a fault with no line, walked no page: Node's
 *  own report then speaks, whose message starts its line (`browserType.launch: …`, `TypeError [CODE]: …`). Pure. */
export function wordOf(code, stderr) {
  const line = /^page-walk: (.*)$/m.exec(stderr)?.[1] ?? '';
  if (code === 0) return { word: 'painted', line: 'painted' };
  if (code === 1 && line.startsWith('fault ')) return { word: 'fault', line };
  if (code === 2) return { word: 'none', line };
  return { word: 'none', line: `the walk broke: ${/^[\w.$]+(?: \[\w+\])?: \S.*/m.exec(stderr)?.[0].slice(0, 300) || `exit ${code}`}` };
}

/** One walk on a fresh profile that leaves with it. `ended` (an AbortSignal) ends the walk; page-walk then leaves by its own road. */
export async function walkPage(url, { ended, script = WALK, start = spawn, room = tmpdir() } = {}) {
  if (ended?.aborted) return { word: 'none', line: '' };
  const profile = mkdtempSync(join(room, 'page-look-'));
  const child = start(process.execPath, [script, profile, url], { stdio: ['ignore', 'ignore', 'pipe'] });
  const end = () => child.kill('SIGTERM');
  ended?.addEventListener('abort', end, { once: true });
  try {
    return await new Promise((done) => {
      let stderr = '';
      child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
      child.once('error', (error) => done({ word: 'none', line: `the walk broke: ${whyOf(error)}` }));
      child.once('close', (code) => done(wordOf(code, stderr)));
    });
  } finally {
    ended?.removeEventListener('abort', end);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
}

/**
 * THE LOOK. Ports: `stand()` -> `{id, revision, url}` of the healthy vessel (`id` names one container's one start) or null,
 * `walk(url)` -> `{word, line}`, `landed(from, to)` -> the span's benches, `ring(stream, note)`, `record` `{read, write}`, `say`.
 */
export async function takeLook({ stand, walk, landed, ring, record, say }) {
  const at = await stand();
  if (at === null) { say('no healthy vessel stands, so nobody looked at its page'); return; }
  const rev = at.revision, was = record.read();
  if (was !== null && sameRevision(was.looked, rev)) return;
  if (was !== null && was.word === null) say(`${short(was.looked)}: its look ended with neither painted nor faulted`);
  const from = was?.read ?? null;
  record.write({ looked: rev, word: null, read: from });
  // A later keeper's look may hold the record by now: this one then writes nothing over it.
  const settle = (word, read = rev) => { if (sameRevision(record.read()?.looked, rev)) record.write({ looked: rev, word, read }); };

  const look = async () => {
    const seen = await walk(at.url);
    if (seen.word !== 'fault' || (await stand())?.id === at.id) return seen;
    return { word: 'none', line: `the house moved under the walk (it had read ${seen.line})` };
  };
  const silent = (seen) => `neither painted nor faulted${seen.line ? ` (${seen.line})` : ''}`;

  const first = await look();
  if (first.word === 'painted') { say(`${short(rev)}: the page painted`); settle('painted'); return; }
  if (first.word === 'none') { say(`${short(rev)}: ${silent(first)}`); return; }
  const second = await look();
  if (second.word === 'painted') { say(`${short(rev)}: the page faulted once and painted once, so nobody hears: ${first.line}`); settle('one of two'); return; }
  if (second.word === 'none') { say(`${short(rev)}: the page faulted once, then ${silent(second)}, so nobody hears: ${first.line}`); settle('one fault', from); return; }

  const lines = first.line === second.line ? first.line : `${first.line}; then ${second.line}`;
  say(`${short(rev)}: the page faulted on two fresh profiles: ${lines}`);
  if (from === null) { say(`${short(rev)}: no earlier look names where the makers' span begins, so nobody hears`); settle('fault'); return; }
  const span = await landed(commitOf(from), commitOf(rev)).catch((error) => { say(`${short(rev)}: the span since ${short(from)} did not read (${whyOf(error)})`); return null; });
  if (span === null) { settle('fault', from); return; }
  const streams = streamsOf(span), missed = [];
  for (const stream of streams) {
    try { await ring(stream, `The house stands on ${short(rev)} and its page does not paint: ${lines}. Two walks on fresh profiles read it at ${at.url}. Your bench rode in since ${short(from)}, the last revision a look read: ${span}. Nothing rolled back; fix forward where the cause sits in your work.`); }
    catch (error) { missed.push(stream); say(`${short(rev)}: the msg to ${stream} did not land (${whyOf(error)})`); }
  }
  const told = streams.filter((stream) => !missed.includes(stream));
  say(`${short(rev)}: ${told.length > 0 ? `told ${told.join(', ')}` : `no maker heard${streams.length === 0 ? `: no bench rode in since ${short(from)}` : ''}`}`);
  settle('fault', missed.length > 0 ? from : rev);
}

/** The vessel as docker's own record names it, or null where none answers healthy. The page rides the published port. Pure. */
export function standOf(inspected) {
  const { Id, State, Config, NetworkSettings } = inspected;
  if (State?.Health?.Status !== 'healthy') return null;
  const port = Config.Env.find((e) => e.startsWith('LAR_PORT='))?.slice('LAR_PORT='.length);
  const seat = NetworkSettings.Ports?.[`${port}/tcp`]?.[0], revision = Config.Labels?.['org.opencontainers.image.revision'];
  if (!seat || !revision) return null;
  const host = ['', '0.0.0.0', '127.0.0.1', '::'].includes(seat.HostIp) ? 'localhost' : seat.HostIp;
  return { id: `${Id} ${State.StartedAt}`, revision, url: `http://${host}:${seat.HostPort}/` };
}

export const recordAt = (path) => ({
  read: () => { try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; } },
  write: (look) => writeFileSync(path, JSON.stringify(look)),
});

/** One word to a maker's stream, in Vulcan's name: he raised the house the page belongs to. */
export async function ringStream(stream, note, { call = laresCall(), exec = run } = {}) {
  const [cmd, lead] = call, raise = wikiTitle('forge', RAISE);
  const out = await exec(cmd, [...lead, 'msg', 'stream=vulcan', `from=${raise.replace(/\/raise$/, '')}`, `to=${stream}`, `caused-by=${raise}`, `note=${note}`, 'json=true']);
  if (JSON.parse(out).ok !== true) throw new Error(`the msg refused: ${out.slice(0, 300)}`);
}

/** The keeper's one line: start the look and go on. The pipe on its stdin closes with the keeper, and that ends the look. */
export function startLook({ house, checkout, start = spawn, say = (line) => console.error(`raise-look: ${line}`) }) {
  const child = start(process.execPath, [SELF, `house=${house}`, `checkout=${checkout}`], { stdio: ['pipe', 'inherit', 'inherit'] });
  child.once('error', (error) => say(`the look did not start (${whyOf(error)})`));
}

if (process.argv[1] && resolve(process.argv[1]) === SELF) {
  const { house, checkout } = Object.fromEntries(process.argv.slice(2).map((s) => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
  if (!house || !checkout) { console.error('usage: raise-look.mjs house=<dir> checkout=<dir>'); process.exit(64); }
  // The walk and its Chromium inherit this.
  setPriority(Math.max(15, getPriority()));
  const leaving = new AbortController();
  const leave = () => leaving.abort();
  process.stdin.on('end', leave).on('error', leave).resume();
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, leave);
  const say = (line) => console.log(`raise-look: ${line}`);
  await takeLook({
    say,
    record: recordAt(join(raiseRunDir(house), LOOK_RECORD)),
    stand: async () => { const id = await containerOf('lares', checkout); return id ? standOf(JSON.parse(await run('docker', ['inspect', id]))[0]) : null; },
    walk: (url) => walkPage(url, { ended: leaving.signal }),
    landed: (from, to) => landedBetween((args) => run('git', args), checkout, from, to),
    ring: ringStream,
  }).catch((error) => say(`the look broke (${whyOf(error)})`));
  process.stdin.destroy();
}
