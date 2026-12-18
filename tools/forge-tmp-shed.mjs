/**
 * forge-tmp-shed — THE FORGE'S LIFE SHEDS THE /tmp IT FOUND (kīnā door-tmp-never-clears).
 *
 * The forge's /tmp rides its container layer, which a restart keeps: scratch a body or a probe left there outlives its
 * stream. The container's entry takes a LISTING of /tmp before this life stages anything (`restingTmp`), and sheds exactly
 * that listing minus the socket dirs (`DOOR_KEEPS`) (`shedRested`): an entry this life writes never reads in the listing, so
 * it stays. No clock enters the decision; a timestamp an attacker sets moves nothing (no-global-now: clocks pace, never decide).
 *
 * ONE LISTING PER LIFE. The forge re-execs onto its pin (tools/forge-pin.mjs) inside one container life, its caps' scratch
 * live in /tmp; the first exec marks the life in its env (`SHED_MARK`), which every re-exec inherits (`pinEnv`), so a
 * re-exec takes no listing. A container restart re-runs the entry on the container's own env, unmarked: a new life.
 * One line names what left.
 */
import { readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** The rendezvous and socket dirs a life never sheds. */
export const DOOR_KEEPS = ['lares-1000', 'cc-socks', 'claude-1000', 'tsx-1000'];
/** The env key that marks a life whose listing an earlier exec already took. */
export const SHED_MARK = 'LARES_FORGE_TMP_SHED';

/** The names /tmp held before this life staged anything, marking the life; null where an earlier exec of this life took it. */
export function restingTmp({ dir = '/tmp', env = process.env } = {}) {
  if ((env[SHED_MARK] ?? '') !== '') return null;
  env[SHED_MARK] = 'listed';
  try { return readdirSync(dir); } catch { return []; }
}

const bytesUnder = (path) => {
  try {
    const st = statSync(path);
    return st.isDirectory() ? readdirSync(path).reduce((n, name) => n + bytesUnder(join(path, name)), 0) : st.size;
  } catch { return 0; }
};

/** Shed every name the listing holds, the socket dirs aside; a null listing (a re-exec) sheds nothing. */
export function shedRested({ dir = '/tmp', rested, keep = DOOR_KEEPS, say = (line) => console.log(line) }) {
  let cleared = 0, bytes = 0;
  for (const name of rested ?? []) {
    if (keep.includes(name)) continue;
    try {
      const size = bytesUnder(join(dir, name));
      rmSync(join(dir, name), { recursive: true, force: true });
      cleared++; bytes += size;
    } catch { /* an entry another hand holds or took stays out of the count */ }
  }
  if (cleared > 0) say(`forge: the life shed ${cleared} /tmp entr${cleared === 1 ? 'y' : 'ies'} it found before it staged anything (${(bytes / 1048576).toFixed(1)} MB freed)`);
  return { cleared, bytes };
}
