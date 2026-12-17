#!/usr/bin/env node
/**
 * vulcan-raise: THE RAISE HAND (lar:///ha.ka.ba/shrine/sprite/vulcan #/raise). Vulcan's pass (packages/lararium-tw5/src/vulcan-pass.ts
 * `raisePass`) reads the landed trunk against the revision the house stands on and writes ONE raise proposal in the one msg shape,
 * caused-by the landed head, at `lar:///ha.ka.ba/shrine/sprite/vulcan/raise`. This hand answers it. It stands OUTSIDE the vessel it
 * raises: on the host, beside the porch keeper (tools/porch-keeper.mjs hears the forge's shore and wakes it), or run once by the
 * host seat (`node tools/vulcan-raise.mjs`). No clock decides: a shore event wakes a reconcile, and a reconcile reads the trunk and
 * the house, lays them as Vulcan's facts where they moved (so kilo's pass hears the trunk moving), then answers the raise.
 *
 * THE GATES, in order (each a hand's reading; an unknown never licenses a raise that could end a body):
 *   the house already stands on the head    -> `raised <rev>`, no rite runs (a hand raised it first)
 *   a rite already runs                     -> `held <why>`, the proposal keeps breathing `ask`; the next wake reads again
 *   a rite this hand began (`raising`) ended short of the head -> `refused <why>`, never a second rite for the head
 *   the forge image moves (or reads unknown) while a body breathes there (or the bodies read unknown) -> `held <why>`
 *   otherwise `lares rite kukulu` runs ONCE for the head -> `raised <rev>` (the revision the house then stands on) or
 *       `refused <why>`; either answer breathes `answered`, and the hand never runs the rite for that head again.
 *
 * THE FACES LAND (vulcan.lands.its-faces): a rite that stood the vessel and stopped at phase 8 (rite-land) with begun halves
 * unlanded names each in its answer (`owed`: tessera, the begun half's head and image, its face). The hand lands each by those
 * words (`lares rite land tessera=… head=… image=… face=…`); where the fresh vessel answers `vessel-locked` it wears once
 * (`lares wear`, which dials the pūlama) and lands again. Every landing at par answers raised; any other answers refused, naming
 * the landing that refused. The hand never begins, never abandons, and lands nothing the rite did not name.
 *
 * THE RITE STAYS WHOLE (vulcan.keeps.the-rite-whole): the hand keeps kūkulu's whole output (stdout and stderr, in order) in one file
 * under its run dir (`<house>/run/porch/kukulu-<head12>-<stamp>.log`), and its answer names that file and carries the stopping lines
 * (the shim's and the rite's own last words), so a refusal never loses its cause. A begun half that binds an image NO VESSEL RAN
 * (phase 8's rite-land-differs, the vessel running another digest) lands nowhere: landing it would rest a host half over an image
 * that never ran. The hand answers refused naming both digests, and, once per head, begins no other rite.
 *
 *   LAR_ROOT=<house> node tools/vulcan-raise.mjs [checkout=<dir>]   one reconcile, its lines on stdout
 */
import { execFile, spawn } from 'node:child_process';
import { createWriteStream, mkdirSync } from 'node:fs';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOUSE_FACT, RAISE, TRUNK_FACT, raiseAskOf, sameRevision } from '../packages/lararium-tw5/src/vulcan-pass.ts';
import { forgeClosure, forgeInputs } from './raise-plan.mjs';

/** The shore dir the raise proposal rests in (a stream of Vulcan's shrine). */
export const RAISE_DIR = 'ha.ka.ba/shrine/sprite/vulcan';
export const TRUNK = 'develop';

const lastLine = (error) => String(error?.stderr || error?.stdout || error?.message || error).trim().split('\n').filter(Boolean).slice(-2).join(' ').replace(/\s+/g, ' ').slice(0, 300);
const short = (rev) => String(rev ?? '').slice(0, 10);

