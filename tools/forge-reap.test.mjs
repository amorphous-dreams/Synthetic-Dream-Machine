import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { seedStreams, decide, parseWorktrees, reap, reapThenRest, landingTargets, dirtyOutsideGenerated, bodyEvidence, defaultSources, readBench, leftOrigin } from './forge-reap.mjs';
import { sweepBenches, claimBench, claimHeld, shedBuildCache } from './forge-launch.mjs';
import { memoryWiki, vulcanPass, benchFactTitle, proposalTitle, KILO_POINTER, BENCH_FACT, PROPOSAL } from '../packages/lararium-tw5/src/vulcan-pass.ts';

// The forge wiki as a test stands it: a Map the hand writes through, no pointer naming vulcan, so the hand runs the pass itself.
const local = (seed = []) => (streams = []) => seedStreams(memoryWiki(seed), streams);

test('the decision table ranks work, a living seat and an unlanded head above closure', () => {
  assert.deepEqual(decide({ dirty: true, live: false, closed: true, landed: true }), ['kept', 'uncommitted work']);
  assert.deepEqual(decide({ dirty: false, live: true, closed: false, landed: true }), ['kept', 'body lives']);
  assert.deepEqual(decide({ dirty: false, live: false, closed: true, landed: false }), ['kept', 'head neither landed nor pushed']);
  assert.deepEqual(decide({ dirty: false, live: false, closed: true, landed: true }), ['reap', 'body closed and head landed']);
  assert.deepEqual(decide({ dirty: false, live: false, closed: false, landed: true }), ['reap', 'no body, head landed']);
  assert.equal(decide({ dirty: false, live: false, held: true, closed: false, landed: true })[0], 'kept');
  assert.equal(decide({ dirty: false, live: false, closed: false, landed: false })[0], 'kept');
  assert.equal(decide({ dirty: false, live: false, closed: true, landed: true, readable: false })[0], 'kept');
});

test('RED a clean bench whose branch left origin stays while its owed ref stands; without the ref it reaps', async () => {
  const removed = [];
  let owed = true;
  const git = (args, where) => {
    if (args[1] === 'list') return 'worktree /m\0HEAD trunk\0\0worktree /b/owed\0HEAD abc\0branch refs/heads/bench/p/owed.push\0\0';
    if (args[0] === 'status') return '';
    if (args[0] === 'rev-parse') { if (args.some(arg => String(arg).startsWith('refs/worktree/owed'))) { if (owed) return 'abc\n'; throw Error('no owed ref'); } throw Error('no cut'); }
    if (args[0] === 'merge-base') throw Error('not landed');
    if (args[0] === 'for-each-ref') return 'refs/remotes/origin/bench/p/owed.push [gone]';
    if (args[1] === 'remove') removed.push(args[3]);
    if (args[0] === 'rev-list') return 'trunk';
    return '';
  };
  const sweep = () => reap({ house: () => memoryWiki([]), cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: true, starts: 0 }), held: () => false, edges: () => [], crest: () => [], out: () => {} });
  await sweep();
  assert.deepEqual(removed, []);
  owed = false;
  await sweep();
  assert.deepEqual(removed, ['/b/owed']);
});

test('generated output and submodule pointers never read as work; a tracked source edit does', () => {
  const z = (...entries) => entries.join('\0') + '\0';
  assert.equal(dirtyOutsideGenerated(z(' M genesis/seed.json', '?? genesis/cas/abc')), false);
  assert.equal(dirtyOutsideGenerated(z('?? packages/x/src/new-file.ts')), true);
  assert.equal(dirtyOutsideGenerated(z(' M genesis/seed.json', ' M tools/forge-reap.mjs')), true);
  assert.equal(dirtyOutsideGenerated(z('R  tools/new.mjs', 'genesis/old')), true);
  assert.equal(dirtyOutsideGenerated(''), false);
});

test("the forge's own mark (.forge-owner) alone never reads as work; with another untracked file, or tracked and changed, it does", () => {
  const z = (...entries) => entries.join('\0') + '\0';
  assert.equal(dirtyOutsideGenerated(z('?? .forge-owner')), false);
  assert.equal(dirtyOutsideGenerated(z('?? .forge-owner', '?? notes.txt')), true);
  assert.equal(dirtyOutsideGenerated(z(' M .forge-owner')), true);
  assert.equal(dirtyOutsideGenerated(z('A  .forge-owner')), true);
});

test('seat evidence reads a live pid as live and an exit or dead pid as closed', () => {
  const start = '== body start p:writer/p.crosses.east cap=claude-cli pid=41\n';
  assert.deepEqual(bodyEvidence([start], pid => pid === 41), { live: true, closed: false, starts: 1 });
  assert.deepEqual(bodyEvidence([start], () => false), { live: false, closed: true, starts: 1 });
  assert.deepEqual(bodyEvidence([start + '== body exit p:writer/p.crosses.east code=0 signal=none\n'], () => true), { live: false, closed: true, starts: 1 });
  assert.deepEqual(bodyEvidence([], () => true), { live: false, closed: false, starts: 0 });
});

test('a body that exits other than code=0 keeps its bench, naming the code (reaper-burns-failed-body-testimony)', () => {
  // RED before: the evidence read the exit as closed alone, and the decision read "body closed and head landed", so the reap took
  // the bench and its log, the body's only testimony ("Not logged in", 2026-12-15).
  const start = '== body start p:writer/p.crosses.east cap=claude-cli pid=41\n';
  const failed = start + '== body exit p:writer/p.crosses.east code=1 signal=none\n';
  assert.deepEqual(bodyEvidence([failed], () => false), { live: false, closed: true, starts: 1, failed: 'code=1 signal=none' });
  for (const nothingLanded of [{ landed: true, carried: false }, { landed: false }]) assert.deepEqual(decide({ dirty: false, live: false, closed: true, ...nothingLanded, failed: 'code=1 signal=none' }),
    ['kept', 'body failed (code=1 signal=none): its log keeps the testimony']);
  // Commits of its own that landed free the bench, whatever the exit (four benches stood 1 to 2 days, 2026-12-25).
  assert.deepEqual(decide({ dirty: false, live: false, closed: true, landed: true, failed: 'code=1 signal=none' }), ['reap', 'body closed and head landed']);
  // CONTROL: a clean exit and an exit line from an older launcher (no code) still reap once landed.
  assert.equal(bodyEvidence([start + '== body exit p:writer/p.crosses.east code=0 signal=none\n'], () => false).failed, undefined);
  assert.equal(bodyEvidence([start + '== body exit p:writer/p.crosses.east\n'], () => false).failed, undefined);
  assert.deepEqual(decide({ dirty: false, live: false, closed: true, landed: true }), ['reap', 'body closed and head landed']);
});

