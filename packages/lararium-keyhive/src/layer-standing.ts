/**
 * layer-standing — which shared layer of a wiki a face stands in, and whether it may write there.
 *
 * A FACE'S OWN LAYER ALWAYS HAS AN ADDRESS, computed from its private name, so nothing founds it, no ledger binds it, and no
 * other face of the vessel can hold the same one. It takes the face's writes.
 *
 * A LAYER ANOTHER FACE SHARED COUNTS ONLY WHERE THE HIVE SEATS THIS FACE. The catalog names it; the hive answers for it. It
 * stands in for the face's own layer only while that own layer holds no word.
 *
 * A WIKI THIS FACE MADE STANDS ON ITS OWN LAYER, empty or not (`madeItsOwn`): two makers may choose one word, and a guest's words
 * never land in another maker's wiki because its own holds none yet.
 *
 * A WIKI ANOTHER PERSON HANDED OVER NEVER OPENS EMPTY. The catalog may arrive before the seat does. An empty layer of the guest's own
 * would read as Ana's garden with nothing in it, and one line written there would keep it in front for good. So it refuses
 * `not-here-yet` until the seat lands. Words already saved there still open, and so does a wiki whose share ended. A house wiki stays each
 * face's own room, shared or not.
 *
 * A SEAT GOES TO ONE CIRCLE, and the entry names it (`shareTo`). A hive hears of a lock through its seat alone, so a seat left behind and
 * one still travelling read alike there. Where this face wears another circle than the named one, no device carries the seat here: the
 * refusal keeps its code, since the next seat opens the wiki either way, and its words say whom to ask. The vessel names the face's circle;
 * a hive fresh from its join has not heard of it yet.
 *
 * NOTHING GETS HIDDEN UNSEEN. Where the face's own layer holds words, it stands, and each share under the same name reads in
 * `aside`. Two shares under one name with no own words refuse `working-layer-two-realms`: a tie never picks.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/layer-standing
 */
import type { LarDoc } from "@lararium/mesh/base-doc";
import { WorkingLayerRefusal } from "@lararium/mesh/working-layer";
import { sharedWikiStores } from "@lararium/mesh/wiki-stores";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { calledHere, handedWikisOf } from "@lararium/mesh/handed-wiki";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { isEndedShare } from "@lararium/mesh/left-wiki";
import { ownEntry, type StoredLarRecord } from "@lararium/mesh/stored-value";
import type { HiveDoor } from "./hive-port.js";
import { handedTo, madeItsOwn } from "./share-apply.js";

/** One layer as a face holds it. `owner` names the circle that shared it; the face's own layer carries none, and says `ended` where the wiki came by a share that ended. */
export interface HeldLayer { readonly url: string; readonly owner: string | null; readonly writes: boolean; readonly ended?: true }
export interface LayerStanding { readonly stands: HeldLayer; readonly aside: readonly HeldLayer[] }

export interface LayerStandingPorts {
  /** This face's hive, asked for only where a share stands to be judged. */
  hive(): Promise<Pick<HiveDoor, "id" | "power" | "handed">>;
  readonly catalog: LarDoc | null | undefined;
  /** The circle this face wears, as its vessel names it. */
  readonly circle?: string | undefined;
  /** The computed address of this face's own layer of a wiki. */
  own(slug: string): string;
  /** Whether that layer holds a word on this device. Asked only where a share stands beside it; it reads and begins nothing. */
  begun(url: string): boolean | Promise<boolean>;
}

/** The layers other faces shared under a wiki's name that this face's hive opens. A lock no seat opens counts for nothing. */
export async function sharedLayers({ hive, catalog }: Pick<LayerStandingPorts, "hive" | "catalog">, slug: string): Promise<HeldLayer[]> {
  const shared: HeldLayer[] = [], named = sharedWikiStores(catalog, slug), seats = named.size > 0 ? await hive() : null;
  if (seats) for (const [owner, stores] of named) for (const { locks, url } of stores) {
    // The home trusts each lock the catalog names, seated yet or not, so a seat that lands later opens the words under it.
    await seats.handed(documentIdOfUrl(url)!, locks);
    const powers = await Promise.all(locks.map((lock) => seats.power(lock, seats.id)));
    if (powers.some((power) => power !== null && power !== "relay")) shared.push({ url, owner, writes: powers[0] === "edit" || powers[0] === "admin" });
  }
  return shared;
}

const bareCircle = (circle: string): string => circle.toLowerCase().replace(/^0x/, "");

/** Read where a face stands in one wiki. It seats nobody and begins no document; its home learns which handed-over locks to trust. */
export async function layerStanding({ hive, circle, catalog, own, begun }: LayerStandingPorts, slug: string): Promise<LayerStanding> {
  const shared = await sharedLayers({ hive, catalog }, slug);
  const mine: HeldLayer = { url: own(slug), owner: null, writes: true, ...(isEndedShare(ownEntry(catalog?.tiddlers, recipeUri("catalog", slug))) ? { ended: true } : {}) };
  if (shared.length === 0 && !mine.ended && sharedWikiStores(catalog, slug).size > 0 && handedWikisOf(catalog).some((one) => one.slug === slug) && !await begun(mine.url)) {
    const called = calledHere(slug, ownEntry(catalog?.tiddlers, recipeUri("catalog", slug)) as StoredLarRecord | undefined);
    const to = handedTo(ownEntry(catalog?.tiddlers, recipeUri("catalog", slug)) as StoredLarRecord | undefined);
    if (to !== null && circle !== undefined && bareCircle(to) !== bareCircle(circle)) {
      throw new WorkingLayerRefusal("not-here-yet", `another person shared "${called}" with this face before it joined its other devices, and that seat stayed behind. Ask its maker to share it again; it opens here once they do`);
    }
    throw new WorkingLayerRefusal("not-here-yet", `another person shared "${called}" with this face, and the right to read it has not reached this device; it opens once a device that carries it links to this one`);
  }
  if (shared.length === 0 || madeItsOwn(catalog ?? undefined, slug) || await begun(mine.url)) return { stands: mine, aside: shared };
  if (shared.length > 1) {
    throw new WorkingLayerRefusal("working-layer-two-realms", `${shared.length} shared layers reach this face under the name "${slug}"; leave one before the wiki opens on another's words`);
  }
  return { stands: shared[0]!, aside: [] };
}
