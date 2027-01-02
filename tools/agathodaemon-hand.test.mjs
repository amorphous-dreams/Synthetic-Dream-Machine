/** The helper service's own hand (agathodaemon-hand.mjs), run as a real process over a house on disk with a stand-in `claude` and `lares`. */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { watchFolders } from '../packages/lararium-node/src/folder-watch.ts';

const HAND = fileURLToPath(new URL('./agathodaemon-hand.mjs', import.meta.url));
const TITLE = 'lar:///ha.ka.ba/shrine/spirit/ferry/ferry.reads.east';
const ask = `title: ${TITLE}\ntype: text/vnd.tiddlywiki\nsubscribable: om\nbreath: ask\nasked: 20270101000000000\nplace: herm-lanai\ndoors-only: true\ncap: claude-cli\n\n`;

/** Wait on a folder's own events until `ready` answers. */
const until = (dir, ready) => new Promise((done, fail) => {
  const look = () => { try { const got = ready(); if (got) { watching.close(); done(got); } } catch (e) { watching.close(); fail(e); } };
  const watching = watchFolders(dir, look);
  look();
});

function house(t) {
  const root = mkdtempSync(join(tmpdir(), 'agathodaemon-')), home = join(root, 'home'), bin = join(root, 'bin'), calls = join(root, 'calls');
  for (const dir of [join(home, '.claude'), bin, calls, join(root, 'realms/herm'), join(root, 'realms/forge/wikis/forge')]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(home, '.claude/.credentials.json'), '{}');
  // The stand-in body says it stands, then works until the test lays `finish`.
  writeFileSync(join(bin, 'claude'), `#!/usr/bin/env node\nconst fs=require('fs');fs.writeFileSync(${JSON.stringify(join(calls, 'body'))},String(process.pid));const end=()=>{if(fs.existsSync(${JSON.stringify(join(calls, 'finish'))})){console.log('what I read');process.exit(0)}};fs.watch(${JSON.stringify(calls)},end);end();\n`, { mode: 0o755 });
  // The stand-in door keeps each put, and answers every read with an empty record.
  writeFileSync(join(bin, 'lares.mjs'), `import fs from 'node:fs';const a=process.argv.slice(2);if(a[0]==='put')fs.appendFileSync(${JSON.stringify(join(calls, 'puts'))},JSON.stringify(a)+'\\n');else if(a[0]==='spirit')fs.appendFileSync(${JSON.stringify(join(calls, 'ahs'))},fs.readFileSync(0,'utf8'));else console.log(JSON.stringify({ok:true,data:{tiddler:{fields:{}},titles:[]}}));\n`);
  // The launcher asks for the waking card by the plain word on PATH.
  writeFileSync(join(bin, 'lares'), `#!/bin/sh\necho '{"ok":true,"data":{"card":{},"text":"the waking card"}}'\n`, { mode: 0o755 });
  const env = { ...process.env, HOME: home, LAR_ROOT: root, LARES_BIN: join(bin, 'lares.mjs'), PATH: `${bin}:${process.env.PATH}` };
  // The image reaches the tools through a link, so the trial does too.
  symlinkSync(dirname(HAND), join(root, 'tools'));
  const hand = spawn(process.execPath, [join(root, 'tools/agathodaemon-hand.mjs')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let said = ''; for (const out of [hand.stdout, hand.stderr]) out.setEncoding('utf8').on('data', d => { said += d; writeFileSync(join(calls, 'said'), said); });
  t.after(() => { writeFileSync(join(calls, 'finish'), ''); hand.kill('SIGKILL'); rmSync(root, { recursive: true, force: true, maxRetries: 5 }); });
  const stream = join(root, 'realms/herm/wikis/herm/ha.ka.ba/shrine/spirit/ferry');
  return { root, calls, env, hand, lay: (way = 'east') => { mkdirSync(stream, { recursive: true }); writeFileSync(join(stream, `ferry.reads.${way}.tid`), ask.replace('reads.east', `reads.${way}`)); },
    said: () => said, read: name => (existsSync(join(calls, name)) ? readFileSync(join(calls, name), 'utf8') : ''), rooms: () => execFileSync(process.execPath, [HAND, 'bodies'], { env, encoding: 'utf8' }).trim() };
}

test('a summons on a shore that stood nowhere at the start wakes one body, and new code leaves it working to its end', async (t) => {
  const h = house(t);
  await until(h.calls, () => h.said().includes('stands at'));
  assert.equal(h.rooms(), '-');
  h.lay();
  const body = await until(h.calls, () => { assert.doesNotMatch(h.read('puts'), /breath[\\":]+refused/); return h.read('body'); });
  assert.match(h.rooms(), /^ferry-ferry\.reads\.east/);

  const stands = h.said().split('stands at').length;
  h.hand.kill('SIGHUP');
  await until(h.calls, () => h.said().split('stands at').length > stands);
  assert.equal(h.hand.exitCode, null, 'the same process stands on');
  process.kill(Number(body), 0);
  assert.match(h.rooms(), /^ferry-/, 'the room still lives after the code turned');
  // The page on disk still reads `ask`, as a sleeping house leaves it. A second stream's wake shows the new code read the whole shore.
  h.lay('west');
  await until(h.calls, () => h.said().includes('ferry.reads.west: taken'));
  assert.equal(h.said().split('ferry.reads.east: taken').length - 1, 1, 'one ask wakes one helper, through new code too');

  writeFileSync(join(h.calls, 'finish'), '');
  await until(h.root, () => !readdirSync(join(h.root, 'realms/herm/lanai')).some(name => name.startsWith('ferry-')));
  assert.match(h.read('ahs'), /what I read/, "the witness carried the body's last words");
  assert.match(h.read('puts'), /hum/, 'the end landed on the stream');
  assert.equal(h.rooms(), '-');
});
