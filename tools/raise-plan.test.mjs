// raise-plan.test — the raise's plan of which containers it recreates, read with no docker: a container recreates only where
// its own image or its own service definition moved, and the forge's own closure moves only with the inputs Dockerfile.forge
// reads from its context, never with a vessel-only change.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dockerfileBuildText, forgeClosure, forgeInputs, imagesLine, planRaise } from './raise-plan.mjs';

const TOOL = join(resolve(dirname(fileURLToPath(import.meta.url))), 'raise-plan.mjs');
const A = `sha256:${'a'.repeat(64)}`, B = `sha256:${'b'.repeat(64)}`;

test('a vessel-only raise recreates the vessel and leaves the forge standing', () => {
  const plan = planRaise([
    { service: 'lares', running: { image: A, hash: 'h1' }, target: { image: B, hash: 'h1' } },
    { service: 'forge-node', running: { image: A, hash: 'f1' }, target: { image: A, hash: 'f1' } },
  ]);
  assert.deepEqual(plan.map((p) => [p.service, p.act]), [['lares', 'recreate'], ['forge-node', 'keep']]);
  assert.match(plan[0].why, /its image moved/);
  assert.match(plan[1].why, /its image unmoved \(a{12}\), its service definition unmoved/);
});

test('a moved service definition recreates that service alone, and names why', () => {
  const plan = planRaise([
    { service: 'lares', running: { image: A, hash: 'h1' }, target: { image: A, hash: 'h1' } },
    { service: 'forge-node', running: { image: A, hash: 'f1' }, target: { image: A, hash: 'f2' } },
  ]);
  assert.deepEqual(plan.map((p) => p.act), ['keep', 'recreate']);
  assert.match(plan[1].why, /service definition moved/);
});

test('a service with no container standing gets created; a reading that failed hands the call to compose', () => {
  const plan = planRaise([
    { service: 'forge-node', running: null, target: { image: A, hash: 'f1' } },
    { service: 'lares', running: { image: A, hash: '' }, target: { image: A, hash: 'h1' } },
  ]);
  assert.deepEqual(plan.map((p) => p.act), ['create', 'unread']);
});

test('the CLI prints the services to raise on stdout and one line per service on stderr', () => {
  const r = spawnSync(process.execPath, [TOOL, 'plan', 'lares', A, 'h1', B, 'h1', 'forge-node', A, 'f1', A, 'f1'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), 'lares');
  assert.match(r.stderr, /recreates lares: its image moved/);
  assert.match(r.stderr, /raise: forge-node stands: its image unmoved/);
  assert.match(r.stderr, /raise: images: moved lares; unmoved forge-node$/m);
  const none = spawnSync(process.execPath, [TOOL, 'plan', 'forge-node', '-', '-', A, 'f1'], { encoding: 'utf8' });
  assert.equal(none.stdout.trim(), 'forge-node');
  assert.match(none.stderr, /creates forge-node: no forge-node container stands/);
});

// THE RAISE NEVER ORPHANS A BODY (lar:///ha.ka.ba/memory/state/held-out-map/2026-12-08-forge-rebuild-orphans): a forge whose
// image or definition moved, while a body still works in it, holds; it recreates on the raise after its bodies exit. A body
// reading that failed holds too: an unknown never licenses a kill.
test('a forge that would recreate holds while a live body works in it, and while its bodies read unknown', () => {
  const moved = [
    { service: 'lares', running: { image: A, hash: 'h1' }, target: { image: B, hash: 'h1' } },
    { service: 'forge-node', running: { image: A, hash: 'f1' }, target: { image: B, hash: 'f1' } },
  ];
  const held = planRaise(moved, { bodies: { 'forge-node': ['bench-aaa', 'bench-bbb'] } });
  assert.deepEqual(held.map((p) => p.act), ['recreate', 'hold']);
  assert.match(held[1].why, /its image moved .*2 live bodies work in it \(bench-aaa, bench-bbb\)/);
  assert.deepEqual(planRaise(moved, { bodies: { 'forge-node': null } }).map((p) => p.act), ['recreate', 'hold']);
  assert.match(planRaise(moved, { bodies: { 'forge-node': null } })[1].why, /its bodies read unknown/);
  assert.deepEqual(planRaise(moved, { bodies: { 'forge-node': [] } }).map((p) => p.act), ['recreate', 'recreate'], 'no body works there, so it recreates');
  assert.deepEqual(planRaise(moved).map((p) => p.act), ['recreate', 'recreate'], 'no reading offered keeps the old plan');
  const r = spawnSync(process.execPath, [TOOL, 'plan', 'bodies:forge-node=bench-aaa', 'lares', A, 'h1', B, 'h1', 'forge-node', A, 'f1', B, 'f1'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), 'lares');
  assert.match(r.stderr, /raise: holds forge-node: its image moved .*1 live body works in it \(bench-aaa\)/);
  // KUKULU TAKES ONE CYCLE (vulcan-benches): the held line names the forge-alone finish, never a whole raise again.
  assert.match(r.stderr, /once they hum the forge finishes alone, no rite again: lares up forge$/m);
  assert.doesNotMatch(r.stderr, /on the raise after/);
  const none = spawnSync(process.execPath, [TOOL, 'plan', 'bodies:forge-node=-', 'forge-node', A, 'f1', B, 'f1'], { encoding: 'utf8' });
  assert.equal(none.stdout.trim(), 'forge-node');
  const unknown = spawnSync(process.execPath, [TOOL, 'plan', 'bodies:forge-node=?', 'forge-node', A, 'f1', B, 'f1'], { encoding: 'utf8' });
  assert.equal(unknown.stdout.trim(), '');
});

