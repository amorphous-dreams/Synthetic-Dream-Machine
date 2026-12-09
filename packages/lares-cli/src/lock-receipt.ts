/**
 * lock-receipt — a lock whose answer never reached the caller confirms itself by a fresh census.
 *
 * A lock that composes the vessel again (down to the floor) may close the caller's line with the composition it leaves, so its
 * own answer reads null though the lock landed. The custody door answers a `census` frame at once, at the floor or above it: the
 * CLI asks it again once a composition sits (`standing` past "recomposing"), and reads the lock from what stands. The census must
 * say so POSITIVELY: a face's lock landed where `facesLocked` names that face, or where the whole vessel reads locked; the
 * vessel's lock landed where the census reads it locked. A census missing its face lists (the face index read failed) proves
 * nothing, and neither does a lit set that merely leaves the face out: each reads unconfirmed, as no answer within the looks does.
 */
import type { CustodyDoorAnswer } from "./custody-door.js";
import { recheckAfter } from "./recheck-cadence.js";

export type LockConfirmation = { readonly confirmed: true; readonly census: CustodyDoorAnswer } | { readonly confirmed: false; readonly census: CustodyDoorAnswer | null };

/**
 * Read the census until a composition sits, then read whether the lock (`face`, or the vessel's own) landed. No count of
 * reads and no span ends the wait (unknown means wait): the recomposition's own end does, and the caller, a person or a
 * spirit, may interrupt. `pause` SPACES the reads and decides nothing.
 */
export async function confirmLockByCensus(
  face: number | undefined,
  read: () => Promise<CustodyDoorAnswer | null>,
  pause: () => Promise<void> = () => recheckAfter(500),
): Promise<LockConfirmation> {
  let census: CustodyDoorAnswer | null = null;
  while (census === null) {
    const read1 = await read();
    if (read1 !== null && read1["op"] === "census" && read1["standing"] !== "recomposing") { census = read1; break; }
    await pause();
  }
  const shut = Array.isArray(census["facesLocked"]) ? census["facesLocked"] as unknown[] : [];
  const landed = census["locked"] === true || (face !== undefined && shut.includes(face));
  return landed ? { confirmed: true, census } : { confirmed: false, census };
}