test('sources list the mirrors under the house the shim names (LARES_HOUSE) and the scratch root of the cwd repo', () => {
  const sources = defaultSources({ cwd: '/repo', env: { LARES_HOUSE: '/nowhere-house' }, home: '/home/x' });
  assert.deepEqual(sources, [{ repo: '/repo', roots: ['/home/x/.lares-scratch'] }]);
});

const lists = {
  '/m1': 'worktree /m1\0HEAD z\0\0worktree /b/dead\0HEAD d1\0branch refs/heads/spirit/dead\0\0worktree /b/gen\0HEAD d2\0branch refs/heads/spirit/gen\0\0worktree /b/live\0HEAD d3\0branch refs/heads/spirit/live\0\0',
  '/m2': 'worktree /m2\0HEAD z\0\0worktree /b/other\0HEAD d4\0branch refs/heads/spirit/other\0\0worktree /b/open\0HEAD d5\0branch refs/heads/spirit/open\0\0worktree /b/unlanded\0HEAD d6\0branch refs/heads/spirit/unlanded\0\0worktree /b/newsrc\0HEAD d7\0branch refs/heads/spirit/newsrc\0\0',
};
test('two mirrors: generated-only dirt, a dead landed seat reap; a live seat, an open edge, an unlanded head and a new untracked source file stay', async () => {
  const removed = [], lines = [];
  const git = (args, where) => {
    if (args[1] === 'list') return lists[where];
    if (args[0] === 'status') return where === '/b/gen' ? ' M genesis/seed.json\0?? genesis/cas/f\0 M packages/lararium-tw5/plugins/lares-lararium.json\0' : where === '/b/unlanded' ? '' : where === '/b/open' ? '' : where === '/b/newsrc' ? '?? src/brand-new.ts\0' : '';
    if (args[0] === 'merge-base') { if (args[2] === 'd6') throw Error('unlanded'); return ''; }
    if (args[1] === 'remove') removed.push([where, args[3]]);
    return '';
  };
  const bench = tree => ({ '/b/dead': { live: false, closed: true }, '/b/gen': { live: false, closed: true }, '/b/live': { live: true, closed: false }, '/b/other': { live: false, closed: true }, '/b/open': { live: false, closed: true }, '/b/unlanded': { live: false, closed: true }, '/b/newsrc': { live: false, closed: true } })[tree];
  const locked = [];
  const lock = async (repo, work) => { locked.push(repo); return work(); };
  const n = await reap({ house: local(), lock, cwd: '/elsewhere', sources: [{ repo: '/m1', roots: ['/b'] }, { repo: '/m2', roots: ['/b'] }], git, bench, edges: () => [{ dir: '/b/open', returned: '' }], out: x => lines.push(x) });
  assert.equal(n, 7);
  assert.deepEqual(locked.sort(), ['/m1', '/m1', '/m2']);
  assert.match(lines.join('\n'), /\/b\/newsrc · kept · uncommitted work/);
  assert.deepEqual(removed.sort(), [['/m1', '/b/dead'], ['/m1', '/b/gen'], ['/m2', '/b/other']]);
  assert.match(lines.join('\n'), /\/b\/live · kept · body lives/);
  assert.match(lines.join('\n'), /\/b\/open · kept · body lives/);
  assert.match(lines.join('\n'), /\/b\/unlanded · kept · head neither/);
});

test('an unreadable wake list keeps every bench, even one its own logs show closed', async () => {
  const removed = [];
  const git = (args) => { if (args[1] === 'list') return lists['/m2']; if (args[1] === 'remove') removed.push(args[3]); return ''; };
  const lines = [];
  await reap({ house: local(), cwd: '/e', sources: [{ repo: '/m2', roots: ['/b'] }], git, bench: () => ({ live: false, closed: true }), edges: () => { throw Error('offline'); }, out: x => lines.push(x) });
  assert.deepEqual(removed, []);
  assert.match(lines.at(-1), /wake records unread \(offline\); every bench kept/);
});

test('an arm\'s bench branch lands into trunk; a pushed branch counts landed', async () => {
  assert.deepEqual(landingTargets('refs/heads/bench/p/p.crosses.east'), ['origin/develop']);
  assert.deepEqual(landingTargets('refs/heads/bench/p/p.crosses.west'), ['origin/develop']);
  assert.deepEqual(landingTargets(undefined), ['origin/develop']);
  const asked = [];
  const git = (args, where) => { if (args[1] === 'list') return 'worktree /b/s\0HEAD h\0branch refs/heads/bench/p/p.crosses.east\0\0'; if (args[0] === 'merge-base') { asked.push(args[3]); if (args[3] !== 'origin/bench/p/p.crosses.east') throw Error('no'); } return ''; };
  const lines = [];
  await reap({ house: local(), cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: true }), edges: () => [], out: x => lines.push(x) });
  assert.deepEqual(asked, ['origin/develop', 'origin/bench/p/p.crosses.east']);
  assert.match(lines[0], /reaped/);
});

test('RED a bench whose head stands only at its cut reaps as nothing landed, never as a landed head (codex.breathes-its.wake)', async () => {
  // RED before: pueo's Luna bench (2026-12-19) held no commit past refs/worktree/cut, which develop held, and the reap logged
  // "body closed and head landed" for a body that landed nothing.
  const run = async (cut) => {
    const git = (args, where) => {
      if (args[1] === 'list') return 'worktree /b/c\0HEAD h1\0branch refs/heads/bench/p/p.crosses.east\0\0';
      if (args[0] === 'rev-parse' && args.includes('refs/worktree/cut^{commit}')) { if (where !== '/b/c') throw Error('wrong tree'); if (cut === null) throw Error('no cut'); return `${cut}\n`; }
      return '';
    };
    const lines = [], crests = [];
    await reap({ house: local(), cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }], git, crest: (c) => { crests.push(c.sha); return []; }, bench: () => ({ live: false, closed: true }), edges: () => [], out: x => lines.push(x) });
    return [lines[0], crests.length];
  };
  // Its cut crests nothing either: no arm's head moved.
  assert.deepEqual(await run('h1'), ['/b/c · reaped · body closed, nothing landed', 0]);
  // CONTROL: a head past its cut, and a bench cut before the ref, still read as a landed head.
  assert.deepEqual(await run('h0'), ['/b/c · reaped · body closed and head landed', 1]);
  assert.deepEqual(await run(null), ['/b/c · reaped · body closed and head landed', 1]);
});