function plant(files) {
  const dir = mkdtempSync(join(tmpdir(), 'raise-plan-'));
  for (const [rel, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); }
  return dir;
}
const FORGE = 'FROM node AS tools\nCOPY lock.yaml pkg.json /tmp/deps/\nCOPY grammar/src /repo/src\nFROM node\nCOPY --from=vessel /app/packages/lares-cli/dist ./dist\nCOPY --chown=node:node tools/launch.mjs /app/tools/\n';

test('the forge reads its context inputs off Dockerfile.forge, skipping every --from copy', () => {
  assert.deepEqual(forgeInputs(FORGE), ['lock.yaml', 'pkg.json', 'grammar/src', 'tools/launch.mjs']);
});

test("the forge's closure stands through a vessel-only change and moves with its own inputs", () => {
  const base = { 'Dockerfile.forge': FORGE, 'lock.yaml': 'l1', 'pkg.json': '{}', 'grammar/src/a.c': 'int a;', 'tools/launch.mjs': 'x', 'packages/lares-cli/src/v.ts': 'v1', 'genesis/seed.json': 's1' };
  const dirs = [plant(base), plant({ ...base, 'packages/lares-cli/src/v.ts': 'v2', 'genesis/seed.json': 's2' }), plant({ ...base, 'grammar/src/a.c': 'int b;' }), plant({ ...base, 'Dockerfile.forge': FORGE + 'RUN true\n' })];
  try {
    const [same, vesselOnly, input, file] = dirs.map((d) => forgeClosure(d));
    assert.match(same, /^sha256:[0-9a-f]{64}$/);
    assert.equal(vesselOnly, same, 'a vessel-only change keeps the closure');
    assert.notEqual(input, same, 'a forge input moves it');
    assert.notEqual(file, same, 'the Dockerfile itself moves it');
    const cli = spawnSync(process.execPath, [TOOL, 'closure', dirs[0]], { encoding: 'utf8' });
    assert.equal(cli.stdout.trim(), same);
  } finally { for (const d of dirs) rmSync(d, { recursive: true, force: true }); }
});

test('a missing input or a wildcard source refuses rather than under-reading', () => {
  const dir = plant({ 'Dockerfile.forge': 'FROM x\nCOPY gone.txt /a\n' });
  const wild = plant({ 'Dockerfile.forge': 'FROM x\nCOPY *.txt /a\n', 'a.txt': 'a' });
  try {
    assert.throws(() => forgeClosure(dir), /gone\.txt/);
    assert.throws(() => forgeClosure(wild), /wildcard/);
    assert.notEqual(spawnSync(process.execPath, [TOOL, 'closure', dir]).status, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); rmSync(wild, { recursive: true, force: true }); }
});

test("the forge borrows the house's CLI tree at run time: no env switch rebuilds it, and no copy from the vessel image bakes it", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const shim = readFileSync(join(here, 'lares-container.sh'), 'utf8');
  const forge = readFileSync(join(here, '..', 'Dockerfile.forge'), 'utf8');
  assert.doesNotMatch(shim, /LARES_FORGE_REBUILD/, 'the operator struck the env var');
  assert.doesNotMatch(forge, /COPY\s+(--\S+\s+)*--from=vessel/, 'the vessel image no longer feeds the forge image');
  assert.match(forge, /ln -s \/checkout\/packages \/app\/packages/, 'the CLI tree reaches the forge through the read-only checkout bind');
  assert.match(forge, /ln -s \/checkout\/genesis \/app\/genesis/);
  assert.match(forge, /ln -s \/app\/packages\/lares-cli\/bin\/lares\.mjs \/usr\/local\/bin\/lares/);
});

