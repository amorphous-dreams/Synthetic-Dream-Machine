// bench-run — one metered heavy run admitted by headroom: bytes decide the stop, the receipt lands in the ledger (or mirror).
// RED-FIRST: written by floor-warden#2 (mandate/floor-gate-1), run by the familiar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { admits, awaitAdmission, benchCommand, coresOf, headroom, meteredRun, othersOf, parseArgs, remainingOf, removeBench, reserve, stopVerdict, sweepGone, verdictOf, BENCH_GB, DEFAULT_BUDGET_GB, STOPPED_EXIT } from './bench-run.mjs';
import { writeFileSync } from 'node:fs';
import { exited, floorEnv } from './floor-test-kit.mjs';

const TOOL = fileURLToPath(new URL('./bench-run.mjs', import.meta.url));
const G = 1024 ** 3;
const scratchEnv = () => { const d = mkdtempSync(join(tmpdir(), 'floor-run-')); return { d, env: floorEnv(join(d, 'lock'), { LARES_BIN: '/nonexistent/lares' }) }; };

test('RED: the stop verdict stops only below the floor, even after the budget has passed', () => {
  const b = { budgetBytes: 4 * G, floorBytes: 35 * G };
  assert.equal(stopVerdict({ free0: 90 * G, freeNow: 87 * G, ...b }), null);
  assert.equal(stopVerdict({ free0: 90 * G, freeNow: 85.9 * G, ...b }), null);
  assert.equal(stopVerdict({ free0: 38 * G, freeNow: 34.9 * G, ...b }), 'floor');
  assert.equal(stopVerdict({ free0: null, freeNow: null, ...b }), null);
});

test('RED: parseArgs takes the command after --, the 4G default budget, and refuses a bad budget or a missing command', () => {
  const o = parseArgs(['--holder', 'hoao', '--', 'pnpm', 'build']);
  assert.deepEqual(o.command, ['pnpm', 'build']);
  assert.equal(o.holder, 'hoao');
  assert.throws(() => parseArgs(['--ticket', 'a@1234567', '--', 'x']), /unknown argument --ticket/); // the ticket ledger burned
  assert.equal(o.budgetGb, DEFAULT_BUDGET_GB);
  assert.equal(DEFAULT_BUDGET_GB, 4);
  assert.throws(() => parseArgs(['pnpm', 'build']), /after --/);
  assert.throws(() => parseArgs(['--budget-gb', '0', '--', 'x']), /positive/);
});

test('RED: a run whose C: readings fall below the floor stops its whole group and reads STOPPED', async () => {
  const d = mkdtempSync(join(tmpdir(), 'floor-run-grp-'));
  const grandchild = join(d, 'grandchild-survived');
  // The first reading takes the baseline; every later reading has dropped 5G. The pace runs fast here: it paces, never decides.
  let reads = 0;
  const readFree = () => (reads++ === 0 ? 38 * G : 33 * G);
  const r = await meteredRun(['bash', '-c', `(sleep 30; touch ${grandchild}) & wait`], { budgetBytes: 4 * G, floorBytes: 35 * G, readFree, pace: 20, grace: 200, say: () => {} });
  assert.equal(r.stopped, 'floor');
  assert.equal(verdictOf(r), 'STOPPED');
  assert.equal(r.cDropBytes, 5 * G);
  assert.ok(!existsSync(grandchild), 'the stop reached the whole process group');
});

test('RED: a green run reports its code; a red one reads RED', async () => {
  const quiet = { budgetBytes: 4 * G, floorBytes: 35 * G, readFree: () => null, say: () => {} };
  const green = await meteredRun(['true'], quiet);
  assert.equal(verdictOf(green), 'GREEN');
  const red = await meteredRun(['bash', '-c', 'exit 3'], quiet);
  assert.equal(red.code, 3);
  assert.equal(verdictOf(red), 'RED');
});

/** A fake `lares`: it records its argv (one per line) to $FAKE_LOG, then runs the command after `--` and exits with its code,
 *  or with $FAKE_EXIT where named (the floor's own 65). */