test('the forge sweeps one at a time and a refusal leaves a line, never a throw', async () => {
  const said = [];
  assert.equal(await sweepBenches(() => { throw Error('boom'); }, x => said.push(x), async () => {}), true);
  assert.match(said[0], /sweep refused: boom/);
  let inner;
  await sweepBenches(async () => { inner = await sweepBenches(() => {}, () => {}, async () => {}); }, () => {}, async () => {});
  assert.equal(inner, false);
});
test('a sweep that finds nothing new says nothing: only lines the last sweep did not speak reach the log', async () => {
  const said = [];
  const lines = ['/b/x · kept · uncommitted work', 'wake records unread (lares exit 4); every bench kept'];
  await sweepBenches(async ({ out }) => lines.forEach(out), x => said.push(x), async () => {});
  await sweepBenches(async ({ out }) => lines.forEach(out), x => said.push(x), async () => {});
  assert.deepEqual(said, lines);
  await sweepBenches(async ({ out }) => { out(lines[0]); out('/b/y · reaped · closed'); }, x => said.push(x), async () => {});
  assert.deepEqual(said.slice(2), ['/b/y · reaped · closed']);
});
test('the sweep hands reap a lock that takes the mirror lock for a .git repo and passes a checkout straight', async () => {
  let given;
  await sweepBenches(async opts => { given = opts; }, () => {}, async () => {});
  assert.equal(await given.lock('/repo', async () => 'plain'), 'plain');
});

test('after a reap the forge rests through stopIfIdle only when the doors stand', async () => {
  const quiet = { house: local(), cwd: '/repo', sources: [], git: () => '', edges: () => [], out: () => {} };
  assert.deepEqual((await reapThenRest(quiet)).rested, { decision: 'no doors' });
  const log = [];
  const doors = { read: async () => ({ phase: 'stopped' }), openEdges: async () => 0, cas: async () => null, stop: async () => log.push('stop') };
  assert.deepEqual((await reapThenRest({ forge: 'f', doors, ...quiet })).rested, { decision: 'stopped' });
  assert.deepEqual(log, []);
});
test('parseWorktrees splits porcelain entries', () => {
  assert.equal(parseWorktrees(lists['/m1']).length, 4);
});

test('a bench cut by this forge stays claimed until its body starts', () => {
  claimBench('/b/fresh');
  assert.equal(claimHeld('/b/fresh', { starts: 0 }), true);
  assert.equal(claimHeld('/b/fresh', { starts: 1 }), false);
  assert.equal(claimHeld('/b/fresh', { starts: 0 }), false);
  assert.equal(claimHeld('/b/never', { starts: 0 }), false);
});

