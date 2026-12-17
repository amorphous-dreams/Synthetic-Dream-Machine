// scratch-house's static self-test: the seat, the check and the refusals, with no docker. The live up -> read -> down runs
// only by hand of the AI seat (`tools/scratch-house.sh prove home=<dir>`), never here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
// THE ACCOUNT'S HOME as the guard reads it (getent passwd), never $HOME: a seat may name its own home away from the account's (the forge does).
const homedir = () => userInfo().homedir;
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

test('the one staged founding stands behind the scratch gate, and nothing here resets, lights or founds through the shim', () => {
  const live = readFileSync(tool, 'utf8').split('\n').filter((l) => !l.trim().startsWith('#'));
  for (const line of live) {
    assert.doesNotMatch(line, /lares-container\.sh\s+(found|reset|persona)|\blares\s+(found|reset|pulama light)|home\s+undo/, line);
  }
  const founding = live.filter((l) => /\sfound hearth=true\b/.test(l));
  assert.equal(founding.length, 1, 'one founding line');
  assert.match(founding[0], /dc exec -T pulama node "\$CLI" found .*json=true <\/dev\/null/, 'the founding runs inside the keeper with no terminal');
  const body = readFileSync(tool, 'utf8');
  const fn = body.slice(body.indexOf('found_staged() {'), body.indexOf('\ndown() {'));
  assert.ok(fn.indexOf('scratch_gate') > 0 && fn.indexOf('scratch_gate') < fn.indexOf('found hearth=true'), 'the gate runs before the founding');
  const stage = body.slice(body.indexOf('stage_keeper() {'), body.indexOf('found_staged() {'));
  assert.ok(stage.indexOf('scratch_gate') > 0 && stage.indexOf('scratch_gate') < stage.indexOf('test-scratch-marker'), 'the gate runs before the marker');
});

