#!/usr/bin/env node
/**
 * porch-keeper: THE HERM PORCH'S STANDING KEEPER (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/lanai). kilo writes `place` onto
 * an owed stream and launches nothing; this keeper, on the host, answers each stream asking a body (`subscribable: om`, breathing
 * `ask`) at the herm lanai (or naming no place, the default summon place) by starting one doors-only body under its own witness (`witnessBody`),
 * and lands the breath ON THE STREAM through the house's door (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle).
 * It stands on the forge's own `shoreKeeper`: the kernel's file events on the shore's streams pace it, an answer that did not land
 * stays owed until the shore shows it, and no clock decides. One ask is taken once per `asked` moment.
 *
 * THE PORCH SPEAKS ISLANDS (lar:///ha.ka.ba/memory/rulings/who-at-island): its shore projects one space (a wiki), and the island
 * that space answers to rides each line it speaks (`lar://<island>/…`), so the body reads its stream there; the answer lands in
 * that island's space. Island petnames ride vessel-local today (the forge holds no island key yet): the island names its space.
 *
 *   LAR_ROOT=<house> node tools/porch-keeper.mjs [shore=<dir>] [island=<petname>]
 *     shore: one space's projection (default both: the herm's `realms/herm/wikis/herm`, where a summons naming no wiki rests and the
 *     Agathodaemon-Sprite places it, and the forge's `realms/forge/wikis/forge`, whose streams and raise proposals rest there);
 *     island: the island that one shore holds (default its `wikis/<slug>` segment, else `forge`). An unnamed house root refuses.
 *   LAR_ROOT=<house> node tools/porch-keeper.mjs stand
 *     THE PORCH STANDS BESIDE EACH RAISE (lar:///ha.ka.ba/memory/rulings/the-lanai-stands-beside-the-house): the raise's own tail
 *     (tools/lares-container.d/raise.sh `stand_porch`, no shim verb) runs this act on the host. It stops the keeper the house's
 *     owner record names (where it still lives), then starts ONE keeper, detached, on the released CLI tree `cli/current` resolves
 *     to now (its `lares` rides `LARES_BIN`), its output in the run room's log.
 *
 * THE RAISE NEVER ENDS THE KEEPER THAT RUNS IT (raise-leaves-halves-begun): where the rite runs under this keeper's own raise hand, that
 * tail stands inside the keeper's own child, and stopping the keeper there would end the hand before the rite lands its halves. The
 * rite carries the hand's pid (`PORCH_RAISING`); a stand that reads the standing keeper's own pid there stops nothing and leaves
 * `run/porch/stand.owed`, and the keeper runs the stand itself once that ONE raise has answered (`yields`): a head that landed
 * meanwhile waits for the keeper that follows, so steady landings never hold an old keeper on the code it first loaded.
 *
 * ONE KEEPER PER HOUSE, BY THE FORGE'S OWNER LAW (`ownerRecord`: pid, start tick, host): a keeper claims `<house>/run/porch/keeper.owner`
 * as it starts, and refuses where the record names another keeper the kernel still holds. Its yin rides the next raise: the stand
 * replaces the owner record and truncates the log, and a dead keeper reads dark by its start tick, never by a clock.
 */
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile, spawn } from 'node:child_process';
import { STREAM_DIR, answerFields, answerPutArgs, shoreKeeper, shoreRecords, streamAskOf } from './forge-launch.mjs';
import { watchFolders } from '../packages/lararium-node/src/folder-watch.ts';
import { ownerStanding, processLives, startOf } from '../packages/lararium-mesh/src/owner-lives.ts';
import { closeLostRoom, laresCall, lostRooms, porchHands, witnessBody } from './porch-launch.mjs';
export { laresCall };
import { streamAddressOf } from './summon-launch.mjs';
import { PORCH_RAISING, hostHands } from './vulcan-hands.mjs';
import { raiseKeeper, raiseMoved } from './vulcan-raise.mjs';
import { startLook } from './raise-look.mjs';
import { RAISE } from '../packages/lararium-tw5/src/raise/raise-proposal.ts';
export { PORCH_RAISING };

/** The shore dir the porch reads: the shrines' streams alone (lands belong to the forge). */
export const PORCH_DIRS = [STREAM_DIR];
/** The place the porch's hands stand at. */
export const PORCH_PLACE = 'herm-lanai';