test('a bench taken up for a second body stays claimed past the first body\'s log, until the second starts (the-reaper-takes-a-bench-a-relaunch-reuses)', async () => {
  const { mkdtempSync, mkdirSync, appendFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { readBench } = await import('./forge-bodies.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'claim-'));
  try {
    mkdirSync(join(dir, '.lares'));
    const log = join(dir, '.lares', 'body-p.log');
    appendFileSync(log, '== body start p/p.crosses.east cap=claude-cli pid=999999991\n== body exit p/p.crosses.east code=0 signal=none\n');
    const read = () => readBench(dir, () => false, { list: () => [], cwd: () => '/' });
    assert.equal(read().closed, true);
    claimBench(dir);
    assert.equal(claimHeld(dir, read()), true, 'the first body\'s log frees no second claim');
    appendFileSync(log, '== body start p/p.crosses.east cap=claude-cli pid=999999992\n');
    assert.equal(claimHeld(dir, read()), false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a bench a launch takes up between the sweep\'s read and its remove stays', async () => {
  const removed = [], lines = [];
  let reads = 0;
  const git = (args) => {
    if (args[1] === 'list') return 'worktree /b/done\0HEAD h\0branch refs/heads/bench/p/p.crosses.east\0\0';
    if (args[1] === 'remove') removed.push(args[3]);
    return '';
  };
  const sweep = (held) => reap({ house: () => memoryWiki([]), cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: true, starts: 1 }), held, edges: () => [], crest: () => [], out: x => lines.push(x) });
  await sweep(() => reads++ > 0);
  assert.deepEqual(removed, []);
  assert.match(lines.join('\n'), /\/b\/done · kept · a launch took the bench up/);
  await sweep(() => false);
  assert.deepEqual(removed, ['/b/done'], 'CONTROL: unclaimed, it leaves');
});

test('a provisioning marker holds its bench while its pid answers and frees it when the pid ends', async () => {
  const { mkdtempSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const bench = mkdtempSync(join(tmpdir(), 'bench-'));
  writeFileSync(join(bench, '.forge-owner'), JSON.stringify({ pid: 77 }));
  assert.equal(readBench(bench, pid => pid === 77).live, true);
  assert.equal(readBench(bench, pid => pid === 77).body, true);
  assert.equal(readBench(bench, () => false).live, false);
  writeFileSync(join(bench, '.forge-owner'), 'garbled');
  assert.equal(readBench(bench, () => false).live, true);
});

test('the live bodies a forge holds: each bench whose held log names a body started and not exited, its pid answering; a closed or dead one names none', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { liveBodies } = await import('./forge-reap.mjs');
  const benches = mkdtempSync(join(tmpdir(), 'benches-'));
  const plant = (name, log) => { mkdirSync(join(benches, name, '.lares'), { recursive: true }); writeFileSync(join(benches, name, '.lares', 'body-pet-crosses.log'), log); };
  plant('bench-aaa', '== body start pet:writer/pet.crosses.east cap=x pid=41\n');
  plant('bench-bbb', '== body start pet:writer/pet.crosses.west cap=x pid=42\n== body exit pet:writer/pet.crosses.west code=0\n');
  plant('bench-ccc', '== body start pet:writer/pet.crosses.north cap=x pid=43\n');
  mkdirSync(join(benches, '.pnpm-store'));
  assert.deepEqual(liveBodies(benches, (pid) => pid === 41 || pid === 42), ['bench-aaa']);
  assert.deepEqual(liveBodies(join(benches, 'gone')), []);
  // A benches path that stands but will not list throws its cause: the raise reads a cause, never a guessed none.
  writeFileSync(join(benches, 'a-file'), '');
  assert.throws(() => liveBodies(join(benches, 'a-file')), /benches unreadable at .*a-file: ENOTDIR/);
});

// THE READER TRAVELS WITH THE RAISE (vulcan-benches): the shim pipes forge-bodies.mjs from the host checkout into a standing
// forge's node on stdin, so the one file must stand on node builtins alone and answer as a piped entry.
test('forge-bodies answers piped on stdin with builtins alone: the live benches comma-joined, or its cause and exit 1', async () => {
  const { mkdtempSync, mkdirSync, readFileSync, writeFileSync } = await import('node:fs');
  const { spawnSync } = await import('node:child_process');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const source = readFileSync(new URL('./forge-bodies.mjs', import.meta.url), 'utf8');
  assert.deepEqual([...source.matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]).filter((s) => !s.startsWith('node:')), [], 'no import outside node builtins');
  const benches = mkdtempSync(join(tmpdir(), 'benches-'));
  mkdirSync(join(benches, 'bench-live', '.lares'), { recursive: true });
  writeFileSync(join(benches, 'bench-live', '.lares', 'body-pet-crosses.log'), `== body start pet:writer/pet.crosses.east cap=x pid=${process.pid}\n`);
  mkdirSync(join(benches, 'bench-idle'));
  const piped = (dir) => spawnSync(process.execPath, ['--input-type=module', '-', dir], { input: source, cwd: tmpdir(), encoding: 'utf8' });
  const ok = piped(benches);
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(ok.stdout, 'bench-live');
  writeFileSync(join(benches, 'a-file'), '');
  const bad = piped(join(benches, 'a-file'));
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /^forge-bodies: benches unreadable at .*a-file: ENOTDIR$/m);
});

// THE CREST CLOSES THE CIRCLE: the reap's own landed test writes the lane's landing half.
test('an arm whose head merged into develop crests: the lane-head names its head and each wake the bench answered breathes cut', async () => {
  const { armOf, laneHeadOf, wakesCut, landCrest, LANE_HEAD } = await import('./forge-reap.mjs');
  assert.deepEqual(armOf('refs/heads/bench/ahi/ahi.crosses.east'), { pet: 'ahi', bearing: 'ahi.crosses.east', branch: 'bench/ahi/ahi.crosses.east' });
  assert.equal(armOf('refs/heads/spirit/ahi'), null);
  assert.equal(armOf(undefined), null);
  const sha = 'a'.repeat(40), other = 'b'.repeat(40);
  const fact = laneHeadOf({ pet: 'ahi', branch: 'bench/ahi/ahi.crosses.east', sha }, { arms: `bench/ahi/ahi.holds.west@${other} bench/ahi/ahi.crosses.east@${'c'.repeat(40)}` });
  assert.equal(fact.title, `${LANE_HEAD}ahi`);
  assert.deepEqual(fact.fields, { ancestry: 'in-develop', about: `bench/ahi/ahi.crosses.east@${sha}`, arms: `bench/ahi/ahi.crosses.east@${sha} bench/ahi/ahi.holds.west@${other}`, lane: 'ahi' });
  const records = [{ title: 'w1', dir: '/b/s', breath: 'hum', returned: 'r' }, { title: 'w2', dir: '/b/s', breath: 'cut', returned: 'r' }, { title: 'w3', dir: '/b/t', breath: 'hum', returned: 'r' }];
  assert.deepEqual(wakesCut(records, '/b/s'), ['w1']);
  const wrote = [];
  const said = await landCrest({ pet: 'ahi', branch: 'bench/ahi/ahi.crosses.east', sha, wakes: ['w1'] }, '/e', { record: () => null, read: () => undefined, write: (t, f, r) => wrote.push([t, f, r]) });
  assert.deepEqual(wrote.map(([t, f, r]) => [t, f.breath ?? f.about, r]), [[`${LANE_HEAD}ahi`, `bench/ahi/ahi.crosses.east@${sha}`, 'default'], ['w1', 'cut', 'forge']]);
  assert.match(said.join('\n'), /w1 cut/);
  const refused = await landCrest({ pet: 'ahi', branch: 'bench/ahi/ahi.crosses.east', sha, wakes: ['w1'] }, '/e', { record: () => null, read: () => { throw Error('offline'); }, write: () => { throw Error('door shut'); } });
  assert.match(refused.join('\n'), /unlanded \(door shut\)[\s\S]*w1 uncut \(door shut\)/);
});

test('RED a bench whose head already holds a crest record reads its breath before it asks; an ask that never settles names itself', async () => {
  const { landCrest, reap } = await import('./forge-reap.mjs');
  const sha = 'a'.repeat(40), arm = { pet: 'ahi', branch: 'bench/ahi/ahi.crosses.east', sha, wakes: ['w1'] };
  const wrote = [];
  const run = (breath, why) => landCrest(arm, '/e', { record: async () => ({ breath, ...(why ? { why } : {}) }), read: () => { throw Error('asked'); }, write: (t) => wrote.push(t) });
  for (const breath of ['landed', 'answered']) assert.match((await run(breath)).join(' '), new RegExp(`crest ${breath}`));
  assert.deepEqual(wrote, [], 'a crest already there asks and writes nothing');
  await assert.rejects(run('refused', 'ci red'), /crest refused.*ci red/);
  await assert.rejects(run('held', 'gate shut'), /crest held.*gate shut/);
  const asked = [];
  await landCrest(arm, '/e', { record: async () => null, read: () => undefined, write: (t) => asked.push(t) });
  assert.equal(asked.length, 2, 'a head with no crest asks');
  const other = 'b'.repeat(40);
  const git = (args) => args[1] === 'list' ? `worktree /b/m\0HEAD ${sha}\0branch refs/heads/bench/ahi/ahi.crosses.east\0\0worktree /b/n\0HEAD ${other}\0branch refs/heads/bench/kai/kai.crosses.east\0\0` : args[0] === 'rev-list' ? 'tip\n' : '';
  const lines = [];
  await reap({ house: local(), cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: true }), edges: () => [], crest: (c) => c.pet === 'ahi' ? new Promise(() => {}) : [], asks: new Map(), out: (x) => lines.push(x) });
  assert.match(lines.join('\n'), new RegExp(`/b/m · kept · crest ask unsettled for bench/ahi/ahi.crosses.east@${sha}`));
});

// Live evidence (2026-12-23): four benches whose heads develop carried read `crest ask unsettled` sweep after sweep, beside benches with nothing to ask.
test('a head refused in a shared batch and landed alone reads landed; CONTROL: one only refused reads refused', async () => {
  const { crestRecordOf } = await import('./forge-reap.mjs');
  const sha = 'f'.repeat(40), head = `bench/reap/late.crosses.east@${sha}`;
  const read = (...fields) => crestRecordOf({ branch: 'bench/reap/late.crosses.east', sha }, '/e', async () => ({ stdout: JSON.stringify({ data: { entries: fields.map((f) => ({ fields: f })) } }) }));
  const refused = { breath: 'refused', 'caused-by': `bench/kai/kai.breaks.west@${'1'.repeat(40)} ${head}`, why: 'the build refused' };
  assert.equal((await read(refused, { breath: 'landed', 'caused-by': head })).breath, 'landed');
  assert.equal((await read(refused)).breath, 'refused');
  assert.equal(await read(), null);
});

