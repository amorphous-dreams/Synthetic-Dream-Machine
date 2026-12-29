/**
 * address-in-vessel — which of this vessel's wikis an address names, read through the mesh's one fold over the wikis the vessel can
 * open (its catalog's and its floor's). A page holds one wiki's labels and hands any other address here whole
 * (lar:///ha.ka.ba/course/a-page-asks-the-house-where-a-link-leads).
 *
 * DAM: no clock, no state, no engine; the caller names the wikis at each ask.
 */
import { foldAddressParams } from "@lararium/mesh/address-fold";
import type { HandedWiki } from "@lararium/mesh/handed-wiki";
import { derivedIslandLabels, islandBookOfRecords } from "@lararium/mesh/island";

/** The wiki and the title an address names, or why none answers. */
export type AddressRead = { readonly wiki: string; readonly title: string } | { readonly refused: string };

export function addressInVessel(address: string, wikis: readonly string[], handed: readonly HandedWiki[] = []): AddressRead {
  // A realm's own wiki bears the realm's name, so each wiki this vessel names also answers as the realm of that name.
  const book = islandBookOfRecords(derivedIslandLabels(wikis, [], handed), { realms: wikis.map((slug) => ({ owner: slug, slug })) });
  const folded = foldAddressParams({ title: address }, book);
  if (folded.refusal !== undefined) return { refused: `${folded.refusal.reason}: ${folded.refusal.detail}` };
  const wiki = folded.params["recipe"];
  if (typeof wiki !== "string" || wiki === "") return { refused: `address-names-no-wiki: ${address} names no wiki, so it opens where it was read` };
  return { wiki, title: String(folded.params["title"] ?? "") };
}