/**
 * The gates' verdict on one open raise, before any rite runs. Answers `{act:'answer', fields}` (the hand lands it and runs
 * nothing), `{act:'hold', why}` or `{act:'raise'}`. `bodies`: the benches a live body works in (null: unread); `forgeMoves`:
 * true, false or null (unread). Pure.
 */
export function raiseGate({ head, house, rite, forgeMoves, bodies, pending = false }) {
  if (sameRevision(head, house)) return { act: 'answer', fields: { breath: 'answered', answer: `raised ${short(house)}`, why: pending ? `the rite this hand began stood the house on ${short(head)}` : 'the house already stands on the head; no rite ran' } };
  if (rite) return { act: 'hold', why: `a rite already runs (${rite})` };
  // ONCE PER HEAD, ACROSS KEEPERS: a raise marked `raising` whose rite runs nowhere and whose house stands short of the head
  // ended unanswered (the keeper itself stood again mid-raise); it answers refused, never a second rite.
  if (pending) return { act: 'answer', fields: { breath: 'answered', answer: `refused the rite begun for ${short(head)} ended unanswered`, why: `the house reads ${short(house) || 'unread'}` } };
  if (forgeMoves !== false) {
    if (bodies === null) return { act: 'hold', why: `the forge image ${forgeMoves === null ? 'reads unknown' : 'moves'} and its bodies read unknown` };
    if (bodies.length > 0) return { act: 'hold', why: `the forge image ${forgeMoves === null ? 'reads unknown' : 'moves'} while bodies breathe there (${bodies.join(', ')})` };
  }
  return { act: 'raise' };
}

/**
 * THE STOPPING LINES of a rite's whole output: the last `n` lines the shim (`lares-container:`) or the rite (`kūkulu:`) spoke, in
 * order; where neither spoke, the last `n` lines that are not the JSON answer. Pure.
 */
export function stoppingLines(text, n = 4) {
  const lines = String(text ?? '').split('\n').map((l) => l.trim()).filter((l) => l !== '' && !/^\{.*\}$/.test(l));
  const own = lines.filter((l) => /^(lares-container:|kūkulu:|refused )/.test(l));
  return (own.length > 0 ? own : lines).slice(-n).map((l) => l.replace(/\s+/g, ' ').slice(0, 300));
}

/** What the rite left whole: its output file and its stopping lines, as one clause for a why (empty where none). Pure. */
const keptOf = (ran) => `${ran?.stops?.length ? `; its stopping lines: ${ran.stops.join(' | ')}` : ''}${ran?.log ? `; the whole output rests at ${ran.log}` : ''}`;

/** The answer one kūkulu run lands (`landed`: the hand's landing of the halves the rite named owed, where it ran one). Pure. */
export function raiseAnswer({ head, ran, house, landed = null }) {
  const log = ran?.log ? { log: ran.log } : {};
  if (landed !== null && !landed.ok) return { breath: 'answered', answer: `refused ${landed.why}`, why: `lares rite kukulu for ${short(head)} stopped at its landing, and the hand's landing refused${keptOf(ran)}`, ...log };
  if (!ran.ok && landed === null) return { breath: 'answered', answer: `refused ${ran.why}`, why: `lares rite kukulu for ${short(head)} stopped${keptOf(ran)}`, ...log };
  const hand = landed === null ? '' : `; the hand landed ${landed.landed.join(', ')} by the rite's words`;
  return { breath: 'answered', answer: `raised ${short(house) || 'unread'}`, why: `${sameRevision(head, house) ? `the house stands on ${short(head)}` : `the rite ran; the house reads ${short(house) || 'unread'} against the head ${short(head)}`}${hand}`, ...log };
}

/**
 * THE HALVES NO VESSEL RAN: where the rite stopped at rite-land-differs, each owed half whose image differs from the image the
 * raised vessel runs (`data.ran`), or every owed half where the rite names no image it ran (an unknown never licenses a landing).
 * Answers {why} naming the first such half and both digests, or null where none binds an image no vessel ran. Pure.
 */
