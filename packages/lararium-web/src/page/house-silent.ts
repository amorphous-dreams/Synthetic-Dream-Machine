/**
 * house-silent — THE PAGE STARTS WHERE ITS HOUSE DOES NOT ANSWER (lar:///ha.ka.ba/lares/api/pono/local-first).
 *
 * The house that served this page invited a peer. Its silence stops no later start: the page reads who answered for the seed
 * and goes on from what this device holds.
 *
 *   served    the house answered with its seed: the boot runs as on any visit.
 *   kept      the broker answered from the kept visit (`public/ceremony-broker.js` marks each such answer with
 *             `X-Lares-Kept-Visit`): the vessel boots on the seed of that visit, whose files rest in this browser.
 *   held      nobody answered with a seed, and a vessel stood in this browser before (`VESSEL_STOOD_KEY`): the vessel opens
 *             with no seed, on the founding record and the files it holds, and asks the house for no byte.
 *   unserved  nobody answered and no vessel stood here before: a first visit needs its seed, and the boot ends by that name.
 *
 * A seed the house did not serve this visit dials nothing: no anchor reads against it, so the page stands local until a load
 * the house answers. The page says so once, calmly, on the core's alert rail (`houseSilentWords`).
 *
 * Meme: lar:///ha.ka.ba/kina/a-page-cannot-start-without-the-house-that-served-it
 */
import { readServedSeed, type SeedFetch } from "../genesis-anchor.js";

/** The broker spells this name again: a classic worker script imports nothing. */
export const KEPT_VISIT_HEADER = "X-Lares-Kept-Visit";
/** Set once a vessel stands in this browser; a later load whose house serves no seed reads it and opens on what rests here. */
export const VESSEL_STOOD_KEY = "lares:vessel-stood";

export type HouseSeed =
  | { readonly kind: "served" | "kept"; readonly seed: unknown; readonly cid: string }
  | { readonly kind: "held"; readonly why: string }
  | { readonly kind: "unserved"; readonly why: string };

/** Read the seed at `<base>/seed.json` and say who answered. `stoodBefore` reads whether a vessel stood in this browser. It never throws. */
export async function readHouseSeed(base: string, fetchFn: SeedFetch, stoodBefore: boolean): Promise<HouseSeed> {
  let kept = false;
  try {
    const served = await readServedSeed(base, async (input) => {
      const response = await fetchFn(input);
      kept = response.headers.get(KEPT_VISIT_HEADER) !== null;
      return response;
    });
    return { kind: kept ? "kept" : "served", seed: served.seed, cid: served.cid };
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error);
    return { kind: stoodBefore ? "held" : "unserved", why };
  }
}

/** The one alert a page raises where its house stayed silent, as wikitext. */
export function houseSilentWords(reading: "kept" | "held"): string {
  const first = reading === "kept" ? "The house does not answer." : "The house answers with no seed.";
  return `${first} This page stands on what this device holds.\n\nYou can read and write as before: each change rests on this device. Reload once the house answers again.`;
}

/** Read or set the mark that a vessel stood here. A browser that withholds storage (its getter may throw) keeps no mark and reads false. */
export function vesselStoodHere(storageOf: () => Pick<Storage, "getItem" | "setItem"> | undefined, set = false): boolean {
  try {
    const storage = storageOf();
    if (!storage) return false;
    if (set) { storage.setItem(VESSEL_STOOD_KEY, "1"); return true; }
    return storage.getItem(VESSEL_STOOD_KEY) !== null;
  } catch { return false; }
}
