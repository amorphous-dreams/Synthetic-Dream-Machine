/**
 * forge-tmp-shed — THE FORGE'S BOOT CLEARS ITS /tmp OF WHAT RESTED BEFORE IT (kīnā door-tmp-never-clears).
 *
 * The forge's /tmp rides its container layer, which a restart keeps: scratch a body or a probe left there outlives its
 * stream. At each boot the forge removes every top-level /tmp entry the kernel shows born before the boot (its ctime and
 * mtime both older than pid 1's start), keeping the socket dirs (`DOOR_KEEPS`) and anything born since. The boot reads
 * off the kernel (`/proc/stat` btime plus pid 1's start tick), never a configured clock; where it reads unknown, nothing
 * clears. One line names what left.
 */
import { readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** The rendezvous and socket dirs a boot never clears. */
export const DOOR_KEEPS = ['lares-1000', 'cc-socks', 'claude-1000', 'tsx-1000'];
const TICKS_PER_SECOND = 100;

/** The container's boot in ms: the kernel's boot second plus pid 1's start tick; null where /proc answers nothing whole. */
export function bootOf({ read = (p) => readFileSync(p, 'utf8') } = {}) {
  try {
    const btime = /^btime (\d+)$/m.exec(read('/proc/stat'))?.[1];
    const stat = read('/proc/1/stat');
    const tick = stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19];
    if (!btime || !tick || !/^\d+$/.test(tick)) return null;
    return Number(btime) * 1000 + Math.round((Number(tick) * 1000) / TICKS_PER_SECOND);
  } catch { return null; }
}
const bytesUnder = (path) => {
  try {
    const st = statSync(path);
    return st.isDirectory() ? readdirSync(path).reduce((n, name) => n + bytesUnder(join(path, name)), 0) : st.size;
  } catch { return 0; }
};
/** The later of an entry's change and modify times: a body writing into a dir moves both. */
const bornOf = (dir) => (name) => { const st = statSync(join(dir, name)); return Math.max(st.ctimeMs, st.mtimeMs); };

export function shedTmpBeforeBoot({ dir = '/tmp', boot = bootOf(), keep = DOOR_KEEPS, born = bornOf(dir), say = (line) => console.log(line) } = {}) {
  if (boot === null) { say(`forge: /tmp keeps every entry (the boot reads unknown)`); return { cleared: 0, bytes: 0 }; }
  let names;
  try { names = readdirSync(dir); } catch { return { cleared: 0, bytes: 0 }; }
  let cleared = 0, bytes = 0;
  for (const name of names) {
    if (keep.includes(name)) continue;
    try {
      if (born(name) >= boot) continue;
      const size = bytesUnder(join(dir, name));
      rmSync(join(dir, name), { recursive: true, force: true });
      cleared++; bytes += size;
    } catch { /* an entry another hand holds or took stays out of the count */ }
  }
  if (cleared > 0) say(`forge: the boot cleared ${cleared} /tmp entr${cleared === 1 ? 'y' : 'ies'} older than the boot (${(bytes / 1048576).toFixed(1)} MB freed)`);
  return { cleared, bytes };
}