/** Select only unclaimed streams asking a body at the herm lanai (or naming no place), on the island the shore holds. Pure. */
export function porchAskOf(fields, island = 'forge') {
  const open = streamAskOf(fields, PORCH_PLACE, island);
  if (open === null || fields.om) return null;
  return {title:open.title, asked:open.asked, ask:{
    place:PORCH_PLACE, island, cap:fields.cap || 'claude-cli',
    // The line comes from the stream itself (its title, the island it breathes on, its face), never a prompt the record carries.
    prompt:open.prompt, model:fields.model || null,
    doorsOnly:fields['doors-only'] === 'true', breath:streamAddressOf(open.title, island),
  }};
}

/** The island a shore holds: the space it projects (`…/wikis/<slug>`), else `forge`. Never the realm the projection rests under. */
export const islandOfShore = shore => /\/wikis\/([a-z0-9][a-z0-9_-]{0,62})\/?$/.exec(String(shore ?? ''))?.[1] ?? 'forge';

/** The shores one porch keeper stands over: the one a hand names, else the herm's and the forge's. Pure. */
export const porchShores = (house, { shore, island } = {}) => (shore ? [resolve(shore)] : ['herm', 'forge'].map(realm => join(house, 'realms', realm, 'wikis', realm)))
  .map(at => ({ shore: at, island: island || islandOfShore(at) }));

/** The answer lands on the stream in the island's space (a vessel-local petname: the island names its space). */
export const putAnswerOn = (island, [cmd, lead] = laresCall()) => (title, fields) => new Promise((resolvePut, reject) =>
  execFile(cmd, [...lead, ...answerPutArgs(title, island, fields)], error => (error ? reject(error) : resolvePut())));

/** THE PORCH'S RUN ROOM: `<house>/run/porch/`, holding the one keeper's owner record and its log. */
export const porchRun = house => join(house, 'run', 'porch');
export const PORCH_OWNER = 'keeper.owner';
export const PORCH_LOG = 'keeper.log';
/** The mark a stand leaves where the standing keeper runs the raise it was called from. */
export const PORCH_STAND_OWED = 'stand.owed';
const HOST = hostname();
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

/**
 * THE STAND (the raise's tail): stop the keeper the owner record names where it lives (SIGTERM, then the kernel's word on its
 * death; no deadline), and start one keeper detached on the release `cli/current` resolves to now. The new keeper claims the
 * owner record itself; the log truncates (the last raise's keeper's lines burn with it).
 */
export async function standPorch({ house, keeper = fileURLToPath(import.meta.url), cli = join(house, 'cli', 'current'), env = process.env,
  start = spawn, probe = processLives, kill = (pid, sig) => process.kill(pid, sig), paceMs = 100, host = HOST } = {}) {
  const run = porchRun(house);
  mkdirSync(run, { recursive: true });
  const was = porchStanding(house, { probe, host });
  if (was.state === 'standing' && String(was.pid) === (env[PORCH_RAISING] ?? '').trim()) {
    writeFileSync(join(run, PORCH_STAND_OWED), `${was.pid}\n`);
    return { pid: was.pid, replaced: null, release: null, deferred: true };
  }
  rmSync(join(run, PORCH_STAND_OWED), { force: true });
  if (was.state === 'standing') {
    try { kill(was.pid, 'SIGTERM'); } catch { /* it went between the read and the stop */ }
    // clockless: E — the stopped keeper's death, by the kernel's word on its pid, wakes the stand; the pace only re-reads it, and no deadline gives up.
    while (probe(was.pid, null)) await new Promise(r => setTimeout(r, paceMs));
  }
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

const whyOf = error => String(error?.stderr || error?.message || error).replace(/\s+/g, ' ').trim().slice(0, 300);

/** A refused call lands `{refused, why}` on the record of the hand that made it; a door that refuses that write too leaves the log line. */
async function refusedOn(write, refused, error, say) {
  const why = whyOf(error);
  say(`${refused}: ${why}`);
  try { await write({ refused, why }); } catch (lost) { say(`${refused}: the refusal did not land (${whyOf(lost)})`); }
}

/** THE LAST GUARD: a stray rejection or throw lands on the keeper's own owner record, and the keeper stands on. */
export function guardKeeper(house, { proc = process, say = line => console.error(`porch: ${line}`) } = {}) {
  const path = join(porchRun(house), PORCH_OWNER);
  const write = fields => writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, 'utf8')), ...fields }));
  for (const event of ['unhandledRejection', 'uncaughtException']) proc.on(event, error => void refusedOn(write, event, error, say));
}

