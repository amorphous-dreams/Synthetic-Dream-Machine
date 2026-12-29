/**
 * wiki-island-reach — A WIKI ISLAND RECEIVES THE DOCUMENTS ITS OWN MOUNT NAMES.
 *
 * The vessel serves each island's port over its one backend, and asks here ahead of every act. A wiki island
 * renders one wiki: its slots, its canon, the libraries its recipe names and the floor beneath. So the vessel withholds from
 * it every document it files under a bag that mount does not name and that belongs to someone else's reach: another wiki's
 * slot layers (its personal or working layer), the daemon document (its binding tiddlers name every face's personal layers), and a
 * face's planes (its registrations, circles, sessions, intents, selves). A document the vessel files under no bag (the
 * engine, the catalog, the oracle, what a recipe resolves by address) reaches it as before.
 *
 * The daemon island holds the house's books, so its port reaches every document of its vessel.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/owed
 */
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { DAEMON_BAG_ID, isBagId, wikiUri } from "./lar-uris.js";
import { isFaceScopedBag } from "./persona-scope.js";
import { WIKI_SLOT_KINDS, wikiSlotUri, type WikiSlotKind } from "./wiki-recipe.js";
import { documentIdOfUrl } from "./document-id.js";
import type { PortAct } from "./backend-port.js";

/** What a vessel answers about one document, from memory. */
export interface VesselDocBooks {
  /** The bag it files the document under, or null (`vesselDocBags`). */
  readonly bagOf: (documentId: string) => string | null;
  /** Whether the document never leaves the vessel's own hands. */
  readonly vesselOnly: (documentId: string) => boolean;
}

/** The mount one wiki island serves: its slug and every bag its recipe lays (`expandRecipe`). */
export interface WikiIslandMount {
  readonly slug: string;
  readonly bags: readonly string[];
  /** A HAT'S ISLAND names the documents that hat owns: every hat holds a wiki of this name, so a layer's name alone tells no two apart. */
  readonly own?: ReadonlySet<string>;
  /** Every document this mount's grants name. A wiki shared between two faces rests as ONE document under each face's own word for it, so
   *  the bag the vessel files it under may name the other face's; the grant decides. */
  readonly granted?: ReadonlySet<string>;
}

/** The wiki and slot kind a bag id names (`wikis/<slug>/<kind>`), or null for any other bag. */
export function wikiSlotOf(bagId: string): { readonly slug: string; readonly kind: WikiSlotKind } | null {
  const prefix = wikiUri("");
  if (!bagId.startsWith(prefix)) return null;
  const rest = bagId.slice(prefix.length);
  const at = rest.lastIndexOf("/");
  if (at <= 0) return null;
  const slug = rest.slice(0, at), kind = rest.slice(at + 1) as WikiSlotKind;
  return (WIKI_SLOT_KINDS as readonly string[]).includes(kind) && wikiSlotUri(slug, kind) === bagId ? { slug, kind } : null;
}

/** Does the vessel withhold a document it files under `bagId` (null: under no bag) from the wiki island serving `mount`? */
export function wikiIslandWithholds(mount: WikiIslandMount, bagId: string | null, documentId: string): boolean {
  if (bagId === null) return false;
  const slot = wikiSlotOf(bagId);
  if (slot !== null && slot.slug === mount.slug && mount.own !== undefined) return !mount.own.has(documentId);
  if (mount.bags.includes(bagId)) return false;
  if (slot !== null) return slot.slug !== mount.slug;
  return bagId === DAEMON_BAG_ID || isFaceScopedBag(bagId);
}

/**
 * ONE REACH FOR EVERY VESSEL: what the port of the wiki island serving `mount` may do, read from memory ahead of each act.
 * A document the island's own hat owns reaches it by that name alone, since every hat holds layers under the same bag names.
 * A document the vessel keeps for itself (its key homes, a device's own layers) reaches no other wiki island, filed or not.
 * The island makes documents under fresh addresses and removes none.
 */
export function wikiIslandReach(mount: WikiIslandMount, books: VesselDocBooks): (act: PortAct, documentId: string | null) => boolean {
  return (act, documentId) => {
    if (documentId === null) return act === "create";
    if (act === "delete") return false;
    if (mount.own?.has(documentId) || mount.granted?.has(documentId)) return true;
    return !books.vesselOnly(documentId) && !wikiIslandWithholds(mount, books.bagOf(documentId), documentId);
  };
}

/**
 * The bag the vessel files a document under, by every name it holds: the slot documents its resolvers named, each further
 * pair the vessel names (`named`: its mounted layers), and the catalog's tiddlers. Null: the vessel files it under no bag.
 */
export function vesselDocBags(input: {
  readonly slotDocs: ReadonlyMap<string, ReadonlySet<string>>;
  readonly catalog?: () => LarDoc | undefined;
  readonly named?: () => Iterable<readonly [string, string | null]>;
}): (documentId: string) => string | null {
  return (documentId) => {
    for (const [bagId, docs] of input.slotDocs) if (docs.has(documentId)) return bagId;
    for (const [bagId, id] of input.named?.() ?? []) if (id === documentId) return bagId;
    for (const [title, tiddler] of Object.entries(input.catalog?.()?.tiddlers ?? {})) {
      if (isBagId(title) && documentIdOfUrl(tiddlerText(tiddler)) === documentId) return title;
    }
    return null;
  };
}