// Live evidence (2026-12-23), the same sweeps:
test('a bench with nothing to ask never outruns a crest ask, and an ask that outlives its sweep answers the next one, asked once', async () => {
  const { reap } = await import('./forge-reap.mjs');
  const heads = { quick: 'c'.repeat(40), slow: 'd'.repeat(40), dirty: 'e'.repeat(40) };
  const standing = new Set(Object.keys(heads)), asked = [];
  const git = (args, where) => {
    if (args[1] === 'list') return [...standing].map((k) => `worktree /b/${k}\0HEAD ${heads[k]}\0branch refs/heads/bench/reap/${k}.crosses.east\0\0`).join('');
    if (args[1] === 'remove') standing.delete(args[3].slice(3));
    if (args[0] === 'status') return where === '/b/dirty' ? '?? src/new.ts\0' : '';
    return args[0] === 'rev-list' ? 'tip\n' : '';
  };
  const crest = (c) => { asked.push(c.branch); return new Promise((r) => setTimeout(r, c.branch.includes('slow') ? 60 : 15, [])); };
  const sweep = async () => { const lines = []; await reap({ house: local(), cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: true }), edges: () => [], crest, out: (x) => lines.push(x) }); return lines.join('\n'); };
  const first = await sweep();
  assert.match(first, /\/b\/slow · kept · crest ask unsettled/);
  assert.deepEqual([...standing], ['slow', 'dirty'], 'the first answer frees its bench, whatever stands beside it');
  await new Promise((r) => setTimeout(r, 80));
  await sweep();
  assert.deepEqual([...standing], ['dirty'], 'the late answer waited for this sweep');
  assert.equal(asked.filter((b) => b.includes('slow')).length, 1, 'one ask, across both sweeps');
});

test('the reap crests a bench merged into develop, never one at its cut base, one only pushed, or a non-arm ref', async () => {
  const sha = 'a'.repeat(40);
  const list = `worktree /b/merged\0HEAD ${sha}\0branch refs/heads/bench/ahi/ahi.crosses.east\0\0worktree /b/base\0HEAD base1\0branch refs/heads/bench/kai/kai.crosses.east\0\0worktree /b/pushed\0HEAD p1\0branch refs/heads/bench/lua/lua.crosses.east\0\0worktree /b/old\0HEAD o1\0branch refs/heads/spirit/old\0\0`;
  const git = (args) => {
    if (args[1] === 'list') return list;
    if (args[0] === 'rev-list') return 'tip\nbase1\nroot\n';
    if (args[0] === 'merge-base') { if (args[2] === 'p1' && args[3] === 'origin/develop') throw Error('no'); return ''; }
    return '';
  };
  const crested = [], lines = [];
  await reap({ house: local(), cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: true }), edges: () => [{ title: 'w1', dir: '/b/merged', breath: 'hum', returned: 'r' }], crest: (c) => { crested.push(c); return ['crest said']; }, out: x => lines.push(x) });
  assert.deepEqual(crested, [{ pet: 'ahi', bearing: 'ahi.crosses.east', branch: 'bench/ahi/ahi.crosses.east', sha, wakes: ['w1'] }]);
  assert.match(lines.join('\n'), /\/b\/merged · crest said/);
  assert.match(lines.join('\n'), /\/b\/pushed · reaped/);
});

test('RED the hand decides on the reads it just took: no written proposal is waited for, and a stale one sways nothing', async () => {
  const pointer = { title: KILO_POINTER, passes: 'placement talos vulcan' };
  const list = 'worktree /b/done\0HEAD h\0branch refs/heads/bench/p/p.crosses.east\0\0worktree /b/wip\0HEAD w\0branch refs/heads/bench/p/p.crosses.west\0\0';
  const removed = [], lines = [];
  const git = (args, where) => {
    if (args[1] === 'list') return list;
    if (args[1] === 'remove') { removed.push(args[3]); return ''; }
    return args[0] === 'status' && where === '/b/wip' ? '?? packages/a/src/new.ts\0' : '';
  };
  const wiki = memoryWiki([pointer]);
  wiki.put({ title: proposalTitle('/b/wip'), 'msg-to': '/b/wip', 'caused-by': 'stale', subscribable: 'reap', why: 'x', 'wake-open': 'no' });
  await reap({ house: () => wiki, cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: true }), edges: () => [], crest: () => [], out: x => lines.push(x) });
  assert.deepEqual(removed, ['/b/done'], 'a landed bench leaves on the first sweep; unsaved work stays whatever a stale proposal says');
  assert.match(lines.join('\n'), /\/b\/wip · kept · uncommitted work/);
  assert.equal(wiki.get(benchFactTitle('/b/done')), undefined);
});

test("the fact's yin: a bench gone from a list read whole leaves with its proposal; one under an unread mirror stays", async () => {
  const gone = { title: benchFactTitle('/b/gone'), bench: '/b/gone', repo: '/m', readable: 'yes', dirty: 'yes', held: 'no', body: 'none', landed: 'no' };
  const far = { title: benchFactTitle('/c/far'), bench: '/c/far', repo: '/broken', readable: 'yes', dirty: 'yes', held: 'no', body: 'none', landed: 'no' };
  const wiki = memoryWiki([gone, far]);
  vulcanPass(wiki);
  const git = (args, where) => { if (args[1] === 'list') { if (where === '/broken') throw Error('mirror unreadable'); return ''; } return ''; };
  await reap({ house: () => wiki, cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }, { repo: '/broken', roots: ['/c'] }], git, bench: () => ({ live: false, closed: true }), edges: () => [], out: () => {} });
  assert.deepEqual(wiki.titles(BENCH_FACT), [benchFactTitle('/c/far')]);
  assert.deepEqual(wiki.titles(PROPOSAL), [proposalTitle('/c/far')]);
});

test('a house the hand cannot read keeps every bench', async () => {
  const removed = [], lines = [];
  const git = (args) => { if (args[1] === 'list') return 'worktree /b/x\0HEAD h\0\0'; if (args[1] === 'remove') removed.push(args[3]); return ''; };
  await reap({ house: () => { throw Error('door shut'); }, cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: true }), edges: () => [], out: x => lines.push(x) });
  assert.deepEqual(removed, []);
  assert.match(lines.join('\n'), /vulcan records unread \(door shut\); every bench kept/);
});

test('the disk hand reads each kind alone and lays one whole gauge per kind', async () => {
  const { readDisk, gaugesOf, layGauges } = await import('./vulcan-disk.mjs');
  const sh = (cmd, args) => {
    if (cmd === 'du') return `${args[1] === '/b' ? 100 : 40}\t${args[1]}\n`;
    if (cmd === 'pnpm') return '/store\n';
    if (cmd === 'docker') throw Error('docker absent here');
    if (cmd === 'git') return 'size: 1\nsize-pack: 2\n';
    return '';
  };
  const readings = readDisk({ sources: [{ repo: '/m.git', roots: ['/b'] }, { repo: '/cwd', roots: ['/s'] }], sh });
  assert.deepEqual(readings.benches, { bytes: 140, of: '/b /s' });
  assert.deepEqual(readings['pnpm-store'], { bytes: 40, of: '/store' });
  assert.deepEqual(readings['git-objects'], { bytes: 3 * 1024, of: '/m.git' });
  assert.equal(readings['docker-images'].why, 'docker absent here');
  const gauges = gaugesOf(readings, 'forge-node');
  assert.deepEqual(gauges.map((g) => [g.kind, g.readable]), [['benches', 'yes'], ['pnpm-store', 'yes'], ['docker-images', 'no'], ['docker-volumes', 'no'], ['build-cache', 'no'], ['git-objects', 'yes']]);
  const put = [], said = [];
  layGauges(gauges, { put: (title, fields) => { if (fields.kind === 'build-cache') throw Error('door shut'); put.push([title, fields]); }, out: (x) => said.push(x) });
  assert.equal(put.length, 5);
  assert.ok(put.every(([t, f]) => t.endsWith(`/disk/${f.kind}`) && !('title' in f) && 'why' in f && 'bytes' in f));
  assert.match(said.join('\n'), /build-cache · gauge unlaid \(door shut\)/);
});

