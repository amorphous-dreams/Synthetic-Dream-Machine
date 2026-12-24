import { test } from 'node:test';
import { deepStrictEqual, equal, match } from 'node:assert/strict';
import { breathingStreams, vesselNotices } from './vessel-notices.mjs';
import { doorKeeper } from './forge-launch.mjs';
import { enqueue, listOutbox } from '../packages/lares-cli/dist/src/outbox.js';
import { pour } from '../packages/lares-cli/dist/src/outbox-pour.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const owl = 'lar:///ha.ka.ba/shrine/spirit/owl/watch.house.waits';
const tern = 'lar:///ha.ka.ba/shrine/spirit/tern/watch.house.waits';

test('only breathing stream records receive distinct, queued vessel messages; standing pours them', async () => {
  const records = [{ title: owl, breath: 'om' }, { title: tern, breath: 'om' }, { title: owl, breath: 'om' },
    { title: 'lar:///ha.ka.ba/shrine/spirit/owl', breath: 'om' }, { title: tern, breath: 'hum' }];
  deepStrictEqual(breathingStreams(records), [owl, tern]);
  const queued = []; let poured = 0;
  const notice = vesselNotices({ records: async () => records, enqueue: (intent, opts) => queued.push({ intent, opts }), pour: async () => { poured++; } });
  await notice('dark'); await notice('raising'); await notice('standing');
  equal(queued.length, 6); equal(poured, 1);
  const target = title => title.replace('lar:///', 'lar://forge/');
  deepStrictEqual(queued.map(q => q.intent.args.params.to), [owl, tern, owl, tern, owl, tern].map(target));
  deepStrictEqual(queued.map(q => q.opts.why), ['vessel-dark', 'vessel-dark', 'vessel-raising', 'vessel-raising', 'vessel-standing', 'vessel-standing']);
  equal(new Set(queued.map(q => q.intent.args.params.stream)).size, 6);
  for (const q of queued) { equal(q.intent.args.params.recipe, undefined); match(q.intent.args.verb, /engine\.msg\.lands/); }
});

test('socket loss, its reappearance, and an answering door name only observed transitions', async () => {
  let alive = true;
  const notices = [];
  const door = doorKeeper({ alive: async () => alive, ground: async () => ({ ok: true }), wake: async () => {},
    notice: async phase => notices.push(phase), say: () => {} });
  await door.read();
  alive = false; await door.read({ stood: true, present: false });
  await door.read({ stood: true, present: false });
  await door.read({ stood: true, present: true });
  alive = true; await door.read({ stood: true, present: true });
  await door.read();
  deepStrictEqual(notices, ['dark', 'raising', 'standing']);
});

test('a dark house keeps both notices on disk and the answering door pours them in order', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'vessel-notices-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const sent = []; let done;
  const delivered = new Promise(resolve => { done = resolve; });
  const notice = vesselNotices({ records: async () => [{ title: owl, breath: 'om' }],
    enqueue: (intent, opts) => enqueue(intent, { ...opts, dir }),
    pour: async () => { await pour(async entry => { sent.push(entry); return { state: 'landed' }; }, { dir }); done(); } });
  await notice('dark'); await notice('raising');
  equal(listOutbox(dir).length, 2); equal(sent.length, 0);
  await notice('standing'); await delivered;
  equal(listOutbox(dir).length, 0);
  deepStrictEqual(sent.map(e => e.why), ['vessel-dark', 'vessel-raising', 'vessel-standing']);
  deepStrictEqual(sent.map(e => e.intent.args.params.to), Array(3).fill(owl.replace('lar:///', 'lar://forge/')));
});

test('a socket that stays up names no transition, and a broken ground never claims standing', async () => {
  let alive = true, ready = true;
  const notices = [];
  const door = doorKeeper({ alive: async () => alive, ground: async () => ready ? { ok: true } : { ok: false, relation: 'ground' },
    wake: async () => {}, notice: async phase => notices.push(phase), record: async () => {}, say: () => {} });
  await door.read(); await door.read({ stood: true, present: true });
  alive = false; await door.read({ stood: true, present: false });
  alive = true; ready = false; await door.read({ stood: true, present: true });
  deepStrictEqual(notices, ['dark', 'raising']);
  ready = true; await door.read({ stood: true, present: true });
  deepStrictEqual(notices, ['dark', 'raising', 'standing']);
});

test('a stale socket whose listener died names darkness, never an invented rise', async () => {
  let alive = true;
  const notices = [];
  const door = doorKeeper({ alive: async () => alive, ground: async () => ({ ok: true }), wake: async () => {},
    notice: async phase => notices.push(phase), say: () => {} });
  await door.read({ present: true });
  alive = false;
  await door.read({ stood: true, present: true });
  await door.read({ stood: true, present: true });
  deepStrictEqual(notices, ['dark']);
});

test('a rapid socket disappearance and appearance stays visible even if the next connect already succeeds', async () => {
  const notices = [];
  const door = doorKeeper({ alive: async () => true, ground: async () => ({ ok: true }), wake: async () => {},
    notice: async phase => notices.push(phase), say: () => {} });
  await door.read({ present: true });
  const first = door.read({ stood: true, present: false });
  const second = door.read({ stood: true, present: true });
  await Promise.all([first, second]);
  deepStrictEqual(notices, ['dark', 'raising', 'standing']);
});
