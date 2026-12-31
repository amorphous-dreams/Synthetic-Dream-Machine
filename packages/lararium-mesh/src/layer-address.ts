/**
 * layer-address: where a wiki's private layers and its canon stand, computed alike on every device that holds the wiki's key.
 *
 * Two devices of one face begin the same layer apart and must reach one document, so the address computes. A relay carries those
 * documents and must learn nothing from their addresses, so the computing takes a secret: the face's private name, which grows
 * from its card, never rotates and never seats on a board (`face-card`). The same 32 bytes travel to a joining device
 * as the face's address secret (`fleet-join`) and name its catalog (`faceCatalogDocUrl`), so a paper card alone brings every
 * address back.
 *
 *   private name  ->  one wiki's key  ->  one layer's address
 *
 * A canon rotates and a bag gets made again after it retired, and neither may open the document it left. So a later canon's
 * address grows from the document it follows (`canonDocUrl`), and two devices that rotate one canon apart reach one successor.
 *
 * Each step runs one way. A share hands over ONE wiki's key: its holder computes that wiki's layers, and neither the private name
 * nor any other wiki's address. A device that left keeps the addresses it could compute and opens nothing written since.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/layer-address
 */
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { parseAutomergeUrl, stringifyAutomergeUrl, type AutomergeUrl, type BinaryDocumentId, type DocumentId } from "@automerge/automerge-repo";
import { base32Encode, hex, sha256BytesSync, utf8Bytes } from "./crypto.js";
import { documentIdOfUrl } from "./document-id.js";
import { LAYER_ADDRESS_INFO } from "./domains.js";
import { ID_MARK } from "./place-book.js";

const KEY_BYTES = 32;
export class LayerAddressRefused extends Error { override readonly name = "LayerAddressRefused"; }

const grow = (key: Uint8Array, use: "wiki" | "layer", word: string): Uint8Array => {
  if (key.length !== KEY_BYTES) throw new LayerAddressRefused(`layer-address-key: a key holds ${KEY_BYTES} bytes, and this one holds ${key.length}`);
  if (word.length === 0) throw new LayerAddressRefused(`layer-address-blank: no ${use} stands under a blank name`);
  return hmac(sha256, key, utf8Bytes(`${LAYER_ADDRESS_INFO}/${use}/${word}`));
};

/** One wiki's address key, from the face's private name (32 bytes) and the wiki's slug. */
export const wikiAddressKey = (privateName: Uint8Array, wiki: string): Uint8Array => grow(privateName, "wiki", wiki);

/** The address of one layer of that wiki: all 32 bytes filled, so no store reads it as open ground. */
export const layerDocUrl = (wikiKey: Uint8Array, layer: string): AutomergeUrl =>
  stringifyAutomergeUrl({ documentId: grow(wikiKey, "layer", layer) as BinaryDocumentId });

/** The address of that wiki's first canon, or of the canon that follows the document at `followed`. */
export const canonDocUrl = (wikiKey: Uint8Array, followed?: string): AutomergeUrl => {
  if (followed === undefined) return layerDocUrl(wikiKey, "canon");
  const id = documentIdOfUrl(followed);
  if (id === null) throw new LayerAddressRefused(`layer-address-unnamed: "${followed.slice(0, 40)}" names no document a canon could follow`);
  return layerDocUrl(wikiKey, `canon/${id}`);
};

/** Where one face's layers of one wiki stand. */
export interface WikiLayers { readonly canon: AutomergeUrl; readonly working: AutomergeUrl; readonly personal: AutomergeUrl }

/**
 * THE ONE ROAD FROM A FACE AND A WIKI'S WORD TO ITS LAYERS: every maker and reader of a face's own layer asks here, so what the word
 * stands for gets decided in one place. `privateName` arrives as the caller's fresh copy, and this call wipes it whatever happens.
 * With `followed`, the canon names the one that follows that document.
 */
export function wikiLayers(privateName: Uint8Array, wiki: string, followed?: string): WikiLayers {
  try {
    const key = wikiAddressKey(privateName, wiki);
    return { canon: canonDocUrl(key, followed), working: layerDocUrl(key, "working"), personal: layerDocUrl(key, "personal") };
  } finally { privateName.fill(0); }
}

