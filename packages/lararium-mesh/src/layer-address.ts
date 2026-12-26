/**
 * layer-address: where a wiki's private layers stand, computed alike on every device that holds the wiki's key.
 *
 * Two devices of one face begin the same layer apart and must reach one document, so the address computes. A relay carries those
 * documents and must learn nothing from their addresses, so the computing takes a secret: the face's private name, which grows
 * from its card, never rotates and never seats on a board (`face-card`). The same 32 bytes travel to a joining device
 * as the face's address secret (`fleet-join`) and name its catalog (`faceCatalogDocUrl`), so a paper card alone brings every
 * address back.
 *
 *   private name  ->  one wiki's key  ->  one layer's address
 *
 * Each step runs one way. A share hands over ONE wiki's key: its holder computes that wiki's layers, and neither the private name
 * nor any other wiki's address. A device that left keeps the addresses it could compute and opens nothing written since.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/layer-address
 */
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { parseAutomergeUrl, stringifyAutomergeUrl, type AutomergeUrl, type BinaryDocumentId, type DocumentId } from "@automerge/automerge-repo";
import { sha256BytesSync, utf8Bytes } from "./crypto.js";
import { LAYER_ADDRESS_INFO } from "./domains.js";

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
