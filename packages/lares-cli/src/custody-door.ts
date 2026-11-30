/**
 * custody-door — the CLI's side of the vessel's custody door: one `unlock`, `lock`, `custody`, `act` or `backup` frame on the
 * owner-only verb socket, and its one answer.
 *
 * A credential rides this frame and nothing else. A verb's arguments get hashed into a durable receipt the daemon
 * keeps; the custody frame stands ahead of every verb on the socket, so it never becomes an invocation and leaves
 * no digest, receipt or outcome behind. This module never logs what it sends.
 */
import { breathDirFromEnv, breathMoved, readIslandBreath, type IslandBreathRecord } from "@lararium/node";
import { sendCustodyFrame } from "./custody-door-frame.js";
export { sendCustodyFrame } from "./custody-door-frame.js";
export type { CustodyFrame, CustodyDoorAnswer } from "./custody-door-frame.js";

/** What stands at the socket, as far as the custody door says. */
export type VesselStanding =
  /** A vessel's custody door answered: it holds its key, or rests locked. */
  | { readonly reading: "vessel"; readonly unlocked: boolean; /** An unlock or a lock still recomposes: the verb channel has not stood yet. */ readonly composing: boolean }
  /** Something accepted the connection and gave no answer inside the wait: a holder nobody can name. */
  | { readonly reading: "silent" }
  /** No custody door answers: nothing listens, or another command holds the store for one act. */
  | { readonly reading: "none" };

/** The islands' own breath, read in this process beside the vessel (`lares vessel breath` reads the same records); null where none stands. */
const standingBreath = (): readonly IslandBreathRecord[] | null => readIslandBreath(breathDirFromEnv());

/**
 * Ask whether a vessel's custody door stands at the socket. A vessel answers a `custody` frame at once, at the
 * floor or above it; a command that holds the store for one act answers every line with its own refusal; a name
 * with nothing behind it refuses the connection. A holder that answers nothing reads `silent` only where the vessel's
 * own breath stood still: `waitMs` PACES the reads (one window, then one look at the breath) and decides nothing. A breath
 * that moved over the window (an island's state, phase or progress, or the process's CPU work) names a vessel busy and
 * advancing, so the frame stays open and the wait goes on; no breath, a fault, or a breath that stood still reads `silent`,
 * which no caller may take for an empty store.
 */
export function vesselStanding(dataDir?: string | null, waitMs = 5_000, breath: () => readonly IslandBreathRecord[] | null = standingBreath): Promise<VesselStanding> {
  const abort = new AbortController();
  const asked = sendCustodyFrame({ op: "custody" }, dataDir, abort.signal).then((a): VesselStanding =>
    (a !== null && a["op"] === "custody" ? { reading: "vessel", unlocked: a["unlocked"] === true, composing: a["composing"] === true } : { reading: "none" }));
  const waitOn = async (): Promise<VesselStanding> => {
    let before = breath();
    for (;;) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const window = new Promise<"window">((resolve) => { timer = setTimeout(() => resolve("window"), waitMs); });
      const got = await Promise.race([asked, window]).finally(() => { if (timer) clearTimeout(timer); });
      if (got !== "window") return got;
      const now = breath();
      if (before === null || now === null || now.length === 0 || breathMoved(before, now).verdict !== "moves") { abort.abort(); return { reading: "silent" }; }
      before = now;
    }
  };
  return waitOn();
}

/** The faces the vessel holds, by handle index: the census's lit set and its faces locked; none where no vessel answers. */
export async function houseFaces(dataDir?: string | null): Promise<{ open: number[]; shut: number[] }> {
  const census = await sendCustodyFrame({ op: "census" }, dataDir);
  const ordinals = (v: unknown): number[] => (Array.isArray(v) ? v.filter((f): f is number => Number.isSafeInteger(f) && (f as number) >= 0) : []);
  return { open: ordinals(census?.["facesLit"]), shut: ordinals(census?.["facesLocked"]) };
}
