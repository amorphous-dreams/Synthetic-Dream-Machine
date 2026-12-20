/**
 * node-plugin-resolution — the ONE node resolver (R3, M1): resolves ONE wiki's final manifest
 * `pluginCids`, through the SAME selector + CAS path on BOTH node paths (the daemon VM and the
 * wiki island pool).
 *
 * `resolveNodeIslandPluginCids` folds the fixed boot-set floor (grammar + boot shadows, read off
 * the island/oracle doc's own blobs) UNION this wiki's own recipe's verified, byte-checked
 * offering selection. No vessel-WIDE list stands (every island handed the exact SAME list, with no
 * per-recipe distinction): `bootSetPluginCids`/`bootSetIds` name the floor computation under its
 * right, narrower scope — one fixed INGREDIENT of a per-island resolution, never the whole answer by itself.
 *
 * Fail-closed throughout, in order: an offering this lookup cannot find, a lying lookup, a
 * boot-set-collision or cross-offering duplicate claim, or any `verifyPluginOffering` code
 * (`selectPluginBlobs`) refuses first; only THEN does a selected CID's bytes get checked against
 * the local CAS (`verifyCasBytes`) — missing or corrupt bytes refuse by name, never silently as
 * an empty or trimmed set.
 *
 * `nodeOfferingLookup` builds the offering lookup over the node's publication board (`publicationDocUrl`): a verified selection
 * re-verifies every offering it resolves (`selectPluginBlobs` → `verifyPluginOffering`), so this
 * lookup stays a shape-only projection (`offeringAnnouncesFromDoc`) — never a second, redundant
 * certify pass.
 *
 * Lifted out of `open-node-vessel.ts` (M1): a single module BOTH node call sites import, instead
 * of each reproducing or re-deriving the combinator — so a mutation to one path's wiring cannot
 * silently diverge from the other's, and this module alone carries the node resolver's test.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/node-plugin-resolution
 */

import type { LarDoc } from "@lararium/mesh/base-doc";
import type { WikiRecipe } from "@lararium/mesh/wiki-recipe";
import type { OfferingLookup } from "@lararium/mesh/plugin-offering-selector";
import { offeringAnnouncesFromDoc } from "@lararium/mesh/offering-announce";
import { resolveRecipePluginCids } from "@lararium/mesh/surface-recipe-door";
import type { FloorMountReading } from "@lararium/mesh/surface-recipe-door";

export type NodePluginResolutionVerdict =
  | { readonly ok: true; readonly pluginCids: readonly string[]; readonly floor?: FloorMountReading }
  | { readonly ok: false; readonly error: string };

export interface ResolveNodeIslandPluginCidsOpts {
  readonly islandBlobs: Record<string, { readonly id?: string; readonly sha256?: string; readonly mimeType?: string }> | undefined;
  readonly recipe: WikiRecipe;
  readonly onPromotedVoided?: (wiki: string, digests: readonly string[]) => void;
  readonly promoted?: (wikiSlug: string) => Promise<readonly string[]>;
  readonly lookup: OfferingLookup;
  readonly readBytes: (cid: string) => Uint8Array | null;
  /** The floor this mount loads its set from (`vesselMountFloorCid`); absent or null, the founding record's boot set serves. */
  readonly floorCid?: string | null;
  readonly onFloorFallback?: (wiki: string, reading: FloorMountReading) => void;
  /** Hears where the mount's plugin set came from (the floor, or the founding record's set and why); the boot's par settle reads it. */
  readonly onFloorReading?: (reading: FloorMountReading | null) => void;
}

/**
 * The node vessel's plugin selection for one recipe. The selection itself stands in mesh
 * (`resolveRecipePluginCids`), the one function the surface mount's resolver and the browser read too; this
 * door hands it the node's own inputs: the island document's blobs, the publication board's lookup and the filesystem
 * content store.
 */
export function resolveNodeIslandPluginCids(
  opts: ResolveNodeIslandPluginCidsOpts,
): Promise<NodePluginResolutionVerdict> {
  return resolveRecipePluginCids(opts.recipe, { islandBlobs: opts.islandBlobs, lookup: opts.lookup, readBytes: opts.readBytes, ...(opts.promoted ? { promoted: opts.promoted } : {}), ...(opts.onPromotedVoided ? { onPromotedVoided: opts.onPromotedVoided } : {}), ...(opts.floorCid !== undefined ? { floorCid: opts.floorCid } : {}), ...(opts.onFloorFallback ? { onFloorFallback: opts.onFloorFallback } : {}) })
    .then((r) => {
      if (!r.ok) return r;
      opts.onFloorReading?.(r.floor ?? null);
      // A floor plugin the recipe names and no floor offers leaves whatever it runs silent, so the mount names it.
      if (r.missingFloorPlugins.length > 0) console.warn(`[plugins] ${opts.recipe.wikiSlug}: mounts without ${r.missingFloorPlugins.join(", ")}: the floor offers no such plugin`);
      return r;
    });
}

/** @see the module docblock. */
export function nodeOfferingLookup(publicationDoc: LarDoc | undefined | null): OfferingLookup {
  const byOfferingCid = new Map(offeringAnnouncesFromDoc(publicationDoc).map((a) => [a.offeringCid, a.offering]));
  return (cid) => byOfferingCid.get(cid);
}

/** A named floor that did not serve its plugin set: said once per floor and reason, never per mount. */
const floorFallbacksSaid = new Set<string>();
export function logFloorFallback(wiki: string, reading: FloorMountReading): void {
  if (reading.source !== "island") return;
  const key = `${reading.manifest}\n${reading.why}`;
  if (floorFallbacksSaid.has(key)) return;
  floorFallbacksSaid.add(key);
  console.warn(`[floor] ${wiki}: the floor ${reading.manifest?.slice(0, 12)}… did not serve its plugin set (${reading.why}); the founding record's boot set serves`);
}