/** The raise hand as a shore event wakes it: a reconcile that rejects lands on the raise record, and the next whole one clears it. */
export function raiseHand({ reconcile, put, after, say = line => console.error(`vulcan-raise: ${line}`) }) {
  let refused = false;
  const once = async () => {
    await reconcile();
    if (refused) { await put(RAISE, { refused: '' }); refused = false; }
  };
  return () => once()
    .catch(error => { refused = true; return refusedOn(fields => put(RAISE, fields), 'raise-reconcile-broke', error, say); })
    .then(after)
    .catch(error => say(`the owed stand did not start (${whyOf(error)})`));
}

/** An env clear of the raise's word, so what it starts never reads as standing inside a raise. Pure. */
const outsideRaise = env => { const out = { ...env }; delete out[PORCH_RAISING]; return out; };
/** Whether a raise this keeper ran left its stand owed. */
export const standOwed = house => existsSync(join(porchRun(house), PORCH_STAND_OWED));
/** Run the stand a raise left owed, detached and outside that raise: it stops this keeper and starts the next. Answers whether one ran. */
export function restandOwed(house, { keeper = fileURLToPath(import.meta.url), env = process.env, start = spawn } = {}) {
  if (!standOwed(house)) return false;
  rmSync(join(porchRun(house), PORCH_STAND_OWED), { force: true });
  start(process.execPath, [keeper, 'stand'], { detached: true, stdio: ['ignore', 'inherit', 'inherit'], env: { ...outsideRaise(env), LAR_ROOT: house } }).unref?.();
  return true;
}

/** Answer one porch ask: start its body's witness, or land the refusal on its wake. The body's own breaths land through the witness. */
export async function porchAct(open, land, { launch = witnessBody, house, authFile, shore } = {}) {
  const put = fields => land(open.title, fields);
  let r;
  try { r = await launch(open.ask, { title: open.title, house, authFile, shore }); }
  catch (error) { return refusedOn(f => put({ breath: 'refused', ...f }), 'porch-act-refused', error, line => console.error(`porch: ${open.title}: ${line}`)); }
  if (!r.ok) await put(answerFields({ask:{}}, r));
  return r;
}

/** The standing keeper over one shore; `reconcile` reads it once and answers every open porch ask. */
export function porchKeeper({ shore, house, authFile, island = islandOfShore(shore), launch = witnessBody, records = s => shoreRecords(s, PORCH_DIRS), put = putAnswerOn(island), say = line => console.log(`porch: ${line}`) } = {}) {
  return shoreKeeper({ shore, records, select: fields => porchAskOf(fields, island), put, say, sweep: () => {},
    act: (open, land) => porchAct(open, land, { launch, house, authFile, shore }) });
}

/**
 * THE RAISE HAND STANDS BESIDE THE PORCH (lar:///ha.ka.ba/shrine/sprite/vulcan #/raise): the keeper stands on the host, outside
 * the vessel, so it answers Vulcan's raise proposal too (tools/vulcan-raise.mjs). A shore event on the streams or on Vulcan's
 * shrine wakes one raise reconcile; no clock decides.
 */
export const raiseWakes = filename => wakesMoved(filename) || raiseMoved(filename);
/** The checkout the keeper's own file rests in: the host checkout the raise hand reads its trunk and forge closure from. */
export const keeperCheckout = (keeper = fileURLToPath(import.meta.url)) => resolve(keeper, '..', '..');

/** A keeper that stands reads the rooms nobody lives in any more, and lands each end nobody heard. One that refuses keeps its room for the next stand. */
export async function closeRooms(house, shores, { rooms = lostRooms, close = closeLostRoom, hands = porchHands, say = line => console.log(`porch: ${line}`) } = {}) {
  for (const room of await rooms(house)) {
    try { await close(room, hands(room.title, room.island, { shore: shores.find(at => at.island === room.island)?.shore })); say(`${room.title}: its body and witness went with no end heard; the end landed and the room burned`); }
    catch (error) { say(`${room.title}: a lost room stays (${whyOf(error)})`); }
  }
}

