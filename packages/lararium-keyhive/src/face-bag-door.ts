import type { CapabilityVerifier } from "@lararium/mesh/capability";
import { CROSSROADS_BAG, CROSSROADS_WIKI_SLUG, HERM_WIKI_SLUG, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import type { CapabilityProvider, KeyhiveAccess } from "./capability-provider.js";
import { registerBagsDurably, type BagDocLedger } from "./bag-doc-ledger.js";

export interface FaceBagDoor {
  mint(bagUrl: string, access: KeyhiveAccess): Promise<{ docId: string }>;
  adopt(bagUrl: string, docId: string): void;
  remint(bagUrl: string): Promise<{ docId: string }>;
}

export function makeFaceBagDoor({ face, groupId, ledger }: { face: CapabilityProvider; groupId: string; ledger?: BagDocLedger }): FaceBagDoor {
  return {
    async mint(bagUrl, access) {
      // THE ONE ROAD A FACE'S BAG TAKES (registerBagsDurably): the ledger's Document adopts, the group holds it, and a vessel its
      // fleet has yet to seat waits rather than taking the bag from the others.
      if (ledger) {
        await registerBagsDurably({ provider: face, bags: [bagUrl], ledger, group: groupId });
        return { docId: (await ledger.get(bagUrl))! };
      }
      const { docId } = await face.registerBag(bagUrl);
      await face.delegate({ bagUrl, audience: groupId, access });
      return { docId };
    },
    adopt: (bagUrl, docId) => face.adoptBag(bagUrl, docId),
    async remint(bagUrl) {
      const { docId } = await face.remintBag(bagUrl);
      await face.delegate({ bagUrl, audience: groupId, access: "admin" });
      if (ledger) await ledger.put(bagUrl, docId);
      return { docId };
    },
  };
}

/** The layers the PLACE holds: the herm's three, in the place's own documents, and the crossroads' working layer, in the Nexus's,
 *  which the catalog also names as a bag: an ingest or a promotion names it so, and lands in the same document. */
export const PLACE_HELD_BAGS: ReadonlySet<string> = new Set([
  ...(["working", "draft", "personal"] as const).map((kind) => wikiSlotUri(HERM_WIKI_SLUG, kind)),
  wikiSlotUri(CROSSROADS_WIKI_SLUG, "working"), CROSSROADS_BAG]);

/**
 * THE PLACE-HELD LAYERS' GATE. The vessel grants the herm's three layers and the crossroads' working layer under every face and
 * under none, so no Keyhive registers it and a face's provider answers `bag not registered`.
 * A face lit on this vessel clears it; every other presenter and every other bag reaches the inner verifier, and the
 * Kahu predicate rides through unchanged.
 */
export function placeHeldVerifier(inner: CapabilityVerifier, { lit }: { readonly lit: (presenter: string) => boolean }): CapabilityVerifier {
  return {
    ...inner,
    verify: async (args) => PLACE_HELD_BAGS.has(args.bagUrl) && lit(args.presenter) ? { ok: true, reason: "place-held" } : inner.verify(args),
  };
}
