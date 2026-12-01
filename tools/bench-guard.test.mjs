// bench-guard's table: a spirit's light checks (typecheck, syntax, named tool tests, one package's named vitest files) run;
// a paced verb (builds, installs, whole suites, e2e, the battery) refuses with the floor's cure; reads, data words and the
// main thread pass. mandate/floor-gate-1; the-spirits-see-their-work (operator, 2026-11-28).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { heavyVerb, decide, isSubAgent, REASON_HEAD, MAX_FILES, VESSEL } from './bench-guard.mjs';

// A workspace root (a pnpm-workspace.yaml stands there) and one package inside it: a bare script reads its cwd.
const WS = mkdtempSync(join(tmpdir(), 'bench-guard-ws-'));
writeFileSync(join(WS, 'pnpm-workspace.yaml'), "packages:\n  - 'packages/*'\n");
const PKG = join(WS, 'packages/lararium-node');
mkdirSync(PKG, { recursive: true });

const REFUSE = [
  ['pnpm install', 'pnpm install --offline --frozen-lockfile'],
  ['pnpm build', 'pnpm build'],
  ['pnpm -r build', 'pnpm -r build'],
  ['a filtered whole-package test', 'pnpm --filter @lararium/node test'],
  ['a whole-package vitest exec (no files)', 'pnpm --filter @lararium/node exec vitest run'],
  ['a vitest exec past MAX_FILES', `pnpm --filter @lararium/node exec vitest run ${Array.from({ length: MAX_FILES + 1 }, (_, i) => `tests/f${i}.test.ts`).join(' ')}`],
  ['a vitest exec over a directory', 'pnpm --filter @lararium/node exec vitest run tests/'],
  ['a vitest exec over a glob', "npx vitest run 'tests/*.test.ts'"],
  ['a vitest run over an e2e file', 'npx vitest run tests/e2e/boot.test.ts'],
  ['a vitest run under the e2e config', 'npx vitest run --config vitest.e2e.config.ts tests/a.test.ts'],
  ['a vitest run with coverage', 'npx vitest run --coverage tests/a.test.ts'],
  ['a vitest watch', 'npx vitest tests/a.test.ts'],
  ['a vitest exec across every package', 'pnpm -r exec vitest run tests/a.test.ts'],
  ['a tsc exec that emits', 'pnpm -C packages/lares-cli exec tsc -p tsconfig.json'],
  ['a tsc build mode', 'npx tsc -b --noEmit'],
  ['a tsc that writes a tsbuildinfo', 'tsc --noEmit --incremental -p tsconfig.json'],
  ['a build script with a colon', 'pnpm --filter @lararium/tw5 build:plugin'],
  ['an e2e script', 'pnpm --filter @lares/harness test:e2e'],
  ['npm run build', 'npm run build'],
  ['npm ci', 'npm ci'],
  ['npx vitest (no files)', 'npx vitest run'],
  ['bare vitest (no mode)', 'vitest tests/a.test.ts'],
  ['bare tsc that emits', 'tsc -p tsconfig.build.json'],
  ['node --test with no file (discovers every test)', 'node --test'],
  ['node --test over a glob', "node --test 'tools/*.test.mjs'"],
  ['node --test over a VESSEL file', `node --test tools/${[...VESSEL][0] ?? 'census-drill.test.mjs'}`],
  ['node --test outside tools/', 'node --test packages/x/a.test.mjs'],
  ['a built provision', 'node tools/provision-worktree.mjs /tmp/wt'],
  ['provision --existing', 'node tools/provision-worktree.mjs --existing .worktrees/x'],
  ['the bench gate', 'node tools/bench-gate.mjs'],
  ['the battery legs', 'node tools/battery-legs.mjs --legs build'],
  ['the bench runner itself', 'node tools/bench-run.mjs -- pnpm build'],
  ['the landing door', 'node tools/door.mjs abc123 land=true'],
  ['the battery', 'bash tools/battery.sh pnpm -r build'],
  ['witness-all by path', './tools/witness-all.sh --fast'],
  ['tree-clean-witness over the e2e sets', 'bash tools/tree-clean-witness.sh'],
  ['docker build', 'docker build -t x .'],
  ['docker buildx', 'docker buildx bake'],
  ['docker compose build', 'docker compose -f docker-compose.surface.yml build lares'],
  ['compose up --build', 'docker compose up --build -d'],
  ['the shim build', 'tools/lares-container.sh build'],
  ['a kukulu', 'lares rite kukulu branch=develop'],
  ['chained after reads', 'git status; cd packages/lares-cli && pnpm test'],
  ['under env and nice', 'LAR_ROOT=/tmp/x env nice pnpm test'],
  ['node --test (no file) under timeout', 'timeout 600 node --test'],
  ['under flock', 'flock /tmp/l pnpm build'],
  ['through xargs', 'echo a | xargs -I{} pnpm --filter {} test'],
  ['through find -exec', 'find . -name package.json -exec npm test \;'],
  ['inside bash -c', "bash -c 'cd x && pnpm build'"],
  ['inside a substitution', 'out=$(pnpm test 2>&1)'],
  ['through eval', 'eval pnpm build'],
  ['a heredoc fed to bash', 'bash <<EOF\npnpm -r build\nEOF'],
  ['unreadable naming pnpm', "pnpm test 'unterminated"],
];

