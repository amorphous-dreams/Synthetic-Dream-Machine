// bench-run — the forwarding shim: its words reach `lares floor run` as written, its exit codes stand. The fold it held
// (admission, meter, stop, bench) moved with its tests to floor-core and floor-gate. RED-FIRST: floor-warden#2, floor-in-the-wiki#3.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, BENCH_GB, DEFAULT_BUDGET_GB, STOPPED_EXIT } from './bench-run.mjs';
import { floorEnv } from './floor-test-kit.mjs';

const TOOL = fileURLToPath(new URL('./bench-run.mjs', import.meta.url));
const scratchEnv = () => { const d = mkdtempSync(join(tmpdir(), 'floor-run-')); return { d, env: floorEnv({ LARES_BIN: '/nonexistent/lares' }) }; };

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

test('RED: --ref budgets the bench beside the run: 4G plus the measured 2G bench, unless --budget-gb names another', () => {
  assert.equal(BENCH_GB, 2);
  const o = parseArgs(['--ref', 'origin/develop', '--', 'node', 'tools/bench-gate.mjs']);
  assert.equal(o.ref, 'origin/develop');
  assert.equal(o.budgetGb, DEFAULT_BUDGET_GB + BENCH_GB);
  assert.equal(parseArgs(['--ref', 'x', '--budget-gb', '9', '--', 'y']).budgetGb, 9);
});
