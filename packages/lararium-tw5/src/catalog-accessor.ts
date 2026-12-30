/**
 * catalog-accessor — one catalog-driven reach to ANY bag (access ≠ load).
 *
 * The bag-stack ontology splits two concerns the
 * old per-verb handle-plumbing fused: LOAD (tiddlers layered into a render
 * composite) vs ACCESS (data-plane reach to a bag's doc). `catalog` IS the
 * registry — a bag-URI → AutomergeUrl map. Given the catalog doc URL and a Repo,
 * any holder can `repo.find()` any registered bag ON DEMAND without layering it
 * into a composite.
 *
 * This collapses the verb plumbing: reactors that took a bespoke `catalogHandle`
 * (and `islandHandle`, and any other specific handle) now take ONE accessor and
 * reach every bag through `find(bagUri)`. The catalog-writing verbs
 * (init-wiki / bag-compact / rotate-recipe) open the catalog registry via `handle()` — its
 * own registered URL — write, and sync; they never LOAD it as a render layer.
 *
 * Pairs with [[project_bag_stack_ontology]] (access≠load keystone) and
 * [[project_sovereign_worker_model]] (the worker reaches the catalog registry this way once
 * the verbs land worker-side — no catalog render-layer in the daemon recipe).
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/catalog-accessor
 */

