import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const quiet = () => {};

// ONE KEEPER PER HOUSE (porch.stands.beside-each-raise): the owner record under run/porch, read by the kernel's word; no clock.
import { claimKeeper, keeperStanding, standKeeper, stopKeeper, porchRun, PORCH_OWNER, PORCH_LOG } from './raise-stand.mjs';
import { laresCall } from './porch-launch.mjs';
import { readFile, symlink } from 'node:fs/promises';
test('a keeper claims an empty porch, refuses a living other keeper, and replaces a dead one', async () => {
  const house = await mkdtemp(join(tmpdir(), 'porch-claim-'));
  try {
    assert.deepEqual(keeperStanding(house), { state: 'dark', why: 'no keeper stood' });
    const alive = new Set([101]);
    const probe = pid => alive.has(pid);
    assert.equal(claimKeeper(house, { pid: 101, start: '7', host: 'h', probe }).ok, true);
    assert.equal(keeperStanding(house, { probe, host: 'h' }).state, 'standing');
    const second = claimKeeper(house, { pid: 202, start: '9', host: 'h', probe });
    assert.equal(second.ok, false, 'a second keeper never stands beside a living one');
    assert.equal(second.held.pid, 101);
    alive.delete(101);
    assert.equal(keeperStanding(house, { probe, host: 'h' }).state, 'dark', 'a dead keeper reads dark');
    assert.equal(claimKeeper(house, { pid: 202, start: '9', host: 'h', probe }).ok, true, 'a dead keeper\'s record gives way');
    assert.equal(JSON.parse(await readFile(join(porchRun(house), PORCH_OWNER), 'utf8')).pid, 202);
    assert.equal(keeperStanding(house, { probe: () => true, host: 'other' }).state, 'dark', 'another host\'s record reads dark by name');
  } finally { await rm(house, { recursive: true, force: true }); }
});
test('the stand stops the living keeper, then starts one detached on the release cli/current names, its log in run/porch', async () => {
  const house = await mkdtemp(join(tmpdir(), 'porch-stand-'));
  try {
    const release = join(house, 'cli', 'abc123');
    await mkdir(join(release, 'packages', 'lares-cli', 'bin'), { recursive: true });
    await writeFile(join(release, 'packages', 'lares-cli', 'bin', 'lares.mjs'), '');
    await symlink('abc123', join(house, 'cli', 'current'));
    const alive = new Set([101]);
    claimKeeper(house, { pid: 101, start: '7', host: 'h', probe: pid => alive.has(pid) });
    await writeFile(join(porchRun(house), PORCH_LOG), 'the last raise\'s lines\n');
    const killed = [], started = [];
    const r = await standKeeper({ house, keeper: '/k/raise-keeper.mjs', env: { PATH: '/bin' }, host: 'h', paceMs: 1,
      probe: pid => alive.has(pid), kill: (pid, sig) => { killed.push([pid, sig]); alive.delete(pid); },
      start: (cmd, argv, opts) => { started.push({ cmd, argv, opts }); return { pid: 303, unref() {} }; } });
    assert.deepEqual(killed, [[101, 'SIGTERM']]);
    assert.equal(r.replaced, 101);
    assert.equal(r.pid, 303);
    assert.equal(started.length, 1);
    assert.deepEqual(started[0].argv, ['/k/raise-keeper.mjs']);
    assert.equal(started[0].opts.detached, true);
    assert.equal(started[0].opts.env.LAR_ROOT, house);
    assert.equal(started[0].opts.env.PORCH_RELEASE, r.release);
    assert.equal(started[0].opts.env.LARES_BIN, join(r.release, 'packages', 'lares-cli', 'bin', 'lares.mjs'));
    assert.match(r.release, /abc123$/);
    assert.equal(await readFile(join(porchRun(house), PORCH_LOG), 'utf8'), '', 'the stand truncates the last keeper\'s log');
    const quiet = await standKeeper({ house: await mkdtemp(join(tmpdir(), 'porch-cold-')), keeper: '/k', env: {}, probe: () => false, start: () => ({ pid: 9 }) });
    assert.equal(quiet.replaced, null);
    assert.equal(quiet.release, null, 'no release cut: the keeper takes the host lares');
  } finally { await rm(house, { recursive: true, force: true }); }
});
test('RED: a hand calls the release its stand named while it stands, then the one the house runs now, else the host lares', () => {
  const env = { LARES_BIN: '/h/cli/old/lares.mjs', LAR_ROOT: '/h' }, current = '/h/cli/current/packages/lares-cli/bin/lares.mjs';
  assert.deepEqual(laresCall(env, () => true), [process.execPath, ['/h/cli/old/lares.mjs']]);
  assert.deepEqual(laresCall(env, path => path === current), [process.execPath, [current]], 'a raise cleared the old release');
  assert.deepEqual(laresCall(env, () => false), ['lares', []]);
  assert.deepEqual(laresCall({}), ['lares', []]);
});

