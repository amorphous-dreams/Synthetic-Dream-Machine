/**
 * pointer-or-words — A PAGE THAT LEAVES THE WIKI HOLDS ITS OWN WORDS, OR POINTS AT BYTES, NEVER BOTH.
 *
 * A pointer page names its body by hash. Once the bytes arrive the wiki shows them as the page's `text`, and the hash stays beside
 * them. A hand that saves such a page hands over both. Where the text still says the very bytes the hash names, the pointer leaves
 * alone: no store takes a copy of the body, and no peer hears a `blob:` address one browser tab holds. Where the text says anything
 * else, the hand wrote words of its own, and every field that names the old bytes goes.
 *
 * The shore reads every leaving page through this, and the put door reads its answer the same way.
 */
import { HANDLE_ONLY_FIELDS } from "@lararium/mesh/content-handle";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { readPointerAddress } from "@lararium/mesh/pointer-address";

type Types = { readonly config?: { readonly contentTypeInfo?: Readonly<Record<string, { readonly encoding?: string }>> } };

/** Whether `text`, as the wiki holds a body of this type, says the bytes `cid` names. */
function says($tw: Types, type: string | undefined, text: string, cid: string): boolean {
  if ($tw.config?.contentTypeInfo?.[type ?? ""]?.encoding !== "base64") return sha256HexBytesSync(new TextEncoder().encode(text)) === cid;
  try { return sha256HexBytesSync(Uint8Array.from(atob(text), (char) => char.charCodeAt(0))) === cid; } catch { return false; }
}

/** `fields` as they leave: a pointer alone, a page of its own words alone, or as they came where no pointer names a body. */
export function pointerOrWords($tw: unknown, fields: Record<string, string>): Record<string, string> {
  const { text, ...named } = fields;
  if (text === undefined || (named["textCid"] === undefined && named["_canonical_uri"] === undefined)) return fields;
  if (named["_canonical_uri"]?.startsWith("blob:")) delete named["_canonical_uri"];
  const address = readPointerAddress(named);
  if (address.kind !== "address") return fields;
  // An empty text beside the mark of a body still on its way says nothing was read yet.
  if ((text === "" && named["_is_skinny"] !== undefined) || says($tw as Types, named["type"], text, address.cid)) return { ...named, _is_skinny: "yes" };
  const own: Record<string, string> = { ...named, text };
  for (const name of [...HANDLE_ONLY_FIELDS, "size"]) delete own[name];
  return own;
}
