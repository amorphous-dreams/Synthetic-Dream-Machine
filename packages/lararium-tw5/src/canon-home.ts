/**
 * canon-home: the road a face's canon documents begin by, as the acts that make one walk it (`wiki init`, `wiki rotate-recipe`,
 * a bag's CREATE).
 *
 * A FACE'S CANON STANDS AT A COMPUTED ADDRESS, so two devices of that face that make one wiki apart open one document. The catalog
 * entry of a bag that stands always wins; only a bag with no standing document asks here.
 *
 * A LATER CANON NEVER FALLS BACK ONTO AN EARLIER ONE. Its address grows from the document it follows, and each act that leaves a
 * canon behind records it in the catalog as `<bag>/canon/<document id>` (`earlierCanonUri`), in the change that turns or drops the
 * bag's entry. The walk steps past every canon recorded so.
 */
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import type { DocHandle } from "@lararium/mesh/automerge";
import { ownEntry } from "@lararium/mesh/stored-value";

/** One face's road to its canon documents. */
export interface CanonHome {
  /** Where the bag's first canon stands, or the one that follows the document at `followed`. */
  addressOf(bag: string, followed?: string): string;
  /** The document at that address: opened where the face's home holds it, begun there where it does not. */
  stand(url: string, initial: LarDoc): Promise<DocHandle<LarDoc>>;
}

/** The catalog title an earlier canon of `bag` rests under, by its own document's id. */
export const earlierCanonUri = (bag: string, url: string): string => `${bag}/canon/${url.replace(/^automerge:/, "")}`;

/** Stand the canon that follows `followed` (none: the bag's first), past every canon the catalog records as left behind. */
export async function standNextCanon(home: CanonHome, catalog: LarDoc | undefined, bag: string, followed?: string): Promise<DocHandle<LarDoc>> {
  let url = home.addressOf(bag, followed);
  while (ownEntry(catalog?.tiddlers, earlierCanonUri(bag, url)) !== undefined) url = home.addressOf(bag, url);
  return home.stand(url, emptyLarDoc());
}
