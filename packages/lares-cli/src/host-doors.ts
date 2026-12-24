/**
 * host-doors — THE ADDRESSES THE TERMINAL RUNS ITSELF: the shape such a door takes, the seats the bin fills, and the doors that need no
 * command's code. Light on purpose: the dispatcher seats these at load, and each door loads its command when a call reaches it.
 */
import type { ParsedArgs } from "./parse-args.js";

/**
 * A host door the call answers `handler/host` for: it runs with the parsed line and the bound params, and answers an exit code.
 * `dry` names whether its code walks a dry path; a door that walks none never sees a `_` carry (the call door refuses it
 * `mu-cell-empty`), whatever a carrier's entry claims.
 */
export interface HostDoor {
  readonly dry: boolean;
  readonly run: (args: ParsedArgs, params: Readonly<Record<string, unknown>>, carry: string | null) => Promise<number>;
}

/**
 * THE DOORS A HOST SEATS FROM ABOVE: a door whose runner needs what `commands/` may not import (the bin's dispatcher, which the
 * status door's views run through) seats here from the bin at load, so the call door finds it by address with no import cycle.
 */
const SEATED_DOORS = new Map<string, HostDoor>();

/** Seat (or replace) the host door one address answers through; the bin seats the status door, a test its own. */
export function seatHostDoor(address: string, door: HostDoor): void {
  SEATED_DOORS.set(address, door);
}

/** The door the bin or a test seated for this address, or null. */
export function seatedHostDoor(address: string): HostDoor | null {
  return SEATED_DOORS.get(address) ?? null;
}

/** The carrier the bare door spells, and its pin records. */
export const BARE_ADDRESS = "lar:///lares.lararium.status";

/**
 * THE STATUS DOOR ON THE CALL ROAD: a call that reaches lar:///lares.lararium.status (`lares -` with ``<<~ lares>>``, a sigil's
 * ``act=`lar:///lares.lararium.status` ``) answers `handler/host`, and the terminal runs the bare door over the bound params,
 * the plan's canonical carry as its `mu` and the session's `face` beside them. The status door reads only, so every carry walks
 * dry (`dry: true`), its Pentacle cells included. `run` names the bare door the bin holds (its views need the bin's dispatcher).
 */
export function statusHostDoor(run: (params: Readonly<Record<string, string>>, args?: ParsedArgs) => Promise<number>): HostDoor {
  return {
    dry: true,
    run: async (args, params, carry) => {
      const asked: Record<string, string> = {};
      for (const key of ["aperture", "face"]) {
        const value = params[key];
        if (typeof value === "string" && value !== "") asked[key] = value;
      }
      if (carry !== null) asked["mu"] = carry;
      else if (typeof params["mu"] === "string" && params["mu"] !== "") asked["mu"] = params["mu"];
      return await run(asked, args);
    },
  };
}

/** The pool commit's address: the host door that commits what the house agrees with, never a push. */
export const POOL_COMMITS = "lar:///face.pool.commits";

/**
 * `lar:///face.pool.commits` AS A HOST DOOR: the address runs `lares surface commit` with the bound params as `name=value`
 * (`face=` by index or pet name, `message=`, `realm=`), so the address form and the sub-verb answer alike. The bin seats it
 * over its own dispatcher.
 */
export function surfaceCommitHostDoor(dispatch: (argv: readonly string[]) => Promise<number>): HostDoor {
  return {
    dry: false,
    run: async (args, params) => {
      const words = Object.entries(params).filter(([key, value]) => key !== "mu" && key !== "recipe" && value !== undefined && value !== null && value !== false).map(([key, value]) => `${key}=${String(value)}`);
      return await dispatch(["surface", "commit", ...words, ...(args.flags["json"] === true ? ["json=true"] : [])]);
    },
  };
}
