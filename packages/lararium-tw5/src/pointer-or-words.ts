/**
 * pointer-or-words — A PAGE THAT LEAVES THE WIKI HOLDS ITS OWN WORDS, OR POINTS AT BYTES, NEVER BOTH.
 *
 * A pointer page names its body by hash, and what the engine draws of that body stands in a tiddler of its own (`bodies-by-cid.ts`). So any
 * text on the page came from a hand: it takes the pointer's place, and every field that names other bytes goes. A draft opens with an
 * empty text, which says nobody typed yet: the pointer leaves alone, and no page ever goes out blank over its body.
 *
 * The shore reads every leaving page through this, and the put door reads its answer the same way.
 */
import { HANDLE_ONLY_FIELDS } from "@lararium/mesh/content-handle";
import { readPointerAddress } from "@lararium/mesh/pointer-address";

/** `fields` as they leave: a pointer alone, a page of its own words alone, or as they came where no pointer names a body. */
export function pointerOrWords(fields: Record<string, string>): Record<string, string> {
  const { text, ...named } = fields;
  if (text === undefined || (named["textCid"] === undefined && named["_canonical_uri"] === undefined)) return fields;
  // Names that disagree, as two devices may merge them, name no bytes: a hand's words still take their place.
  const { kind } = readPointerAddress(named);
  if (kind === "inline" || kind === "source") return fields;
  if (text === "") return named;
  const own: Record<string, string> = { ...named, text };
  for (const name of [...HANDLE_ONLY_FIELDS, "size"]) delete own[name];
  return own;
}
