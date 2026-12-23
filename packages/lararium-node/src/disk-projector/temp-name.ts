/**
 * temp-name — the projector's atomic-write temp, and the writer that temp names.
 *
 * A projected file's temp sits beside it as `<file>.lar-tmp-<pid>.<start>`: the writing process's pid and the kernel's own
 * start tick for that process (`/proc/<pid>/stat`, field 22). The pair names one writer across the worker threads of one
 * process and apart from a later life that takes the same pid (a container's vessel stands at a low pid each boot). The
 * house ignores every such name (`HOUSE_IGNORED`), so no watch wave, ingest scan or bundle reads a temp as a record.
 *
 * AN ORPHAN READS AS A TEMP WHOSE WRITER LEFT: no process answers at its pid, or the process there carries a
 * start tick other than the one the name holds. No clock and no age decides. A name this rule cannot read (a foreign
 * spelling, a host with no `/proc` start tick) stands as its writer's, since busy never reads as dead.
 *
 * Meme: lar:///ha.ka.ba/lararium/api/disk-projection
 */
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { processLives, startOf } from "@lararium/mesh/node";

/** Every projector temp carries this mark between its target's name and its writer. */
export const PROJECTOR_TEMP_MARK = ".lar-tmp-";

let selfMark: string | null = null;
/** This process's writer mark: `<pid>.<start tick>`, or the pid alone where no start tick reads. The custody claim's holder
 *  names itself to each contender by the same mark (`custody-io`). */
export function projectorTempWriter(): string {
  if (selfMark === null) {
    const tick = startOf(process.pid);
    selfMark = tick === null ? `${process.pid}` : `${process.pid}.${tick}`;
  }
  return selfMark;
}

/** The temp an atomic write of `candidate` stages through. */
export function projectorTempPath(candidate: string): string {
  return `${candidate}${PROJECTOR_TEMP_MARK}${projectorTempWriter()}`;
}

/** True where `file` names a projector temp whose writer left; false for its live writer's temp and for any name
 *  this rule cannot read. */
export function tempWriterGone(file: string): boolean {
  const name = basename(file);
  const at = name.lastIndexOf(PROJECTOR_TEMP_MARK);
  if (at < 0) return false;
  const writer = /^(\d+)\.(\d+)$/.exec(name.slice(at + PROJECTOR_TEMP_MARK.length));
  if (writer === null) return false;
  // The one liveness law (`@lararium/mesh/node`): a pid that never answers, or answers under another start tick, left.
  return !processLives(Number(writer[1]), writer[2]!);
}

/**
 * DOES A PROJECTOR HOLD `file` MID-WRITE? The projector stages a carrier's `.meta` temp before its body lands and lands the
 * `.meta` over it after (`flush`), so a body read in that gap stands beside `<file>.meta.lar-tmp-<writer>`. A temp whose
 * writer left (a crash in the gap) holds nothing: the body then reads as it stands. `names` lends the folder's listing
 * where a caller already holds it.
 */
export function sidecarStaged(file: string, names?: readonly string[]): boolean {
  const prefix = `${basename(file)}.meta${PROJECTOR_TEMP_MARK}`;
  let listing: readonly string[];
  try { listing = names ?? readdirSync(dirname(file)); } catch { return false; }
  return listing.some((name) => name.startsWith(prefix) && !tempWriterGone(join(dirname(file), name)));
}

/**
 * THE SIDECAR A CRASH LEFT STAGED beside `file`: the temp whose writer left, and the text it holds, or null. A body that
 * landed beside it and a `.meta` that never did read as the projector's own half-landed carrier.
 */
export function strandedSidecar(file: string): { readonly temp: string; readonly text: string } | null {
  const prefix = `${basename(file)}.meta${PROJECTOR_TEMP_MARK}`;
  try {
    const name = readdirSync(dirname(file)).find((n) => n.startsWith(prefix) && tempWriterGone(join(dirname(file), n)));
    if (name === undefined) return null;
    const temp = join(dirname(file), name);
    return { temp, text: readFileSync(temp, "utf-8") };
  } catch { return null; }
}
