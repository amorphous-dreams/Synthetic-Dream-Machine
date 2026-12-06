/**
 * THE ADDRESSES THE BIN SEATS AS HOST DOORS (bin/lares.ts seatHostDoor): one list, no imports, so the committed shim reads it
 * without loading the dispatcher. A call to one of these needs the full dispatcher (the fast record road seats no host door and
 * answers `host-door-unseated`), so the shim hands such a head to `runCli`. The door modules take their constants from here.
 */
export const BARE_ADDRESS = "lar:///lares.lararium.status";
export const POOL_COMMITS = "lar:///face.pool.commits";
export const HOUSE_ANSWERS = "lar:///engine.house.answers";

export const HOST_DOOR_ADDRESSES: readonly string[] = [BARE_ADDRESS, POOL_COMMITS, HOUSE_ANSWERS];
