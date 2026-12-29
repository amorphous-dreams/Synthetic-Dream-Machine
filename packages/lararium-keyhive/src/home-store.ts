/**
 * home-store — the store of a bag that rests as a private-synced home.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/home-store
 */
import type { LarTiddlerStore } from "@lararium/mesh/tiddler-store";

/** THE PERSONA PLANE'S ROAD: it rests as a private-synced home, which the catalog's store road passes by; its own readers and
 *  writers (the face-join grant and its operation record, the face seat's grants, the face-bag ledger) take the home road. */
export const homeStoreOf = (catalog: { storeOf(bag: string): Promise<LarTiddlerStore | null>; homeStoreOf?(bag: string): Promise<LarTiddlerStore | null> }, bag: string): Promise<LarTiddlerStore | null> =>
  catalog.homeStoreOf ? catalog.homeStoreOf(bag) : catalog.storeOf(bag);