// FORGE OUTLIVES THE RAISE (forge.outlives.the-raise): the closure reads what the build reads. A comment edit to Dockerfile.forge
// or a scripts edit to package.json moves no layer the forge builds, so neither moves the closure, the label, the image or the
// container; a real instruction or a dependency still does.
test("the forge's closure stands through a Dockerfile comment edit and a package.json scripts edit, and moves with an instruction or a dependency", () => {
  const PKG = (o) => JSON.stringify({ name: 'h', devDependencies: { a: '1' }, scripts: { t: 'x' }, ...o }, null, 2);
  const base = { 'Dockerfile.forge': `# syntax=docker/dockerfile:1\n${FORGE}`, 'lock.yaml': 'l1', 'pkg.json': '{}', 'package.json': PKG(), 'grammar/src/a.c': 'int a;', 'tools/launch.mjs': 'x' };
  const withPkg = (d) => ({ ...d, 'Dockerfile.forge': d['Dockerfile.forge'].replace('pkg.json', 'pkg.json package.json') });
  const trees = [
    withPkg(base),
    withPkg({ ...base, 'Dockerfile.forge': base['Dockerfile.forge'].replace('FROM node\n', '# the final stage, retold\n\nFROM node   \n') }),
    withPkg({ ...base, 'package.json': PKG({ scripts: { t: 'y', more: 'z' } }) }),
    withPkg({ ...base, 'package.json': PKG({ devDependencies: { a: '2' } }) }),
    withPkg({ ...base, 'Dockerfile.forge': base['Dockerfile.forge'].replace('# syntax=docker/dockerfile:1', '# syntax=docker/dockerfile:1.7') }),
  ];
  const dirs = trees.map(plant);
  try {
    const [same, comment, scripts, dep, directive] = dirs.map((d) => forgeClosure(d));
    assert.equal(comment, same, 'a comment, a blank line or trailing space moves no layer, so no closure');
    assert.equal(scripts, same, "package.json's scripts reach no forge layer");
    assert.notEqual(dep, same, 'a dependency moves it');
    assert.notEqual(directive, same, 'a parser directive leading the file reads as build text');
  } finally { for (const d of dirs) rmSync(d, { recursive: true, force: true }); }
  assert.equal(dockerfileBuildText('# syntax=x\n# a note\nFROM a\n  # indented note\n\nRUN b \\\n  && c\n'), '# syntax=x\nFROM a\nRUN b \\\n  && c\n');
});

test("the plan names which services' images moved, in one line", () => {
  assert.equal(imagesLine([
    { service: 'lares', running: { image: A, hash: 'h' }, target: { image: B, hash: 'h' } },
    { service: 'forge-node', running: { image: A, hash: 'f' }, target: { image: A, hash: 'f' } },
    { service: 'pulama', running: null, target: { image: A, hash: 'p' } },
    { service: 'x', running: { image: '', hash: '' }, target: { image: A, hash: 'x' } },
  ]), 'images: moved lares; unmoved forge-node; new pulama; unread x');
});

test("the forge's own Dockerfile copies no house code from the context, so a tool change leaves its closure unmoved", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const inputs = forgeInputs(readFileSync(join(here, '..', 'Dockerfile.forge'), 'utf8'));
  assert.deepEqual(inputs.filter((i) => /^(tools\/.*\.mjs|bags\/|packages\/)/.test(i)), [], `the forge copies house code: ${inputs.join(' ')}`);
});

test('each service holds for its own bodies alone', () => {
  const moved = ['forge-node', 'agathodaemon'].map((service) => ({ service, running: { image: A, hash: 'h' }, target: { image: B, hash: 'h' } }));
  const plan = planRaise(moved, { bodies: { 'forge-node': [], agathodaemon: ['ferry-ferry.reads.east'] } });
  assert.deepEqual(plan.map((p) => p.act), ['recreate', 'hold']);
  assert.match(plan[1].why, /1 live body works in it \(ferry-ferry\.reads\.east\).*the next raise after they hum renews it/);
  const r = spawnSync(process.execPath, [TOOL, 'plan', 'bodies:forge-node=-', 'bodies:agathodaemon=ferry', 'forge-node', A, 'f', B, 'f', 'agathodaemon', A, 'a', B, 'a'], { encoding: 'utf8' });
  assert.equal(r.stdout, 'forge-node\n', r.stderr);
});
