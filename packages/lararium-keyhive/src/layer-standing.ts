/**
 * layer-standing — which shared layer of a wiki a face stands in, and whether it may write there.
 *
 * A FACE'S OWN LAYER ALWAYS HAS AN ADDRESS, computed from its private name, so nothing founds it, no ledger binds it, and no
 * other face of the vessel can hold the same one. It takes the face's writes.
 *
 * A LAYER ANOTHER FACE SHARED COUNTS ONLY WHERE THE HIVE SEATS THIS FACE. The catalog names it; the hive answers for it. It
 * stands in for the face's own layer only while that own layer holds no word.
 *
 * NOTHING GETS HIDDEN UNSEEN. Where the face's own layer holds words, it stands, and each share under the same name reads in
 * `aside`. Two shares under one name with no own words refuse `working-layer-two-realms`: a tie never picks.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/layer-standing
 */
import type { LarDoc } from "@lararium/mesh/base-doc";
import { WorkingLayerRefusal } from "@lararium/mesh/working-layer";
import { sharedWikiStores } from "@lararium/mesh/wiki-stores";
import type { HiveDoor } from "./hive-port.js";

/** One layer as a face holds it. `owner` names the circle that shared it; the face's own layer carries none. */
export interface HeldLayer { readonly url: string; readonly owner: string | null; readonly writes: boolean }
export interface LayerStanding { readonly stands: HeldLayer; readonly aside: readonly HeldLayer[] }

export interface LayerStandingPorts {
  readonly hive: Pick<HiveDoor, "id" | "power">;
  readonly catalog: LarDoc | null | undefined;
  /** The computed address of this face's own layer of a wiki. */
  own(slug: string): string;
  /** The locks a share handed over for one document, first the one new words seal under. A read alone: asking the backend would begin one. */
  handed(documentId: string): readonly string[];
  /** Whether that layer holds a word on this device. It reads and begins nothing. */
  begun(url: string): boolean | Promise<boolean>;
}

/** Read where a face stands in one wiki. It seats nobody and begins no document. */
export async function layerStanding({ hive, catalog, own, handed, begun }: LayerStandingPorts, slug: string): Promise<LayerStanding> {
  const shared: HeldLayer[] = [];
  for (const [owner, stores] of sharedWikiStores(catalog, slug)) for (const { documentId, url } of stores) {
    const powers = await Promise.all(handed(documentId).map((lock) => hive.power(lock, hive.id)));
    if (powers.some((power) => power !== null && power !== "relay")) shared.push({ url, owner, writes: powers[0] === "edit" || powers[0] === "admin" });
  }
  const mine: HeldLayer = { url: own(slug), owner: null, writes: true };
  if (shared.length === 0 || await begun(mine.url)) return { stands: mine, aside: shared };
  if (shared.length > 1) {
    throw new WorkingLayerRefusal("working-layer-two-realms", `${shared.length} shared layers reach this face under the name "${slug}"; leave one before the wiki opens on another's words`);
  }
  return { stands: shared[0]!, aside: [] };
}
