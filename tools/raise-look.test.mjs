// raise-look: the house's page opens itself after a raise. The flow runs over fakes; the walks at the end run real page-walk in a
// real Chromium against planted pages, with a planted `docker` and `lares`, and skip by name where no Chromium rests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LOOK_RECORD, recordAt, ringStream, standOf, startLook, streamsOf, takeLook, wordOf } from './raise-look.mjs';

const R1 = '1'.repeat(40), R2 = '2'.repeat(40), R3 = '3'.repeat(40);
const PAINTED = { word: 'painted', line: 'painted' }, NONE = { word: 'none', line: '' };
const fault = (line = 'fault lar:///ha.ka.ba/wikis/herm: boom') => ({ word: 'fault', line });

/** One look over fakes: `walks` answers each walk in turn, `ids` each read of the standing container. */
async function look({ walks = [], was = null, rev = R2, ids = [], span = 'bench/tern/reef.holds.still@abc bench/skein/net.mends.dry@def', refuse = [], landed } = {}) {
  const out = { said: [], rung: [], spans: [], walked: 0, record: was };
  await takeLook({
    say: (line) => out.said.push(line),
    record: { read: () => out.record, write: (r) => { out.record = r; } },
    stand: async () => { const id = ids.length > 0 ? ids.shift() : 'c1'; return id && { id, revision: rev, url: 'http://localhost:1/' }; },
    walk: async () => { out.walked++; return walks.shift(); },
    landed: landed ?? (async (...a) => { out.spans.push(a); return span; }),
    ring: async (stream, note) => { if (refuse.includes(stream)) throw new Error('door down'); out.rung.push([stream, note]); },
  });
  return out;
}

test('a painted page takes one walk and one line naming the revision', async () => {
  const r = await look({ walks: [PAINTED] });
  assert.equal(r.walked, 1);
  assert.deepEqual(r.said, ['2222222222: the page painted']);
  assert.deepEqual(r.record, { looked: R2, word: 'painted', read: R2 });
});

test('a page that faults on both profiles rings each stream of the span once, carrying the fault line', async () => {
  const r = await look({ walks: [fault(), fault()], was: { looked: R1, word: 'painted', read: R1 } });
  assert.equal(r.walked, 2);
  assert.deepEqual(r.spans, [[R1, R2]]);
  assert.deepEqual(r.rung.map(([to]) => to), ['tern/reef.holds.still', 'skein/net.mends.dry']);
  for (const [, note] of r.rung) assert.match(note, /2222222222.*fault lar:\/\/\/ha\.ka\.ba\/wikis\/herm: boom/s);
  assert.deepEqual(r.record, { looked: R2, word: 'fault', read: R2 });
});

test('one fault of two rings nobody, whether the other walk painted or said nothing', async () => {
  const was = { looked: R1, word: 'painted', read: R1 };
  const painted = await look({ walks: [fault(), PAINTED], was }), silent = await look({ walks: [fault(), NONE], was });
  assert.deepEqual([...painted.rung, ...silent.rung], []);
  assert.match(painted.said.join('\n'), /faulted once and painted once, so nobody hears: fault .*boom/);
  assert.match(silent.said.join('\n'), /faulted once, then neither painted nor faulted, so nobody hears/);
  assert.equal(painted.record.read, R2);
  assert.equal(silent.record.read, R1, 'a page never seen painting keeps its makers in the next span');
});

test('a walk with no word says so, walks no second time, and its makers stay in the next span', async () => {
  const r = await look({ walks: [NONE], was: { looked: R1, word: 'painted', read: R1 } });
  assert.deepEqual(r.said, ['2222222222: neither painted nor faulted']);
  assert.equal(r.walked, 1);
  const next = await look({ walks: [fault(), fault()], was: r.record, rev: R3 });
  assert.equal(next.said[0], '2222222222: its look ended with neither painted nor faulted');
  assert.deepEqual(next.spans, [[R1, R3]]);
});

test('one look per revision: a second keeper on it walks nothing', async () => {
  for (const word of ['painted', 'fault', null]) assert.equal((await look({ was: { looked: R2, word, read: R1 } })).walked, 0);
});