export function unranOf(data, owed = owedOf(data)) {
  if (data?.refusal !== 'rite-land-differs') return null;
  const ran = typeof data?.ran === 'string' && data.ran !== '' ? data.ran : null;
  const unran = owed.filter((o) => ran === null || (o.image ?? '') !== ran);
  if (unran.length === 0) return null;
  const o = unran[0];
  const face = o.face ?? (Number.isInteger(o.ordinal) ? `h${o.ordinal}` : o.tessera.slice(0, 12));
  return { faces: unran.map((u) => u.face ?? u.tessera.slice(0, 12)), why: `the begun half ${face} (tessera ${o.tessera.slice(0, 12)}) binds ${o.image || 'no image'}, an image no vessel ran (the vessel runs ${ran ?? 'an image the rite never named'}); the hand lands no half over it and begins no other rite for this head` };
}

/** The halves a kūkulu answer names owed at its landing (phase 8), each with a tessera; empty where it names none. Pure. */
export const owedOf = (data) => (Array.isArray(data?.owed) ? data.owed.filter((o) => o && typeof o.tessera === 'string' && /^[0-9a-f]{64}$/.test(o.tessera)) : []);

/** One owed half's landing, in the rite's own words. Pure. */
export const landArgs = (o) => ['rite', 'land', `tessera=${o.tessera}`, ...(o.head ? [`head=${o.head}`] : []), ...(o.image ? [`image=${o.image}`] : []), ...(Number.isInteger(o.ordinal) ? [`face=${o.ordinal}`] : [])];

/**
 * THE HAND LANDS WHAT THE RITE NAMED: each owed half in turn (`land(o)` -> {ok, par, code, message}); a `vessel-locked` answer
 * wears once (`wear()` -> bool) and lands that half again. Answers {ok, landed: faces, why}. Ports only; no clock.
 */
export async function landOwed(owed, { land, wear }) {
  const landed = [];
  let worn = false;
  for (const o of owed) {
    let r = await land(o).catch((e) => ({ ok: false, code: 'land-unreached', message: lastLine(e) }));
    if (!r.ok && r.code === 'vessel-locked' && !worn) {
      worn = true;
      if (await wear().catch(() => false)) r = await land(o).catch((e) => ({ ok: false, code: 'land-unreached', message: lastLine(e) }));
    }
    const face = o.face ?? (Number.isInteger(o.ordinal) ? `h${o.ordinal}` : o.tessera.slice(0, 12));
    if (!r.ok) return { ok: false, landed, why: `the landing of ${face} (tessera ${o.tessera.slice(0, 12)}) refused ${r.code ?? ''}: ${String(r.message ?? '').slice(0, 160)}`.replace(/\s+/g, ' ') };
    if (r.par !== true) return { ok: false, landed, why: `the landing of ${face} (tessera ${o.tessera.slice(0, 12)}) read no par` };
    landed.push(face);
  }
  return { ok: true, landed, why: '' };
}

/**
 * The keeper: `reconcile()` reads once and answers, serialized (a wake during a reconcile runs one more after it). Ports:
 * `read(title)` -> fields|null, `put(title, fields)`, `trunk()` -> sha|null, `house()` -> rev|null, `rite()` -> a running rite's
 * word|null, `forgeMoves(head)` -> bool|null, `bodies()` -> string[]|null, `kukulu()` -> {ok, why}, `say(line)`.
 */
