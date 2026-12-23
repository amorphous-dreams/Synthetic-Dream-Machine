/**
 * visited-wiki — THE WORKING LAYER A VISIT OPENS (lar:///ha.ka.ba/lares/api/pono/lar-uri, `lar://B@notes/x`).
 *
 * A visit to another lit face's named wiki lays the wiki's shared working layer, and only that layer, from the realm B's own hive
 * holds a seat in. The vessel's map decides before any find: a document the map leaves out would wait on a load the vessel cannot
 * answer (unknown means wait), so it refuses `cross-face-wiki-unreached` by name, naming the gap and nothing of any seat. No clock
 * decides the answer; the find waits only on the library's own events, once the map names the document.
 */
import { floorSlotTitle } from "@lararium/mesh/device-daemon-docs";
import type { FloorRegistry } from "@lararium/mesh/floor-registry";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { realmWorkingLayerDocUrl } from "@lararium/mesh/deterministic-doc";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { privateCabalRealmId } from "@lararium/mesh/working-layer";

export interface VisitedWorkingLayerPorts<S> {
  readonly handleIndex: number;
  readonly slug: string;
  /** The realm B's own hive holds a seat in for this wiki (`faceWorkingLayerRealm`); the caller has already refused a face that holds none. */
  readonly realmId: string;
  /** Name the document for its working bag, as any stand of the wiki does (`announceSlotDoc`). */
  readonly announce: (slug: string, url: string) => void;
  /** Does the vessel's own map hold this document (`vesselRestAsker`)? Absent: this island cannot ask, and a visit opens none. */
  readonly restsAtVessel: ((documentId: string) => Promise<boolean>) | undefined;
  /** The find (`findOrThrow` over the island's Repo): reached only for a document the map names. */
  readonly open: (url: string) => Promise<S>;
}

export const unreached = (handleIndex: number, slug: string, why: string): VerbRefusal =>
  new VerbRefusal("cross-face-wiki-unreached", `cross-face-wiki-unreached: a visit to face h${handleIndex} could not reach its wiki ${slug}: ${why}; the house's visit holds a gap here, saying nothing of what the face holds a seat in, and nothing ran.`);

/** Open the working layer of `slug` for a visit to `handleIndex`, the map asked first. */
export async function openVisitedWorkingLayer<S>(p: VisitedWorkingLayerPorts<S>): Promise<S> {
  const url = realmWorkingLayerDocUrl(p.realmId, p.slug);
  if (!p.restsAtVessel) throw unreached(p.handleIndex, p.slug, "this island cannot ask the vessel's map, so it opens no working layer for a visit");
  p.announce(p.slug, url);
  const id = documentIdOfUrl(url);
  let mapped = false;
  try { mapped = id !== null && (await p.restsAtVessel(id)); }
  catch (cause) { throw unreached(p.handleIndex, p.slug, `the vessel's map could not be read (${cause instanceof Error ? cause.message : String(cause)})`); }
  if (!mapped) throw unreached(p.handleIndex, p.slug, `the vessel's map names no document for h${p.handleIndex}'s working layer of ${p.slug} (stand the wiki once, and the map names it)`);
  return p.open(url);
}

/** The sibling's own derived cabal of one for `slug`, where the vessel's map names its working layer's document: the realm it founded, else null. */
export async function ownCabalMapped(restsAtVessel: VisitedWorkingLayerPorts<unknown>["restsAtVessel"], handleIndex: number, group: string, slug: string): Promise<string | null> {
  if (!restsAtVessel) return null;
  const realmId = privateCabalRealmId(group, slug);
  const id = documentIdOfUrl(realmWorkingLayerDocUrl(realmId, slug));
  try { return id !== null && (await restsAtVessel(id)) ? realmId : null; }
  catch (cause) { throw unreached(handleIndex, slug, `the vessel's map could not be read (${cause instanceof Error ? cause.message : String(cause)})`); }
}

/** The document of a working layer the PLACE holds (the herm's), as the floor's registry names it: one for every face that visits. */
export async function placeHeldWorkingUrl(floor: Pick<FloorRegistry, "get">, handleIndex: number, slug: string): Promise<string> {
  let url: string | null;
  try { url = await floor.get(floorSlotTitle(slug, "working")); }
  catch (cause) { throw unreached(handleIndex, slug, `the place's floor does not answer (${cause instanceof Error ? cause.message : String(cause)})`); }
  if (!url) throw unreached(handleIndex, slug, "the place's floor names no working layer for it yet");
  return url;
}