test('a house that moved under the walk gives no fault and rings nobody', async () => {
  for (const after of ['c2', null]) {
    const r = await look({ walks: [fault()], ids: ['c1', after], was: { looked: R1, word: 'painted', read: R1 } });
    assert.deepEqual(r.rung, []);
    assert.match(r.said[0], /neither painted nor faulted \(the house moved under the walk/);
  }
});

test('no healthy vessel, no look: nothing gets remembered', async () => {
  const r = await look({ ids: [null] });
  assert.equal(r.walked, 0);
  assert.equal(r.record, null);
});

test('a first look names no span, and a msg that did not land keeps the span open', async () => {
  const first = await look({ walks: [fault(), fault()] });
  assert.deepEqual(first.rung, []);
  assert.match(first.said.join('\n'), /no earlier look names where/);
  const r = await look({ walks: [fault(), fault()], was: { looked: R1, word: 'painted', read: R1 }, refuse: ['tern/reef.holds.still'] });
  assert.deepEqual(r.rung.map(([to]) => to), ['skein/net.mends.dry']);
  assert.match(r.said.join('\n'), /the msg to tern\/reef\.holds\.still did not land \(door down\)/);
  assert.equal(r.record.read, R1);
});

test('a look still ending writes nothing over the record a later look holds', async () => {
  let record = null;
  await takeLook({ say: () => {}, stand: async () => ({ id: 'c1', revision: R2, url: '' }), landed: async () => '', ring: async () => {},
    record: { read: () => record, write: (r) => { record = r; } },
    walk: async () => { record = { looked: R3, word: null, read: R1 }; return PAINTED; } });
  assert.deepEqual(record, { looked: R3, word: null, read: R1 });
});

test('only page-walk\'s own fault line reads as a fault: a walk that broke says why', () => {
  assert.deepEqual(wordOf(1, 'page-walk: fault w: boom\n'), { word: 'fault', line: 'fault w: boom' });
  assert.equal(wordOf(0, '').word, 'painted');
  assert.deepEqual(wordOf(2, 'page-walk: the splash stays: warming\n'), { word: 'none', line: 'the splash stays: warming' });
  assert.deepEqual(wordOf(1, 'x.js:1\npage.goto: Error: net::ERR_CONNECTION_REFUSED\n'), { word: 'none', line: 'the walk broke: page.goto: Error: net::ERR_CONNECTION_REFUSED' });
  assert.equal(wordOf(1, "file:///x.mjs:9\n  await launch();\n  ^\n\nbrowserType.launch: Failed to launch\n    at x.mjs:9:3 {\n  name: 'Error'\n}\n\nNode.js v24.15.0\n").line,
    'the walk broke: browserType.launch: Failed to launch');
  assert.equal(wordOf(null, '').word, 'none');
});

test('each stream of a span reads once, by its pet and bearing', () => {
  assert.deepEqual(streamsOf('bench/tern/a.b.c@1 bench/tern/a.b.c@2 bench/tern/d.e-f.g@3 bench/skein/loose@4'), ['tern/a.b.c', 'tern/d.e-f.g', 'skein']);
  assert.deepEqual(streamsOf(''), []);
});

const inspected = (over = {}) => ({ Id: 'c1', State: { StartedAt: 't0', Health: { Status: 'healthy' }, ...over.State },
  Config: { Env: ['LAR_PORT=4321'], Labels: { 'org.opencontainers.image.revision': R2 } }, NetworkSettings: { Ports: { '4321/tcp': [{ HostIp: '127.0.0.1', HostPort: '4999', ...over.seat }] } } });
test('the page\'s address reads off the port docker publishes, and only a healthy vessel stands', () => {
  assert.deepEqual(standOf(inspected()), { id: 'c1 t0', revision: R2, url: 'http://localhost:4999/' });
  assert.equal(standOf(inspected({ seat: { HostIp: '100.64.0.9' } })).url, 'http://100.64.0.9:4999/');
  assert.equal(standOf(inspected({ State: { Health: { Status: 'starting' } } })), null);
});

test('the msg goes out in Vulcan\'s name, caused by the raise, and a refusal throws', async () => {
  let asked;
  await ringStream('tern/a.b.c', 'words', { call: ['node', ['/r/lares.mjs']], exec: async (cmd, args) => { asked = [cmd, ...args]; return '{"ok":true}'; } });
  assert.deepEqual(asked, ['node', '/r/lares.mjs', 'msg', 'stream=vulcan', 'from=lar://forge/ha.ka.ba/shrine/sprite/vulcan', 'to=tern/a.b.c', 'caused-by=lar://forge/ha.ka.ba/shrine/sprite/vulcan/raise', 'note=words', 'json=true']);
  await assert.rejects(ringStream('x', 'y', { exec: async () => '{"ok":false}' }), /the msg refused/);
});

test('the keeper starts the look, holds its stdin and waits on nothing', () => {
  let started;
  assert.equal(startLook({ house: '/h', checkout: '/c', start: (...a) => { started = a; return { once() {} }; } }), undefined);
  assert.deepEqual(started[1].slice(1), ['house=/h', 'checkout=/c']);
  assert.deepEqual(started[2].stdio, ['pipe', 'inherit', 'inherit']);
});

// ── REAL WALKS ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const chromium = (() => { try { return createRequire(import.meta.url)('playwright').chromium.executablePath(); } catch { return ''; } })();
const real = { skip: existsSync(chromium) ? false : 'no Chromium rests here (npx playwright install chromium)' };
const PAGES = {
  painted: 'window.lares = { painted: Promise.resolve({ painted: true }) }',
  fault: 'window.lares = { painted: Promise.resolve({ fault: { wiki: "lar:///ha.ka.ba/wikis/herm", error: "planted" } }) }',
  silent: 'window.lares = { painted: new Promise(() => {}) }; fetch("/standing")',
  stuck: 'fetch("/standing").then(() => { for (;;); })',
};

/** A planted house: a page, a `docker` that names it, a `lares` that keeps each call, and a checkout whose trunk took one bench. */
async function planted(t, page) {
  const root = mkdtempSync(join(tmpdir(), 'raise-look-'));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }));
  for (const dir of ['bin', 'room', 'house/run/porch', 'checkout']) mkdirSync(join(root, dir), { recursive: true });
  let wake;
  const seen = new Promise((done) => { wake = done; });
  const server = createServer((req, res) => { if (req.url === '/standing') res.once('finish', wake); res.setHeader('content-type', 'text/html'); res.end(`<body>planted<script>${PAGES[page]}</script>`); });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const checkout = join(root, 'checkout');
  const git = (...args) => execFileSync('git', ['-C', checkout, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  git('init', '-q');
  git('commit', '-q', '--allow-empty', '-m', 'floor');
  const from = git('rev-parse', 'HEAD');
  git('commit', '-q', '--allow-empty', '-m', "Merge remote-tracking branch 'origin/bench/tern/reef.holds.still' into develop");
  const rev = git('rev-parse', 'HEAD');
  const facts = inspected({ seat: { HostPort: String(server.address().port) } });
  facts.Config.Labels['org.opencontainers.image.revision'] = rev;
  writeFileSync(join(root, 'facts.json'), JSON.stringify([facts]));
  writeFileSync(join(root, 'bin/docker'), `#!/bin/sh\nif [ "$1" = ps ]; then echo c1; else cat '${join(root, 'facts.json')}'; fi\n`);
  chmodSync(join(root, 'bin/docker'), 0o755);
  writeFileSync(join(root, 'lares.mjs'), `import { appendFileSync } from 'node:fs'; appendFileSync(${JSON.stringify(join(root, 'calls'))}, JSON.stringify(process.argv.slice(2)) + '\\n'); console.log('{"ok":true}');`);
  const record = recordAt(join(root, 'house/run/porch', LOOK_RECORD));
  record.write({ looked: from, word: 'painted', read: from });
  // A keeper of the test's own starts the look as the porch keeper does; the look shares its stdout, so `close` waits on both.
  const child = spawn(process.execPath, ['--input-type=module', '-e', `import { startLook } from ${JSON.stringify(new URL('./raise-look.mjs', import.meta.url).href)}; startLook(${JSON.stringify({ house: join(root, 'house'), checkout })});`],
    { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, PATH: `${join(root, 'bin')}:${process.env.PATH}`, LARES_BIN: join(root, 'lares.mjs'), LAR_ROOT: join(root, 'house'), COMPOSE_PROJECT_NAME: 'planted', TMPDIR: join(root, 'room') } });
  t.after(() => { child.kill('SIGKILL'); });
  let said = '';
  child.stdout.setEncoding('utf8').on('data', (chunk) => { said += chunk; });
  const closed = once(child, 'close');
  return { keeper: child, seen, rev, record, ended: async () => { await closed; return said; },
    calls: () => (existsSync(join(root, 'calls')) ? readFileSync(join(root, 'calls'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []),
    profiles: () => readdirSync(join(root, 'room')).filter((f) => f.startsWith('page-look-')) };
}

test('REAL: a planted page that answers a fault gets two walks, and the bench that rode in hears the fault line', real, async (t) => {
  const at = await planted(t, 'fault');
  const said = await at.ended();
  assert.match(said, /the page faulted on two fresh profiles: fault lar:\/\/\/ha\.ka\.ba\/wikis\/herm: planted/);
  assert.match(said, /told tern\/reef\.holds\.still/);
  assert.equal(at.calls().length, 1);
  assert.ok(at.calls()[0].includes('to=tern/reef.holds.still'));
  assert.match(at.calls()[0].find((a) => a.startsWith('note=')), /planted/);
  assert.deepEqual(at.record.read(), { looked: at.rev, word: 'fault', read: at.rev });
  assert.deepEqual(at.profiles(), [], 'both profiles left');
});

test('REAL: a planted page that paints gets one line and no msg', real, async (t) => {
  const at = await planted(t, 'painted');
  assert.equal(await at.ended(), `raise-look: ${at.rev.slice(0, 10)}: the page painted\n`);
  assert.deepEqual(at.calls(), []);
  assert.deepEqual(at.profiles(), []);
});

for (const page of ['silent', 'stuck']) test(`REAL: a ${page} page holds the walk until the keeper leaves, and then reads neither`, real, async (t) => {
  const at = await planted(t, page);
  await at.seen;
  assert.equal(at.keeper.exitCode, null, 'the walk still waits');
  assert.equal(at.profiles().length, 1);
  at.keeper.kill('SIGKILL');   // the hardest leaving: no word of the keeper's own, only the kernel closing its end
  assert.match(await at.ended(), /neither painted nor faulted/);
  assert.deepEqual(at.calls(), []);
  assert.deepEqual(at.profiles(), []);
  assert.equal(at.record.read().word, null);
});
