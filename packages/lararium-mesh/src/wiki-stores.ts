/**
 * wiki-stores — a face's catalog names each store that makes up one of its wikis.
 *
 * A store's address comes with its key at random, so nobody computes it: the face writes it down. EACH STORE TAKES A TITLE OF ITS
 * OWN, so two devices that began one wiki apart merge into a catalog naming both, and neither name covers the other.
 *
 * THE ID THAT SORTS FIRST LIES ON TOP and takes new words, on every device alike. No clock and no order of arrival picks it, so a
 * name that comes late may change which store lies on top, and every word stays in the wiki.
 *
 * A STORE ANOTHER FACE SHARED carries that face's circle in `owner`. It never joins this face's own wiki of the same name.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/wiki-stores
 */
import type { DocHandle } from "@automerge/automerge-repo";
import { documentIdOfUrl } from "./document-id.js";
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { nameInCatalog } from "./catalog-entry.js";
import { plainField, storedDeleted } from "./stored-value.js";
import { wikiUri } from "./lar-uris.js";

/** One store of a wiki. `owner` names the circle that shared it; a store of this face's own carries none. */
export interface WikiStore { readonly documentId: string; readonly url: string; readonly owner: string | null }

const under = (slug: string): string => `${wikiUri(slug.normalize("NFC"))}/stores/`;

/** Write one store's name into the face's catalog. Answers whether the entry moved. */
export async function nameWikiStore(catalog: Pick<DocHandle<LarDoc>, "change" | "doc">, slug: string, url: string, authority: string, owner: string | null = null): Promise<boolean> {
  const id = documentIdOfUrl(url);
  if (!id) throw new Error(`wiki-store-malformed: "${url}" names no document`);
  return nameInCatalog(catalog, `${under(slug)}${id}`, url, { kind: "registry", owner }, authority);
}

/** Every store the catalog names for a wiki, the top one first. An entry whose title and address disagree counts for nothing. */
function namedStores(catalog: LarDoc | null | undefined, slug: string): WikiStore[] {
  const prefix = under(slug), out: WikiStore[] = [];
  for (const [title, entry] of Object.entries(catalog?.tiddlers ?? {})) {
    if (!title.startsWith(prefix) || storedDeleted(entry)) continue;
    const url = tiddlerText(entry), documentId = title.slice(prefix.length), owner = plainField(entry, "owner");
    if (typeof url === "string" && documentIdOfUrl(url) === documentId) out.push({ documentId, url, owner: typeof owner === "string" ? owner : null });
  }
  return out.sort((a, b) => a.documentId < b.documentId ? -1 : 1);
}

/** This face's own stores of a wiki, the one that takes new words first. */
export const ownWikiStores = (catalog: LarDoc | null | undefined, slug: string): WikiStore[] => namedStores(catalog, slug).filter((store) => store.owner === null);

/** The stores other faces shared under a wiki's name, by the circle that shared them. */
export function sharedWikiStores(catalog: LarDoc | null | undefined, slug: string): ReadonlyMap<string, readonly WikiStore[]> {
  const by = new Map<string, WikiStore[]>();
  for (const store of namedStores(catalog, slug)) if (store.owner !== null) by.set(store.owner, [...by.get(store.owner) ?? [], store]);
  return by;
}
