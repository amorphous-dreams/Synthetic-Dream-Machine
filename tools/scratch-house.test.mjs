// scratch-house's static self-test: the seat, the check and the refusals, with no docker. The live up -> read -> down runs
// only by hand of the AI seat (`tools/scratch-house.sh prove home=<dir>`), never here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const tool = 'tools/scratch-house.sh';
const run = (...args) => spawnSync('bash', [tool, ...args], { encoding: 'utf8', timeout: 30_000 });
const scratch = (fn) => {
  const dir = mkdtempSync(join(tmpdir(), 'scratch-house-'));
  try { fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
};
const standIns = ['.claude', '.codex', '.copilot', '.ssh', '.gitconfig', '.ssh-agent-stand-in', '.local/bin/claude',
  '.nvm/versions/node/v24.15.0/lib/node_modules/@openai/codex', '.nvm/versions/node/v24.15.0/lib/node_modules/@github/copilot'];

test('the tool parses', () => {
  const r = spawnSync('bash', ['-n', tool], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});

test('seat writes its own project, house and images, and an empty stand-in for every forge bind', () => scratch((dir) => {
  const home = join(dir, 'home'); const house = join(dir, 'house');
  const r = run('seat', `home=${home}`, `house=${house}`, 'port=4999', 'project=lares-scratch-t');
  assert.equal(r.status, 0, r.stderr);
  const env = readFileSync(join(home, '.lares/lares-surface.env'), 'utf8');
  assert.match(env, /^COMPOSE_PROJECT_NAME=lares-scratch-t$/m);
  assert.match(env, new RegExp(`^LARES_HOUSE=${house}$`, 'm'));
  assert.match(env, /^LARES_PORT=4999$/m);
  assert.match(env, /^LARES_IMAGE=lares-scratch-t:local$/m);
  assert.match(env, /^LARES_FORGE_IMAGE=lares-scratch-t-forge:local$/m);
  for (const p of standIns) {
    const at = join(home, p);
    assert.ok(existsSync(at), p);
    assert.ok(!lstatSync(at).isSymbolicLink(), `${p} stands as a stand-in, never a link`);
    if (statSync(at).isDirectory()) assert.deepEqual(readdirSync(at), [], `${p} stands empty`);
  }
  assert.equal(readFileSync(join(home, '.gitconfig'), 'utf8'), '');
  assert.match(readFileSync(join(home, '.local/bin/claude'), 'utf8'), /exit 1/, 'the claude stub exits: no hands in a scratch forge');
  const c = run('check', `home=${home}`);
  assert.equal(c.status, 0, c.stderr);
  assert.match(c.stdout, /project lares-scratch-t/);
}));

test('check refuses a stand-in that holds a credential or reads as a link', () => scratch((dir) => {
  const home = join(dir, 'home');
  assert.equal(run('seat', `home=${home}`, `house=${join(dir, 'house')}`).status, 0);
  writeFileSync(join(home, '.ssh/id_ed25519'), 'not a key');
  const r = run('check', `home=${home}`);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /\.ssh holds files/);
}));

test('the guards refuse the account home, the operator project and a relative home', () => scratch((dir) => {
  assert.match(run('check', `home=${homedir()}`).stderr, /inside the account's home/);
  assert.match(run('check', `home=${join(homedir(), 'x')}`).stderr, /inside the account's home/);
  assert.match(run('seat', `home=${join(dir, 'h')}`, `house=${join(dir, 'house')}`, 'project=lares-surface').stderr, /operator's project/);
  assert.match(run('check', 'home=rel/home').stderr, /absolute/);
  assert.match(run('check').stderr, /wants home=/);
  const home = join(dir, 'h2');
  assert.equal(run('seat', `home=${home}`, `house=${join(dir, 'house')}`).status, 0);
  writeFileSync(join(home, '.lares/lares-surface.env'), 'COMPOSE_PROJECT_NAME=lares-surface\nLARES_HOUSE=/x\n');
  assert.match(run('check', `home=${home}`).stderr, /names project "lares-surface"/);
}));

test('the tool runs no founding, reset or light: those wait on a hand', () => {
  const live = readFileSync(tool, 'utf8').split('\n').filter((l) => !l.trim().startsWith('#'));
  for (const line of live) {
    assert.doesNotMatch(line, /lares-container\.sh\s+(found|reset|persona)|\blares\s+(found|reset|pulama light)|home\s+undo/, line);
  }
});

test('every service the scratch build names stands in the surface compose', () => {
  const services = new Set([...readFileSync('docker-compose.surface.yml', 'utf8').matchAll(/^  ([a-z][a-z0-9-]*):\s*$/gm)].map((m) => m[1]));
  const line = readFileSync(tool, 'utf8').split('\n').find((l) => /docker compose .* build /.test(l) && !l.trim().startsWith('#'));
  assert.ok(line, 'the build line stands');
  const named = line.split(/ build /)[1].trim().split(/\s+/);
  for (const svc of named) assert.ok(services.has(svc), `the scratch build names ${svc}, which docker-compose.surface.yml never defines`);
});

test('seat writes the stage compose: the surface compose included by this checkout, the keeper seat in the override alone', () => scratch((dir) => {
  const home = join(dir, 'home'); const house = join(dir, 'house');
  assert.equal(run('seat', `home=${home}`, `house=${house}`, 'project=lares-scratch-t').status, 0);
  const stage = readFileSync(join(home, '.lares/surface-stage.yml'), 'utf8');
  const over = readFileSync(join(home, '.lares/surface-stage.override.yml'), 'utf8');
  assert.ok(stage.includes(`- ${resolve('docker-compose.surface.yml')}`), 'the stage file includes this checkout\'s surface compose');
  assert.ok(stage.includes(`- ${join(home, '.lares/surface-stage.override.yml')}`));
  assert.ok(stage.includes(`env_file: ${join(home, '.lares/lares-surface.env')}`));
  assert.match(over, /LAR_STAGE_DIR: \/lar\n/);
  assert.match(over, /LARES_TEST_FOUNDING: "1"/);
  assert.match(over, /--import=file:\/\/\/app\/tools\/test-ward-route\.mjs/);
  assert.match(over, new RegExp(`source: ${resolve('tools')}\\n      target: /app/tools\\n      read_only: true`), 'the tools bind reads only');
  assert.match(over, new RegExp(`source: ${house}/\\.lar-test-scratch\\n      target: /lar/\\.lar-test-scratch\\n      read_only: true`));
  assert.match(over, /pulama: \*stage-seat\n  pulama-b: \*stage-seat/);
  assert.doesNotMatch(readFileSync('docker-compose.surface.yml', 'utf8'), /LAR_STAGE_DIR|LARES_TEST_FOUNDING|test-ward-route/);
  assert.equal(run('check', `home=${home}`).status, 0);
}));

test('check refuses a stage file that names another checkout, another house or goes missing', () => scratch((dir) => {
  const home = join(dir, 'home'); const house = join(dir, 'house');
  assert.equal(run('seat', `home=${home}`, `house=${house}`).status, 0);
  const stage = join(home, '.lares/surface-stage.yml'); const over = join(home, '.lares/surface-stage.override.yml');
  const good = readFileSync(stage, 'utf8'); const goodOver = readFileSync(over, 'utf8');
  writeFileSync(stage, good.replace(resolve('docker-compose.surface.yml'), '/elsewhere/docker-compose.surface.yml'));
  assert.match(run('check', `home=${home}`).stderr, /stage file names more or other/);
  writeFileSync(stage, good);
  writeFileSync(over, goodOver.replace(`${house}/.lar-test-scratch`, '/home/other/.lar-test-scratch'));
  assert.match(run('check', `home=${home}`).stderr, /stage override names more or other/);
  rmSync(over);
  assert.match(run('check', `home=${home}`).stderr, /stage files stand missing/);
}));
