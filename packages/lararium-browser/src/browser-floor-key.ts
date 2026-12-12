/**
 * browser-floor-key — where a browser vessel keeps its FLOOR's rest seed: one place record, `floor-rest`.
 *
 * THE FLOOR STANDS BEFORE ANY FACE, so its key cannot wait on the secret home, which mints with a face (operator ruling
 * 2026-11-09). A browser's floor documents (a wiki's floor working layer and canon, the daemon wiki's floor memory) seal
 * under the floor's rest key (`@lararium/mesh` `floorRestKey`), derived from 32 random bytes this browser keeps in one record
 * of its place records.
 *
 * NEVER THE PLACE KEL SEED. A browser arms pre-rotation on its place KEL, and a rotation would strand every floor document
 * its seed had sealed. The floor's seed stands apart and never rotates with the place.
 *
 * WHERE A KEEPER HOLDS THE STORE (`keeper-seat.ts`), the keeper derives the key from the seed (`browser-keeper-holder.ts`) and
 * the child rides its session frame, as a node's floor key rides its pūlama session; this thread never reads the seed. With no
 * keeper seated, or before the place tree binds (the keeper then holds the hello pending), the seed reads here.
 *
 * THE THROWAWAY RUNG'S PRICE (the-veil-ladder#/the-base-model, in-house ruling 6). Before the place tree binds, the record rests
 * clear beside the place seed, and the page says so; the first bind moves it under the seal. A sealed keystore this page
 * holds no unlock for answers `vessel-locked`, and the floor stands no document until it opens.
 */
import type { Repo } from "@automerge/automerge-repo";
import { HELD_REST_KEY_LEN, floorRestKey, seedFloorDoor } from "@lararium/mesh/held-rest-key";
import { standFloorKeyOn } from "@lararium/mesh/secret-home";
import { VESSEL_LOCKED } from "@lararium/mesh/answer-home";
import { FLOOR_REST_KEY_INFO } from "@lararium/mesh/domains";
import { BrowserCustodyRefused, readBrowserCustody, withCustodyRecords } from "./browser-custody.js";
import { keeperSeatOf } from "./keeper-seat.js";

/** The place record the floor's rest seed rests in. */
export const FLOOR_REST_RECORD = "floor-rest";

/** The floor key's standing on a browser: it stands, or the keystore stays shut. */
export type BrowserFloorKey = "stands" | typeof VESSEL_LOCKED;

/**
 * Stand the floor's rest key on `repo`'s rest: read this browser's `floor-rest` seed (minting it once where the record
 * stands absent), derive the key through the one helper, and stand it. A sealed keystore with no unlock answers
 * `vessel-locked` and stands nothing; a later call, once it opens, stands the key.
 */
export async function standBrowserFloorKey(idbName: string, repo: Repo): Promise<BrowserFloorKey> {
  // A SEATED KEEPER DERIVES: the child rides its session frame, as a node's floor key rides its pūlama session; no seed crosses.
  const keeper = keeperSeatOf(idbName);
  if (keeper) {
    const child = await keeper.derived(FLOOR_REST_KEY_INFO);
    if (child === null) {
      // THE PRE-BIND RUNG: a clear keystore's seed rests clear, and the keeper holds the hello pending; it reads here.
      if ((await readBrowserCustody(idbName)).reading !== "clear") return VESSEL_LOCKED;
      return standFromSeed(idbName, repo);
    }
    const key = floorRestKey((info) => { if (info !== FLOOR_REST_KEY_INFO) throw new TypeError("browser-floor-key: the keeper's child answers the floor alone"); return child; });
    child.fill(0);
    try { standFloorKeyOn(repo, key); } finally { key.fill(0); }
    return "stands";
  }
  return standFromSeed(idbName, repo);
}

/** Read (minting once) the seed on this thread and stand the key it derives. */
async function standFromSeed(idbName: string, repo: Repo): Promise<BrowserFloorKey> {
  let seed: Uint8Array;
  try {
    seed = await withCustodyRecords(idbName, async (records) => {
      const standing = await records.read(FLOOR_REST_RECORD);
      if (standing instanceof Uint8Array && standing.length === HELD_REST_KEY_LEN) return Uint8Array.from(standing);
      if (standing !== undefined) throw new Error("[browser-floor-key] the floor-rest record reads malformed");
      const minted = globalThis.crypto.getRandomValues(new Uint8Array(HELD_REST_KEY_LEN));
      await records.write(FLOOR_REST_RECORD, minted);
      return minted;
    });
  } catch (e) {
    if (e instanceof BrowserCustodyRefused && e.refusal === VESSEL_LOCKED) return VESSEL_LOCKED;
    throw e;
  }
  const key = floorRestKey(seedFloorDoor(seed));
  seed.fill(0);
  try { standFloorKeyOn(repo, key); } finally { key.fill(0); }
  return "stands";
}
