/**
 * custody-door — the CLI's side of the vessel's custody door: one `unlock`, `lock`, `custody`, `act` or `backup` frame on the
 * owner-only verb socket, and its one answer.
 *
 * A credential rides this frame and nothing else. A verb's arguments get hashed into a durable receipt the daemon
 * keeps; the custody frame stands ahead of every verb on the socket, so it never becomes an invocation and leaves
 * no digest, receipt or outcome behind. This module never logs what it sends.
 */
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

/**
 * Ask whether a vessel's custody door stands at the socket. A vessel answers a `custody` frame at once, at the
 * floor or above it; a command that holds the store for one act answers every line with its own refusal; a name
 * with nothing behind it refuses the connection. `waitMs` bounds only how long this caller waits to hear, and a
 * holder that never answers reads `silent`, which no caller may take for an empty store.
 */
export function vesselStanding(dataDir?: string | null, waitMs = 5_000): Promise<VesselStanding> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const abort = new AbortController();
  // LIVENESS: a socket holder may accept the frame and remain silent; the result records silence.
  const silent = new Promise<VesselStanding>((resolve) => { timer = setTimeout(() => { abort.abort(); resolve({ reading: "silent" }); }, waitMs); });
  const asked = sendCustodyFrame({ op: "custody" }, dataDir, abort.signal).then((a): VesselStanding =>
    (a !== null && a["op"] === "custody" ? { reading: "vessel", unlocked: a["unlocked"] === true, composing: a["composing"] === true } : { reading: "none" }));
  return Promise.race([asked, silent]).finally(() => { if (timer) clearTimeout(timer); });
}

/** The faces the vessel holds, by handle index: the census's lit set and its faces locked; none where no vessel answers. */
export async function houseFaces(dataDir?: string | null): Promise<{ open: number[]; shut: number[] }> {
  const census = await sendCustodyFrame({ op: "census" }, dataDir);
  const ordinals = (v: unknown): number[] => (Array.isArray(v) ? v.filter((f): f is number => Number.isSafeInteger(f) && (f as number) >= 0) : []);
  return { open: ordinals(census?.["facesLit"]), shut: ordinals(census?.["facesLocked"]) };
}
