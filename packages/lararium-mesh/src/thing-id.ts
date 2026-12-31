/**
 * thing-id: how a thing gets its id, and how a page proves it.
 *
 * An id comes by chance, once, at the making, and no word goes into it. It opens nothing: where a thing's layers stand takes a secret
 * (`layer-address`). So this module reaches no document engine, and a wiki that holds a book checks its own pages (`filters/lar-thing`).
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { base32Encode, sha256BytesSync, utf8Bytes } from "./crypto.js";
import { LAYER_ADDRESS_INFO } from "./domains.js";
import { ID_MARK } from "./place-book.js";

/**
 * A thing's id (`place-book`): the digest of the circle whose secret finds it and a chance seed. The page carries both, so a page and its
 * id vouch for each other, in whatever book it rests. No secret goes in, so an id outlives a founding that begins another.
 */
export const thingId = (seed: string, circle: string): string =>
  ID_MARK + base32Encode(sha256BytesSync(utf8Bytes(JSON.stringify([`${LAYER_ADDRESS_INFO}/thing`, circle, seed]))).slice(0, 16));

/** A fresh thing: its seed by chance, once, at its making. */
export function mintThing(circle: string, random: Pick<Crypto, "getRandomValues"> = globalThis.crypto): { readonly id: string; readonly seed: string; readonly circle: string } {
  const seed = base32Encode(random.getRandomValues(new Uint8Array(16)));
  return { id: thingId(seed, circle), seed, circle };
}

/**
 * A circle goes by an id made the same way, where one of these words stands in for the circle: `own` for a holder's own circle, `shared`
 * for one that others join. Neither word spells an id, so a circle never reads as a thing of some circle.
 */
export type CircleSort = "own" | "shared";
export const mintCircle = (sort: CircleSort): ReturnType<typeof mintThing> => mintThing(sort);
/**
 * Whether a page names a holder's own circle. Asked of the holder's private book alone: a circle that book names opens by the holder's
 * private name. Its id names nobody, and two devices that each began one apart both stand, since one private name opens both.
 */
export const ownCircle = (page: { readonly id: string; readonly seed?: string }): boolean => page.seed !== undefined && thingId(page.seed, "own") === page.id;

/**
 * Why a page in the reader's private book opens nothing, or null where its circle and seed give its id back. No page, or one that only
 * lists the thing, reads `not-here-yet` and may heal by a share; a page that gives another id wants a person's eye.
 */
export const pageShut = (page: { readonly id: string; readonly seed?: string; readonly circle?: string } | null): "not-here-yet" | "page-disagrees" | null =>
  page === null || (page.seed === undefined && page.circle === undefined) ? "not-here-yet"
    : page.seed === undefined || page.circle === undefined || thingId(page.seed, page.circle) !== page.id ? "page-disagrees" : null;
