/**
 * island-protocol/cas-wire — the fetch door (cas want and block) and the receipt and rest asks.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-cas-wire
 */
import type { RecipePluginsVerdict } from "../capability-record.js";
import type { WikiRecipe } from "../wiki-recipe.js";

/**
 * Island → vessel: THE FETCH DOOR's ask. A worker's `resolveByCid` missed every local dir; it asks the vessel
 * (which alone holds a transport) for the bytes a cid names. The vessel answers `cas:block` on the same
 * `requestId` — verified bytes, or `null` when no fleet holder carried them (PENDING stays PENDING, no fault).
 */
export interface IslandMsg_CasWant {
  type: "cas:want";
  requestId: string;
  cid: string;
}

/** Vessel → island: the fetch door's answer — the bytes (already verified against the cid) or null. */
export interface IslandMsg_CasBlock {
  type: "cas:block";
  requestId: string;
  bytes: Uint8Array | null;
}

/** Vessel → island: the vessel's store took a body this island asked for and missed. It names none: the island asks again for what it lacks. */
export interface IslandMsg_CasArrived {
  type: "cas:arrived";
}

/** Island → vessel: which plugins does this wiki's recipe load? The daemon island asks before it composes a wiki's engine. */
export interface IslandMsg_PluginsAsk {
  type: "plugins:ask";
  requestId: string;
  recipe: WikiRecipe;
}

/** Vessel → island: the set its own mount of that recipe loads, or the resolver's refusal. */
export interface IslandMsg_PluginsRead {
  type: "plugins:read";
  requestId: string;
  verdict: RecipePluginsVerdict;
}

