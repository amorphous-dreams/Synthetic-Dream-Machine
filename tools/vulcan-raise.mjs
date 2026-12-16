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
 *   LAR_ROOT=<house> node tools/vulcan-raise.mjs [checkout=<dir>]   one reconcile, its lines on stdout
 */
import { execFile } from 'node:child_process';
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
  // ONCE PER HEAD, ACROSS KEEPERS: a raise marked `raising` whose rite no longer runs and whose house never reached the head
  // ended unanswered (the keeper itself stood again mid-raise); it answers refused, never a second rite.
  if (pending) return { act: 'answer', fields: { breath: 'answered', answer: `refused the rite begun for ${short(head)} ended unanswered`, why: `the house reads ${short(house) || 'unread'}` } };
  if (forgeMoves !== false) {
    if (bodies === null) return { act: 'hold', why: `the forge image ${forgeMoves === null ? 'reads unknown' : 'moves'} and its bodies read unknown` };
    if (bodies.length > 0) return { act: 'hold', why: `the forge image ${forgeMoves === null ? 'reads unknown' : 'moves'} while bodies breathe there (${bodies.join(', ')})` };
  }
  return { act: 'raise' };
}

/** The answer one kūkulu run lands. Pure. */
export function raiseAnswer({ head, ran, house }) {
  if (!ran.ok) return { breath: 'answered', answer: `refused ${ran.why}`, why: `lares rite kukulu for ${short(head)} stopped` };
  return { breath: 'answered', answer: `raised ${short(house) || 'unread'}`, why: sameRevision(head, house) ? `the house stands on ${short(head)}` : `the rite ran; the house reads ${short(house) || 'unread'} against the head ${short(head)}` };
}

/**
 * The keeper: `reconcile()` reads once and answers, serialized (a wake during a reconcile runs one more after it). Ports:
 * `read(title)` -> fields|null, `put(title, fields)`, `trunk()` -> sha|null, `house()` -> rev|null, `rite()` -> a running rite's
 * word|null, `forgeMoves(head)` -> bool|null, `bodies()` -> string[]|null, `kukulu()` -> {ok, why}, `say(line)`.
 */
export function raiseKeeper(ports) {
  const { read, put, trunk, house, rite, forgeMoves, bodies, kukulu, say = (line) => console.log(`vulcan-raise: ${line}`) } = ports;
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
    const r = await kukulu().catch((error) => ({ ok: false, why: lastLine(error) }));
    const after = await house().catch(() => null);
    const answer = raiseAnswer({ head: open.head, ran: r, house: after });
    if (after) await put(HOUSE_FACT, { revision: after, place: 'host-seat' }).catch(() => {});
    await put(RAISE, answer);
    say(`${short(open.head)}: ${answer.answer}`);
    return { outcome: r.ok ? 'raised' : 'refused', ...answer };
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
export function hostHands({ checkout, env = process.env } = {}) {
  const bin = (env.LARES_BIN ?? '').trim();
  const lares = (args) => (bin ? run(process.execPath, [bin, ...args]) : run('lares', args));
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
    kukulu: async () => { try { await lares(['rite', 'kukulu']); return { ok: true }; } catch (error) { return { ok: false, why: lastLine(error) }; } },
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map((s) => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
  const checkout = resolve(args.checkout || process.cwd());
  delete process.env.LAR_ROOT;
  const r = await raiseKeeper(hostHands({ checkout })).reconcile();
  if (r.outcome === 'none') console.log('vulcan-raise: no raise reads open');
}
