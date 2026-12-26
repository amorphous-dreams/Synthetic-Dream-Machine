/**
 * herm-layers — THE HERM'S THREE LAYERS BELONG TO THE PLACE (lar:///ha.ka.ba/memory/rulings/one-herm-per-vessel): its working,
 * draft and personal documents, named in the place's daemon document before the herm opens and shared by every face here.
 *
 * THE PLACE'S OWN KEY HOLDS THEM, and no face joins. So a layer names one writer, this vessel, and reading it joins nobody's faces.
 * It rests sealed and never travels in the clear; a word leaves the house as an offer, under a face its person chose.
 *
 * ONE MAKER. The vessel alone stands them, ahead of every island, and each island reads the names. A document rests before its name
 * does: a start that dies between leaves a blank nobody names, never a name that opens nothing.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/herm-layers
 */
import type { DocHandle, Repo } from "@automerge/automerge-repo";
import { emptyLarDoc, mutableLarRecord, tiddlerText, type LarDoc } from "./base-doc.js";
import { floorSlotTitle } from "./device-daemon-docs.js";
import { ownEntry } from "./stored-value.js";
import { oneMaking } from "./catalog-entry.js";
import { storedRecord } from "./stored-record.js";
import { HERM_WIKI_SLUG } from "./lar-uris.js";

export type HermLayer = "working" | "draft" | "personal";
export interface HermLayers {
  readonly workingUrl: string;
  readonly draftUrl: string;
  readonly personalUrl: string;
  /** Whether the place already named the working layer: a fresh one holds none of the pages the disk may still lay in it. */
  readonly recorded: boolean;
}

/** Stand the herm's three layers from the place's own document: read each name, and make what stands unnamed. */
export async function standHermLayers(repo: Pick<Repo, "create" | "flush">, place: DocHandle<LarDoc>, placeKey: string): Promise<HermLayers> {
  const stand = async (kind: HermLayer): Promise<{ url: string; recorded: boolean }> => {
    const title = floorSlotTitle(HERM_WIKI_SLUG, kind);
    const named = tiddlerText(ownEntry(place.doc()?.tiddlers, title));
    if (named) return { url: named, recorded: true };
    return oneMaking(place, title, async () => {
      const made = await repo.create<LarDoc>(emptyLarDoc());
      await repo.flush([made.documentId]);
      const fields = { text: made.url, "minted-by": placeKey, kind: "registry", "face-reach": "vessel-only" };
      await place.change((doc) => { doc.tiddlers[title] = storedRecord(mutableLarRecord(title, fields, "slot-doc:floor")); });
      await repo.flush([place.documentId]);
      return { url: made.url, recorded: false };
    });
  };
  const [working, draft, personal] = await Promise.all([stand("working"), stand("draft"), stand("personal")]);
  return { workingUrl: working.url, draftUrl: draft.url, personalUrl: personal.url, recorded: working.recorded };
}
