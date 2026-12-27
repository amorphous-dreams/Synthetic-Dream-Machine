/**
 * wiki-stores — a face's catalog names each store that makes up one of its wikis.
 *
 * A store's address comes with its key at random, so nobody computes it: the face writes it down. EACH STORE TAKES A TITLE OF ITS
 * OWN, so two devices that began one wiki apart merge into a catalog naming both, and neither name covers the other.
 *
 * THE ID THAT SORTS FIRST LIES ON TOP and takes new words, on every device alike. No clock and no order of arrival picks it, so a
 * name that comes late may change which store lies on top, and every word stays in the wiki.
 *
 * A STORE ANOTHER FACE SHARED carries that face's circle in `owner`, and the locks the share handed over in `locks`, the one new
 * words seal under first. It never joins this face's own wiki of the same name, and the hive alone says whether a lock opens.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/wiki-stores
 */
import type { DocHandle } from "@automerge/automerge-repo";
import { documentIdOfUrl } from "./document-id.js";
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { nameInCatalog } from "./catalog-entry.js";
import { landRecords } from "./stored-record.js";
import { ownEntry, plainField, storedDeleted } from "./stored-value.js";
import { wikiUri } from "./lar-uris.js";

/** One store of a wiki. `owner` names the circle that shared it; a store of this face's own carries none. */
export interface WikiStore { readonly documentId: string; readonly url: string; readonly owner: string | null; readonly locks: readonly string[] }

const under = (slug: string): string => `${wikiUri(slug.normalize("NFC"))}/stores/`;

/** Write one store's name into the face's catalog. Answers whether the entry moved. */
export async function nameWikiStore(catalog: Pick<DocHandle<LarDoc>, "change" | "doc">, slug: string, url: string, authority: string, share: { readonly owner: string; readonly locks: readonly string[] } | null = null): Promise<boolean> {
  const id = documentIdOfUrl(url);
  if (!id) throw new Error(`wiki-store-malformed: "${url}" names no document`);
  return nameInCatalog(catalog, `${under(slug)}${id}`, url, { kind: "registry", owner: share?.owner ?? null, ...(share ? { locks: share.locks.join(" ") } : {}) }, authority);
}

/** Take one store's name out of a catalog: a share that ended. Answers whether an entry left. */
export async function unnameWikiStore(catalog: Pick<DocHandle<LarDoc>, "change" | "doc">, slug: string, url: string): Promise<boolean> {
  const id = documentIdOfUrl(url), title = `${under(slug)}${id}`, held = ownEntry(catalog.doc()?.tiddlers, title);
  if (!id || held === undefined || storedDeleted(held as never)) return false;
  await landRecords(catalog, {}, [title]);
  return true;
}

/** Every wiki a catalog names a shared store for. */
export function sharedWikiSlugs(catalog: LarDoc | null | undefined): string[] {
  const head = wikiUri("x").slice(0, -1), slugs = new Set<string>();
  for (const [title, entry] of Object.entries(catalog?.tiddlers ?? {})) {
    const at = title.indexOf("/stores/");
    if (!title.startsWith(head) || at < 0 || storedDeleted(entry) || typeof plainField(entry, "owner") !== "string") continue;
    slugs.add(title.slice(head.length, at));
  }
  return [...slugs].sort();
}

/** Every store the catalog names for a wiki, the top one first. An entry whose title and address disagree counts for nothing. */
function namedStores(catalog: LarDoc | null | undefined, slug: string): WikiStore[] {
  const prefix = under(slug), out: WikiStore[] = [];
  for (const [title, entry] of Object.entries(catalog?.tiddlers ?? {})) {
    if (!title.startsWith(prefix) || storedDeleted(entry)) continue;
    const url = tiddlerText(entry), documentId = title.slice(prefix.length), owner = plainField(entry, "owner"), locks = plainField(entry, "locks");
    if (typeof url === "string" && documentIdOfUrl(url) === documentId) out.push({ documentId, url, owner: typeof owner === "string" ? owner : null, locks: typeof locks === "string" ? locks.split(" ").filter(Boolean) : [] });
  }
  return out.sort((a, b) => a.documentId < b.documentId ? -1 : 1);
}

/** Hear a catalog's store names move: a share that lands, moves or leaves. Any other change to the catalog stays quiet. */
export function onStoresNamed(catalog: Pick<DocHandle<LarDoc>, "doc" | "on">, hear: () => void): void {
  const named = (): string => JSON.stringify(Object.entries(catalog.doc()?.tiddlers ?? {}).filter(([title]) => title.includes("/stores/")).sort(([a], [b]) => a < b ? -1 : 1));
  let last = named();
  catalog.on("change", () => { const now = named(); if (now !== last) { last = now; hear(); } });
}

/** This face's own stores of a wiki, the one that takes new words first. */
export const ownWikiStores = (catalog: LarDoc | null | undefined, slug: string): WikiStore[] => namedStores(catalog, slug).filter((store) => store.owner === null);

/** The stores other faces shared under a wiki's name, by the circle that shared them. */
export function sharedWikiStores(catalog: LarDoc | null | undefined, slug: string): ReadonlyMap<string, readonly WikiStore[]> {
  const by = new Map<string, WikiStore[]>();
  for (const store of namedStores(catalog, slug)) if (store.owner !== null) by.set(store.owner, [...by.get(store.owner) ?? [], store]);
  return by;
}
