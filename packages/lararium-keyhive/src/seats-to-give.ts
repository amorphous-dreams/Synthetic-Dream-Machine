/**
 * seats-to-give: what one guest takes on each lock of a document, read from the locks and from what this device last asked there.
 *
 * A LOCK THIS DEVICE SEATED THEM ON, WHICH LACKS THEM, TELLS OF AN ENDING. Another device gave it, and its word may have reached one
 * lock and not yet the next, so one such lock speaks for all: the guest takes nothing (null) until a person names them afresh.
 *
 * A LOCK KEEPS THE RIGHT ANOTHER DEVICE TURNED where this device asks there what it asked before. A lock this device never knew takes the
 * guest in with that same right.
 */
export type SeatRight = "read" | "edit";
export type Seated = readonly { readonly lock: string; readonly held: ReadonlyMap<string, string> }[];

export function seatsToGive(locks: Seated, who: string, asked: SeatRight, landed?: ReadonlyMap<string, SeatRight>): ReadonlyMap<string, SeatRight> | null {
  const sits = (held: ReadonlyMap<string, string>): SeatRight => held.get(who) === "read" ? "read" : "edit";
  const known = locks.filter(({ lock }) => landed?.has(lock)), stands = known.filter(({ lock }) => landed!.get(lock) === asked);
  if (known.some(({ held }) => !held.has(who))) return null;
  const given = stands.length === 0 ? asked : stands.some(({ held }) => sits(held) === "read") ? "read" : "edit";
  return new Map(locks.map(({ lock, held }) => [lock, stands.some((one) => one.lock === lock) ? sits(held) : landed?.has(lock) ? asked : given]));
}
