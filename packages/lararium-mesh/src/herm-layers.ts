/**
 * herm-layers — THE HERM'S THREE LAYERS BELONG TO THE PLACE (lar:///ha.ka.ba/memory/rulings/one-herm-per-vessel): its working,
 * draft and personal documents, named in the place's daemon document before the herm opens and shared by every face.
 *
 * A NAMED LAYER KEEPS ITS DOCUMENT. Where the place names none, the address derives from the place's key, so a vessel and its
 * daemon, or two tabs of one page, reach one document whoever starts first, and a second start changes nothing.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/herm-layers
 */
import { save } from "@automerge/automerge";
import { interpretAsDocumentId, type AutomergeUrl, type DocHandle, type DocumentId, type Repo } from "@automerge/automerge-repo";
import { emptyLarDoc, mutableLarRecord, tiddlerText, type LarDoc } from "./base-doc.js";
import { deterministicDocUrl } from "./deterministic-doc.js";
import { floorSlotTitle } from "./device-daemon-docs.js";
import { ownEntry } from "./stored-value.js";
import { makingOf, oneMaking } from "./catalog-entry.js";
import { pinnedDoc } from "./pinned-doc.js";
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

/** The address one layer of this place's herm derives, where the place names none yet. */
export function hermLayerUrl(kind: HermLayer, placeKey: string): AutomergeUrl {
  return deterministicDocUrl(`${floorSlotTitle(HERM_WIKI_SLUG, kind)}#${placeKey}`);
}

/** The fields the place's record of a layer carries. */
function hermLayerFields(url: string, placeKey: string): Record<string, string> & { readonly text: string } {
  return { text: url, "minted-by": placeKey };
}

/** Lay the blank document at `url`: every maker lays the same bytes, and over a standing document it merges and adds nothing. */
export function layBlankAt(repo: Pick<Repo, "import">, url: AutomergeUrl): Promise<DocHandle<LarDoc>> {
  return oneMaking(repo, url, () => repo.import<LarDoc>(save(pinnedDoc(emptyLarDoc() as unknown as Record<string, unknown>)), { docId: interpretAsDocumentId(url) as DocumentId }));
}

/** Stand the herm's three layers from the place's own document: read each name, and name what stands unnamed. */
export async function standHermLayers(repo: Pick<Repo, "import" | "flush">, place: DocHandle<LarDoc>, placeKey: string): Promise<HermLayers> {
  const fresh: DocumentId[] = [];
  const stand = async (kind: HermLayer): Promise<{ url: string; recorded: boolean }> => {
    const title = floorSlotTitle(HERM_WIKI_SLUG, kind);
    const named = tiddlerText(ownEntry(place.doc()?.tiddlers, title));
    // A name another call wrote may still await its blank, so this call waits on that lay.
    if (named) { await makingOf(repo, named); return { url: named, recorded: true }; }
    const url = hermLayerUrl(kind, placeKey);
    // THE NAME STANDS BEFORE THE FIRST BYTE: the vessel files the document as its own off this record, and only then does it rest.
    const written = place.change((doc) => { doc.tiddlers[title] = storedRecord(mutableLarRecord(title, { ...hermLayerFields(url, placeKey), kind: "registry", "face-reach": "vessel-only" }, "slot-doc:floor")); });
    const [, laid] = await Promise.all([written, layBlankAt(repo, url)]);
    fresh.push(laid.documentId);
    return { url, recorded: false };
  };
  // Every name lands in this one synchronous stretch, ahead of any blank.
  const [working, draft, personal] = await Promise.all([stand("working"), stand("draft"), stand("personal")]);
  if (fresh.length > 0) await repo.flush([place.documentId, ...fresh]);
  return { workingUrl: working.url, draftUrl: draft.url, personalUrl: personal.url, recorded: working.recorded };
}
