/**
 * agathodaemon-stand: ONE KEEPER PER HOUSE, by the kernel's word on its owner record. It claims the run room, reads whether a keeper
 * stands, replaces it at each raise, and catches a stray fault. Which streams the keeper answers rests in agathodaemon-lanai.mjs.
 */
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { hostname } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ownerStanding, processLives, startOf } from '../packages/lararium-mesh/src/owner-lives.ts';
import { refusedOn } from './refused-on.mjs';
import { PORCH_RAISING } from './vulcan-hands.mjs';

/** THE PORCH'S RUN ROOM: `<house>/run/porch/`, holding the one keeper's owner record and its log. */
export const porchRun = house => join(house, 'run', 'porch');
export const PORCH_OWNER = 'keeper.owner';
export const PORCH_LOG = 'keeper.log';
/** The mark a stand leaves where the standing keeper runs the raise it was called from. */
export const PORCH_STAND_OWED = 'stand.owed';
const HOST = hostname();
/** The keeper's own entry, beside this file. */
export const KEEPER = fileURLToPath(new URL('./porch-keeper.mjs', import.meta.url));
const BIN = join('packages', 'lares-cli', 'bin', 'lares.mjs');

/**
 * THE PORCH'S STANDING, by the kernel's word on the owner record: `standing` where its pid still answers under its start tick,
 * else `dark` with the reason. A record from another host (pid namespace) cannot be probed here and reads dark by name.
 */
export function porchStanding(house, { probe = processLives, host = HOST, read = path => readFileSync(path, 'utf8') } = {}) {
  let raw;
  try { raw = read(join(porchRun(house), PORCH_OWNER)); } catch { return { state: 'dark', why: 'no keeper stood' }; }
  const owner = ownerStanding(raw, host, probe);
  if (owner.state === 'unreadable') return { state: 'dark', why: 'the owner record reads unreadable' };
  const { pid } = owner.record;
  if (owner.state === 'foreign') return { state: 'dark', why: `the owner record names host ${owner.record.host}, unprobed here`, pid };
  if (owner.state === 'gone') return { state: 'dark', why: `keeper ${pid} gone`, pid };
  let release = null;
  try { release = JSON.parse(raw).release ?? null; } catch { /* the standing already read it whole */ }
  return { state: 'standing', pid, release };
}

/**
 * A KEEPER CLAIMS THE PORCH as it starts: it writes its owner record where none stands (`wx`), replaces one naming a dead keeper,
 * and refuses where a living other keeper holds it. Answers `{ok}` or `{ok:false, held}`.
 */
export function claimPorch(house, { pid = process.pid, start = startOf(pid), host = HOST, release = null, probe = processLives } = {}) {
  const run = porchRun(house), path = join(run, PORCH_OWNER);
  mkdirSync(run, { recursive: true });
  const mine = JSON.stringify({ pid, start, host, release });
  for (let tries = 0; tries < 2; tries++) {
    try { writeFileSync(path, mine, { flag: 'wx' }); return { ok: true }; }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
    const held = porchStanding(house, { probe, host });
    if (held.state === 'standing' && held.pid !== pid) return { ok: false, held };
    rmSync(path, { force: true });
  }
  return { ok: false, held: porchStanding(house, { probe, host }) };
}

/** SIGTERM one keeper, then wait for the kernel's word on its death. */
async function endKeeper(pid, { probe, kill, paceMs }) {
  try { kill(pid, 'SIGTERM'); } catch { /* it went between the read and the stop */ }
  // clockless: E — the stopped keeper's death, by the kernel's word on its pid, wakes the caller; the pace only re-reads it, and no deadline gives up.
  while (probe(pid, null)) await new Promise(r => setTimeout(r, paceMs));
}

/** THE STOP (`rite down`): end the keeper the owner record names where it lives. Answers its pid, or null where none stood. */
export async function stopPorch({ house, probe = processLives, kill = (pid, sig) => process.kill(pid, sig), paceMs = 100, host = HOST } = {}) {
  const was = porchStanding(house, { probe, host });
  rmSync(join(porchRun(house), PORCH_STAND_OWED), { force: true });
  if (was.state !== 'standing') return null;
  await endKeeper(was.pid, { probe, kill, paceMs });
  return was.pid;
}

