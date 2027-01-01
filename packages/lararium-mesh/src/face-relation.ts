import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { hex, hexToBytes, utf8Bytes } from "./crypto.js";
import { FACE_CARD_INFO } from "./domains.js";
import { KapaeRefused } from "./promote-kapae.js";

export const FACE_PLANE = "face";
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
type Projection = { readonly planes: Readonly<Record<string, string | undefined>> };
export function faceRelationOf(projection: Projection): string | null {
  const value = projection.planes[FACE_PLANE];
  return value && UUID_V4.test(value) ? value : null;
}
/**
 * The relation a face pins at its founding, grown from its private name (32 bytes, hex). A shared wiki's key grows from the relation, so a
 * face brought back from its paper alone must pin the one it wore: the card grows the private name again, and no turn of its keys moves
 * that name. It reads as a random UUID to whoever lacks the private name.
 */
export function faceRelationOfName(privateName: string): string {
  const name = hexToBytes(privateName.replace(/^0x/, ""));
  try {
    if (name.length !== 32) throw new Error(`face-relation: a private name holds 32 bytes, and this one holds ${name.length}`);
    const at = hmac(sha256, name, utf8Bytes(`${FACE_CARD_INFO}/relation`)).slice(0, 16);
    at[6] = (at[6]! & 0x0f) | 0x40; at[8] = (at[8]! & 0x3f) | 0x80;
    return hex(at).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  } finally { name.fill(0); }
}
/** A relation for a face that holds no private name to grow one from. */
export function mintFaceRelation(projection: Projection): string {
  if (projection.planes[FACE_PLANE] !== undefined) throw new KapaeRefused("face-relation-already-minted", "the face already carries a relation pin");
  return crypto.randomUUID();
}
