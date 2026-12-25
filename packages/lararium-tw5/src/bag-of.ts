/**
 * THE QUESTION A WIKI ASKS ITS LAYERS: which bag holds the copy that shows (lar:///ha.ka.ba/course/a-page-carries-no-place). A connector seats
 * the answer on its wiki as `bagOf`, as TiddlyWiki's own store answers `getShadowSource`; `lar.bag[]` (filters/lar-beside) carries it to
 * wikitext. A vessel asks the composition here; a page answers from the table its port keeps.
 */
import type { CompositeStore } from "@lararium/mesh/composite-store";

/** The bag's `lar:` address; null where no layer holds the title; undefined where a layer cannot answer in this breath. */
export type BagOf = (title: string) => string | null | undefined;

export function bagOfLayers(layers: Pick<CompositeStore, "standsNow">): BagOf {
  return (title) => {
    const stands = layers.standsNow(title);
    return stands === undefined ? undefined : stands === null || stands.record.meta?.deleted ? null : stands.bagId;
  };
}