test('stage and found refuse an unseated home by name, before any docker act', () => scratch((dir) => {
  const home = join(dir, 'home');
  for (const verb of ['stage', 'found']) assert.match(run(verb, `home=${home}`).stderr, /no env file .*run seat first/, verb);
  assert.match(run('found', `home=${homedir()}`).stderr, /inside the account's home/);
  assert.match(run('stage').stderr, /wants home=/);
}));

test('the stage report frame and closure read stand pinned to the shim\'s own stand_pulama', () => {
  // the shim sources its concerns from lares-container.d/, so its whole text reads the shim and every sourced file
  const shim = ['tools/lares-container.sh', ...readdirSync('tools/lares-container.d').sort().map((f) => join('tools/lares-container.d', f))]
    .map((f) => readFileSync(f, 'utf8')).join('\n');
  const mine = readFileSync(tool, 'utf8');
  const frame = (t) => t.split('\n').find((l) => l.includes('vessel floor seed genesis=/app/genesis image="$digest"'))?.trim();
  assert.ok(frame(shim), 'the shim carries the frame line');
  assert.equal(frame(mine), frame(shim), 'the same frame line');
  for (const needle of ['PULAMA_MAIN="packages/lararium-node/dist/src/pulama-main.js"', 'CLI="packages/lares-cli/bin/lares.mjs"',
    `PULAMA_CLOSURE_FORMAT='{{ index .Config.Labels "lares.pulama.closure" }}'`,
    'node "$PULAMA_MAIN" image "$report"', 'node "$PULAMA_MAIN" closure "$closure"']) {
    assert.ok(mine.includes(needle) || shim.includes(needle.replace('$closure', '$sp_closure')), needle);
  }
  assert.ok(shim.includes('PULAMA_MAIN="packages/lararium-node/dist/src/pulama-main.js"') && shim.includes('CLI="packages/lares-cli/bin/lares.mjs"'));
  assert.ok(shim.includes(`PULAMA_CLOSURE_FORMAT='{{ index .Config.Labels "lares.pulama.closure" }}'`));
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

test('witness refuses an unseated home, and the scene reads its negative control before any founding', () => scratch((dir) => {
  assert.match(run('witness', `home=${join(dir, 'home')}`).stderr, /no env file .*run seat first/);
  const body = readFileSync(tool, 'utf8');
  const scene = body.slice(body.indexOf('witness_scene() {'), body.indexOf('\ndown() {'));
  assert.ok(scene.indexOf('"$phase" = before') > 0 && scene.indexOf('"$phase" = before') < scene.indexOf('"lit":true\'*) ;;'), 'the dark control reads first');
  for (const read of ['"fire":true', 'pulama status', 'lares/pulama/admitted', 'forge-node', 'census', '[vessel-identity] no key file', ' put title=', ' get title=', 'spirit om', 'spirit hum']) {
    assert.ok(scene.includes(read), `the scene reads ${read}`);
  }
}));

test('prove walks stage -> before -> found -> up -> read -> after -> down, and the down runs whatever answered', () => {
  const body = readFileSync(tool, 'utf8');
  const prove = body.slice(body.indexOf('  prove)'), body.indexOf('  *) die "no verb'));
  const order = ['stage_keeper && witness_scene', 'found_staged', ' up ||', 'read_vessel ||', 'witness_scene) || rc_after', 'down || rc_down'];
  let at = -1;
  for (const step of order) { const i = prove.indexOf(step); assert.ok(i > at, `${step} follows its predecessor`); at = i; }
  assert.match(prove, /phase=before; stage_keeper/);
  assert.match(prove, /\[ "\$build" != true \] \|\| build_images/);
  const live = body.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
  assert.doesNotMatch(live, /docker volume|docker (stop|kill|rm)\b|docker system|docker compose[^\n]*\b(stop|kill|rm)\b/, 'the burn rides compose down -v alone');
  assert.match(live, /dc down -v/);
});

test('guard answers the home guards alone, with no env file read', () => scratch((dir) => {
  const ok = run('guard', `home=${join(dir, 'h')}`);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /guards hold/);
  assert.match(run('guard', `home=${homedir()}`).stderr, /inside the account's home/);
}));

test('the staged founding seals faces beside persona zero, and the witness reads each one labelled and poured after up alone', () => {
  const body = readFileSync(tool, 'utf8');
  const live = body.split('\n').filter((l) => !l.trim().startsWith('#'));
  const founding = live.find((l) => /\sfound hearth=true\b/.test(l));
  assert.match(founding, /name="\$pet" faces="\$faces"/, 'the founding names its faces');
  assert.match(body, /faces=rehearsal-heron,rehearsal-egret;/, 'two scratch faces by default');
  const scene = body.slice(body.indexOf('witness_scene() {'), body.indexOf('\ndown() {'));
  for (const read of ['/lar/config/face-labels', 'poured whole', 'pour: the vessel rests on h0', '"$up_log"']) assert.ok(scene.includes(read), `the scene reads ${read}`);
  assert.match(body, /up\(\) \{ .*tools\/lares-container\.sh up <\/dev\/null\) 2>&1 \| tee "\$up_log"; \}/, 'the stand keeps its own lines for the witness');
  const prove = body.slice(body.indexOf('  prove)'), body.indexOf('  *) die "no verb'));
  assert.doesNotMatch(prove.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n'), /lares-container\.sh wear\b/, 'up alone settles the house: no wear walked by hand');
});

// THE SEEDS: the stage lays one leaf of each kind a real house carries beyond the forge's realm wiki, and the witness reads each
// record back by name. The test runs the script's own seed functions over a scratch root (no docker).
const seedFns = () => {
  const body = readFileSync(tool, 'utf8');
  return body.slice(body.indexOf('seed_leaves() {'), body.indexOf('stage_keeper() {'));
};
const seedRun = (root, call) => spawnSync('bash', ['-c', `set -euo pipefail; die() { printf '%s\\n' "$*" >&2; exit 2; }\n${seedFns()}\n${call}`],
  { encoding: 'utf8', env: { ...process.env, s_house: root, pet: 'rehearsal' } });

test('the stage seeds a realm wiki leaf, a realm bag leaf, the h0 face\'s personal leaf and the library realm\'s bag leaf, each one tiddler in the house\'s own form', () => scratch((dir) => {
  const r = seedRun(dir, 'stage_seeds');
  assert.equal(r.status, 0, r.stderr);
  const leaves = [['realms/notes/wikis/notes', 'scratch-seed-realm-wiki'], ['realms/notes/bags/notes', 'scratch-seed-realm-bag'],
    ['faces/rehearsal/personal/notes', 'scratch-seed-h0-personal'], ['realms/library/bags/library', 'scratch-seed-library-rung']];
  for (const [leaf, title] of leaves) {
    assert.deepEqual(readdirSync(join(dir, leaf)), [`${title}.tid`], `${leaf} holds one tiddler`);
    const tid = readFileSync(join(dir, leaf, `${title}.tid`), 'utf8');
    assert.match(tid, new RegExp(`^title: ${title}\\n\\n\\S`), `${leaf} carries the title field, a blank line, then its text`);
  }
  assert.equal(seedRun(dir, 'stage_seeds').status, 0, 'a second stage lays the same bytes again');
  const body = readFileSync(tool, 'utf8');
  const stage = body.slice(body.indexOf('stage_keeper() {'), body.indexOf('found_staged() {'));
  assert.ok(stage.indexOf('stage_dirs') < stage.indexOf('stage_seeds') && stage.indexOf('stage_seeds') < stage.indexOf('dc up'), 'the seeds land before the keeper stands');
}));

test('the witness table names the four readings, and the scene reads each seed back through the vessel by name', () => {
  const r = seedRun('/nowhere', 'seed_leaves');
  assert.equal(r.status, 0, r.stderr);
  const names = r.stdout.trim().split('\n').map((l) => l.split(' ').slice(3).join(' '));
  assert.deepEqual(names, ['realm wiki notes poured', 'realm bag notes poured', 'h0 personal notes poured', 'library rung reads on default']);
  // THE LIBRARY RUNG: the library realm's bag leaf reads back on the DAEMON recipe, never its own wiki's, so the read proves
  // the rung `bags/library` stacks in the default recipe (library-rests-as-a-realm, L1b).
  assert.ok(r.stdout.split('\n').includes('default realms/library/bags/library scratch-seed-library-rung library rung reads on default'));
  const body = readFileSync(tool, 'utf8');
  const scene = body.slice(body.indexOf('witness_scene() {'), body.indexOf('\ndown() {'));
  assert.match(scene, /done < <\(seed_leaves\)/, 'the scene walks the seed table');
  assert.match(scene, /node "\$CLI" get title="\$s_title" recipe="\$s_slug" json=true/, 'each seed reads back through the vessel\'s get door');
  assert.ok(scene.indexOf('"$phase" = before') < scene.indexOf('seed_leaves'), 'the control reads first');
});
