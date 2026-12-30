/** rite-running: whether a rite or a raise of this house runs on this host now, by the kernel's word on every process. */
import { readFileSync, realpathSync } from 'node:fs';
import { readdir, readFile, readlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * A running rite on this host, by the kernel's word on every cmdline: `lares rite kukulu` or `rite hoala`, or the shim raising. A rite's words stand as
 * separate arguments; a shell that watches a log for them, or carries them inside one longer argument, runs none. The host's process list also
 * shows what runs inside its containers, and a forge test runs the shim there; each process carries its pid namespace, and one that reads
 * apart from the host's own (`home`) holds no rite of this house. One host may also hold several houses (a scratch house beside the operator's), and
 * a process whose environment names another house than `house` raises that one. What reads nowhere proves nothing, so that process still holds.
 */
export function riteOf(cmdlines, self = process.pid, home = null, house = null) {
  const apart = (mine, theirs) => mine !== null && theirs !== null && theirs !== mine;
  for (const [pid, line, space = null, serves = null] of cmdlines) {
    if (pid === self || apart(home, space) || apart(house, serves)) continue;
    const words = line.split('\0').filter(Boolean);
    const runs = words.some((word, i) => (word === 'rite' && /^(kukulu|kūkulu|hoala|hoʻāla)$/.test(words[i + 1] ?? ''))
      || (/(^|\/)lares-container\.sh$/.test(word) && /^(up|raise|restart|rebuild)$/.test(words[i + 1] ?? '')));
    if (runs) return `pid ${pid}: ${words.join(' ').slice(0, 80)}`;
  }
  return null;
}
/** The house an environment names, as `lares-container.sh` reads it: its own LARES_HOUSE, else its home's settings file. Null where neither names one. */
export function houseOf(env) {
  let named = env.LARES_HOUSE || '';
  if (named === '' && env.HOME) {
    try { named = [...readFileSync(join(env.HOME, '.lares', 'lares-surface.env'), 'utf8').matchAll(/^[ \t]*LARES_HOUSE=(.*)$/gm)].at(-1)?.[1] ?? ''; } catch { /* no settings file names a house here */ }
  }
  if (named === '') return null;
  try { return realpathSync(named); } catch { return named; }
}
/** The house a process serves, by the environment it started with; null where the kernel answers nothing. */
const servedBy = (pid) => readFile(`/proc/${pid}/environ`, 'utf8').then(
  (text) => houseOf(Object.fromEntries(text.split('\0').map((pair) => [pair.slice(0, Math.max(0, pair.indexOf('='))), pair.slice(pair.indexOf('=') + 1)]))), () => null);
/** The pid namespace a process stands in, or null where the kernel answers nothing (another user's process, or one that ended). */
const pidSpaceOf = (pid) => readlink(`/proc/${pid}/ns/pid`).catch(() => null);
async function procCmdlines() {
  const out = [];
  for (const name of await readdir('/proc')) {
    if (!/^\d+$/.test(name)) continue;
    try { out.push([Number(name), await readFile(`/proc/${name}/cmdline`, 'utf8'), await pidSpaceOf(name), await servedBy(name)]); } catch { /* it ended between the list and the read */ }
  }
  return out;
}

/** The rite of this house running on this host, as a word, or null. */
export const riteNow = async () => riteOf(await procCmdlines(), process.pid, await pidSpaceOf('self'), houseOf(process.env));
/** Resolves once no rite runs. */
export async function riteEnds() {
  // clockless: E — the rite's own end, by the kernel's word on every cmdline, wakes the hand; the pace only re-reads it, and no deadline gives up.
  while (await riteNow() !== null) await new Promise((r) => setTimeout(r, 1000));
}

// The shims ask: the running rite's word on stdout, else nothing.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const word = await riteNow();
  if (word !== null) console.log(word);
}
