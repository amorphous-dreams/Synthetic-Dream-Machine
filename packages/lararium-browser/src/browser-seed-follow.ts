/**
 * browser-seed-follow — A RETURNING PAGE TAKES THE CANON ITS HOUSE SERVES NOW (the node's `seed-follow`, on the browser's road).
 *
 * The founding record never moves: a browser that visited once reloads the genesis document it persisted, and that record names
 * the floor of the day it first came. The house serves the canon it stands on now and answers any other CID with one closed 404,
 * so a floor the record names mends from nowhere: one body this store lacks (a first fill that broke off, a file the browser
 * dropped) asks the house, meets the 404, and the mount refuses `floor-envelope-pending`.
 *
 * So the vessel FOLLOWS the seed the house served this visit, once that seed's whole inventory rests verified in the store
 * (`stands`): every recipe no accept decides mounts the seed's floor, and the engine and plugin set ride it by the road an accept
 * takes (`engine-serving`, `floorMountSet`). The older floor's files stay; nothing leaves before the newer stands whole. A visit
 * whose fill never ran (no house in reach, no seed) follows nothing and mounts the floor its record names, on what it holds.
 *
 * An accept still decides its own recipe: a person's act at a Nexus outranks the seed an origin serves.
 *
 * Meme: lar:///ha.ka.ba/kina/a-returning-page-stops-on-yesterdays-canon
 */
import { GENESIS_FLOOR_TIDDLER } from "@lararium/mesh/floor-manifest";
import { seedFloorCidOf, type ServingSeed } from "@lararium/mesh/engine-serving";

/** The floor manifest a served seed's own witness names: the one reader the node's follow asks too (mesh `engine-serving`). */
export { seedFloorCidOf };

/** One boot's follow of the seed its house served. */
export interface BrowserSeedFollow {
  /**
   * The served seed's inventory rests whole and verified in this vessel's store. From here the seed's floor mounts wherever it
   * stands apart from the founding record's (`recordFloor`); a seed naming the record's own floor moves nothing.
   */
  stands(recordFloor: string | null): void;
  /** The floor this boot follows; null before the seed stands, and where it names the founding record's own floor. */
  followed(): string | null;
  /** The floor one recipe mounts: its accept where one decides (`picked`), else the followed floor, else null (the record's). */
  over(picked: string | null): string | null;
}

/**
 * A boot's follow over the seed the page booted from. `say` hears the one line each outcome prints: the follow fired, the seed names
 * no floor, or the seed names the founding record's own. A boot never leaves the follow's verdict unsaid.
 */
export function browserSeedFollow(seed: ServingSeed | null | undefined, say: (line: string) => void = (line) => console.log(line)): BrowserSeedFollow {
  let followed: string | null = null;
  let said: string | null = null;
  const once = (line: string): void => { if (said !== line) { said = line; say(line); } };
  const short = (cid: string | null): string => cid ? `${cid.slice(0, 12)}…` : "(none named)";
  return {
    stands(recordFloor) {
      const floor = seedFloorCidOf(seed);
      if (floor === null) { once(`[seed follow] the served seed names no floor (${GENESIS_FLOOR_TIDDLER}): this visit mounts the founding record's ${short(recordFloor)}`); return; }
      if (floor === recordFloor) { once(`[seed follow] the house serves floor ${short(floor)}, the founding record's own: nothing moves`); return; }
      if (followed === floor) return;
      followed = floor;
      once(`[seed follow] the house serves floor ${short(floor)} and its files rest whole here: this visit mounts it, past the founding record's ${short(recordFloor)} (the founding record never moves)`);
    },
    followed: () => followed,
    over: (picked) => picked ?? followed,
  };
}
