/**
 * face-wikis: which wiki a word means to one face, and where that face's own layers of it stand.
 *
 * A PERSON'S WIKI opens by its page in the face's own book of names (`wikiByWord`): the word finds an id, and every address grows from
 * the id. A book that has not come, or cannot tell which wiki the word means, refuses by its own code, and no layer opens in its place.
 *
 * A WIKI ANOTHER FACE HANDED OVER already stands under a slug its maker's relation computes (`handed-wiki`), the same on every device of
 * this face, so that slug serves as its id here and the book needs no page for it. The catalog's own entry says which wikis those are,
 * never the look of the slug; one this face left keeps its record there (`left-wiki`), and its words go on lying where they lay.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import type { LarDoc } from "@lararium/mesh/base-doc";
import { wasHanded } from "@lararium/mesh/handed-wiki";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { leftWikiOf } from "@lararium/mesh/left-wiki";
import type { Page, PlaceBook } from "@lararium/mesh/place-book";
import { ownEntry, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "@lararium/mesh/stored-value";
import { houseWiki, wikiByWord, type WikiShut } from "@lararium/mesh/wiki-by-word";
import { WorkingLayerRefusal } from "@lararium/mesh/working-layer";

/** One face as its wikis get found: a fresh copy of its private name at each ask, its own book, and its own catalog. */
export interface FaceWikis {
  readonly secret: () => Uint8Array;
  readonly book: () => Promise<PlaceBook | null>;
  readonly catalog: () => Promise<LarDoc | null>;
}
/** The wiki a word means to a face: its id, and the face's own layers of it. */
export interface FaceWiki { readonly id: string; readonly layers: ReturnType<typeof wikiLayers> }

/** A layer's document read as a book of names. */
export const bookOfLayer = (layer: { doc(): LarDoc | undefined }): PlaceBook => {
  const page = (title: string): Page | undefined => {
    const held = ownEntry(layer.doc()?.tiddlers, title) as StoredLarRecord | undefined;
    return held === undefined || storedDeleted(held) ? undefined : plainRecordOrNull(held)?.tiddler as Page | undefined;
  };
  return { titles: () => Object.keys(layer.doc()?.tiddlers ?? {}).filter((title) => page(title) !== undefined), page };
};

/** Whether this face's catalog holds `slug` by another face's hand-over, standing or left. */
export function heldByHandOver(catalog: LarDoc | null | undefined, slug: string): boolean {
  return [recipeUri("catalog", slug), bagUri(slug)].some((title) => wasHanded(ownEntry(catalog?.tiddlers, title) as StoredLarRecord | undefined)) || Boolean(catalog && leftWikiOf(catalog, slug));
}

const WHY: Record<WikiShut, string> = {
  "not-here-yet": "this device has not heard this face's book of names yet",
  "no-such-name": "this face's book of names holds no wiki by that word",
  "several": "two wikis in this face's book wear that word",
  "unread-page": "a page in this face's book cannot be read here",
  "page-disagrees": "that wiki's page and its id disagree",
};

/** The wiki `slug` means to this face, or a refusal that says why none opens. `followed` names the canon a rotation leaves. */
export async function wikiOfFace(face: FaceWikis, slug: string, followed?: string): Promise<FaceWiki> {
  if (houseWiki(slug) || heldByHandOver(await face.catalog(), slug)) return { id: slug, layers: wikiLayers(face.secret(), slug, followed) };
  const got = wikiByWord(await face.book(), { own: face.secret, circle: () => null }, slug, followed);
  if ("shut" in got) throw new WorkingLayerRefusal(got.shut, `${WHY[got.shut]}, so "${slug}" opens nothing here.`);
  return { id: got.id, layers: got.layers };
}
