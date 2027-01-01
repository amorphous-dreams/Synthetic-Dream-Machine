/**
 * address-in-vessel — which of this vessel's wikis an address names, read through the mesh's one fold by the face's own names book. A page
 * holds one wiki's labels and hands any other address here whole (lar:///ha.ka.ba/course/a-page-asks-the-house-where-a-link-leads).
 *
 * DAM: no clock, no state, no engine; the caller names the book and the wikis at each ask.
 */
import { foldAddressParams } from "@lararium/mesh/address-fold";
import { bookReader, type BookReader } from "@lararium/mesh/book-reader";
import type { HandedWiki } from "@lararium/mesh/handed-wiki";
import type { PlaceBook } from "@lararium/mesh/place-book";

/** The wiki and the title an address names, or why none answers. */
export type AddressRead = { readonly wiki: string; readonly title: string } | { readonly refused: string };

/**
 * What a page's face calls things: its own book, every wiki this vessel names, and those somebody handed over. `waits` says a face stands
 * here whose book has not come: a word then refuses, since it may yet name a wiki of theirs, and an id opens as ever.
 */
export interface NamesHere { readonly mine: PlaceBook | null; readonly waits?: boolean; readonly wikis: readonly string[]; readonly handed?: readonly HandedWiki[] }

const readerOf = ({ mine, wikis, handed = [] }: NamesHere): BookReader => bookReader({ mine, handed, house: wikis });

/** The word a person reads for each handed wiki, by its id: the same word an address here opens it by. */
export function wordsInVessel(here: NamesHere): Record<string, string> {
  const names = readerOf(here);
  return Object.fromEntries((here.handed ?? []).flatMap(({ slug }) => { const said = names.wordOf(slug); return said === null ? [] : [[slug, said.slug]]; }));
}

export function addressInVessel(address: string, here: NamesHere): AddressRead {
  const folded = foldAddressParams({ title: address }, readerOf(here), here.waits === true ? { visits: { self: null, lit: {}, dark: [], bookWaits: true } } : {});
  if (folded.refusal !== undefined) return { refused: `${folded.refusal.reason}: ${folded.refusal.detail}` };
  const wiki = folded.params["recipe"];
  if (typeof wiki !== "string" || wiki === "") return { refused: `address-names-no-wiki: ${address} names no wiki, so it opens where it was read` };
  return { wiki, title: String(folded.params["title"] ?? "") };
}