export function raiseKeeper(ports) {
  const { read, put, trunk, house, rite, forgeMoves, bodies, kukulu, land = null, wear = async () => false, say = (line) => console.log(`vulcan-raise: ${line}`) } = ports;
  const ran = new Set();
  const once = async () => {
    const [head, rev] = [await trunk().catch(() => null), await house().catch(() => null)];
    // THE FACTS: the trunk moving is what wakes kilo's pass; each lands only where it moved.
    if (head) { const was = await read(TRUNK_FACT); if (!sameRevision(was?.head, head)) { await put(TRUNK_FACT, { head, branch: TRUNK, place: 'host-seat' }); say(`trunk reads ${short(head)}`); } }
    if (rev) { const was = await read(HOUSE_FACT); if ((was?.revision ?? '') !== rev) { await put(HOUSE_FACT, { revision: rev, place: 'host-seat' }); say(`house stands on ${short(rev)}`); } }
    const fields = await read(RAISE);
    const open = raiseAskOf(fields);
    if (open === null) return { outcome: 'none' };
    if (ran.has(open.head)) return { outcome: 'ran' };
    const gate = raiseGate({ head: open.head, house: rev, rite: await rite().catch(() => null), forgeMoves: await forgeMoves(open.head).catch(() => null), bodies: await bodies().catch(() => null), pending: /^raising /.test(fields?.answer ?? '') });
    if (gate.act === 'answer') { await put(RAISE, gate.fields); say(`${short(open.head)}: ${gate.fields.answer}`); return { outcome: 'answered', ...gate.fields }; }
    if (gate.act === 'hold') {
      const answer = `held ${gate.why}`;
      if (fields?.answer !== answer) await put(RAISE, { answer });
      say(`${short(open.head)}: ${answer}`);
      return { outcome: 'held', why: gate.why };
    }
    ran.add(open.head);
    await put(RAISE, { answer: `raising ${short(open.head)}` });
    say(`${short(open.head)}: lares rite kukulu runs`);
    const r = await kukulu(open.head).catch((error) => ({ ok: false, why: lastLine(error) }));
    if (r.log) say(`${short(open.head)}: the rite's whole output rests at ${r.log}`);
    // PHASE 8 LEFT HALVES OWED: the hand lands each by the rite's own words, then reads the house.
    const owed = land ? owedOf(r.data) : [];
    const unran = land ? unranOf(r.data, owed) : null;
    let landed = null;
    if (unran !== null) {
      say(`${short(open.head)}: ${unran.why}`);
      landed = { ok: false, landed: [], why: unran.why };
    } else if (owed.length > 0) {
      say(`${short(open.head)}: the rite left ${owed.length} begun half(s) unlanded (${r.data?.refusal ?? r.data?.awaits ?? 'owed'}); the hand lands each by its words`);
      landed = await landOwed(owed, { land, wear });
      say(`${short(open.head)}: ${landed.ok ? `landed ${landed.landed.join(', ')} at par` : landed.why}`);
    }
    const after = await house().catch(() => null);
    const answer = raiseAnswer({ head: open.head, ran: r, house: after, landed });
    if (after) await put(HOUSE_FACT, { revision: after, place: 'host-seat' }).catch(() => {});
    await put(RAISE, answer);
    say(`${short(open.head)}: ${answer.answer}`);
    return { outcome: answer.answer.startsWith('raised') ? 'raised' : 'refused', ...answer };
  };
  let running = null, again = false;
  const reconcile = async () => {
    if (running) { again = true; return running; }
    running = (async () => { let last; do { again = false; last = await once(); } while (again); return last; })();
    try { return await running; } finally { running = null; }
  };
  return { reconcile };
}

/** A file event names the raise's shore dir. */
export const raiseMoved = (filename) => typeof filename === 'string' && (filename === RAISE_DIR || filename.startsWith(`${RAISE_DIR}/`));

// ── THE HOST'S OWN HANDS ──────────────────────────────────────────────────────────────────────────────────────────────────