/** A spirit checks its own work: each of these writes little or nothing, so it runs (the-spirits-see-their-work). */
const ADMIT = [
  ['a filtered typecheck', 'pnpm --filter @lararium/node typecheck'],
  ['a filtered tests typecheck', 'pnpm --filter @lararium/node typecheck:tests'],
  ['a typecheck by -C', 'pnpm -C packages/lararium-node typecheck'],
  ['a typecheck through run', 'pnpm --filter @lararium/node run typecheck'],
  ['a focused tsc exec (--noEmit writes nothing)', 'pnpm -C packages/lares-cli exec tsc --noEmit -p tsconfig.typecheck.json'],
  ['npx tsc --noEmit', 'npx tsc --noEmit -p tsconfig.tests.json'],
  ['bare tsc --noEmit, incremental off', 'tsc --noEmit --incremental false -p tsconfig.json'],
  ['a syntax check', 'node --check tools/bench-guard.mjs'],
  ['a syntax check of a paced tool (reads it, runs none of it)', 'node --check tools/provision-worktree.mjs'],
  ['node --test over a named tool file', 'node --test tools/stash-guard.test.mjs'],
  ['node --test over two named tool files', 'node --test tools/bench-guard.test.mjs tools/guards-teach.test.mjs'],
  ['node --test with a name pattern', 'node --test --test-name-pattern heavy tools/bench-guard.test.mjs'],
  ['node --test under timeout', 'timeout 600 node --test tools/x.test.mjs'],
  ['npx vitest over named files', 'npx vitest run tests/a.test.ts tests/b.test.ts'],
  ['a filtered vitest exec over a named file', 'pnpm --filter @lararium/node exec vitest run tests/x.test.ts'],
  ['a package test script over named files', 'pnpm --filter @lararium/node test -- tests/x.test.ts'],
  ['vitest --run with a name filter', 'npx vitest --run -t "seals" tests/a.test.ts'],
  ['vitest at MAX_FILES', `npx vitest run ${Array.from({ length: MAX_FILES }, (_, i) => `tests/f${i}.test.ts`).join(' ')}`],
  ['the typecheck witness (serial, --noEmit)', 'bash tools/typecheck-witness.sh'],
  ['the tests typecheck witness', 'tools/typecheck-tests-witness.sh'],
  ['tree-clean-witness --plan', 'bash tools/tree-clean-witness.sh --plan'],
];

const PASS = [
  ['git status', 'git status --short'],
  ['a grep for the word', 'grep -rn vitest packages/'],
  ['a quoted search', "rg 'pnpm test' docs/"],
  ['a log grep (data word in a flag value)', 'git log --grep vitest --oneline'],
  ['a cat of a bin path', 'cat node_modules/.bin/tsc'],
  ['a commit message naming a build', 'git commit -m "pnpm build now refuses for spirits"'],
  ['pnpm --version', 'pnpm --version'],
  ['tsc --version', 'tsc --version'],
  ['a source-only provision', 'node tools/provision-worktree.mjs --source-only .worktrees/x --branch spirit/x'],
  ['provision --help', 'node tools/provision-worktree.mjs --help'],
  ['bench-gate --list', 'node tools/bench-gate.mjs --list'],
  ['battery-legs --list', 'node tools/battery-legs.mjs --list'],
  ['battery --lock-path', 'bash tools/battery.sh --lock-path'],
  ['witness-all --list', 'bash tools/witness-all.sh --fast --list'],
  ['the disk guard', 'node tools/disk-guard.mjs'],
  ['a node one-liner', "node -e 'console.log(1)'"],
  ['a docker read', 'docker ps -a'],
  ['kukulu receipts', 'lares rite receipts rite=kukulu'],
  ['a heredoc that stays data', 'cat > note.md <<EOF\npnpm -r build\nEOF'],
  ['an unreadable line naming no heavy program', "echo 'unterminated"],
];