/** A file event names the streams' shore (every other record never wakes the porch). */
export const wakesMoved = filename => typeof filename === 'string' && PORCH_DIRS.some(dir => filename === dir || filename.startsWith(`${dir}/`));

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
  const root = (process.env.LAR_ROOT ?? '').trim();
  if (root === '') { console.error('porch: HouseRootUnnamed: name the house root: LAR_ROOT=<house> node tools/porch-keeper.mjs'); process.exitCode = 2; }
  // The keeper's pid on stdout where one stands by the kernel's word, else nothing: the shims' `down` names it (never the pid file alone).
  else if (process.argv[2] === 'standing') { const at = porchStanding(resolve(root)); if (at.state === 'standing') console.log(at.pid); }
  else if (process.argv[2] === 'stand') {
    const r = await standPorch({ house: resolve(root) });
    if (r.deferred) console.error(`porch: keeper ${r.pid} runs this very raise, so it stands through it; it stands again on the new release once the raise has answered`);
    else if (r.dark) { console.error(`porch: dark (${r.dark}); its log rests at ${join(porchRun(resolve(root)), PORCH_LOG)}`); process.exitCode = 1; }
    else console.error(`porch: ${r.gone ? `keeper ${r.gone} read dark (gone); ` : ''}the keeper stands beside the raise (pid ${r.pid}${r.replaced ? `, replacing ${r.replaced}` : ''}; ${r.release ? `release ${r.release}` : 'no release cut: the host lares'}); its log rests at ${join(porchRun(resolve(root)), PORCH_LOG)}`);
  }
  else {
    const house = resolve(root), shores = porchShores(house, args);
    // THE ROOT SITES THE SHORE, NEVER THE DOOR: on the host, `lares` reaches the vessel's door with no house root named, and a
    // named root sends it looking for a host-run daemon (live, 2026-12-16: the answer put found no socket). The keeper reads the
    // root once for its shore and room; its answers and its bodies take the host CLI's own road to the door.
    delete process.env.LAR_ROOT;
    const keepers = shores.map(at => ({ ...at, keeper: porchKeeper({ ...at, house }), watcher: null }));
    const hands = hostHands({ checkout: keeperCheckout(), runDir: porchRun(house), house });
    const raise = raiseKeeper({ ...hands, yields: () => standOwed(house) });
    const raiseOnce = raiseHand({ reconcile: raise.reconcile, put: hands.put, after: () => restandOwed(house) });
    // THE CLAIM FOLLOWS THE WATCH: a keeper that will not stand never claims, so no stand reads it as standing.
    // Each shore wakes its own keeper; Vulcan's proposal rests on the forge's alone, and one shore still unprojected darkens no other.
    for (const at of keepers) {
      try { at.watcher = watchFolders(at.shore, (_event, filename) => { const moved = String(filename ?? ''); if (wakesMoved(moved)) void at.keeper.reconcile(); if (raiseWakes(moved)) raiseOnce(); }); }
      catch (error) { console.error(`porch: the shore ${at.shore} took no watch (${error.message}); stand the keeper again once the ${at.island} wiki projects there`); }
    }
    const standing = keepers.filter(at => at.watcher !== null);
    if (standing.length === 0) process.exitCode = 2;
    const claim = standing.length > 0 && claimPorch(house, { release: (process.env.PORCH_RELEASE ?? '').trim() || null });
    const held = claim?.ok === true;
    if (held) guardKeeper(house);
    else if (claim) { for (const at of standing) at.watcher.close(); console.error(`porch: porch-keeper-stands: keeper ${claim.held.pid} holds this house's porch (${join(porchRun(house), PORCH_OWNER)}); one keeper per house, and the next raise replaces it`); process.exitCode = 2; }
    if (held) { for (const at of standing) console.log(`porch: standing over ${at.shore} (island ${at.island})`); startLook({ house, checkout: keeperCheckout() }); raiseOnce(); await closeRooms(house, standing); await Promise.all(standing.map(at => at.keeper.reconcile())); }
  }
}