// THE FORGE SHEDS ITS WEIGHT (lar:///ha.ka.ba/kina/forge-benches-never-reap): 29 merged, idle benches sat kept "body lives" because
// each one's stream hummed (its body ended) yet carried no `returned`, and the pass read every stream without `returned` as open.
test('a stream that hums ends its hold: a merged idle bench reaps, a bench dirty outside generated paths keeps and names itself', async () => {
  const list = 'worktree /b/merged\0HEAD h1\0branch refs/heads/bench/p/p.lands.home\0\0worktree /b/worked\0HEAD h2\0branch refs/heads/bench/p/p.keeps.work\0\0';
  const removed = [], lines = [];
  const git = (args, where) => {
    if (args[1] === 'list') return list;
    if (args[0] === 'status') return where === '/b/worked' ? ' M tools/forge-reap.mjs\0' : ' M genesis/seed.json\0';
    if (args[1] === 'remove') removed.push(args[3]);
    return '';
  };
  const edges = () => [
    { title: 'lar:///ha.ka.ba/shrine/spirit/p/p.lands.home', dir: '/b/merged', breath: 'hum', returned: undefined },
    { title: 'lar:///ha.ka.ba/shrine/spirit/p/p.keeps.work', dir: '/b/worked', breath: 'cut', returned: undefined },
  ];
  await reap({ house: local(), cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: true }), edges, crest: () => [], out: x => lines.push(x) });
  assert.deepEqual(removed, ['/b/merged']);
  assert.match(lines.join('\n'), /\/b\/merged · reaped · /);
  assert.match(lines.join('\n'), /\/b\/worked · kept · uncommitted work/);
});

test('an orphan bench dir (no .git, only body logs, no live body) leaves; a live one, a worktree and a dot dir stay', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, existsSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const root = mkdtempSync(join(tmpdir(), 'forge-orphans-'));
  const dir = (name, files) => { for (const [rel, body] of Object.entries(files)) { mkdirSync(join(root, name, rel, '..'), { recursive: true }); writeFileSync(join(root, name, rel), body); } return join(root, name); };
  const orphan = dir('bench-a-orphan', { '.lares/body-x.log': '== body start x pid=1\n== body exit x code=0 signal=none\n' });
  const breathing = dir('bench-b-breathing', { '.lares/body-y.log': 'live' });
  const tree = dir('bench-c-tree', { '.git': 'gitdir: /m/worktrees/c' });
  const cache = dir('.build-cache', { 'tw5/k/files.json': '[]' });
  const lines = [];
  const git = (args) => (args[1] === 'list' ? '' : '');
  await reap({ house: local(), cwd: '/e', sources: [{ repo: '/m.git', roots: [root], orphans: true }], git, bench: (b) => ({ live: b === breathing, closed: b !== breathing }), edges: () => [], out: x => lines.push(x) });
  assert.equal(existsSync(orphan), false);
  assert.equal(existsSync(breathing), true);
  assert.equal(existsSync(tree), true);
  assert.equal(existsSync(cache), true);
  assert.match(lines.join('\n'), new RegExp(`${orphan} · removed · orphan`));
  assert.match(lines.join('\n'), new RegExp(`${breathing} · kept · orphan dir, body lives`));
});

test('the reap entry runs through a linked tools dir (the forge runs /app/tools, a link into the checkout) and speaks', async () => {
  const { mkdtempSync, symlinkSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join, dirname } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const { spawnSync } = await import('node:child_process');
  const app = mkdtempSync(join(tmpdir(), 'forge-app-'));
  symlinkSync(dirname(fileURLToPath(import.meta.url)), join(app, 'tools'));
  const r = spawnSync(process.execPath, [join(app, 'tools', 'forge-reap.mjs'), '--help'], { encoding: 'utf8' });
  assert.match(r.stdout, /reap closed forge and scratch benches/);
});

test('forge sources sweep orphans; the scratch source never does', async () => {
  const { mkdtempSync, mkdirSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const house = mkdtempSync(join(tmpdir(), 'forge-house-'));
  mkdirSync(join(house, 'realms', 'forge', 'repos', 'r.git'), { recursive: true });
  const sources = defaultSources({ cwd: '/repo', env: { LARES_HOUSE: house }, home: '/home/x' });
  assert.deepEqual(sources, [{ repo: join(house, 'realms', 'forge', 'repos', 'r.git'), roots: [join(house, 'forge', 'benches')], orphans: true }, { repo: '/repo', roots: ['/home/x/.lares-scratch'] }]);
});

// THE FORGE REAPS ITS OWN BENCH ROOT: inside the forge the process stands in /app, the image's code tree and no repository, so
// its sources name the forge realm's mirrors alone and never list /app's worktrees (a `not a git repository` line each pass).
test('RED inside the forge the reap lists only its mirrors, never the cwd it runs in', () => {
  const sources = defaultSources({ cwd: '/app', env: { LARES_FORGE_HOME: '/home/forge' }, home: '/home/forge' });
  assert.ok(sources.every((s) => s.repo !== '/app'), JSON.stringify(sources));
});

test('RED a bench whose patches landed in develop under other shas, or whose branch left origin, reaps; one carrying an unlanded patch keeps', async () => {
  const list = 'worktree /b/cherried\0HEAD c1\0branch refs/heads/bench/p/p.rebased.home\0\0worktree /b/gone\0HEAD g1\0branch refs/heads/bench/p/p.left.origin\0\0worktree /b/ahead\0HEAD a1\0branch refs/heads/bench/p/p.still.ahead\0\0';
  const removed = [], lines = [];
  const git = (args, where) => {
    if (args[1] === 'list') return list;
    if (args[0] === 'merge-base') throw Error('not an ancestor');
    if (args[0] === 'cherry') return args[2] === 'c1' ? '- 1111\n- 2222\n' : args[2] === 'a1' ? '- 3333\n+ 4444\n' : '+ 5555\n';
    if (args[0] === 'for-each-ref') return args.at(-1) === 'refs/heads/bench/p/p.left.origin' ? 'refs/remotes/origin/bench/p/p.left.origin [gone]\n' : '\n';
    if (args[1] === 'remove') removed.push(args[3]);
    return '';
  };
  await reap({ house: local(), cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: true }), edges: () => [], crest: () => [], out: x => lines.push(x) });
  assert.deepEqual(removed.sort(), ['/b/cherried', '/b/gone']);
  assert.match(lines.join('\n'), /\/b\/ahead · kept · head neither/);
});

