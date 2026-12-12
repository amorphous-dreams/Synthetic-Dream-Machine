/**
 * browser-dyad-door — THE DYAD CAPABILITY a browser vessel serves its daemon island (kapae#/reach), the node's
 * `ringDyadDoor` ported. Custody follows the keys: the vessel keeps each face's edge ledger in its own Repo and folds the
 * worn face's fleet board, and each lit sibling's, into it (`readLedgeredEdgeBoard`), so the island keeps no ledger and asks
 * here through its record's `dyad` member.
 *
 * FAIL CLOSED. A fleet this vessel follows no board for answers `aside`, as the node's ring answers a fleet it never folded.
 * A board move turns the reading dark at once (the vessel's fleet watch), so an ask that follows a move waits on the read
 * that move set off, never on a clock; three reads each overtaken leave the reading dark, and a dark or failed read
 * answers `aside`.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/kapae#/reach
 */
import { deviceEdgeId } from "@lararium/mesh/dyad";
import { edgeStandingAsOf, type EdgeReading, type EdgeStanding } from "@lararium/mesh/edge-kapae";
import { type WideningRead } from "@lararium/mesh/edge-frontier";
import { type DyadReader } from "@lararium/mesh/capability-record";

/** What one read of a face's fleet board left: its readings, the raises this vessel saw roll, its frontier. */
export interface BrowserFleetShadows {
  readonly root: string;
  readonly readings: ReadonlyMap<string, EdgeReading>;
  readonly rolled: ReadonlySet<string>;
  readonly frontier: WideningRead;
}

const bare = (key: string): string => key.trim().toLowerCase().replace(/^0x/, "").slice(-64);

/** One fleet board this vessel follows: the worn face's, or a lit sibling's (each face its own fleet root). */
export interface BrowserFleetFollow {
  /** The face's fleet root, or null where the vessel reads no fleet board for it. */
  readonly root: () => string | null | undefined;
  /** The last landed read, or null while the reading stands dark. */
  readonly shadows: () => BrowserFleetShadows | null;
  /** The read in flight (or the last one), or null where none ever started. */
  readonly read: () => Promise<void> | null;
}

/** THE DOOR ANSWERS EVERY FLEET THE VESSEL FOLLOWS: the worn face's and each lit sibling's, so a sibling's edge reads off its
 *  own fleet board, never `aside` because another face stands worn. */
export function browserDyadDoor(fleets: () => Iterable<BrowserFleetFollow>): DyadReader {
  return async (fleetRoot, deviceKey): Promise<EdgeStanding> => {
    let fleet: BrowserFleetFollow | null = null;
    for (const f of fleets()) { const root = f.root(); if (root && bare(root) === bare(fleetRoot)) { fleet = f; break; } }
    if (!fleet) return "aside";
    for (let tries = 0; tries < 3 && !fleet.shadows(); tries++) {
      const read = fleet.read();
      if (!read) return "aside";
      try { await read; } catch { return "aside"; }
    }
    const at = fleet.shadows();
    if (!at) return "aside";
    return edgeStandingAsOf(at.readings.get(deviceEdgeId(at.root, bare(deviceKey))), at.rolled, at.frontier.status === "known");
  };
}
