#!/usr/bin/env node
// List each shrine's streams (`<shrine>/<stream>`) and clear the sealed sidecars through the public Lares doors.
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = 'lar:///ha.ka.ba/shrine/spirit/';
const MEMORY = 'lar:///ha.ka.ba/memory/';
const valid = /^[A-Za-z0-9][A-Za-z0-9._#-]*$/;

export function door(args, input) {
  const r = spawnSync(process.env.LARES_BIN || 'lares', [...args, ...(args[0] === 'get' ? [] : ['recipe=default']), 'json=true'], { input, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`lares ${args[0]} failed: ${r.stderr || r.stdout || r.error}`);
  const answer = JSON.parse(r.stdout);
  if (!answer.ok) throw new Error(`lares ${args[0]} refused: ${r.stdout}`);
  return answer.data;
}

function titles(prefix, call) {
  const result = []; let after;
  do {
    const page = call(['get', `filter=[prefix[${prefix}]]`, 'limit=32', ...(after ? [`after=${after}`] : [])]);
    result.push(...page.titles); after = page.next;
  } while (after);
  return result;
}
const textOf = (record) => String(record?.text ?? record?.fields?.text ?? '');
// The shrine's #/streams slot holds no words of its own: it views the stream tiddlers `<shrine>/<stream>`.
export function plan(root, call = door) {
  const pet = root.slice(ROOT.length);
  const streams = titles(`${root}/`, call).sort().map((title) => ({ title, text: textOf(call(['get', `title=${title}`, 'aperture=arc']).tiddler) }));
  const sidecars = [];
  for (const prefix of [`${MEMORY}stream/${pet}-`, `${MEMORY}spirit/${pet}-return-`]) {
    for (const title of titles(prefix, call)) {
      const record = call(['get', `title=${title}`, 'aperture=arc']).tiddler;
      if (!record?.hash) throw new Error(`unreadable sidecar ${title}`);
      sidecars.push({ title, hash: record.base ?? record.hash });
    }
  }
  return { root, streams, sidecars };
}
export function run({ clear = false, call = door, log = console.log } = {}) {
  const roots = titles(ROOT, call).filter(t => valid.test(t.slice(ROOT.length)) && !t.slice(ROOT.length).includes('/'));
  let sidecars = 0;
  for (const root of roots) {
    const p = plan(root, call);
    sidecars += p.sidecars.length;
    const words = p.streams.map((s) => s.text.replace(/\s+$/, '')).filter(Boolean).join('\n');
    log(`${root}: ${p.streams.length} streams, ${Buffer.byteLength(words, 'utf8')} bytes, ${p.sidecars.length} sidecars`);
    for (const line of (words ? words.split('\n').slice(-10) : [])) log(`  ${line}`);
    if (!clear) continue;
    // The streams view holds no text to empty; clear deletes the sidecars alone, each under the hash it read.
    for (const s of p.sidecars) call(['delete', `title=${s.title}`, `base=${s.hash}`]);
  }
  log(`total: ${roots.length} shrines, ${sidecars} sidecars`);
  return { shrines: roots.length, sidecars };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    if (args.some(a => !['dry=true', 'clear=true'].includes(a)) || (args.includes('dry=true') && args.includes('clear=true'))) throw new Error('usage: node tools/shrine-split.mjs [dry=true|clear=true]');
    run({ clear: args.includes('clear=true') });
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