function fakeLares(d) {
  const bin = join(d, 'lares.mjs');
  writeFileSync(bin, "import { spawnSync } from 'node:child_process'; import { writeFileSync } from 'node:fs';\n" +
    "const a = process.argv.slice(2); writeFileSync(process.env.FAKE_LOG, a.join('\\n'));\n" +
    "if (process.env.FAKE_EXIT) process.exit(Number(process.env.FAKE_EXIT));\n" +
    "const c = a.slice(a.indexOf('--') + 1); process.exit(spawnSync(c[0], c.slice(1), { stdio: 'inherit' }).status ?? 1);\n");
  return bin;
}

// THE SHIM (floor-in-the-wiki#3): bench-run forwards to `lares floor run` for one landing, its CLI surface and exit codes kept.
test('RED: the shim forwards its words to `lares floor run`: holder, ref and a named budget before the bare --, the command as written', () => {
  const { d, env } = scratchEnv();
  const log = join(d, 'argv');
  const e = { ...env, LARES_BIN: fakeLares(d), FAKE_LOG: log };
  const r = spawnSync(process.execPath, [TOOL, '--holder', 'lares-alpha#00001', '--ref', 'spirit/x', '--budget-gb', '3', '--', 'bash', '-c', 'echo inside; exit 0'], { encoding: 'utf8', env: e });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /inside/);
  assert.deepEqual(readFileSync(log, 'utf8').split('\n'), ['floor', 'run', 'holder=lares-alpha#00001', 'ref=spirit/x', 'budget=3', '--', 'bash', '-c', 'echo inside; exit 0']);
  spawnSync(process.execPath, [TOOL, '--', 'true'], { env: e });
  assert.deepEqual(readFileSync(log, 'utf8').split('\n').slice(0, 3), ['floor', 'run', `holder=${userInfo().username}`], 'an unnamed budget leaves the floor config to decide');
  assert.ok(!readFileSync(log, 'utf8').includes('budget='));
  assert.ok(!existsSync(join(d, '.floor')), 'the shim takes no battery lock');
});

test('RED: the shim keeps the exit codes: the command\'s own, 65 below the disk floor, 2 usage, 64 where no lares answers', () => {
  const { d, env } = scratchEnv();
  const e = { ...env, LARES_BIN: fakeLares(d), FAKE_LOG: join(d, 'argv') };
  assert.equal(spawnSync(process.execPath, [TOOL, '--', 'bash', '-c', 'exit 5'], { env: e }).status, 5);
  assert.equal(spawnSync(process.execPath, [TOOL, '--', 'true'], { env: { ...e, FAKE_EXIT: '65' } }).status, STOPPED_EXIT);
  assert.equal(spawnSync(process.execPath, [TOOL, 'pnpm', 'build'], { env: e }).status, 2);
  const dark = spawnSync(process.execPath, [TOOL, '--', 'touch', join(d, 'ran')], { encoding: 'utf8', env: { ...e, LARES_BIN: join(d, 'no-such-lares.mjs') } });
  assert.equal(dark.status, 64);
  assert.match(dark.stderr, /REFUSED/);
  assert.ok(!existsSync(join(d, 'ran')), 'the command ran outside the floor');
  assert.equal(STOPPED_EXIT, 65);
});

// THE SHARED BYTE FLOOR (operator, 2026-11-25). RED-FIRST: written by floor-wright#1, run by the familiar.
test('RED: a lone run always admits; a run beside another admits only where C: less both budgets holds the 35G floor', () => {
  const b = { floorBytes: 35 * G, budgetBytes: 4 * G };
  assert.equal(admits({ freeNow: 36 * G, ...b, others: [] }), true);
  // Hermetic: every reading rides in as an argument; the other run took its baseline at the same free bytes (4G unspent).
  assert.equal(admits({ freeNow: 44 * G, ...b, others: [{ free0: 44 * G, budgetBytes: 4 * G }] }), true);   // 44 - 4 - 4 = 36
  assert.equal(admits({ freeNow: 42 * G, ...b, others: [{ free0: 42 * G, budgetBytes: 4 * G }] }), false);  // 42 - 4 - 4 = 34, past the floor
  const other = { free0: 44 * G, budgetBytes: 4 * G };
  assert.equal(admits({ freeNow: null, ...b, others: [other] }), true);     // no C: here: unmetered
});

