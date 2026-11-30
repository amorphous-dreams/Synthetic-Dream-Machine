// The Codex and Copilot bench-guard adapters: each reads its host's hook JSON, marks a call under the lane scratch as a tasked
// seat (agent_id), hands it to the guard of the checkout, and answers in the host's refusal shape. A stub guard stands in for
// the table (bench-guard.test.mjs reads the table itself): it refuses (exit 2) exactly where `agent_id` rides.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { claudeShape, inScratch, seatMark } from '../packages/lares-cli/.claude-plugin/hooks/lares-bench-guard-host.mjs';

const HOOKS = fileURLToPath(new URL('../packages/lares-cli/.claude-plugin/hooks/', import.meta.url));
const STUB = "let r='';process.stdin.on('data',(c)=>{r+=c});process.stdin.on('end',()=>{const i=JSON.parse(r);if(i.agent_id){process.stderr.write('stub refuses '+i.tool_input.command);process.exit(2)}process.exit(0)});\n";
const scratch = join(userInfo().homedir, '.lares-scratch');

function checkout(under) {
  const root = mkdtempSync(join(under, 'hosts-test-'));
  mkdirSync(join(root, 'tools'));
  writeFileSync(join(root, 'tools', 'bench-guard.mjs'), STUB);
  return root;
}
mkdirSync(scratch, { recursive: true });
const seat = checkout(scratch);
const familiar = checkout(tmpdir());
test.after(() => { rmSync(seat, { recursive: true, force: true }); rmSync(familiar, { recursive: true, force: true }); });

const bare = () => { const env = { ...process.env }; delete env.LARES_SEAT; return env; };
const run = (script, input, env = bare()) => spawnSync(process.execPath, [join(HOOKS, script)], { input: JSON.stringify(input), encoding: 'utf8', env });
const codex = (cwd, command, tool = 'Bash', env) => run('lares-bench-guard-codex-hook.mjs', { cwd, tool_name: tool, tool_input: { command } }, env);
const copilot = (cwd, command, tool = 'bash') => run('lares-bench-guard-copilot-hook.mjs', { cwd, toolName: tool, toolArgs: JSON.stringify({ command }) });

test('a call under the lane scratch reads as a seat; any other cwd does not', () => {
  assert.equal(inScratch(seat), true);
  assert.equal(inScratch(familiar), false);
  assert.equal(inScratch('/home/x/.lares-scratch/a', '/home/x'), true);
  assert.equal(inScratch('/home/x/.lares-scratchy', '/home/x'), false);
  assert.equal(claudeShape('codex', 'Read', 'x', seat), null);
  assert.equal(claudeShape('codex', 'Bash', '', seat), null);
  assert.equal(claudeShape('codex', 'Bash', 'pnpm test', seat, {}).agent_id, 'codex-seat');
  assert.equal(claudeShape('copilot', 'bash', 'pnpm test', familiar, {}).agent_id, undefined);
});

test('RED the seat mark decides first: a LARES_SEAT-marked call reads as a tasked seat in any cwd; CONTROL an empty mark reads as before', () => {
  assert.equal(seatMark({ LARES_SEAT: 'codex-unwalled#1' }), 'codex-unwalled#1');
  assert.equal(seatMark({ LARES_SEAT: ' ' }), null);
  assert.equal(seatMark({}), null);
  assert.equal(claudeShape('codex', 'Bash', 'pnpm test', familiar, { LARES_SEAT: 'codex-unwalled#1' }).agent_id, 'codex-seat:codex-unwalled#1');
  assert.equal(claudeShape('codex', 'Bash', 'pnpm test', familiar, { LARES_SEAT: '' }).agent_id, undefined);
  const r = codex(familiar, 'pnpm test', 'Bash', { ...bare(), LARES_SEAT: 'codex-unwalled#1' });
  assert.equal(r.status, 2, 'the hook inherits the mark from its host and the guard refuses the seat');
  assert.match(r.stderr, /stub refuses pnpm test/);
});

test('Codex: a seat call the guard refuses exits 2 with the reason on stderr; the familiar and a non-shell tool pass', () => {
  const r = codex(seat, 'pnpm test');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /stub refuses pnpm test/);
  assert.equal(codex(familiar, 'pnpm test').status, 0);
  assert.equal(codex(seat, 'pnpm test', 'apply_patch').status, 0);
});

test('Copilot: a seat call the guard refuses answers a deny on stdout and exits 0; the familiar passes silently', () => {
  const r = copilot(seat, 'pnpm test');
  assert.equal(r.status, 0);
  assert.deepEqual(JSON.parse(r.stdout), { permissionDecision: 'deny', permissionDecisionReason: 'stub refuses pnpm test' });
  const ok = copilot(familiar, 'pnpm test');
  assert.equal(ok.status, 0);
  assert.equal(ok.stdout, '');
});

test('an unreadable call, and a cwd with no guard above it, pass', () => {
  assert.equal(spawnSync(process.execPath, [join(HOOKS, 'lares-bench-guard-codex-hook.mjs')], { input: 'not json', encoding: 'utf8' }).status, 0);
  assert.equal(copilot(join(scratch, 'no-such-lane-xyz'), 'pnpm test').stdout, '');
});
