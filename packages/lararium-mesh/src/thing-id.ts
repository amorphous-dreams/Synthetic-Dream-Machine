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
 * A thing's id (`place-book`): the digest of whose secret finds it and a chance seed. The page carries both, so a page and its id vouch
 * for each other, in whatever book it rests. No secret goes in, so an id outlives a founding that begins another.
 */
export const thingId = (seed: string, foundBy: string): string =>
  ID_MARK + base32Encode(sha256BytesSync(utf8Bytes(JSON.stringify([`${LAYER_ADDRESS_INFO}/thing`, foundBy, seed]))).slice(0, 16));

/** A fresh thing: its seed by chance, once, at its making, in the face or the realm whose secret finds it. */
export function mintThing(foundBy: string, random: Pick<Crypto, "getRandomValues"> = globalThis.crypto): { readonly id: string; readonly seed: string; readonly foundBy: string } {
  const seed = base32Encode(random.getRandomValues(new Uint8Array(16)));
  return { id: thingId(seed, foundBy), seed, foundBy };
}

/**
 * What holds a secret that finds other things: a holder's own face, by its private name, or a realm that others join, by a secret of its
 * own. Each goes by an id made the same way, with its kind where another thing names its finder. Neither word spells an id, so neither
 * ever reads as a thing somebody else finds.
 */
export type Finder = "face" | "realm";
export const mintFinder = (kind: Finder): ReturnType<typeof mintThing> => mintThing(kind);
/**
 * Whether a page names the holder's own face. Asked of the holder's private book alone: what that face finds opens by the holder's
 * private name. Its id names nobody, and two devices that each began one apart both stand, since one private name opens both.
 */
export const ownFace = (page: { readonly id: string; readonly seed?: string }): boolean => page.seed !== undefined && thingId(page.seed, "face") === page.id;
/** Whose secret finds a thing. A realm finds its own home wiki, which goes by the realm's id. */
export const finderOf = (page: { readonly id: string; readonly foundBy: string }): string => page.foundBy === "realm" ? page.id : page.foundBy;

/**
 * Why a page in the reader's private book opens nothing, or null where its finder and seed give its id back. No page, or one that only
 * lists the thing, reads `not-here-yet` and may heal by a share; a page that gives another id wants a person's eye.
 */
export const pageShut = (page: { readonly id: string; readonly seed?: string; readonly foundBy?: string } | null): "not-here-yet" | "page-disagrees" | null =>
  page === null || (page.seed === undefined && page.foundBy === undefined) ? "not-here-yet"
    : page.seed === undefined || page.foundBy === undefined || thingId(page.seed, page.foundBy) !== page.id ? "page-disagrees" : null;
