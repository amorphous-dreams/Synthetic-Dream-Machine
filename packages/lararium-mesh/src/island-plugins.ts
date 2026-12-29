/**
 * island-plugins: the one road a vessel picks an island's plugin set by.
 *
 * Every mount asks here: the daemon's open, each pooled island and the daemon island's own ask. The selection itself stands in
 * `surface-recipe` (boot-set floor plus the recipe's verified, byte-checked offerings, refusing by name). This module gathers what
 * that selection reads, fresh at each ask. A vessel hands in only where it differs: its content store, its publication board, its
 * founding record's blobs and the floor it follows.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-plugins
 */
import type { LarDoc } from "./base-doc.js";
import type { RecipePluginsVerdict } from "./capability-record.js";
import { offeringAnnouncesFromDoc } from "./offering-announce.js";
import type { OfferingLookup } from "./plugin-offering-selector.js";
import { resolveRecipePluginCids, type FloorMountReading } from "./surface-recipe-door.js";
import type { WikiRecipe } from "./wiki-recipe.js";

export interface IslandPluginPorts {
  /** The blobs of the founding record's island doc, as the engine the vessel serves lays over them. */
  readonly islandBlobs: () => Record<string, { readonly id?: string; readonly sha256?: string; readonly mimeType?: string }> | undefined;
  /** The publication board, read fresh so an offering announced later resolves without a restart. */
  readonly board: () => LarDoc | undefined | null;
  readonly readBytes: (cid: string) => Uint8Array | null | Promise<Uint8Array | null>;
  /** The floor this mount loads its set from; absent or null, the founding record's boot set serves. */
  readonly floorCid: (wikiSlug: string) => Promise<string | null | undefined>;
  /** The digests approved for an island, asked by its whole id (`<key-id>@<slug>` for one hat's own). */
  readonly promoted?: (island: string) => Promise<readonly string[]>;
  /** The digests set aside for an island, by the same id: its boot holds them back wherever they rest. */
  readonly aside?: (island: string) => Promise<readonly string[]>;
  /** Hears where a mount's set came from: the floor, or the founding record's set and why. */
  readonly onFloorReading?: (wikiSlug: string, reading: FloorMountReading | null) => void;
}

export type IslandPluginVerdict = RecipePluginsVerdict & { readonly floor?: FloorMountReading };

/** The offering lookup over a publication board: a shape-only projection, since the selection verifies every offering it resolves. */
export function offeringLookup(board: LarDoc | undefined | null): OfferingLookup {
  const byOfferingCid = new Map(offeringAnnouncesFromDoc(board).map((a) => [a.offeringCid, a.offering]));
  return (cid) => byOfferingCid.get(cid);
}

const floorFallbacksSaid = new Set<string>();
/** A named floor that did not serve its plugin set: said once per floor and reason, never per mount. */
export function logFloorFallback(wiki: string, reading: FloorMountReading): void {
  if (reading.source !== "island") return;
  const key = `${reading.manifest}\n${reading.why}`;
  if (floorFallbacksSaid.has(key)) return;
  floorFallbacksSaid.add(key);
  console.warn(`[floor] ${wiki}: the floor ${reading.manifest?.slice(0, 12)}… did not serve its plugin set (${reading.why}); the founding record's boot set serves`);
}

export function islandPluginReader(ports: IslandPluginPorts): (recipe: WikiRecipe, island?: string) => Promise<IslandPluginVerdict> {
  return async (recipe, island = recipe.wikiSlug) => {
    const floorCid = await ports.floorCid(recipe.wikiSlug);
    const verdict = await resolveRecipePluginCids(recipe, {
      islandBlobs: ports.islandBlobs(),
      lookup: offeringLookup(ports.board()),
      readBytes: ports.readBytes,
      ...(floorCid !== undefined ? { floorCid } : {}),
      onFloorFallback: logFloorFallback,
      ...(ports.promoted ? { promoted: () => ports.promoted!(island) } : {}),
      ...(ports.aside ? { aside: () => ports.aside!(island) } : {}),
      onPromotedVoided: (wiki, digests) => console.warn(`[promote] ${wiki}: promoted digest(s) ${digests.join(", ")} failed the local byte check and were dropped from the plugin union`),
    });
    if (verdict.ok) ports.onFloorReading?.(recipe.wikiSlug, verdict.floor ?? null);
    return verdict;
  };
}
