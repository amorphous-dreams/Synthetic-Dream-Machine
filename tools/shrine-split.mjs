#!/usr/bin/env node
// Migrate legacy shrine lines and sidecars through the public Lares doors.
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = 'lar:///ha.ka.ba/shrine/spirit/';
const MEMORY = 'lar:///ha.ka.ba/memory/';
const valid = /^[A-Za-z0-9][A-Za-z0-9._#-]*$/;

export function door(args, input) {
  const r = spawnSync(process.env.LARES_BIN || 'lares', [...args, 'recipe=default', 'json=true'], { input, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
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
function body(slot) {
  const match = /^<<~ ahu slot=`#\/work-drives`>>\r?\n([\s\S]*?)<<~\/ahu>>\s*$/.exec(slot);
  if (!match) throw new Error('work-drives slot has unexpected framing; refusing to split');
  return match[1].replace(/^\r?\n/, '').replace(/\r?\n$/, '');
}
function add(map, stream) {
  if (!valid.test(stream) || stream === '.' || stream === '..') throw new Error(`unsafe stream name: ${stream}`);
  if (!map.has(stream)) map.set(stream, { lines: [], sidecars: [] });
  return map.get(stream);
}
export function plan(root, call = door) {
  const pet = root.slice(ROOT.length);
  const slot = call(['get', `title=${root}`, 'slot=#/work-drives', 'aperture=arc']);
  const groups = new Map();
  const text = body(slot.meme.slotText);
  // Preserve every line, including blanks, except the final newline delimiter.
  for (const line of text === '' ? [] : text.split('\n')) {
    const stream = /^\[[^\]]+\]\s+([^\s·]+)\s+·/.exec(line)?.[1] || 'unsigned';
    add(groups, stream).lines.push(line);
  }
  for (const prefix of [`${MEMORY}stream/${pet}-`, `${MEMORY}spirit/${pet}-return-`]) {
    for (const title of titles(prefix, call)) {
      const record = call(['get', `title=${title}`, 'aperture=arc']).tiddler;
      if (!record?.hash || !record.fields) throw new Error(`unreadable sidecar ${title}`);
      const stream = record.fields.stream || record.fields.writer || record.fields.pet || pet;
      add(groups, stream).sidecars.push({ title, hash: record.hash, fields: record.fields });
    }
  }
  return { root, base: slot.meme.canonicalHash, groups };
}
export function run({ apply = false, call = door, log = console.log } = {}) {
  const roots = titles(ROOT, call).filter(t => valid.test(t.slice(ROOT.length)) && !t.slice(ROOT.length).includes('/'));
  let streams = 0, lines = 0, sidecars = 0;
  for (const root of roots) {
    const p = plan(root, call);
    log(root);
    for (const [name, g] of [...p.groups].sort(([a], [b]) => a.localeCompare(b))) {
      streams++; lines += g.lines.length; sidecars += g.sidecars.length;
      log(`  ${name}: ${g.lines.length} lines, ${g.sidecars.length} sidecars`);
    }
    if (!apply) continue;
    // Create-only protects existing stream writers. Copy complete sidecar fields before
    // deleting their source; JSON lines preserve provenance and otherwise-hidden fields.
    for (const [name, g] of p.groups) {
      const content = [...g.lines, ...g.sidecars.map(s => JSON.stringify(s.fields))].join('\n');
      call(['put', `title=${root}/${name}`, 'create=true', 'file=-'], content);
    }
    call(['put', `title=${root}`, 'slot=#/work-drives', `base=${p.base}`, 'text=']);
    for (const g of p.groups.values()) for (const s of g.sidecars) call(['delete', `title=${s.title}`, `base=${s.hash}`]);
  }
  log(`total: ${roots.length} shrines, ${streams} streams, ${lines} lines, ${sidecars} sidecars`);
  return { shrines: roots.length, streams, lines, sidecars };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    if (args.some(a => !['dry=true', 'apply=true'].includes(a)) || (args.includes('dry=true') && args.includes('apply=true'))) throw new Error('usage: node tools/shrine-split.mjs [dry=true|apply=true]');
    run({ apply: args.includes('apply=true') });
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
