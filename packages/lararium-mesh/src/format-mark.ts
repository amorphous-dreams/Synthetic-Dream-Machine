/**
 * format-mark — the four bytes a resting form or a message opens on: the first four bytes of SHA-256 over the form's own name.
 *
 * A changed form takes a new name in `domains.ts`, so it takes a new mark. The mark counts nothing and orders nothing: a reader knows
 * it or refuses by name. The registry's test refuses two names that share one mark.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-sealed-value
 */
import { sha256 } from "@noble/hashes/sha2.js";
import { utf8Bytes } from "./crypto.js";

export const FORMAT_MARK_LENGTH = 4;
export const formatMark = (name: string): Uint8Array => sha256(utf8Bytes(name)).slice(0, FORMAT_MARK_LENGTH);
