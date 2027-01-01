// rehearse-founding's static self-test: the plan, the refusals and the law its text holds, with no docker. The live cycles run
// only by hand of the AI seat (`CYCLES=2 tools/rehearse-founding.sh surface home=<dir>`), never here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
// THE ACCOUNT'S HOME as the guard reads it (getent passwd), never $HOME: a seat may name its own home away from the account's (the forge does).
const homedir = () => userInfo().homedir;
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const tool = 'tools/rehearse-founding.sh';
const run = (args, env = {}) => spawnSync('bash', [tool, ...args], { encoding: 'utf8', timeout: 30_000, env: { ...process.env, ...env } });
const scratchHome = join(tmpdir(), 'rehearse-home-static');

test('the tool parses', () => {
  assert.equal(spawnSync('bash', ['-n', tool], { encoding: 'utf8' }).status, 0);
});

test('--plan prints the surface cycle with no docker and names a per-run project', () => {
  const r = run(['surface', `home=${scratchHome}`, '--plan'], { CYCLES: '3' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /REHEARSAL PLAN — surface, 3 cycle\(s\)/);
  assert.match(r.stdout, /project lares-rehearse-\d+/);
  for (const step of ['stage', 'witness before (control)', 'found inside the keeper (no terminal, faces=)', 'up over the lit keeper (pours every face)', 'each face labelled and poured', 'down -v']) {
    assert.ok(r.stdout.includes(step), step);
  }
  assert.doesNotMatch(r.stdout, /mesh-pins/, 'the surface plan names no mesh step');
});

test('--plan for mesh and all names the mesh steps and its own project', () => {
  const mesh = run(['mesh', '--plan']);
  assert.equal(mesh.status, 0, mesh.stderr);
  assert.match(mesh.stdout, /project rehearse-mesh-\d+/);
  assert.match(mesh.stdout, /mesh-pins --up herm-source herm-relay herm-relay-2/);
  assert.match(mesh.stdout, /witness carry → witness partition/);
  const all = run(['all', `home=${scratchHome}`, '--plan']);
  assert.equal(all.status, 0, all.stderr);
  assert.ok(all.stdout.indexOf('surface ') < all.stdout.indexOf('mesh '), 'surface stands first');
});

test('an unguarded home refuses before any plan or docker act', () => {
  assert.equal(run(['surface', '--plan']).status, 2);
  assert.match(run(['surface', '--plan']).stderr, /wants home=/);
  for (const home of [homedir(), join(homedir(), 'x')]) {
    const r = run(['surface', `home=${home}`, '--plan']);
    assert.equal(r.status, 2, home);
    assert.match(r.stderr, /inside the account's home/);
  }
  assert.match(run(['surface', 'home=rel/home', '--plan']).stderr, /absolute/);
  assert.match(run(['surface', `home=${scratchHome}`, 'house=rel', '--plan']).stderr, /house= wants an absolute/);
  assert.match(run(['nonsense']).stderr, /names none of them/);
  assert.match(run(['mesh', '--plan'], { CYCLES: '0' }).stderr, /CYCLES wants/);
});

test('the text keeps the law: no clock decides, no dead-era names, no new env var, named params, and the operator word names the operator', () => {
  const body = readFileSync(tool, 'utf8');
  const live = body.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
  assert.match(body, /^set -euo pipefail$/m);
  assert.doesNotMatch(live, /\b(sleep|timeout)\b|deadline/, 'no clock ends a wait');
  assert.doesNotMatch(live, /COMPOSE_PROJECT_NAME="?dreamnet|harness-image\.sh --resolve\)" \|\| exit/, 'the old unconditional image road');
  assert.doesNotMatch(body, /KEEPER branch|seed-test-custody\.mjs\)|three vessels|full Lararium \+ two Herm|#83/, 'dead-era words');
  assert.match(body, /OPERATOR founding|operator founding|OPERATOR founding/i);
  const envs = new Set([...body.matchAll(/\$\{([A-Z_]+):-/g)].map((m) => m[1]));
  assert.deepEqual([...envs].sort(), ['CYCLES', 'KEEP'], 'only the two environment names that stood before');
  assert.match(live, /mesh-pins\.mjs --up herm-source herm-relay herm-relay-2/);
  assert.doesNotMatch(live, /docker compose[^\n]*\bup -d\b/, 'the mesh stands through its pins road');
  assert.doesNotMatch(live, /lares-container\.sh|\blares\s+found/, 'the operator founding stays out of this runner');
  assert.doesNotMatch(live, /docker volume (rm|prune)|docker (stop|kill|rm|system)\b/, 'burn rides compose down -v alone');
});

test('step reads the status of the command, and self_test goes red on a blind detector (exercised without docker)', () => {
  const body = readFileSync(tool, 'utf8');
  assert.match(body, /"\$@" >"\$\{LOGDIR\}\/\$\{log\}\.log" 2>&1 \|\| ec=\$\?/);
  const harness = `set -euo pipefail
LOGDIR=$(mktemp -d)
say() { printf '%s\\n' "$*"; }
${body.slice(body.indexOf('step() {'), body.indexOf('# ── THE SURFACE STAGE'))}
self_test
step "must fail" t sh -c 'exit 4' || echo "step returned $?"
`;
  const r = spawnSync('bash', ['-c', harness], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /the detector detects/);
  assert.match(r.stdout, /step returned 4/);
});

test('image= reuses a standing pair: the plan names it, and a bad name refuses', () => {
  const r = run(['surface', `home=${scratchHome}`, 'image=lares-rehearse-1234', '--plan']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /reuse image pair of project lares-rehearse-1234 \(tag as this run's own, no build\)/);
  assert.doesNotMatch(r.stdout, /→ build \(heavy lock\)/);
  assert.match(run(['surface', `home=${scratchHome}`, '--plan']).stdout, /→ build \(heavy lock\)/);
  assert.match(run(['surface', `home=${scratchHome}`, 'image=Bad/Name', '--plan']).stderr, /image= wants a compose project name/);
  assert.match(run(['surface', `home=${scratchHome}`, 'image=-x', '--plan']).stderr, /opens on a letter or digit/);
});

test('a run leaves no image of its own: the plan names the end removal, the text removes two exact tags and never prunes', () => {
  const r = run(['surface', `home=${scratchHome}`, '--plan']);
  assert.match(r.stdout, /end\s+remove this run's own image tags \(lares-rehearse-\d+:local, lares-rehearse-\d+-forge:local\), by exact tag/);
  const body = readFileSync(tool, 'utf8');
  const live = body.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
  assert.match(live, /docker rmi "\$tag"/);
  assert.match(live, /for tag in "\$SURFACE_PROJECT:local" "\$SURFACE_PROJECT-forge:local"/);
  assert.match(live, /docker tag "\$image:local" "\$SURFACE_PROJECT:local" && docker tag "\$image-forge:local" "\$SURFACE_PROJECT-forge:local"/);
  assert.doesNotMatch(live, /image prune|docker rmi[^\n]*-f|rmi \$\(/, 'never a prune, a force or a listing');
  // cleanup (the EXIT trap) carries the removal, so a failed or interrupted run leaves none either.
  const cleanup = live.slice(live.indexOf('cleanup() {'), live.indexOf('trap cleanup EXIT'));
  assert.match(cleanup, /SURFACE_IMAGES_OWNED" = yes \]; then surface_images_remove/);
});

test("a later cycle founds over the last house's folders: the hearth and its identity-bound config go, and every other folder stays", (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'rehearse-refound-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const text = readFileSync(tool, 'utf8'), body = (name) => text.match(new RegExp(`^${name}\\(\\) \\{\\n[\\s\\S]*?^\\}$`, 'm'))[0];
  const house = join(dir, 'deep', 'er', 'house'), run = () => spawnSync('bash', ['-c', `set -euo pipefail; die() { echo "$*" >&2; exit 2; }; house=${house}; ${body('guard_house')}\n${body('clear_hearth')}\nclear_hearth`], { encoding: 'utf8' });
  const lay = (path) => { mkdirSync(join(house, path, '..'), { recursive: true }); writeFileSync(join(house, path), 'x'); };
  const stay = ['faces/a/wikis/daemon/x.tid', 'realms/notes/wikis/notes/y.tid', 'config/share.tid', 'config/face-labels/a.json'], go = ['hearth/identity/k', 'config/last-worn-face', 'config/standing-report.1'];
  for (const path of [...stay, ...go]) lay(path);
  assert.notEqual(run().status, 0, 'a house with no scratch marker keeps everything');
  assert.ok(existsSync(join(house, go[0])));
  lay('.lar-test-scratch');
  const cleared = run();
  assert.equal(cleared.status, 0, cleared.stderr);
  assert.deepEqual(stay.filter((path) => !existsSync(join(house, path))), []);
  assert.deepEqual(go.filter((path) => existsSync(join(house, path))), []);
});
