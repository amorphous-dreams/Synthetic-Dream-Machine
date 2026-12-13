import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const read = (file) => readFileSync(resolve(file), 'utf8');
const seat = '--import=file:///app/tools/test-ward-route.mjs';

test('later witness calls use the same guard and retain existing Node options', () => {
  for (const [staged, signal] of [[true, true], [true, false], [false, true], [false, false]]) {
    const result = spawnSync('sh', ['tools/test-container-route.sh', 'sh', '-c', 'printf "%s" "$NODE_OPTIONS"'], {
      encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: '--trace-warnings',
        LAR_STAGE_DIR: staged ? '/state' : '', LARES_TEST_FOUNDING: signal ? '1' : '' },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, `--trace-warnings${staged && signal ? ` ${seat}` : ''}`);
  }
});


test('a compose preload passes through the standalone helper once', () => {
  const result = spawnSync('sh', ['tools/test-container-route.sh', 'sh', '-c', 'printf "%s" "$NODE_OPTIONS"'], {
    encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: `--trace-warnings ${seat}`,
      LAR_STAGE_DIR: '/state', LARES_TEST_FOUNDING: '1' },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, `--trace-warnings ${seat}`);
});

test('a staged mesh founding refuses without the seat; the same founding succeeds with the import', () => {
  const root = mkdtempSync(join(tmpdir(), 'mesh-founding-control-'));
  // The vessel's image: a seeded tree resumes there by a route alone (found.ts's resume fork), on any seat that runs the suite.
  const env = { ...process.env, NODE_OPTIONS: '', LAR_ROOT: root, LARES_VESSEL_IMAGE: '1' };
  delete env.LAR_BAGS;
  try {
    cpSync(resolve('genesis'), join(root, 'genesis'), { recursive: true });
    for (const tool of ['test-scratch-marker.mjs', 'seed-test-custody.mjs']) {
      const seeded = spawnSync(process.execPath, [`tools/${tool}`, root], { env, encoding: 'utf8', timeout: 30_000 });
      assert.equal(seeded.status, 0, seeded.stderr);
    }
    const args = ['packages/lares-cli/dist/src/bin/lares.js', 'found', 'skip-build=true', 'json=true'];
    const refused = spawnSync(process.execPath, args, { env, encoding: 'utf8', timeout: 30_000 });
    assert.notEqual(refused.status, 0);
    // Unseated, the resume asks its route of a terminal that is not there; the seat answers it and the card read-back.
    assert.match(refused.stdout + refused.stderr, /CredentialTtyRefusal/);
    const seated = spawnSync(process.execPath, [`--import=${pathToFileURL(resolve('tools/test-ward-route.mjs')).href}`, ...args],
      { env, encoding: 'utf8', timeout: 30_000 });
    assert.equal(seated.status, 0, seated.stdout + seated.stderr);
    assert.ok(existsSync(join(root, 'hearth/vessel/social-bootstrap.json')));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('every container staged founding calls the one guarded harness route', () => {
  const helper = 'tools/test-container-route.sh';
  assert.ok(existsSync(helper), 'one shared, test-only founding route must carry the import');
  assert.equal(read(helper).split(seat).length - 1, 1);
  for (const file of ['tools/lararium-container-boot.sh', 'tools/mesh-found-lararium.sh', 'docker-compose.browser-ci.yml']) {
    const source = read(file);
    assert.match(source, /\. tools\/test-container-route\.sh/);
    const foundings = source.split('\n').filter((line) => !line.trim().startsWith('#') && /lares\.(?:js|mjs) found\b/.test(line));
    assert.ok(foundings.length > 0, file);
    for (const line of foundings) assert.match(line, /test_container_route node .*lares\.(?:js|mjs) found\b/, `${file}: ${line}`);
  }
  const mesh = read('docker-compose.mesh.yml');
  assert.match(mesh, /x-test-founding: &test-founding\n  LAR_STAGE_DIR: "\/state"\n  LARES_TEST_FOUNDING: "1"/);
  assert.equal((mesh.match(/<<: \*test-founding/g) ?? []).length, 5, 'both hearths and all three Herm foundings inherit the same test signal');
  assert.match(mesh, /LARES_TEST_FOUNDING: "1"\n  NODE_OPTIONS: "--import=file:\/\/\/app\/tools\/test-ward-route.mjs"/, 'scenario CLI acts inherit the shared test seat');
  assert.equal((mesh.match(/NODE_OPTIONS:/g) ?? []).length, 1, 'one anchor seats every mesh CLI process');
  for (const file of ['Dockerfile', 'docker-compose.yml', 'docker-compose.surface.yml']) {
    assert.doesNotMatch(read(file), /LARES_TEST_FOUNDING|test-container-route|test-ward-route/);
  }
});

test('both held-out Herm cells seat their host reader founding and subsequent ward acts explicitly', () => {
  const workflow = read('.github/workflows/held-out.yml');
  const reader = workflow.slice(workflow.indexOf('            herm-mesh|herm-mesh-roll)'), workflow.indexOf('            mesh-scenarios)'));
  assert.match(reader, /export NODE_OPTIONS="\$\{NODE_OPTIONS:\+\$NODE_OPTIONS \}--import=\$\(node --input-type=module/);
  assert.ok(reader.indexOf('export NODE_OPTIONS=') < reader.indexOf('reader-found.log'), 'the one host harness preload covers founding and both witnesses');
});

// Execute the real boot branches with a recorder in place of Node. No daemon or Docker starts.
for (const face of ['', 'keeper']) {
  for (const [staged, signal] of [[true, true], [true, false], [false, true], [false, false]]) {
    test(`boot ${face ? 'hearth' : 'Herm'}: staged=${staged}, test signal=${signal}`, () => {
      const temp = mkdtempSync(join(tmpdir(), 'container-founding-seat-'));
      try {
        const log = join(temp, 'calls.jsonl');
        writeFileSync(join(temp, 'recorder.cjs'), `
const fs = require('node:fs');
fs.appendFileSync(process.env.SEAT_CALL_LOG, JSON.stringify({ args: process.argv.slice(2), options: process.env.SEAT_NODE_OPTIONS ?? '' }) + '\\n');
if (process.argv.includes('found')) console.log('{"data":{"cards":[]}}');
`);
        writeFileSync(join(temp, 'node'), `#!/bin/sh\nSEAT_NODE_OPTIONS="$NODE_OPTIONS" NODE_OPTIONS= exec '${process.execPath}' '${join(temp, 'recorder.cjs')}' "$@"\n`, { mode: 0o755 });
        const result = spawnSync('sh', ['tools/lararium-container-boot.sh'], {
          encoding: 'utf8', timeout: 10_000,
          env: { ...process.env, PATH: `${temp}:${process.env.PATH}`, NODE_OPTIONS: '',
            LAR_ROOT: join(temp, 'root'), LAR_STAGE_DIR: staged ? temp : '',
            LARES_TEST_FOUNDING: signal ? '1' : '', LAR_STAND_FACE: face,
            LAR_STAND_KAHU: '', SEAT_CALL_LOG: log },
        });
        assert.equal(result.status, 0, result.stderr);
        const calls = readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse);
        const foundings = calls.filter(({ args }) => args.includes('found'));
        assert.equal(foundings.length, 1);
        assert.equal(foundings[0].options.includes(seat), staged && signal,
          'the founding import requires both a staged branch and the harness signal');
        assert.ok(calls.filter(({ args }) => !args.includes('found')).every(({ options }) => !options.includes(seat)),
          'marker, custody seeder, unlocker and daemon inherit no founding seat');
      } finally { rmSync(temp, { recursive: true, force: true }); }
    });
  }
}

test('the surface rehearsal seats the harness route in its stage override alone, never in the surface compose, and binds tools read-only', () => {
  const temp = mkdtempSync(join(tmpdir(), 'surface-stage-seat-'));
  try {
    const home = join(temp, 'home');
    const seated = spawnSync('bash', ['tools/scratch-house.sh', 'seat', `home=${home}`, `house=${join(temp, 'house')}`], { encoding: 'utf8' });
    assert.equal(seated.status, 0, seated.stderr);
    const over = readFileSync(join(home, '.lares/surface-stage.override.yml'), 'utf8');
    const stage = readFileSync(join(home, '.lares/surface-stage.yml'), 'utf8');
    // The override carries the same three seat lines the mesh anchor carries, on both keeper services.
    assert.match(over, /LAR_STAGE_DIR: \/lar\n/);
    assert.match(over, /LARES_TEST_FOUNDING: "1"\n/);
    assert.match(over, /NODE_OPTIONS: "--import=file:\/\/\/app\/tools\/test-ward-route.mjs"/);
    assert.match(over, /services:\n  pulama: \*stage-seat\n  pulama-b: \*stage-seat\n$/);
    assert.equal((over.match(/NODE_OPTIONS:/g) ?? []).length, 1, 'one anchor seats every keeper');
    assert.doesNotMatch(over, /^  lares:|^  forge-node:|^  offline:/m, 'no vessel, forge or offline service takes the seat');
    // The tools bind and the marker bind both read only.
    assert.match(over, /target: \/app\/tools\n      read_only: true/);
    assert.match(over, /target: \/lar\/\.lar-test-scratch\n      read_only: true/);
    assert.doesNotMatch(over, /read_only: false/);
    // The stage file reaches the surface compose by include and holds no seat of its own.
    assert.match(stage, /^include:\n  - path:\n      - .*\/docker-compose\.surface\.yml\n/);
    assert.doesNotMatch(stage, /LAR_STAGE_DIR|LARES_TEST_FOUNDING|test-ward-route/);
    for (const file of ['docker-compose.surface.yml', 'tools/lares-container.sh']) {
      assert.doesNotMatch(read(file), /LARES_TEST_FOUNDING|test-container-route|test-ward-route/, file);
    }
  } finally { rmSync(temp, { recursive: true, force: true }); }
});
