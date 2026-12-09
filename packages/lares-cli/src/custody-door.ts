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
  /** No custody door answers: nothing listens, or another command holds the store for one act. */
  | { readonly reading: "none" };

/**
 * Ask whether a vessel's custody door stands at the socket. A vessel answers a `custody` frame at once, at the
 * floor or above it; a command that holds the store for one act answers every line with its own refusal; a name
 * with nothing behind it refuses the connection. A holder that accepted the connection and answers nothing leaves the
 * ask open (unknown means wait): no clock turns its silence into a reading, and the caller, a person or a spirit, may
 * interrupt. The answer never reads as an empty store.
 */
export function vesselStanding(dataDir?: string | null): Promise<VesselStanding> {
  return sendCustodyFrame({ op: "custody" }, dataDir).then((a): VesselStanding =>
    (a !== null && a["op"] === "custody" ? { reading: "vessel", unlocked: a["unlocked"] === true, composing: a["composing"] === true } : { reading: "none" }));
}

/** The faces the vessel holds, by handle index: the census's lit set and its faces locked; none where no vessel answers. */
export async function houseFaces(dataDir?: string | null): Promise<{ open: number[]; shut: number[] }> {
  const census = await sendCustodyFrame({ op: "census" }, dataDir);
  const ordinals = (v: unknown): number[] => (Array.isArray(v) ? v.filter((f): f is number => Number.isSafeInteger(f) && (f as number) >= 0) : []);
  return { open: ordinals(census?.["facesLit"]), shut: ordinals(census?.["facesLocked"]) };
}
