/**
 * standing-report — a verb's own process REPORTS the standing verdict to the host that holds the engine; nothing asks for it.
 *
 * THE HOST HOLDS THE ENGINE (`LAR_ENGINE=host`): its shim restarts a vessel whose standing reads `restand` (a face lit
 * after boot). The reading costs one connect and two file reads, and the process that ran the verb already stands inside
 * the vessel, so that process reads the verdict as it leaves and one CLI process serves one call.
 *
 * EACH ISLAND OWNS ITS OWN CONTRACT. The image owns what its CLI reports; the shim owns only reading it. So the call
 * carries no word that asks (a word an older image refuses, and an older shim never sends), and the exit code stays the
 * verb's own (every caller shares that channel, so a verdict riding it changes what every caller reads). The report
 * rides a channel only the shim reads: a one-line file in the house's config bind, named by the call's own exec tag
 * (`LARES_EXEC_TAG`, which every shim exec already carries so its signal stop can find the process):
 *
 *     <LAR_ROOT>/config/standing-report.<tag>      attach | restand <reason> | unread
 *
 * The shim reads the file after a verb that succeeded and removes it; where none arrives (an image older than this
 * report), it takes one observe reading instead. ABSENCE OF THE REPORT IS THE CAPABILITY SIGNAL, so a skew between the
 * host shim and the image breaks no call in either direction. A verb that failed reports nothing: the shim follows a
 * success alone. A call with no tag (any caller but a shim) writes nothing and reads no standing.
 *
 * Why a file and not a stderr trailer: an attached exec runs on a pty, which merges stderr into the one interactive stream
 * the operator types into; a trailer there would need a filter in front of every prompt. The config bind already carries
 * the vessel's reports to the shim (`kukulu-offer.json`), so the report takes the road that stands.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";
import { envValue, surfaceEnvPath } from "./surface-env.js";
import { standingPath, standingVerdict } from "@lararium/mesh/rendezvous-path";
import { faceStandsOnDisk } from "./floor-cure.js";
import { larBootstrapPath, larDataDir, larRoot } from "./env.js";
import { udsAlive } from "./local-connector.js";

/** The report file's name stem: `standing-report.<tag>` in the house's config bind. The shims read the same name. */
export const STANDING_REPORT_STEM = "standing-report.";
/** A shim's exec tag: eight random bytes in hex (both shims mint it so). Anything else names no report file. */
const EXEC_TAG = /^[0-9a-f]{16}$/;

/** The standing a running vessel published beside its socket, or null when it published none. */
export function readStandingMarker(): string | null {
  try { return readFileSync(standingPath({ root: larDataDir(), uid: process.getuid?.() ?? 0 }), "utf8"); }
  catch { return null; }
}

/** The porch keeper's owner record under a house root: `<house>/run/porch/keeper.owner` (tools/porch-keeper.mjs `porchRun`). */
export const porchOwnerPath = (house: string): string => join(house, "run", "porch", "keeper.owner");

/** The kernel's start tick for a pid (`/proc/<pid>/stat` field 22), or null where none reads. */
function startTick(pid: number): string | null {
  try { const stat = readFileSync(`/proc/${pid}/stat`, "utf8"); return stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19] ?? null; }
  catch { return null; }
}

/** The kernel's word on a pid under its start tick: a recycled pid reads dead; no clock decides. */
function keeperLives(pid: number, start: string | null): boolean {
  try { process.kill(pid, 0); } catch (err) { if ((err as NodeJS.ErrnoException).code !== "EPERM") return false; }
  if (start === null) return true;
  const now = startTick(pid);
  return now === null || now === String(start);
}

/** The host house root: LAR_ROOT where named, else LARES_HOUSE (the environment, else the operator's surface env file). */
function hostHouse(): string | null {
  const lar = process.env["LAR_ROOT"]?.trim();
  if (lar) return lar;
  const file = surfaceEnvPath(process.env);
  let text: string | null = null;
  try { text = file ? readFileSync(file, "utf8") : null; } catch { /* no surface file */ }
  return envValue("LARES_HOUSE", process.env, text) || null;
}

