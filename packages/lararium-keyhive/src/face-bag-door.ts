import type { CapabilityVerifier } from "@lararium/mesh/capability";
import { CROSSROADS_WIKI_SLUG, HERM_WIKI_SLUG, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import type { CapabilityProvider, KeyhiveAccess } from "./capability-provider.js";
import type { KeyhiveProvider } from "./keyhive-provider.js";
import type { BagDocLedger } from "./bag-doc-ledger.js";

export interface FaceBagDoor {
  mint(bagUrl: string, access: KeyhiveAccess): Promise<{ docId: string }>;
  adopt(bagUrl: string, docId: string): void;
  remint(bagUrl: string): Promise<{ docId: string }>;
}

export function makeFaceBagDoor({ face, groupId, ledger }: { face: CapabilityProvider; groupId: string; ledger?: BagDocLedger }): FaceBagDoor {
  return {
    async mint(bagUrl, access) {
      // A face that stands again finds the Document it minted: the ledger's record adopts while the face still holds its
      // hand in it, and the grant it made then stands in the replayed events, so a second boot grants and writes nothing.
      const recorded = ledger ? await ledger.get(bagUrl) : null;
      if (recorded) {
        face.adoptBag(bagUrl, recorded);
        if (await face.holdsHand(bagUrl)) {
          // The grant stands in the replayed events, or it is made now: a record that a registration wrote alone never
          // names a Document the group was never granted.
          if (!(await face.verify({ bagUrl, presenter: groupId, access })).ok) await face.delegate({ bagUrl, audience: groupId, access });
          return { docId: recorded };
        }
      }
      const { docId } = recorded ? await face.remintBag(bagUrl) : await face.registerBag(bagUrl);
      await face.delegate({ bagUrl, audience: groupId, access });
      if (ledger) await ledger.put(bagUrl, docId);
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

/**
 * A face bag answers through the selected atom provider. The public place key grants no
 * Keyhive hand; an equal atom and place key marks a torn mount and refuses.
 */
export function faceOwnerVerifier({ face, mount }: {
  face: KeyhiveProvider;
  mount: { readonly atomKey: string; readonly placeKey: string };
}): CapabilityVerifier {
  const bare = (did: string): string => did.trim().toLowerCase().replace(/^0x/, "");
  return {
    async verify(args) {
      if (bare(mount.atomKey) === bare(mount.placeKey)) throw new Error("[face-owner] face atom equals the public place key");
      return face.verify(args);
    },
  };
}

/** The working layers the PLACE holds (`isPlaceWiki`): the herm's, in the place's own floor document, and the crossroads', in the Nexus's. */
export const PLACE_HELD_WORKING: ReadonlySet<string> = new Set([HERM_WIKI_SLUG, CROSSROADS_WIKI_SLUG].map((slug) => wikiSlotUri(slug, "working")));

/**
 * THE PLACE-HELD WORKING LAYER'S GATE. The vessel grants the herm's and the crossroads' working layers under every face and
 * under none, so no Keyhive registers it and a face's provider answers `bag not registered`.
 * A face lit on this vessel clears it; every other presenter and every other bag reaches the inner verifier, and the
 * Kahu predicate rides through unchanged.
 */
export function placeHeldVerifier(inner: CapabilityVerifier, { lit }: { readonly lit: (presenter: string) => boolean }): CapabilityVerifier {
  return {
    ...inner,
    verify: async (args) => PLACE_HELD_WORKING.has(args.bagUrl) && lit(args.presenter) ? { ok: true, reason: "place-held" } : inner.verify(args),
  };
}