const run = (cmd, args, opts = {}) => new Promise((ok, no) => execFile(cmd, args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, ...opts }, (error, stdout, stderr) => (error ? no(Object.assign(error, { stdout, stderr })) : ok(String(stdout)))));
const containerOf = async (service) => (await run('docker', ['ps', '-q', '--filter', `label=com.docker.compose.service=${service}`, '--filter', 'status=running'])).trim().split('\n')[0] || null;
const labelOf = async (ref, label, kind = 'inspect') => (await run('docker', [kind === 'image' ? 'image' : 'inspect', ...(kind === 'image' ? ['inspect'] : []), '--format', `{{ index .Config.Labels "${label}" }}`, ref])).trim();

/** A running rite on this host, by the kernel's word on every cmdline: `lares rite kukulu`, or the shim raising. */
export function riteOf(cmdlines, self = process.pid) {
  for (const [pid, line] of cmdlines) {
    if (pid === self) continue;
    const words = line.split('\0').filter(Boolean);
    const text = words.join(' ');
    if (/(^|\s)rite\s+(kukulu|kūkulu)(\s|$)/.test(text) && !/vulcan-raise/.test(text)) return `pid ${pid}: ${text.slice(0, 80)}`;
    if (/lares-container\.sh\s+(up|raise|restart)(\s|$)/.test(text)) return `pid ${pid}: ${text.slice(0, 80)}`;
  }
  return null;
}
async function procCmdlines() {
  const out = [];
  for (const name of await readdir('/proc')) {
    if (!/^\d+$/.test(name)) continue;
    try { out.push([Number(name), await readFile(`/proc/${name}/cmdline`, 'utf8')]); } catch { /* it ended between the list and the read */ }
  }
  return out;
}

/** The host's hands over its checkout and docker; the door through `lares` on PATH (or `LARES_BIN`). */
export function hostHands({ checkout, env = process.env, runDir = null } = {}) {
  const bin = (env.LARES_BIN ?? '').trim();
  const lares = (args) => (bin ? run(process.execPath, [bin, ...args]) : run('lares', args));
  const laresCmd = (args) => (bin ? [process.execPath, [bin, ...args]] : ['lares', args]);
  return {
    read: async (title) => {
      try { return JSON.parse(await lares(['get', `title=${title}`, 'recipe=forge', 'json=true']))?.data?.tiddler?.fields ?? null; } catch { return null; }
    },
    put: (title, fields) => lares(['put', `title=${title}`, 'recipe=forge', `fields=${JSON.stringify(fields)}`]),
    trunk: async () => (await run('git', ['-C', checkout, 'ls-remote', 'origin', `refs/heads/${TRUNK}`])).split(/\s+/)[0] || null,
    house: async () => { const id = await containerOf('lares'); return id ? (await labelOf(id, 'org.opencontainers.image.revision')) || null : null; },
    rite: async () => riteOf(await procCmdlines()),
    // THE FORGE IMAGE MOVES where the head's forge closure differs from the label the running forge's image carries.
    forgeMoves: async (head) => {
      const id = await containerOf('forge-node');
      if (!id) return false;
      const image = (await run('docker', ['inspect', '--format', '{{.Image}}', id])).trim();
      const label = await labelOf(image, 'lares.forge.closure', 'image');
      if (!label) return null;
      await run('git', ['-C', checkout, 'fetch', '-q', 'origin', TRUNK]);
      const tree = await mkdtemp(join(tmpdir(), 'vulcan-raise-'));
      try {
        const dockerfile = await run('git', ['-C', checkout, 'show', `${head}:Dockerfile.forge`]);
        await run('bash', ['-c', 'git -C "$1" archive "$2" -- Dockerfile.forge "${@:4}" | tar -x -C "$3"', '_', checkout, head, tree, ...forgeInputs(dockerfile)]);
        return forgeClosure(tree) !== label;
      } finally { await rm(tree, { recursive: true, force: true }); }
    },
    bodies: async () => {
      const id = await containerOf('forge-node');
      if (!id) return [];
      const reader = await readFile(join(checkout, 'tools', 'forge-bodies.mjs'), 'utf8');
      const out = await new Promise((ok, no) => { const c = execFile('docker', ['exec', '-i', id, 'node', '--input-type=module', '-'], { encoding: 'utf8' }, (e, so, se) => (e ? no(Object.assign(e, { stderr: se })) : ok(so))); c.stdin.end(reader); });
      return out.trim().split(',').filter(Boolean);
    },
    // THE RITE'S OWN ANSWER rides its last stdout line (`{ok, data}`): the owed landing reads off it.
    // THE RITE'S WHOLE OUTPUT rests in one file under the run dir (stdout and stderr in the order they came), and the answer carries
    // its stopping lines: a refusal never loses its cause to a two-line tail.
    kukulu: async (head = '') => {
      const dataOf = (text) => { try { return JSON.parse(String(text ?? '').trim().split('\n').filter(Boolean).at(-1) ?? '')?.data ?? null; } catch { return null; } };
      return keptRun(laresCmd(['rite', 'kukulu']), { runDir, name: `kukulu-${short(head) || 'head'}`, dataOf });
    },
    land: async (o) => {
      let text;
      try { text = await lares([...landArgs(o), 'json=true']); } catch (error) { text = error?.stdout ?? ''; if (!String(text).trim()) throw error; }
      const a = JSON.parse(String(text).trim().split('\n').filter(Boolean).at(-1) ?? '{}');
      return a?.ok === true ? { ok: true, par: a.data?.par === true } : { ok: false, code: a?.error?.code, message: a?.error?.message };
    },
    wear: async () => { try { await lares(['wear', 'json=false']); return true; } catch { return false; } },
  };
}