import { CATALOG_DOC_URI } from "@lararium/mesh/lar-uris";
import { tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { findOrThrow } from "@lararium/mesh/find-or-throw";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { type Repo, type DocHandle } from "@lararium/mesh/automerge";
import { type LarTiddlerRecord, type LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { ownEntry, plainField } from "@lararium/mesh/stored-value";
import { catalogEntryHalf, litFaceCatalogOf, makeCatalogView } from "@lararium/mesh/catalog-view";
import { houseCanonUrl, resolveHouseCanon, wikiCanonAddress } from "@lararium/mesh/house-canon-doc";
import { plainRecordOrNull } from "@lararium/mesh/stored-value";
import { realmStandingDocUrl } from "@lararium/mesh/realm-bag";

export interface CatalogAccessor {
  /** The `catalog` registry doc itself, resolved + cached (the floor with the face's entries laid over it, U1). */
  handle(): Promise<DocHandle<LarDoc>>;
  /** The floor's catalog alone: its public entries, readable before the face's sealed catalog opens. */
  floor?(): Promise<DocHandle<LarDoc>>;
  /** The AutomergeUrl a registry entry points at, or null if unregistered. */
  urlOf(bagUri: string): Promise<string | null>;
  /** The full registry RECORD at a title (e.g. a user wiki recipe), or null.
   *  The catalog plane holds registry data — wiki recipes, bag oracles — NOT loaded as a
   *  composite layer (access≠load); reads come through here. */
  recordOf(title: string): Promise<LarTiddlerRecord | null>;
  /** `repo.find()` the bag the registry maps `bagUri` to (null if unregistered). */
  find(bagUri: string): Promise<DocHandle<LarDoc> | null>;
  /** A read+write store over the bag's own doc, resolved by access (null if
   *  unregistered). The access-WRITE surface (`wiki-layer-ontology#write-law`):
   *  a deep-bag residency write reaches the bag's doc directly and writes-then-
   *  syncs — it MOUNTS nothing into a composite (access≠load). Authority rides
   *  the cap-gate upstream, never a composite read-only flag. */
  storeOf(bagUri: string): Promise<LarTiddlerStore | null>;
  /**
   * THE DIRECT ROAD to a private-synced home (the face's persona plane): `find`/`storeOf` pass such an entry by, so no verb
   * lookup, library mount or membership scan reaches it, and the home's own readers and writers (the face-join grant, the
   * PersonaGroup ring) resolve it here by the url its entry names. Any other entry answers as `find`/`storeOf` would.
   */
  homeOf?(bagUri: string): Promise<DocHandle<LarDoc> | null>;
  homeStoreOf?(bagUri: string): Promise<LarTiddlerStore | null>;
}

/**
 * Build a catalog accessor over `repo`, anchored at the `catalog` doc URL.
 *
 * The catalog handle is resolved once and cached; `urlOf` reads the registry
 * entry's `text` field (the bag's AutomergeUrl); `find` resolves that bag's doc.
 * Asking for `CATALOG_DOC_URI` itself short-circuits to the catalog handle (the
 * registry need not register itself).
 */
// Partition-as-normal-state: a doc still syncing holds the wait open, and a doc the library answers unavailable
// draws a LOUD refusal by name (mesh's `findOrThrow`, the one resolve, decided by the library's events alone).
export { findOrThrow };

export function makeCatalogAccessor(repo: Repo, catalogUrl: string, faceCatalogUrl?: string | null): CatalogAccessor {
  let _catalog: Promise<DocHandle<LarDoc>> | null = null;
  let _floor: Promise<DocHandle<LarDoc>> | null = null;
  let _face: string | null = null;
  // The floor alone, cached apart: a floor tiddler never waits on the face's catalog, which rests sealed and hydrates only
  // once the island's holder stands (sealed-store#/owed, T2).
  const floorHandle = (): Promise<DocHandle<LarDoc>> => {
    if (!_floor) {
      const opened = findOrThrow(repo, catalogUrl, "catalog registry");
      _floor = opened;
      opened.catch(() => { if (_floor === opened) _floor = null; });
    }
    return _floor;
  };
  const handle = (): Promise<DocHandle<LarDoc>> => {
    // THE SPLIT CATALOG (sealed-store#/owed, U1): a lit face's own entries rest in its catalog, laid over the floor's; the
    // view routes each write by its entry's class. Unnamed, the face this process stands lit over the floor answers
    // (`litFaceCatalogOf`); with none, the floor answers alone.
    const face = faceCatalogUrl === undefined ? litFaceCatalogOf(catalogUrl) : faceCatalogUrl;
    if (!_catalog || _face !== face) {
      _face = face;
      const opened: Promise<DocHandle<LarDoc>> = face
        ? Promise.all([floorHandle(), findOrThrow(repo, face, "the face's catalog")]).then(([f, d]) => makeCatalogView(f, d))
        : floorHandle();
      _catalog = opened;
      // A failed resolve must not poison the cache — the next call retries.
      opened.catch(() => { if (_catalog === opened) _catalog = null; });
    }
    return _catalog;
  };
  return accessorOver(handle, catalogUrl, repo, floorHandle);
}

/** An accessor over a catalog handle this holder already stands (the vessel's own view), so its reads and writes route
 *  through the same split as every other reader of that handle. */
export function makeCatalogAccessorOver(repo: Repo, catalog: DocHandle<LarDoc>): CatalogAccessor {
  const ready = Promise.resolve(catalog);
  return accessorOver(() => ready, catalog.url, repo);
}

function accessorOver(handle: () => Promise<DocHandle<LarDoc>>, catalogUrl: string, repo: Repo, floorHandle?: () => Promise<DocHandle<LarDoc>>): CatalogAccessor {
  // An entry its class rests on the floor reads the floor alone (`catalogEntryHalf`).
  const halfFor = (title: string): Promise<DocHandle<LarDoc>> => (floorHandle && catalogEntryHalf(title) === "floor" ? floorHandle() : handle());
  const urlOf = async (bagUri: string): Promise<string | null> => {
    if (bagUri === CATALOG_DOC_URI) return catalogUrl;
    const cat = await halfFor(bagUri);
    return tiddlerText(ownEntry(cat.doc()?.tiddlers, bagUri)) ?? null;
  };

  const recordOf = async (title: string): Promise<LarTiddlerRecord | null> => {
    const cat = await halfFor(title);
    return plainRecordOrNull(ownEntry(cat.doc()?.tiddlers, title));
  };

  const find = async (bagUri: string): Promise<DocHandle<LarDoc> | null> => {
    if (bagUri === CATALOG_DOC_URI) return handle();
    const entry = await recordOf(bagUri);
    if (plainField(entry, "kind") === "private-synced") return null;
    const url = await urlOf(bagUri);
    if (!url) return null;
    return findOrThrow(repo, url, `bag ${bagUri}`);
  };

  const storeOf = async (bagUri: string): Promise<LarTiddlerStore | null> => {
    const h = await find(bagUri);
    return h ? new AutomergeDocStore(h, bagUri) : null;
  };

  const homeOf = async (bagUri: string): Promise<DocHandle<LarDoc> | null> => {
    if (bagUri === CATALOG_DOC_URI) return handle();
    const url = await urlOf(bagUri);
    return url ? findOrThrow(repo, url, `home ${bagUri}`) : null;
  };
  const homeStoreOf = async (bagUri: string): Promise<LarTiddlerStore | null> => {
    const h = await homeOf(bagUri);
    return h ? new AutomergeDocStore(h, bagUri) : null;
  };

  return { handle, floor: floorHandle ?? handle, urlOf, recordOf, find, storeOf, homeOf, homeStoreOf };
}

/** The door `resolveHouseCanon` reads a bag through over this catalog: the Kahu realm's standing registration (read off the
 *  catalog's floor half, where the realm's entries rest), then the bag's own registry entry. */
function catalogCanonDoor(catalog: CatalogAccessor, bagUri: string): { realm: (bag: string) => Promise<string | null>; entry: () => Promise<string | null> } {
  return {
    realm: async (bag) => realmStandingDocUrl((await (catalog.floor ?? catalog.handle)()).doc(), bag),
    entry: () => catalog.urlOf(bagUri),
  };
}

/**
 * The document a recipe's LIBRARY bag mounts from, by the one order (`resolveHouseCanon`): for a house canon bag, the Kahu
 * realm's standing registration read off this catalog, ahead of any registry entry; a registry entry only where the realm names
 * none, and for every other bag. A bag this person's own books name nowhere answers from the realm that shares a book by that
 * word, so a wiki stacks another person's book by its name. It names a url and grants no reach: every write into the document clears the Kahu predicate
 * at its own door.
 */
export async function libraryDocUrl(catalog: CatalogAccessor, bagUri: string): Promise<string | null> {
  if (plainField(await catalog.recordOf(bagUri), "kind") === "private-synced") return null;
  const door = catalogCanonDoor(catalog, bagUri);
  return houseCanonUrl(await resolveHouseCanon<string>(bagUri, door)) ?? await door.realm(bagUri);
}

/**
 * The address a wiki's canon keys on, read off this catalog for a wiki the session has not mounted (`wikiCanonAddress`): the
 * document `resolveHouseCanon` names; for a house canon bag no document answers, its floor address; else null.
 */
export async function catalogCanonAddress(catalog: CatalogAccessor, bagUri: string): Promise<string | null> {
  return wikiCanonAddress(bagUri, catalogCanonDoor(catalog, bagUri));
}