for (const [name, cmd] of REFUSE) test(`paced: ${name}`, () => assert.ok(heavyVerb(cmd, WS), cmd));
for (const [name, cmd] of ADMIT) test(`a spirit's own eyes: ${name}`, () => assert.equal(heavyVerb(cmd, WS), null, cmd));
for (const [name, cmd] of PASS) test(`light: ${name}`, () => assert.equal(heavyVerb(cmd, WS), null, cmd));

test('a bare package script reads its cwd: inside one package it runs, at the workspace root (every package) it paces', () => {
  for (const cmd of ['pnpm typecheck', 'pnpm typecheck:tests', 'pnpm test -- tests/x.test.ts', 'pnpm exec vitest run tests/x.test.ts']) {
    assert.equal(heavyVerb(cmd, PKG), null, `${cmd} inside a package`);
  }
  for (const cmd of ['pnpm typecheck', 'pnpm -r typecheck', 'pnpm test -- tests/x.test.ts', "pnpm --filter '@lararium/*' typecheck", 'pnpm --filter a --filter b typecheck']) {
    assert.ok(heavyVerb(cmd, WS), `${cmd} at the workspace root`);
  }
  assert.equal(heavyVerb('cd packages/lararium-node && pnpm typecheck', WS), null, 'a cd moves the cwd the script reads');
  assert.ok(heavyVerb('cd ../.. && pnpm typecheck', PKG), 'a cd back to the root paces again');
});

const SUB = { agent_id: 'a1b2', agent_type: 'general-purpose', cwd: '/w', tool_input: { command: 'pnpm test' } };
const MAIN = { session_id: 's', cwd: '/w', tool_input: { command: 'pnpm test' } };

test('RED: the harness marks a sub-agent by agent_id alone; agent_type without agent_id reads as the main thread', () => {
  assert.equal(isSubAgent(SUB), true);
  assert.equal(isSubAgent(MAIN), false);
  assert.equal(isSubAgent({ agent_type: 'x' }), false);
  assert.equal(isSubAgent({ agent_id: '' }), false);
});

test('decide refuses a sub-agent paced verb naming the floor cure (bench-run over the command, door for a landing) and the light runs; the familiar passes', () => {
  const out = decide(SUB, {});
  assert.equal(out.refuse, true);
  assert.ok(out.reason.startsWith(REASON_HEAD));
  assert.match(out.reason, /pono: .*join a wave .*lares msg .*node tools\/bench-run\.mjs -- pnpm test · in: \/w/s);
  assert.match(out.reason, /node tools\/door\.mjs <sha> land=true/);
  assert.match(out.reason, /your own eyes: .*typecheck.*node --test tools\/<file>\.test\.mjs.*vitest run/);
  assert.equal(decide(MAIN).refuse, false);
  assert.equal(decide({ ...SUB, tool_input: { command: 'git status' } }).refuse, false);
  assert.equal(decide({ ...SUB, tool_input: { command: 'node --test tools/bench-guard.test.mjs' } }).refuse, false);
  assert.equal(decide({ ...SUB, cwd: PKG, tool_input: { command: 'npx vitest run tests/a.test.ts' } }).refuse, false);
});

test('RED: the hook process exits 2 for a sub-agent heavy verb, 0 for the main thread, and fails closed only for a sub-agent', () => {
  const script = fileURLToPath(new URL('./bench-guard.mjs', import.meta.url));
  const run = (stdin) => spawnSync(process.execPath, [script], { input: stdin, encoding: 'utf8' });
  const refused = run(JSON.stringify(SUB));
  assert.equal(refused.status, 2);
  assert.ok(refused.stderr.startsWith(REASON_HEAD));
  assert.equal(run(JSON.stringify(MAIN)).status, 0);
  assert.equal(run('{ "agent_id": "x", not json, pnpm test').status, 2);
  assert.equal(run('{ not json, pnpm test').status, 0);
});