test('RED: the other run counts only its unspent budget: bytes it already wrote sit in the free reading', () => {
  const other = { free0: 50 * G, budgetBytes: 4 * G };
  assert.equal(remainingOf(other, 48 * G), 2 * G);
  assert.equal(remainingOf(other, 40 * G), 0);
  assert.equal(admits({ freeNow: 43 * G, floorBytes: 35 * G, budgetBytes: 4 * G, others: [{ ...other, free0: 47 * G }] }), true); // spent 4G, remaining 0: 43 - 4 >= 35
});

// THE HEADROOM (no count of runs stands). RED-FIRST: written by floor-wright#2, run by the familiar.
test('RED: no count decides: five small runs beside a sixth admit where the bytes and the cores hold them', () => {
  const others = Array.from({ length: 5 }, () => ({ free0: 100 * G, budgetBytes: 1 * G }));
  assert.equal(headroom({ freeNow: 100 * G, floorBytes: 35 * G, budgetBytes: 1 * G, others, load: 2, cores: 16 }), null);
  // The bytes refuse once the unspent budgets would carry C: past the floor: five runs that took at 40G, none spent, 40 - 1 - 5 = 34.
  const fresh = Array.from({ length: 5 }, () => ({ free0: 40 * G, budgetBytes: 1 * G }));
  assert.match(headroom({ freeNow: 40 * G, floorBytes: 35 * G, budgetBytes: 1 * G, others: fresh, load: 2, cores: 16 }), /past the 35\.00G floor/);
});

test('RED: the cores read the load: beside another run the load must stand under the cores, each live run counting at least one', () => {
  const one = [{ free0: 100 * G, budgetBytes: 1 * G }];
  const b = { freeNow: 100 * G, floorBytes: 35 * G, budgetBytes: 1 * G };
  assert.equal(headroom({ ...b, others: one, load: 3.5, cores: 4 }), null);
  assert.match(headroom({ ...b, others: one, load: 4.2, cores: 4 }), /the load reads 4\.20 against 4 cores/);
  // The load average trails a fresh run: three live runs on a quiet box still count three cores.
  const three = [...one, ...one, ...one];
  assert.match(headroom({ ...b, others: three, load: 0.1, cores: 3 }), /the load reads 3\.00 against 3 cores/);
  // A lone run admits on any reading.
  assert.equal(headroom({ ...b, others: [], load: 99, cores: 1 }), null);
  assert.equal(coresOf({}, 8), 8);
  assert.equal(coresOf({ LARES_FLOOR_LOAD_PER_CORE: '1.5' }, 8), 12);
  assert.throws(() => coresOf({ LARES_FLOOR_LOAD_PER_CORE: 'many' }, 8), /non-negative/);
});

test('RED: othersOf reads live reservations keyed by each run\'s pid; a gone pid and its own key read as none', () => {
  const d = mkdtempSync(join(tmpdir(), 'floor-runs-'));
  writeFileSync(join(d, 'run-111.json'), JSON.stringify({ pid: 111, free0: 50 * G, budgetBytes: 4 * G }));
  writeFileSync(join(d, 'run-222.json'), JSON.stringify({ pid: 222, free0: 50 * G, budgetBytes: 3 * G }));
  writeFileSync(join(d, 'run-333.lock'), '');
  const alive = (pid) => pid === 111;
  assert.deepEqual(othersOf(d, 222, alive).map((o) => o.key), [111]);
  assert.deepEqual(othersOf(d, 111, alive), []);   // run 222's pid is gone, run 111 is its own
  assert.deepEqual(othersOf(join(d, 'absent'), 111, alive), []);
  sweepGone(d, alive);
  assert.deepEqual(readdirSync(d).sort(), ['run-111.json'], 'the gone runs\' leavings swept, the live one standing');
});

