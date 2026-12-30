#!/usr/bin/env node
/**
 * what-waits: what a house that rests still holds for later, in plain words, one line each; nothing waiting says nothing.
 *
 *   node tools/what-waits.mjs <house root> [<file of the vessel's own stop lines>]
 *
 * The letters of the host's tray and the forge's (`run/outbox`, `run/forge-outbox`) read off the disk, so a dark house answers too. The
 * calls a stop cut off, and the words a full disk refused to its end, read off what the vessel said as it stopped. The house's own
 * closing log rides the same tray and nobody waits for it, so it goes uncounted.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const ownLog = letter => String(letter.intent?.args?.params?.title ?? '').startsWith('$:/status/lares/');

/** The letters one tray holds; a file that reads as no letter counts as one for a hand, since no pour takes it. */
function lettersOf(dir) {
  let names = [];
  try { names = readdirSync(dir).filter(n => n.endsWith('.json') && !n.startsWith('.')); } catch { return []; }
  return names.map(n => { try { return JSON.parse(readFileSync(join(dir, n), 'utf8')); } catch { return { held: 'unread' }; } }).filter(l => !ownLog(l));
}

export function whatWaits(house, stopLines = '') {
  const said = [];
  for (const [tray, whose] of [['outbox', ''], ['forge-outbox', ' from the forge']]) {
    const dir = join(house, 'run', tray), letters = lettersOf(dir), held = letters.filter(l => l.held !== undefined).length, waits = letters.length - held;
    if (waits > 0) said.push(`${count(waits, 'letter', 'letters')}${whose} still ${waits === 1 ? 'waits' : 'wait'} to land, kept in ${dir}; the house takes ${waits === 1 ? 'it' : 'them'} in once it wakes`);
    if (held > 0) said.push(`${count(held, 'letter', 'letters')}${whose} the house refused ${held === 1 ? 'waits' : 'wait'} for your hand in ${dir}`);
  }
  const cut = stopLines.split('\n').filter(l => l.includes('a listening call ends with its face')).length;
  if (cut > 0) said.push(`${count(cut, 'listening call', 'listening calls')} got cut off; a line still open in its window picks up again by itself once the house wakes`);
  for (const lost of stopLines.match(/ending now loses words of .*/g) ?? []) said.push(`words did not fit on the disk: ${lost}`);
  return said;
}

if (import.meta.main) {
  const [house, lines] = process.argv.slice(2);
  for (const line of whatWaits(house, lines ? readFileSync(lines, 'utf8') : '')) console.log(line);
}
