/**
 * visited-wiki — THE WORKING LAYER A VISIT OPENS (lar:///ha.ka.ba/lares/api/pono/lar-uri, `lar://B@notes/x`).
 *
 * A visit to another lit face's named wiki lays the wiki's shared working layer, and only that layer, the one B
 * stands in. B's own home answers before any find: a document it does not keep would wait on a load nobody here can
 * answer, so the visit refuses `cross-face-wiki-unreached` by name, naming the gap and nothing of any seat. No clock decides.
 */
import { VerbRefusal } from "@lararium/mesh/verb-refusal";

export interface VisitedWorkingLayerPorts<S> {
  readonly handleIndex: number;
  readonly slug: string;
  /** The layer B stands in for this wiki (`layerStanding`). */
  readonly url: string;
  /** Name the document for its working bag, as any stand of the wiki does (`slot-notice`). */
  readonly announce: (slug: string, url: string) => void;
  /** Does B's own home on this device keep the layer (`HiveDoor.holds`)? */
  readonly rests: (url: string) => Promise<boolean>;
  /** The find (`findOrThrow` over the island's Repo): reached only for a layer that rests here. */
  readonly open: (url: string) => Promise<S>;
}

export const unreached = (handleIndex: number, slug: string, why: string): VerbRefusal =>
  new VerbRefusal("cross-face-wiki-unreached", `cross-face-wiki-unreached: a visit to face h${handleIndex} could not reach its wiki ${slug}: ${why}; the house's visit holds a gap here, saying nothing of what the face holds a seat in, and nothing ran.`);

/** Open the working layer of `slug` for a visit to `handleIndex`, its home asked first. */
export async function openVisitedWorkingLayer<S>(p: VisitedWorkingLayerPorts<S>): Promise<S> {
  let rests = false;
  try { rests = await p.rests(p.url); }
  catch (cause) { throw unreached(p.handleIndex, p.slug, `that face's home could not be asked (${cause instanceof Error ? cause.message : String(cause)})`); }
  if (!rests) throw unreached(p.handleIndex, p.slug, `h${p.handleIndex}'s home on this device keeps no working layer of ${p.slug} (stand the wiki once under that face)`);
  p.announce(p.slug, p.url);
  return p.open(p.url);
}