test('the bench guard reaches every session: the home hook script stands, and every script the checkout\'s own hooks name stands', async () => {
  const { existsSync, readFileSync } = await import('node:fs');
  const at = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
  // THE HOME ROW's seating rides packages/lares-cli/tests/reality-tunnel.test.ts (the hook script path it names); here the script stands.
  assert.ok(existsSync(at('packages/lares-cli/.claude-plugin/hooks/lares-bench-guard-hook.mjs')));
  // THE HOME ROWS seat the bench and stash guards (`lares rite tend`), so the checkout's own settings may name none; every
  // script they do name stands.
  const settings = JSON.parse(readFileSync(at('.claude/settings.json'), 'utf8'));
  const commands = (settings.hooks?.PreToolUse ?? []).filter((h) => h.matcher === 'Bash').flatMap((h) => h.hooks.map((x) => x.command));
  for (const c of commands) { const script = /tools\/[\w.-]+\.mjs/.exec(c)?.[0]; assert.ok(script && existsSync(at(script)), c); }
});

test('the home hook hands a call to the checkout\'s bench guard, and passes where the project carries none', async () => {
  const hook = fileURLToPath(new URL('../packages/lares-cli/.claude-plugin/hooks/lares-bench-guard-hook.mjs', import.meta.url));
  const { guardFor } = await import(hook);
  const repo = mkdtempSync(join(tmpdir(), 'bench-guard-home-'));
  mkdirSync(join(repo, 'tools'), { recursive: true });
  mkdirSync(join(repo, 'a', 'b'), { recursive: true });
  writeFileSync(join(repo, 'tools', 'bench-guard.mjs'), "let r='';process.stdin.on('data',(c)=>{r+=c});process.stdin.on('end',()=>{process.stderr.write('stub saw '+JSON.parse(r).tool_input.command);process.exit(2)});\n");
  assert.equal(guardFor('', join(repo, 'a', 'b')), join(repo, 'tools', 'bench-guard.mjs'));
  assert.equal(guardFor(repo, '/'), join(repo, 'tools', 'bench-guard.mjs'));
  const elsewhere = mkdtempSync(join(tmpdir(), 'bench-guard-none-'));
  assert.equal(guardFor('', elsewhere), null);
  const call = JSON.stringify({ agent_id: 'a1', tool_input: { command: 'pnpm build' }, cwd: join(repo, 'a') });
  const env = { ...process.env, CLAUDE_PROJECT_DIR: '' };
  const r = spawnSync(process.execPath, [hook], { input: call, encoding: 'utf8', env });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /stub saw pnpm build/);
  const passes = spawnSync(process.execPath, [hook], { input: JSON.stringify({ tool_input: { command: 'pnpm build' }, cwd: elsewhere }), encoding: 'utf8', env });
  assert.equal(passes.status, 0);
});

test('a marked seat enters its own bench through its held floor, while outside benches and raises refuse', () => {
  const env = { LARES_SEAT: 'mu#2', LARES_SEAT_BENCH: WS };
  const check = (command, cwd = WS, marks = env) => decide({ ...SUB, cwd, tool_input: { command } }, marks);
  assert.equal(check('node tools/bench-run.mjs --holder mu#2 -- pnpm build').refuse, false);
  assert.equal(check('node tools/bench-run.mjs --holder mu#2 -- pnpm build', PKG).refuse, false);
  for (const command of ['pnpm build', 'node tools/bench-run.mjs -- pnpm build', 'node tools/bench-run.mjs --holder other -- pnpm build', 'node tools/bench-run.mjs --holder mu#2 --ref abc -- pnpm build', 'node tools/bench-run.mjs --holder mu#2 -- docker build .', 'node tools/bench-run.mjs --holder mu#2 -- lares rite kukulu', 'node tools/bench-run.mjs --holder mu#2 -- node tools/door.mjs abc land=true']) assert.equal(check(command).refuse, true, command);
  assert.equal(check('node tools/bench-run.mjs --holder mu#2 -- pnpm build', tmpdir()).refuse, true);
  assert.equal(check('node tools/bench-run.mjs --holder mu#2 -- pnpm build', WS, { LARES_SEAT: 'mu#2' }).refuse, true);
  assert.match(check('pnpm build').reason, /--holder 'mu#2'/);
  assert.ok(check('pnpm build').reason.includes(WS));
});
