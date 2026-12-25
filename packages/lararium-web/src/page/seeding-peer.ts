/**
 * seeding-peer — A VESSEL STARTS WHERE THE PEER THAT SEEDED IT DOES NOT ANSWER (lar:///ha.ka.ba/lares/api/pono/local-first).
 *
 * The origin that served this page seeded a vessel. From its first boot that vessel stands as a node of its own, and the
 * seeding peer becomes one peer it may dial. The page reads who answered for the seed and goes on from what the vessel holds.
 *
 *   served    the seeding peer answered with its seed: the boot runs with that seed, and may dial.
 *   kept      the broker answered with the seed this vessel last stood on (`public/ceremony-broker.js` marks each kept answer
 *             with `X-Lares-Kept`): the vessel boots on it, from files that rest in this browser.
 *   held      nobody answered with a seed, and a vessel stood in this browser before (`VESSEL_STOOD_KEY`): the vessel opens
 *             with no seed, on its founding record and the files it holds, and asks no peer for a byte.
 *   unserved  nobody answered and no vessel stood here before: a first arrival needs its seed, and the boot ends by that name.
 *
 * A seed the peer did not serve this load dials nothing: no anchor reads against it, so the vessel stands local until a load
 * the peer answers.
 *
 * ONE PLAIN LINE, AND ONLY WHERE THE VESSEL DIALED BEFORE (`VESSEL_DIALED_KEY`). A vessel that crossed to its seeding peer on an
 * earlier load, and finds it away now, tells the person which peer does not answer (`peerAwayWords`). A vessel that never
 * dialed lost no peer and says nothing.
 *
 * Meme: lar:///ha.ka.ba/kina/a-page-cannot-start-without-the-house-that-served-it
 */
import { readServedSeed, type SeedFetch } from "../genesis-anchor.js";

/** The broker spells this name again: a classic worker script imports nothing. */
export const KEPT_HEADER = "X-Lares-Kept";
/** Set once a vessel stands in this browser; a later load whose peer serves no seed reads it and opens on what rests here. */
export const VESSEL_STOOD_KEY = "lares:vessel-stood";
/** Set once this vessel crosses to its seeding peer; only a vessel that dialed before says that the peer stays away. */
export const VESSEL_DIALED_KEY = "lares:vessel-dialed";

export type PeerSeed =
  | { readonly kind: "served" | "kept"; readonly seed: unknown; readonly cid: string }
  | { readonly kind: "held"; readonly why: string }
  | { readonly kind: "unserved"; readonly why: string };

/** Read the seed at `<base>/seed.json` and say who answered. `stoodBefore` reads whether a vessel stood in this browser. It never throws. */
export async function readPeerSeed(base: string, fetchFn: SeedFetch, stoodBefore: boolean): Promise<PeerSeed> {
  let kept = false;
  try {
    const served = await readServedSeed(base, async (input) => {
      const response = await fetchFn(input);
      kept = response.headers.get(KEPT_HEADER) !== null;
      return response;
    });
    return { kind: kept ? "kept" : "served", seed: served.seed, cid: served.cid };
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error);
    return { kind: stoodBefore ? "held" : "unserved", why };
  }
}

/** The one line a vessel that dialed before raises where its seeding peer stays away, as wikitext. */
export function peerAwayWords(origin: string): string {
  return `The seeding peer at <$text text="${origin.replace(/"/g, "&quot;")}"/> does not answer; this vessel stands on what it holds.`;
}

/** Read or set one of the vessel's marks. A browser that withholds storage (its getter may throw) keeps no mark and reads false. */
export function vesselMark(storageOf: () => Pick<Storage, "getItem" | "setItem"> | undefined, key: string, set = false): boolean {
  try {
    const storage = storageOf();
    if (!storage) return false;
    if (set) { storage.setItem(key, "1"); return true; }
    return storage.getItem(key) !== null;
  } catch { return false; }
}