test('RED: reserve writes this run\'s reservation by its own key, beside another run\'s, and its release removes only its own', () => {
  const d = mkdtempSync(join(tmpdir(), 'floor-resv-'));
  const mine = reserve(d, 4242, { pid: 4242, free0: 1, budgetBytes: 2 });
  const theirs = reserve(d, 5151, { pid: 5151, free0: 9, budgetBytes: 9 });
  assert.deepEqual(readdirSync(d).sort(), ['run-4242.json', 'run-5151.json']);
  mine();
  assert.deepEqual(readdirSync(d), ['run-5151.json']);
  assert.equal(JSON.parse(readFileSync(join(d, 'run-5151.json'), 'utf8')).free0, 9);
  theirs();
});

test('RED: a run waits until the readings admit it: the first reading refuses, a later reading past the freed bytes admits', async () => {
  const d = mkdtempSync(join(tmpdir(), 'floor-wait-'));
  writeFileSync(join(d, 'run-111.json'), JSON.stringify({ pid: process.pid, free0: 42 * G, budgetBytes: 4 * G }));
  const reads = [42 * G, 42 * G, 44 * G]; // the third reading carries C: back up (the other run freed bytes)
  const said = [];
  await awaitAdmission({ floorDir: d, key: 222, floorBytes: 35 * G, budgetBytes: 4 * G, readFree: () => reads.shift() ?? 44 * G, readLoad: () => 0, cores: 64, pace: 1, say: (s) => said.push(s) });
  assert.equal(reads.length, 0, 'it read until the bytes admitted');
  assert.equal(said.length, 1);
  assert.match(said[0], /run 222 waits: .*past the 35\.00G floor/);
});

// THE EPHEMERAL BENCH: a proof needs no standing worktree. RED-FIRST: written by floor-wright#2, run by the familiar.
test('RED: --ref budgets the bench beside the run: 4G plus the measured 2G bench, unless --budget-gb names another', () => {
  assert.equal(BENCH_GB, 2);
  const o = parseArgs(['--ref', 'origin/develop', '--', 'node', 'tools/bench-gate.mjs']);
  assert.equal(o.ref, 'origin/develop');
  assert.equal(o.budgetGb, DEFAULT_BUDGET_GB + BENCH_GB);
  assert.equal(parseArgs(['--ref', 'x', '--budget-gb', '9', '--', 'y']).budgetGb, 9);
});

test('RED: a bench run adds a worktree at the ref, provisions it by the floor\'s own tool, runs inside it, and leaves nothing standing', async () => {
  const d = mkdtempSync(join(tmpdir(), 'floor-bench-'));
  const repo = join(d, 'repo'); mkdirSync(join(repo, 'tools'), { recursive: true });
  const git = (...a) => { const r = spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
  git('init', '-q');
  // A provisioner stub that marks the tree it provisions; the ref also carries a refusing one, which the bench never runs.
  writeFileSync(join(repo, 'tools', 'provision-worktree.mjs'), "import { writeFileSync } from 'node:fs'; import { join } from 'node:path'; if (process.argv[2] !== '--existing') process.exit(9); writeFileSync(join(process.argv[3], 'provisioned'), 'yes\\n');\n");
  const floorTool = join(d, 'floor-provision.mjs'); writeFileSync(floorTool, readFileSync(join(repo, 'tools', 'provision-worktree.mjs'), 'utf8'));
  // The ref's own provisioner refuses, as an older floor's guard does; the bench never runs it.
  writeFileSync(join(repo, 'tools', 'provision-worktree.mjs'), 'process.exit(64);');
  git('add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'stub');
  const head = git('rev-parse', 'HEAD');
  const bench = join(d, 'floor', 'bench-1');
  const out = join(d, 'out');
  const r = await meteredRun(benchCommand(repo, bench, head, ['bash', '-c', `cat provisioned > ${out}; git rev-parse HEAD >> ${out}`], floorTool), { budgetBytes: 4 * G, floorBytes: 0, readFree: () => null, say: () => {} });
  assert.equal(r.code, 0);
  assert.deepEqual(readFileSync(out, 'utf8').trim().split('\n'), ['yes', head]);
  removeBench(repo, bench);
  assert.ok(!existsSync(bench), 'the bench left with its run');
  assert.doesNotMatch(git('worktree', 'list'), /bench-1/);
});