/**
 * THE STAND (the raise's tail): stop the keeper the owner record names where it lives (SIGTERM, then the kernel's word on its
 * death; no deadline), and start one keeper detached on the release `cli/current` resolves to now. The new keeper claims the
 * owner record itself; the log truncates (the last raise's keeper's lines burn with it).
 */
export async function standPorch({ house, keeper = KEEPER, cli = join(house, 'cli', 'current'), env = process.env,
  start = spawn, probe = processLives, kill = (pid, sig) => process.kill(pid, sig), paceMs = 100, host = HOST } = {}) {
  const run = porchRun(house);
  mkdirSync(run, { recursive: true });
  const was = porchStanding(house, { probe, host });
  if (was.state === 'standing' && String(was.pid) === (env[PORCH_RAISING] ?? '').trim()) {
    writeFileSync(join(run, PORCH_STAND_OWED), `${was.pid}\n`);
    return { pid: was.pid, replaced: null, release: null, deferred: true };
  }
  rmSync(join(run, PORCH_STAND_OWED), { force: true });
  if (was.state === 'standing') await endKeeper(was.pid, { probe, kill, paceMs });
  let release = null;
  try { release = realpathSync(cli); } catch { /* no release cut: the keeper takes the host's lares */ }
  const bin = release !== null && existsSync(join(release, BIN)) ? join(release, BIN) : null;
  // Every writer appends: a look the last keeper left ending speaks into the log this stand opens afresh.
  writeFileSync(join(run, PORCH_LOG), '');
  const log = openSync(join(run, PORCH_LOG), 'a');
  let child;
  try {
    child = start(process.execPath, [keeper], { detached: true, stdio: ['ignore', log, log],
      env: { ...outsideRaise(env), LAR_ROOT: house, PORCH_RELEASE: release ?? '', ...(bin ? { LARES_BIN: bin } : {}) } });
  } finally { closeSync(log); }
  child.unref?.();
  // clockless: E — the new keeper's claim or its death, by the kernel's word, ends the wait: the stand never names a keeper it has not read.
  while (probe(child.pid, null) && porchStanding(house, { probe, host }).pid !== child.pid) await new Promise(r => setTimeout(r, paceMs));
  const stood = porchStanding(house, { probe, host });
  return { pid: child.pid, replaced: was.state === 'standing' ? was.pid : null, release,
    ...(was.state === 'dark' && was.pid ? { gone: was.pid } : {}),
    ...(stood.state === 'standing' && stood.pid === child.pid ? {} : { dark: `keeper ${child.pid} gone before it claimed the porch` }) };
}

/** THE LAST GUARD: a stray rejection or throw lands on the keeper's own owner record, and the keeper stands on. */
export function guardKeeper(house, { proc = process, say = line => console.error(`porch: ${line}`) } = {}) {
  const path = join(porchRun(house), PORCH_OWNER);
  const write = fields => writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, 'utf8')), ...fields }));
  for (const event of ['unhandledRejection', 'uncaughtException']) proc.on(event, error => void refusedOn(write, event, error, say));
}

/** An env clear of the raise's word, so what it starts never reads as standing inside a raise. Pure. */
const outsideRaise = env => { const out = { ...env }; delete out[PORCH_RAISING]; return out; };
/** Whether a raise this keeper ran left its stand owed. */
export const standOwed = house => existsSync(join(porchRun(house), PORCH_STAND_OWED));
/** Run the stand a raise left owed, detached and outside that raise: it stops this keeper and starts the next. Answers whether one ran. */
export function restandOwed(house, { keeper = KEEPER, env = process.env, start = spawn } = {}) {
  if (!standOwed(house)) return false;
  rmSync(join(porchRun(house), PORCH_STAND_OWED), { force: true });
  start(process.execPath, [keeper, 'stand'], { detached: true, stdio: ['ignore', 'inherit', 'inherit'], env: { ...outsideRaise(env), LAR_ROOT: house } }).unref?.();
  return true;
}
