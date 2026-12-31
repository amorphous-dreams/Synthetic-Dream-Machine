/** The one working layer port a rig hands the resolver: a face's own layer, at the address its private name computes. */
import { layerDocUrl, wikiAddressKey } from "@lararium/mesh/layer-address";
import { landRecords, storedLarRecord } from "@lararium/mesh/stored-record";
import { makeWiki, openBook } from "@lararium/mesh/wiki-by-word";
import type { PageToSave } from "@lararium/mesh/place-book";
import type { DocHandle, Repo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { bookOfLayer } from "../src/face-wikis.js";
import type { HeldLayer } from "../src/layer-standing.js";

export const ownLayerUrl = (slug: string, fill = 7): string => layerDocUrl(wikiAddressKey(new Uint8Array(32).fill(fill), slug), "working");
export const ownLayer = (fill = 7) => async (slug: string): Promise<HeldLayer> => ({ url: ownLayerUrl(slug, fill), owner: null, writes: true });
/** A face's own personal layer of a wiki, at the address the same private name computes. */
export const ownFaceLayerUrl = (slug: string, kind: "personal", fill = 7): string => layerDocUrl(wikiAddressKey(new Uint8Array(32).fill(fill), slug), kind);
export const ownFaceLayer = (fill = 7) => async (slug: string, kind: "personal"): Promise<string> => ownFaceLayerUrl(slug, kind, fill);

/**
 * Write a page for each word in the face's own book, once its daemon wiki's private layer stands here, and answer the ids. A word the
 * book already holds keeps its id.
 */
export async function layBook(repo: Pick<Repo, "find">, words: readonly string[], fill = 7): Promise<Record<string, string>> {
  const layer = await repo.find<LarDoc>(ownFaceLayerUrl("daemon", "personal", fill) as never) as DocHandle<LarDoc>, ids: Record<string, string> = {};
  const save = async (page: PageToSave | null): Promise<void> => { if (page) { const { title, ...fields } = page; await landRecords(layer, { [title]: storedLarRecord(title, fields, "test") }); } };
  await save(openBook(bookOfLayer(layer), "mine"));
  for (const word of words) {
    const made = makeWiki(bookOfLayer(layer), word);
    if ("shut" in made) throw new Error(made.shut);
    await save(made.page); ids[word] = made.id;
  }
  return ids;
}
