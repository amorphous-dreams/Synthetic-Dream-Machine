/**
 * pointer-or-words — A PAGE THAT LEAVES THE WIKI HOLDS ITS OWN WORDS, OR POINTS AT BYTES, NEVER BOTH.
 *
 * A pointer page names its body by hash. Once the bytes arrive the wiki shows them as the page's `text`, and the hash stays beside
 * them. A hand that saves such a page hands over both. Where the text still reads as this vessel's shelf gave it, the pointer leaves
 * alone: no store takes a copy of the body, and no peer hears a `blob:` address one browser tab holds. Any other text stays as the
 * hand's own words, and every field that names other bytes goes. Words a person pastes back by hand count as words even where they
 * match the hash: the shelf may lack those bytes, and the paste may hold the only copy.
 *
 * The shore reads every leaving page through this, and the put door reads its answer the same way.
 */
import { HANDLE_ONLY_FIELDS } from "@lararium/mesh/content-handle";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { readPointerAddress } from "@lararium/mesh/pointer-address";

/** Per wiki, each hash whose bytes this vessel read off its shelf, with the digest of the text they became. */
const read = new WeakMap<object, Map<string, string>>();
const digestOf = (text: string): string => sha256HexBytesSync(new TextEncoder().encode(text));

/** The shelf held `cid`'s verified bytes, and this wiki shows them as `text`. */
export function shelfRead($tw: object, cid: string, text: string): void {
  let texts = read.get($tw);
  if (!texts) read.set($tw, texts = new Map());
  texts.set(cid, digestOf(text));
}

/** `fields` as they leave: a pointer alone, a page of its own words alone, or as they came where no pointer names a body. */
export function pointerOrWords($tw: object, fields: Record<string, string>): Record<string, string> {
  const { text, ...named } = fields;
  if (text === undefined || (named["textCid"] === undefined && named["_canonical_uri"] === undefined)) return fields;
  if (named["_canonical_uri"]?.startsWith("blob:")) delete named["_canonical_uri"];
  const address = readPointerAddress(named);
  if (address.kind === "inline" || address.kind === "source") return fields;
  // Names that disagree, as two devices may merge them, name no bytes: the words stand unless this vessel read them under the key itself.
  const cid = address.kind === "address" ? address.cid : named["textCid"] ?? "";
  // An empty text beside the mark of a body still on its way says nothing was read yet.
  if ((text === "" && named["_is_skinny"] !== undefined) || read.get($tw)?.get(cid) === digestOf(text)) return { ...named, _is_skinny: "yes" };
  const own: Record<string, string> = { ...named, text };
  for (const name of [...HANDLE_ONLY_FIELDS, "size"]) delete own[name];
  return own;
}