/**
 * THE DERIVED ADDRESSES THIS PROCESS COMPUTED, by URL: each names the document a derivation reaches, labelled by the seed's head
 * (the part before any `#`, so no key a seed carries after it rides the label) or by the board label a materialize names
 * (`materializeSharedLarDoc`). The document census reads them as `derived` names.
 */
const derived = new Map<string, string>();
export function derivedDocAddresses(): ReadonlyMap<string, string> { return derived; }
export const labelDerived = (url: AutomergeUrl, label: string): void => { derived.set(url, label); };

/** A fresh private document's id: 32 random bytes, so no store reads it as open ground and nobody else computes it. */
export const mintDocumentId = (random: Pick<Crypto, "getRandomValues"> = globalThis.crypto): DocumentId =>
  parseAutomergeUrl(stringifyAutomergeUrl({ documentId: random.getRandomValues(new Uint8Array(32)) as BinaryDocumentId })).documentId;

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

/** Where a thing's layer stands, or why it opens nothing. `not-here-yet` may heal by a share; `page-disagrees` wants a person's eye. */
export type ThingLayer = { readonly url: AutomergeUrl } | { readonly shut: "not-here-yet" | "page-disagrees" };

/**
 * One layer of a thing, by its page in the reader's private book. `secretOf` answers a circle's address secret, or null where this reader holds none.
 *
 * A CIRCLE HOLDS TWO SECRETS, AND ONE TURNS. The address secret finds the place: it comes with a share and never turns, since a turned one
 * would move the thing to an empty address for everybody who stays. The lock on the words turns when somebody leaves, and Keyhive keeps
 * that one. So whoever left can still compute where the thing rests, and opens nothing written since.
 *
 * NOTHING OPENS UNSAID. An id with no page here, a page that only lists it, or a circle whose secret this reader lacks, reads "not here yet": any other secret would show
 * an empty layer under somebody else's word. A page whose circle or seed no longer gives its id back opens nothing, since the next words
 * written there would reach the wrong circle. Which book lists the page never enters, so a realm may gather a wiki or let it go.
 */
export function thingLayer(secretOf: (circle: string) => Uint8Array | null, page: { readonly id: string; readonly seed?: string; readonly circle?: string } | null, layer: string): ThingLayer {
  if (page === null || (page.seed === undefined && page.circle === undefined)) return { shut: "not-here-yet" };
  if (page.seed === undefined || page.circle === undefined || thingId(page.seed, page.circle) !== page.id) return { shut: "page-disagrees" };
  const secret = secretOf(page.circle);
  return secret ? { url: layerDocUrl(wikiAddressKey(secret, page.id), layer) } : { shut: "not-here-yet" };
}

/** The url of a fresh private document, chosen before anyone writes there. */
export const freshDocUrl = (): AutomergeUrl => stringifyAutomergeUrl({ documentId: mintDocumentId() });

/** An address computed from a seed, under the label the seed's head gives it unless the address already carries one. */
export const derivedDocUrl = (documentId: Uint8Array, seed: string): AutomergeUrl => {
  const url = stringifyAutomergeUrl({ documentId: documentId as BinaryDocumentId });
  if (!derived.has(url)) derived.set(url, (seed.split("#")[0] ?? seed).slice(0, 96));
  return url;
};

/**
 * ONE PRIVATE DOCUMENT'S ADDRESS, computed from a seed: all 32 bytes filled, so no store reads it as open ground, and every
 * holder of the same seed reaches the one document. Under a `secret` the address takes a MAC, so only its holder computes it.
 * The address grants nothing: a key document guards what rests there, and whoever begins it names its home (`vessel-hives`).
 */
export const privateDocUrl = (seed: string, secret?: Uint8Array): AutomergeUrl =>
  derivedDocUrl(secret ? hmac(sha256, secret, utf8Bytes(seed)) : sha256BytesSync(utf8Bytes(seed)), seed);

/** A name that only a holder of `secret` grows or recognizes: a MAC over `of`, in hex. */
export const blindName = (secret: Uint8Array, of: string): string => hex(hmac(sha256, secret, utf8Bytes(of)));
