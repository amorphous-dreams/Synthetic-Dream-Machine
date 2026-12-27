/** place-held-verifier — the gate over the layers the place holds for every face and for none. */
import type { CapabilityVerifier } from "@lararium/mesh/capability";
import { CROSSROADS_BAG, CROSSROADS_WIKI_SLUG, HERM_WIKI_SLUG, wikiSlotUri } from "@lararium/mesh/wiki-recipe";

/** The layers the PLACE holds: the herm's three, in the place's own documents, and the crossroads' working layer, in the Nexus's,
 *  which the catalog also names as a bag: an ingest or a promotion names it so, and lands in the same document. */
export const PLACE_HELD_BAGS: ReadonlySet<string> = new Set([
  ...(["working", "draft", "personal"] as const).map((kind) => wikiSlotUri(HERM_WIKI_SLUG, kind)),
  wikiSlotUri(CROSSROADS_WIKI_SLUG, "working"), CROSSROADS_BAG]);

/**
 * THE PLACE-HELD LAYERS' GATE. The vessel grants the herm's three layers and the crossroads' working layer under every face and
 * under none, so no face's hive holds a seat on it.
 * A face lit on this vessel clears it; every other presenter and every other bag reaches the inner verifier, and the
 * Kahu predicate rides through unchanged.
 */
export function placeHeldVerifier(inner: CapabilityVerifier, { lit }: { readonly lit: (presenter: string) => boolean }): CapabilityVerifier {
  return {
    ...inner,
    verify: async (args) => PLACE_HELD_BAGS.has(args.bagUrl) && lit(args.presenter) ? { ok: true, reason: "place-held" } : inner.verify(args),
  };
}
