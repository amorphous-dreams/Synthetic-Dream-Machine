/** rite-running: whether a rite or a raise runs on this host now, by the kernel's word on every process. */
import { readdir, readFile, readlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * A running rite on this host, by the kernel's word on every cmdline: `lares rite kukulu` or `rite hoala`, or the shim raising. A rite's words stand as
 * separate arguments; a shell that watches a log for them, or carries them inside one longer argument, runs none. The host's process list also
 * shows what runs inside its containers, and a forge test runs the shim there; each process carries its pid namespace, and one that reads
 * apart from the host's own (`home`) holds no rite of this house. A namespace that reads nowhere proves nothing, so that process still holds.
 */
export function riteOf(cmdlines, self = process.pid, home = null) {
  for (const [pid, line, space = null] of cmdlines) {
    if (pid === self || (home !== null && space !== null && space !== home)) continue;
    const words = line.split('\0').filter(Boolean);
    const runs = words.some((word, i) => (word === 'rite' && /^(kukulu|kūkulu|hoala|hoʻāla)$/.test(words[i + 1] ?? ''))
      || (/(^|\/)lares-container\.sh$/.test(word) && /^(up|raise|restart|rebuild)$/.test(words[i + 1] ?? '')));
    if (runs) return `pid ${pid}: ${words.join(' ').slice(0, 80)}`;
  }
  return null;
}
/** The pid namespace a process stands in, or null where the kernel answers nothing (another user's process, or one that ended). */
const pidSpaceOf = (pid) => readlink(`/proc/${pid}/ns/pid`).catch(() => null);
async function procCmdlines() {
  const out = [];
  for (const name of await readdir('/proc')) {
    if (!/^\d+$/.test(name)) continue;
    try { out.push([Number(name), await readFile(`/proc/${name}/cmdline`, 'utf8'), await pidSpaceOf(name)]); } catch { /* it ended between the list and the read */ }
  }
  return out;
}

/** The rite running on this host, as a word, or null. */
export const riteNow = async () => riteOf(await procCmdlines(), process.pid, await pidSpaceOf('self'));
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