// THE RAISE NEVER ENDS THE KEEPER THAT RUNS IT (raise-leaves-halves-begun): the raise's tail stands the porch from inside the rite the
// keeper's own raise hand runs, so a SIGTERM there ends the hand before the rite lands its halves.
import { standOwed, restandOwed } from './raise-stand.mjs';
import { PORCH_RAISING } from './vulcan-hands.mjs';
test('RED: a stand called from inside the standing keeper\'s own raise stops nothing and leaves the stand owed; the keeper runs it once its raise has answered', async () => {
  const house = await mkdtemp(join(tmpdir(), 'porch-owed-'));
  try {
    const probe = pid => pid === 101;
    claimKeeper(house, { pid: 101, start: '7', host: 'h', probe });
    const ports = { house, keeper: '/k/raise-keeper.mjs', host: 'h', paceMs: 1, probe, kill: () => assert.fail('the keeper that runs the raise never stops under it'), start: () => assert.fail('no second keeper starts') };
    const r = await standKeeper({ ...ports, env: { [PORCH_RAISING]: '101' } });
    assert.deepEqual([r.deferred, r.pid], [true, 101]);
    assert.equal(standOwed(house), true);
    const started = [];
    assert.equal(restandOwed(house, { keeper: '/k/raise-keeper.mjs', env: { PATH: '/bin', [PORCH_RAISING]: '101' }, start: (cmd, argv, opts) => { started.push({ argv, opts }); return { unref() {} }; } }), true);
    assert.deepEqual(started[0].argv, ['/k/raise-keeper.mjs', 'stand']);
    assert.equal(started[0].opts.detached, true);
    assert.equal(started[0].opts.env.LAR_ROOT, house);
    assert.equal(started[0].opts.env[PORCH_RAISING], undefined, 'the owed stand runs outside the raise, so it stops the keeper');
    assert.equal(standOwed(house), false);
    assert.equal(restandOwed(house, { start: () => assert.fail('nothing owed starts nothing') }), false);
  } finally { await rm(house, { recursive: true, force: true }); }
});
test('CONTROL: a raise another keeper or a hand runs still replaces the standing keeper, and the word never rides into the new one', async () => {
  const house = await mkdtemp(join(tmpdir(), 'porch-other-'));
  try {
    const alive = new Set([101]), probe = pid => alive.has(pid), started = [];
    claimKeeper(house, { pid: 101, start: '7', host: 'h', probe });
    const r = await standKeeper({ house, keeper: '/k', host: 'h', paceMs: 1, probe, env: { [PORCH_RAISING]: '99' }, kill: pid => alive.delete(pid), start: (_c, _a, opts) => { started.push(opts); return { pid: 303 }; } });
    assert.equal(r.replaced, 101);
    assert.equal(started[0].env[PORCH_RAISING], undefined);
  } finally { await rm(house, { recursive: true, force: true }); }
});
// A KEEPER NEVER FALLS ON ONE REFUSED CALL: each hand answers its refusal on its record, and the keeper stands.
import { EventEmitter } from 'node:events';
import { guardKeeper } from './raise-stand.mjs';
import { raiseHand } from './raise-keeper.mjs';
test('a raise reconcile that rejects lands on the raise record, and the next whole one clears it', async () => {
  let fail = true; const puts = [], after = [];
  const hand = raiseHand({ reconcile: async () => { if (fail) throw new Error('put refused'); }, put: async (...a) => { puts.push(a); }, after: () => after.push(1), say: quiet });
  await hand();
  fail = false; await hand(); await hand();
  assert.deepEqual(puts.map(([, fields]) => fields), [{refused:'raise-reconcile-broke', why:'put refused'}, {refused:''}]);
  assert.equal(after.length, 3, 'the owed stand runs after a broken reconcile too');
  await raiseHand({ reconcile: async () => { throw new Error('x'); }, put: async () => { throw new Error('door down'); }, after: () => { throw new Error('no spawn'); }, say: quiet })();
});

test('the process guard writes a stray rejection or throw on the owner record and carries on', async () => {
  const house = await mkdtemp(join(tmpdir(), 'porch-guard-'));
  try {
    claimKeeper(house, { pid: 101, start: '7', host: 'h' });
    const proc = new EventEmitter();
    guardKeeper(house, { proc, say: quiet });
    for (const [event, words] of [['unhandledRejection', 'orphaned'], ['uncaughtException', 'thrown']]) {
      proc.emit(event, new Error(words));
      const record = JSON.parse(await readFile(join(porchRun(house), PORCH_OWNER), 'utf8'));
      assert.deepEqual([record.pid, record.refused, record.why], [101, event, words]);
    }
  } finally { await rm(house, { recursive: true, force: true }); }
});

test('a stand whose keeper dies before claiming reads dark, and names the dead one it replaced', async () => {
  const house = await mkdtemp(join(tmpdir(), 'porch-stillborn-'));
  try {
    claimKeeper(house, { pid: 101, start: '7', host: 'h', probe: () => false });
    const r = await standKeeper({ house, keeper: '/k', env: {}, host: 'h', paceMs: 1, probe: () => false, start: () => ({ pid: 303 }) });
    assert.deepEqual([r.gone, r.dark], [101, 'keeper 303 gone before it claimed the porch']);
  } finally { await rm(house, { recursive: true, force: true }); }
});

test('stopKeeper ends the keeper the owner record names and waits for the kernel to read it gone; with none standing it signals nothing', async () => {
  const house = await mkdtemp(join(tmpdir(), 'porch-stop-'));
  try {
    const killed = [];
    assert.equal(await stopKeeper({ house, kill: pid => killed.push(pid) }), null);
    await mkdir(porchRun(house), { recursive: true });
    await writeFile(join(porchRun(house), PORCH_OWNER), JSON.stringify({ pid: 4242, start: '1', host: 'h' }));
    let alive = 3;
    const was = await stopKeeper({ house, host: 'h', paceMs: 1, probe: () => alive-- > 0, kill: (pid, sig) => killed.push(`${pid} ${sig}`) });
    assert.equal(was, 4242);
    assert.deepEqual(killed, ['4242 SIGTERM']);
  } finally { await rm(house, { recursive: true, force: true }); }
});