test('RED a branch cut from another branch keeps when that other one leaves origin; CONTROL: its own origin copy gone reads left', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'reap-upstream-'));
  const git = (args, where = dir) => { const r = spawnSync('git', args, { cwd: where, encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout; };
  try {
    git(['init', '-q', '-b', 'develop']);
    git(['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'one']);
    git(['remote', 'add', 'origin', dir]);
    for (const name of ['bench/p/older', 'bench/p/own']) git(['update-ref', `refs/remotes/origin/${name}`, 'HEAD']);
    git(['branch', '-q', '--track', 'bench/p/newer', 'origin/bench/p/older']);
    git(['branch', '-q', '--track', 'bench/p/own', 'origin/bench/p/own']);
    assert.equal(leftOrigin(git, dir, 'bench/p/own'), false);
    for (const name of ['bench/p/older', 'bench/p/own']) git(['update-ref', '-d', `refs/remotes/origin/${name}`]);
    assert.equal(leftOrigin(git, dir, 'bench/p/newer'), false);
    assert.equal(leftOrigin(git, dir, 'bench/p/own'), true);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('RED after the reap the sweep sheds the build cache, inside the forge alone, keyed by every tree still standing under a bench root', async () => {
  const said = [];
  let shedWith;
  await sweepBenches(async ({ out }) => out('/b/x · reaped · closed'), (x) => said.push(x), async ({ say }) => { shedWith = true; say('build-cache: evicted 2 entries no standing head can use (1.0 MB freed)'); });
  assert.equal(shedWith, true);
  assert.deepEqual(said, ['/b/x · reaped · closed', 'build-cache: evicted 2 entries no standing head can use (1.0 MB freed)']);
  const sources = [{ repo: '/m.git', roots: ['/forge/benches'], orphans: true }, { repo: '/cwd', roots: ['/s'] }];
  const list = async () => 'worktree /m.git\nbare\n\nworktree /forge/benches/a\nHEAD h\nbranch refs/heads/bench/p/q\n\nworktree /forge/benches/.pin-1\nHEAD h\ndetached\n\nworktree /elsewhere/c\nHEAD h\n';
  let asked;
  const evict = (args) => { asked = args; return { evicted: 0, bytes: 0 }; };
  const trunk = async (mirror) => `refs/remotes/origin/develop@${mirror}`;
  assert.equal(await shedBuildCache({ env: {}, sources, list, trunk, evict }), null);
  assert.equal(asked, undefined);
  await shedBuildCache({ env: { LARES_FORGE_HOME: '/forge' }, sources, list, trunk, evict, say: () => {} });
  assert.deepEqual(asked.trees, ['/forge/benches/a', '/forge/benches/.pin-1']);
  // Trunk's head, which no bench stands on, holds its keys too: the ref its trunk names in each mirror.
  assert.deepEqual(asked.heads, [{ gitDir: '/m.git', rev: 'refs/remotes/origin/develop@/m.git' }]);
  assert.equal(asked.root, '/forge/benches/.build-cache');
});

test('RED a mirror whose trunk will not read keeps every build-cache entry', async () => {
  const sources = [{ repo: '/m.git', roots: ['/forge/benches'], orphans: true }];
  const said = [];
  let asked;
  const r = await shedBuildCache({ env: { LARES_FORGE_HOME: '/forge' }, sources, list: async () => 'worktree /m.git\nbare\n', trunk: async () => { throw new Error('the house stands down'); }, evict: (a) => { asked = a; }, say: (l) => said.push(l) });
  assert.equal(r, null);
  assert.equal(asked, undefined);
  assert.match(said[0], /build-cache: every entry stays \(\/m\.git names no trunk: the house stands down\)/);
});

 test('process cwd keeps a bench even after its log closes', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const bench = mkdtempSync(join(tmpdir(), 'bench-'));
  mkdirSync(join(bench, '.lares'));
  writeFileSync(join(bench, '.lares', 'body-x.log'), '== body exit x code=0 signal=none\n');
  const fake = paths => ({ list: () => Object.keys(paths), cwd: pid => { if (paths[pid] === null) throw Error('denied'); return paths[pid]; } });
  assert.deepEqual(readBench(bench, () => false, fake({ 1: null, 2: join(bench, 'src') })), { body: false, live: true, closed: false, starts: 0, logged: true });
  assert.deepEqual(readBench(bench, () => false, fake({ 1: null, 2: bench + '-sibling' })), { body: false, live: false, closed: true, starts: 0, logged: true });
});

test('a house call carries what its answer means: missing, unanswered, or its words', async () => {
  const { askHouse } = await import('./house-ask.mjs');
  const run = (script) => askHouse(['-e', script], process.cwd(), process.execPath);
  assert.equal(await run('process.stdout.write("ok")'), 'ok');
  await assert.rejects(run('process.exit(4)'), (e) => e.unanswered === true && !e.timedOut);
  await assert.rejects(run('process.stdout.write(JSON.stringify({error:{code:"not-found"}}));process.exit(3)'), (e) => e.missing === true && !e.unanswered);
});

// THE HOUSE NEVER ANSWERS (kīnā one-hung-read-froze-the-forge): a stand-in `lares` on PATH that only sleeps.
const silentHouse = async (t) => {
  const { mkdtempSync, writeFileSync, chmodSync, rmSync, readFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join, delimiter } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'silent-house-'));
  writeFileSync(join(dir, 'lares'), `#!/bin/sh\necho $$ >> ${dir}/pids\nexec sleep 600\n`);
  chmodSync(join(dir, 'lares'), 0o755);
  const was = process.env.PATH;
  process.env.PATH = `${dir}${delimiter}${was}`;
  t.after(() => { process.env.PATH = was; try { for (const pid of readFileSync(join(dir, 'pids'), 'utf8').split('\n').filter(Boolean)) process.kill(Number(pid)); } catch { /* none stood */ } rmSync(dir, { recursive: true, force: true }); });
  return dir;
};
for (const [name, hands] of [['the stream list', {}]]) {
  test(`RED while ${name} goes unanswered, another ask lands, the sweep stays held and no bench is reaped`, async (t) => {
    const { shoreKeeper } = await import('./forge-launch.mjs');
    const cwd = await silentHouse(t);
    const removed = [], said = [], order = [];
    const git = (args) => { if (args[1] === 'list') return 'worktree /b/done\0HEAD h\0branch refs/heads/bench/p/p.crosses.east\0\0'; if (args[1] === 'remove') removed.push(args[3]); return ''; };
    void sweepBenches((o) => reap({ ...o, ...hands, cwd, sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: true }) }), (line) => said.push(line), async () => {}).then(() => order.push('sweep'));
    let landed;
    const answered = new Promise((done) => { landed = done; });
    const keeper = shoreKeeper({
      records: async () => [{ title: 'ask-1' }], select: (f) => ({ title: f.title, asked: 'now' }), supervised: async () => new Set(), sweep: async () => {}, say: () => {},
      act: async (ask, land) => { await land(ask.title, { ok: 'yes' }); order.push('ask'); landed(); }, put: async () => {},
    });
    await keeper.reconcile();
    await answered;
    assert.deepEqual(order, ['ask']);
    assert.deepEqual(removed, []);
  });
}

