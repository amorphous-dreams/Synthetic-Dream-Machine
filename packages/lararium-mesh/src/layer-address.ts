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
import { stringifyAutomergeUrl, type AutomergeUrl, type BinaryDocumentId } from "@automerge/automerge-repo";
import { utf8Bytes } from "./crypto.js";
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
