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
 * A thing's id (`place-book`): the digest of which face made it and a chance seed. The page carries both, so a page and its id vouch
 * for each other, in whatever book it rests. No secret goes in, so an id outlives a founding that begins another.
 */
export const thingId = (seed: string, foundBy: string): string =>
  ID_MARK + base32Encode(sha256BytesSync(utf8Bytes(JSON.stringify([`${LAYER_ADDRESS_INFO}/thing`, foundBy, seed]))).slice(0, 16));

/** A fresh thing: its seed by chance, once, at its making, by the face whose private name finds it. */
export function mintThing(foundBy: string, random: Pick<Crypto, "getRandomValues"> = globalThis.crypto): { readonly id: string; readonly seed: string; readonly foundBy: string } {
  const seed = base32Encode(random.getRandomValues(new Uint8Array(16)));
  return { id: thingId(seed, foundBy), seed, foundBy };
}

/** A face goes by an id made the same way, with the word `face` where a thing names its finder. That word spells no id, so a face never reads as a thing some face finds. */
export const mintFace = (): ReturnType<typeof mintThing> => mintThing("face");
/**
 * Whether a page names the holder's own face. Asked of the holder's private book alone: what that face finds opens by the holder's
 * private name. Its id names nobody, and two devices that each began one apart both stand, since one private name opens both.
 */
export const ownFace = (page: { readonly id: string; readonly seed?: string }): boolean => page.seed !== undefined && thingId(page.seed, "face") === page.id;
