/**
 * owner-lives — ONE LIVENESS LAW: the kernel's word on a process, and on the owner record that names one. NO CLOCK DECIDES.
 *
 * A process is named by its pid and the start tick the kernel gave that pid (`/proc/<pid>/stat` field 22): the same pid under
 * the same tick names the same process, so a recycled pid reads dead. An owner record (`{pid, start, host}`) names the process
 * holding an act; the host names its pid namespace, and a holder in another namespace cannot be probed here.
 *
 * Node builtins alone, so the CLI and the projector's temp writer marks import it through `@lararium/mesh/node`, and the
 * host tools (the forge's owner law, the porch keeper) import this source directly. The raise's piped body reader
 * (`tools/forge-bodies.mjs`) travels as one file and asks the kernel only whether a pid answers; every tick-aware read stands here.
 */

import { readFileSync } from "node:fs";

/** The start tick the kernel gave a pid (`/proc/<pid>/stat` field 22); null where no /proc answers. A fact of the process, never a clock reading. */
export function startOf(pid: number): string | null {
  const tick = statOf(pid)?.[19];
  return tick !== undefined && /^\d+$/.test(tick) ? tick : null;
}

/** The kernel's fields on a pid from field 3 on: the command name (field 2) may hold spaces and parentheses, so they start after its closing paren. */
function statOf(pid: number): string[] | null {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    return stat.slice(stat.lastIndexOf(")") + 2).split(" ");
  } catch {
    return null;
  }
}

/** The kernel's word on a process: its pid answers, and where a start tick rides, that tick still names it (a recycled pid reads dead). */
export function processLives(pid: number, start: string | number | null = null): boolean {
  try { process.kill(pid, 0); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "EPERM") return false; }
  // A process that ended and waits for its parent to read it (Z, X) still answers a probe; it runs nothing.
  if (/^[ZX]$/.test(statOf(pid)?.[0] ?? "")) return false;
  if (start === null) return true;
  const now = startOf(pid);
  return now === null || now === String(start);
}

/** An owner record, read whole: a numeric pid, the start tick where one rode, and the host it names. Null where it reads unreadable. */
export interface OwnerRecord { readonly pid: number; readonly start: string | null; readonly host: unknown }
export function ownerRecordOf(raw: string): OwnerRecord | null {
  let rec: unknown = null;
  try { rec = JSON.parse(raw); } catch { /* an unreadable record */ }
  if (rec === null || typeof rec !== "object") return null;
  const { pid, start, host } = rec as { pid?: unknown; start?: unknown; host?: unknown };
  if (typeof pid !== "number") return null;
  return { pid, start: typeof start === "string" || typeof start === "number" ? String(start) : null, host };
}

/**
 * THE OWNER RECORD'S STANDING, by the kernel's word: `lives` where its pid still answers under its start tick on this host;
 * `gone` where it does not; `foreign` where it names another host (unprobed); `unreadable` where no pid reads. Each caller
 * decides what a foreign or unreadable record means for its act (a lock holds; a standing reads dark).
 */
export type OwnerStanding =
  | { readonly state: "lives" | "gone"; readonly record: OwnerRecord }
  | { readonly state: "foreign"; readonly record: OwnerRecord }
  | { readonly state: "unreadable" };
export function ownerStanding(raw: string, host: string, probe: (pid: number, start: string | null) => boolean = processLives): OwnerStanding {
  const record = ownerRecordOf(raw);
  if (record === null) return { state: "unreadable" };
  if (record.host !== host) return { state: "foreign", record };
  return { state: probe(record.pid, record.start) ? "lives" : "gone", record };
}