/** The run dir the hand keeps the rite's output in: `<house>/run/porch`, beside the porch keeper's own log; null with no house. */
export const raiseRunDir = (house) => (house ? join(resolve(house), 'run', 'porch') : null);

/**
 * ONE RUN KEPT WHOLE: spawn `[cmd, args]`, write stdout and stderr in arrival order to `<runDir>/<name>-<stamp>.log` (no file where
 * no run dir names one, or it cannot open), and answer {ok, why, data, log, stops}: `why` the stopping lines' last, `data` the
 * JSON answer on stdout's last line. No clock cuts it.
 */
export function keptRun([cmd, args], { runDir = null, name = 'run', dataOf = () => null, start = spawn, env = undefined } = {}) {
  let log = null, file = null;
  if (runDir) {
    try { mkdirSync(runDir, { recursive: true }); log = join(runDir, `${name}-${new Date().toISOString().replace(/[:.]/g, '-')}.log`); file = createWriteStream(log); file.on('error', () => { file = null; }); } catch { log = null; file = null; }
  }
  return new Promise((ok) => {
    let out = '', all = '';
    const child = start(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], ...(env ? { env } : {}) });
    const take = (stream, isOut) => stream?.setEncoding('utf8').on('data', (chunk) => { all += chunk; if (isOut) out += chunk; file?.write(chunk); });
    take(child.stdout, true); take(child.stderr, false);
    const done = (code, error = null) => {
      const stops = stoppingLines(all);
      const end = () => ok(code === 0 ? { ok: true, data: dataOf(out), log, stops } : { ok: false, why: stops.at(-1) ?? lastLine(error ?? `exit ${code}`), data: dataOf(out), log, stops });
      if (file) { file.write(`\n[exit ${code}]\n`); file.end(end); } else end();
    };
    child.once('error', (error) => done(127, error));
    child.once('close', (code, signal) => done(code ?? (signal ? 128 : 1)));
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map((s) => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
  const checkout = resolve(args.checkout || process.cwd());
  const runDir = raiseRunDir((process.env.LAR_ROOT ?? '').trim());
  delete process.env.LAR_ROOT;
  const r = await raiseKeeper(hostHands({ checkout, runDir })).reconcile();
  if (r.outcome === 'none') console.log('vulcan-raise: no raise reads open');
}