/**
 * THE PORCH'S STANDING, beside the hearth's (lar:///ha.ka.ba/memory/rulings/the-lanai-stands-beside-the-house): the host keeper each
 * raise stands names itself in its owner record, and this read asks the kernel whether that process still holds it. One line:
 * `porch: standing (keeper <pid>)` or `porch: dark (<why>)`.
 */
export function readPorchStanding(house: string | null = hostHouse(), read: (path: string) => string = (p) => readFileSync(p, "utf8"),
  lives: (pid: number, start: string | null) => boolean = keeperLives, host: string = hostname(), roomStands: (path: string) => boolean = existsSync): string {
  if (house === null || house === "") return "porch: unread (no house root named)";
  // A seat inside a container (the vessel, the forge) holds no run room: the porch reads on the host alone, never dark from here.
  if (!roomStands(join(house, "run"))) return "porch: unread (no run room here; the porch reads on the host)";
  let raw: string;
  try { raw = read(porchOwnerPath(house)); } catch { return "porch: dark (no keeper stood; the next raise stands one)"; }
  let rec: { readonly pid?: unknown; readonly start?: unknown; readonly host?: unknown } | null;
  try { rec = JSON.parse(raw) as { readonly pid?: unknown; readonly start?: unknown; readonly host?: unknown } | null; } catch { rec = null; }
  const pid = rec !== null && typeof rec === "object" && typeof rec.pid === "number" ? rec.pid : null;
  if (rec === null || pid === null) return "porch: dark (its owner record reads unreadable)";
  if (rec.host !== host) return `porch: dark (its owner record names host ${String(rec.host)}, unprobed here)`;
  const start = typeof rec.start === "string" ? rec.start : null;
  return lives(pid, start) ? `porch: standing (keeper ${pid})` : `porch: dark (keeper ${pid} gone; the next raise stands one)`;
}

/** What the verdict reads: whether a vessel answers, the standing it published, and whether a face stands on disk. */
export interface StandingReaders {
  readonly alive:      () => Promise<boolean>;
  readonly marker:     () => string | null;
  readonly faceOnDisk: () => boolean;
}

const OWN_READERS: StandingReaders = {
  alive:      () => udsAlive(),
  marker:     readStandingMarker,
  faceOnDisk: () => { const bootstrap = larBootstrapPath(); return existsSync(bootstrap) && faceStandsOnDisk(bootstrap); },
};

/**
 * The report's one line. A vessel that answers no connect names no standing (`unread`), as a reading that throws does:
 * the shim then says the check answered no verdict, and never reads silence as "no lift".
 */
export async function standingLine(readers: StandingReaders = OWN_READERS): Promise<string> {
  try {
    if (!(await readers.alive())) return "unread";
    const verdict = standingVerdict({ marker: readers.marker(), faceOnDisk: readers.faceOnDisk() });
    if (verdict.act !== "restand") return "attach";
    return `restand ${verdict.reason.replace(/[\r\n]+/g, " ")}`;
  } catch {
    return "unread";
  }
}

/** Where this call's report rests, or null where the call carries no shim's tag or the house shows no config bind. */
export function standingReportPath(tag: string | undefined, root: () => string = larRoot): string | null {
  if (tag === undefined || !EXEC_TAG.test(tag)) return null;
  try {
    const config = join(root(), "config");
    return existsSync(config) ? join(config, `${STANDING_REPORT_STEM}${tag}`) : null;
  } catch { return null; }
}

/**
 * Report the standing as this process leaves, and never touch its exit code. A verb that failed reports nothing, a call no
 * shim tagged reports nothing, and a write that fails leaves no file, which the shim reads as an image that reports none
 * (one observe reading follows): the report never decides a call's outcome.
 */
export async function reportStanding(
  code: number,
  tag: string | undefined = process.env["LARES_EXEC_TAG"],
  readers: StandingReaders = OWN_READERS,
  at: (tag: string | undefined) => string | null = (t) => standingReportPath(t),
): Promise<void> {
  if (code !== 0) return;
  const path = at(tag);
  if (path === null) return;
  const line = await standingLine(readers);
  try { writeFileSync(path, `${line}\n`); } catch { /* no report: the shim's observe reading stands in */ }
}