test('RED a put the house never answers holds only its own arm: the other facts land, and the held bench is named', async () => {
  const { houseVulcanWiki } = await import('./forge-reap.mjs');
  const read = async (args) => { if (args[0].startsWith('filter=')) return { titles: [] }; throw Object.assign(Error('none'), { missing: true }); };
  const landed = [];
  const run = (args) => { if (args.some((a) => a.includes(encodeURIComponent('/b/a')) || a.includes('/b/a'))) return new Promise(() => {}); landed.push(args[1]); return Promise.resolve(''); };
  const removed = [], lines = [];
  const git = (args) => { if (args[1] === 'list') return 'worktree /b/a\0HEAD h\0\0worktree /b/c\0HEAD i\0\0worktree /b/d\0HEAD j\0\0'; if (args[1] === 'remove') removed.push(args[3]); return ''; };
  // No clock runs here: the pass ends where a turn of the loop answers nothing more.
  const ends = await Promise.race([reap({ house: () => houseVulcanWiki('/e', { read, run }), edges: () => [], cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: true }), out: (x) => lines.push(x) }).then(() => true), (async () => { for (let i = 0; i < 200; i++) await new Promise((r) => setImmediate(r)); return false; })()]);
  assert.equal(ends, true, 'the pass ends with one put unanswered');
  assert.equal(new Set(landed.filter((t) => t.includes('/fact/'))).size, 2, 'the other two facts landed');
  assert.deepEqual(removed, ['/b/c', '/b/d']);
  assert.match(lines.join('\n'), /\/b\/a · kept · .*held/);
  assert.doesNotMatch(lines.join('\n'), /\/b\/c · kept · .*held/);
});

test('RED a body that starts and ends while the sweep reads keeps its bench', async () => {
  const removed = [], lines = [];
  let starts = 1;
  const git = (args) => { if (args[1] === 'list') return 'worktree /b/done\0HEAD h\0\0'; if (args[1] === 'remove') removed.push(args[3]); return ''; };
  await reap({ house: local(), cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: true, starts }), edges: async () => { starts = 2; return []; }, out: (x) => lines.push(x) });
  assert.deepEqual(removed, []);
  assert.match(lines.join('\n'), /\/b\/done · kept · a body started/);
});

test("RED a bench a hand cut stays at its base and after a push, and leaves once develop holds its own commits", async () => {
  const list = 'worktree /b/fresh\0HEAD base1\0branch refs/heads/bench/p/p.cuts.fresh\0\0worktree /b/pushed\0HEAD p1\0branch refs/heads/bench/p/p.pushes.on\0\0worktree /b/landed\0HEAD l1\0branch refs/heads/bench/p/p.lands.whole\0\0';
  const removed = [], lines = [];
  const git = (args) => {
    if (args[1] === 'list') return list;
    if (args[0] === 'rev-list') return 'tip\nbase1\nroot\n';
    if (args[0] === 'rev-parse') throw Error('no cut named');
    if (args[0] === 'merge-base') { if (args[2] === 'p1' && args[3] === 'origin/develop') throw Error('no'); return ''; }
    if (args[0] === 'cherry') return '+ 5555\n';
    if (args[1] === 'remove') removed.push(args[3]);
    return '';
  };
  await reap({ house: local(), cwd: '/e', sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: false }), edges: () => [], crest: () => [], out: x => lines.push(x) });
  assert.deepEqual(removed, ['/b/landed']);
  assert.match(lines.join('\n'), /\/b\/fresh · kept · head neither/);
  assert.match(lines.join('\n'), /\/b\/pushed · kept · head neither/);
});

// A HOUSE THAT ANSWERS (kīnā a-bench-in-use-gets-swept): a stand-in `lares` on PATH, one stream in the home wiki naming its bench.
const homeHouse = async (t, fields) => {
  const { mkdtempSync, writeFileSync, chmodSync, rmSync } = await import('node:fs');
  const { delimiter } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'home-house-'));
  const title = 'lar:///ha.ka.ba/shrine/spirit/p/keeps.the.forge';
  writeFileSync(join(dir, 'lares'), `#!${process.execPath}
const args = process.argv.slice(2), has = (word) => args.some((a) => a.includes(word));
const data = has('filter=') ? { titles: has('has[bench]') ? [${JSON.stringify(title)}] : [] } : { tiddler: { fields: ${JSON.stringify(fields)} } };
process.stdout.write(JSON.stringify({ ok: true, data }));
`);
  chmodSync(join(dir, 'lares'), 0o755);
  const was = process.env.PATH;
  process.env.PATH = `${dir}${delimiter}${was}`;
  t.after(() => { process.env.PATH = was; rmSync(dir, { recursive: true, force: true }); });
  return dir;
};
for (const [name, fields, gone] of [
  ['RED the bench a familiar stream breathes in outlives the landing of its branch', { breath: 'om', bench: '/b/ahi-frame' }, false],
  ['RED a stream naming its bench by the host path holds the same bench', { breath: 'om', bench: '/home/k/.lares/forge/benches/ahi-frame' }, false],
  ['CONTROL: a bench whose stream rested goes', { breath: 'hum', returned: 'x', bench: 'ahi-frame' }, true],
  ['CONTROL: a stream breathing in another bench holds nothing here', { breath: 'om', bench: '/b/ahi-face' }, true],
]) {
  test(name, async (t) => {
    const cwd = await homeHouse(t, fields);
    const removed = [], lines = [];
    const git = (args) => {
      if (args[1] === 'list') return 'worktree /b/ahi-frame\0HEAD l1\0branch refs/heads/bench/p/p.lands.whole\0\0';
      if (args[0] === 'rev-list') return 'tip\nroot\n';
      if (args[0] === 'rev-parse') throw Error('no cut named');
      if (args[1] === 'remove') removed.push(args[3]);
      return '';
    };
    // The stand-in answers the forge's stream list too, and names nothing there: the bench's one holder stands in the home wiki.
    await reap({ house: local(), cwd, sources: [{ repo: '/m', roots: ['/b'] }], git, bench: () => ({ live: false, closed: false }), crest: async () => [], out: (x) => lines.push(x) });
    assert.deepEqual(removed, gone ? ['/b/ahi-frame'] : [], lines.join('\n'));
  });
}
