/**
 * canon-home: where the canon of a wiki a face makes stands, and the act that opens or begins it in that face's own home.
 *
 * The address computes from the face's private name and the bag's own title (`canonDocUrl`), so two devices of one face that make
 * the same wiki or bag apart open one document. A bag titled `bags/<slug>` keys on the slug alone, so `wiki init garden` on one
 * device and a bag made as `bags/garden` on the other meet too.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/cabal-realm#/the-working-layer
 */
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { canonDocUrl, wikiAddressKey } from "@lararium/mesh/layer-address";
import { wikiBagUri } from "@lararium/mesh/wiki-recipe";
import type { CanonHome } from "@lararium/tw5";
import type { FaceHome } from "./face-home.js";

/** `privateName` hands over a fresh copy of the face's private name; each call wipes its own. */
export function canonHomeOver(home: Pick<FaceHome, "stand">, privateName: () => Uint8Array): CanonHome {
  const root = wikiBagUri("");
  return {
    addressOf: (bag, followed) => {
      const name = privateName();
      try { return canonDocUrl(wikiAddressKey(name, bag.startsWith(root) ? bag.slice(root.length) : bag), followed); } finally { name.fill(0); }
    },
    stand: (url, initial) => home.stand(documentIdOfUrl(url)!, initial),
  };
}
