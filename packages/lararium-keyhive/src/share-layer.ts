/**
 * share-layer — one wiki's share lands: the owner's own layer takes its guests, and each guest's catalog learns its name.
 *
 * THE OWNER'S HIVE SEATS, AND NOBODY ELSE'S. The owner's own layer of the wiki has one address; every lock that guards it takes
 * each guest's circle (`layer-seats`). A layer nobody wrote yet takes its first lock now, in the owner's home, so a share may
 * come before the first word, and such a lock holds no past to give.
 *
 * EACH GUEST'S HIVE HEARS WHAT THE LANDING DID, a landing that refuses part way included, so no face writes on a stale reading.
 *
 * A GUEST CANNOT READ THE OWNER'S CATALOG, so the share writes the layer's name into the guest's own, under the owner's circle,
 * with the locks it handed over (`wiki-stores`). A face whose seat ended loses that name where its catalog opens here; where it
 * does not, the name stays and opens nothing, since the hive alone says whether a lock opens.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/layer-seats
 */
import type { DocHandle } from "@lararium/mesh/automerge";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { hasLeftWiki } from "@lararium/mesh/left-wiki";
import { nameWikiStore, unnameWikiStore } from "@lararium/mesh/wiki-stores";
import { bareId } from "./bare-id.js";
import type { HiveDoor } from "./hive-port.js";
import { landLayerSeats, type LayerLanded, type LayerMember } from "./layer-seats.js";

type Catalog = Pick<DocHandle<LarDoc>, "change" | "doc">;
type GuestDoor = Pick<HiveDoor, "id" | "card" | "meet" | "eventsFor" | "hear">;

export interface SharedLayerGuest { readonly circle: string; readonly access: "read" | "write"; readonly landed?: LayerMember["landed"]; readonly door: GuestDoor; readonly catalog: Catalog }

export interface SharedLayerLanding {
  readonly slug: string;
  /** The slug each guest's catalog names the wiki under (`handed-wiki`). */
  readonly handedAs: string;
  /** The address of the owner's own layer of the wiki. */
  readonly url: string;
  readonly owner: { readonly circle: string; readonly door: Pick<HiveDoor, "id" | "card" | "meet" | "eventsFor" | "hear" | "seat" | "unseat" | "seats" | "locks" | "holds" | "begins"> };
  /** Every face the share names that stands lit here. */
  readonly guests: readonly SharedLayerGuest[];
  /** `LayerLanding.vouch`. */
  readonly vouch?: boolean;
  /** Whose seat a person ended (`LayerLanding.ends`). */
  readonly ends?: "all" | readonly string[];
  /** The catalog of a face whose seat ended, by its circle, where it opens here. */
  readonly catalogOf?: (circle: string) => Promise<Catalog | null>;
  /** The line a person runs, given where no person's hand placed this landing (`seat-needs-a-hand`). */
  readonly handless?: string;
}

export interface SharedLayerLanded extends LayerLanded { readonly locks: readonly string[] }

export async function landSharedLayer({ slug, handedAs, url, owner, guests, ends, vouch, catalogOf, handless }: SharedLayerLanding): Promise<SharedLayerLanded> {
  const documentId = documentIdOfUrl(url);
  if (!documentId) throw new Error(`wiki-store-malformed: "${url}" names no document`);
  const fresh = !(await owner.door.holds(documentId));
  if (fresh) await owner.door.begins(documentId);
  const locks = await owner.door.locks(documentId);
  for (const guest of guests) {
    await guest.door.meet(await owner.door.card()); await owner.door.meet(await guest.door.card());
    await owner.door.hear(await guest.door.eventsFor(guest.door.id));
  }
  const tell = async (): Promise<void> => { for (const guest of guests) await guest.door.hear(await owner.door.eventsFor(guest.door.id)); };
  let landed: LayerLanded;
  try {
    landed = await landLayerSeats(owner.door, {
      slug, stores: locks, keeps: [owner.circle], members: guests.map(({ circle, access, landed }) => ({ circle, access, ...(landed ? { landed } : {}) })), ...(ends === undefined ? {} : { ends }), ...(vouch ? { vouch } : {}),
      ...(handless === undefined ? {} : { handless, fresh: new Set(fresh ? locks : []) }),
    });
  } catch (error) { await tell().catch(() => {}); throw error; }
  await tell();
  // A guest that left the wiki takes no name of it; its seat stands as the share gave it.
  // One another device ended takes none either.
  for (const guest of guests) if (!landed.gone.includes(bareId(guest.circle)) && !hasLeftWiki(guest.catalog.doc(), handedAs)) await nameWikiStore(guest.catalog, handedAs, url, "share-apply", { owner: owner.circle, locks });
  for (const circle of landed.removed) { const catalog = await catalogOf?.(circle) ?? null; if (catalog) await unnameWikiStore(catalog, handedAs, url); }
  return { ...landed, locks };
}
