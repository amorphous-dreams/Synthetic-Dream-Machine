/**
 * pointer-stands — A POINTER'S PIN, CHECKED AGAINST THE RECORD AS IT STANDS NOW (lar:///ha.ka.ba/kahua/memory/course/comms-ux-enacts,
 * the clue view over `engine.msg.lands`).
 *
 * A msg's `about` names a title at its hash (`<title>@<hash>`, the carrier's `takes/pointer`). The pin holds while the title
 * stands and still hashes as the pointer names it; it moves once the record moved or left. Two hashes speak for a title, as the
 * record door hands them: the RECORD hash (`sha256-<hex>`, a digest over every field the record carries, the residency stamp
 * left out: `tiddler-get`'s `hash`, a plain put's `base`) and the CARRIER's canonical hash (`sha256:<hex>`, the family's
 * recompose: a meme read's `canonicalHash`, a mandate ref's hash). A read's marks (`skinny:`, `partial:#/a:`, `partial:p2:`) strip
 * to the bare hash first. No clock decides: the same records answer the same way.
 *
 * A LEAF over any wiki that answers `getTiddler` (the wiki VM's filter operators, the msg door's reader view), so a filter and a
 * door read one law.
 *
 * Meme: lar:///ha.ka.ba/lares/afford/engine.msg.lands
 */
import { canonicalJsonBytes, carrierHash, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { expandMemeRefs, type TiddlerFields } from "./deserializer.js";
import type { Pointer } from "./stream-entries.js";

/** The host's residency stamp: a record's hash leaves it out (`tiddler-verbs`' `readRecord`). */
const ORIGIN_BAG = "$origin-bag";

/** A record's hash: `sha256-` and the digest over its fields as strings, the residency stamp left out (the record door's `hash`). */
/** The record base, as the record door names it (`recordBase`, modules/call.ts): every field digested, the residency stamp left out. */
export const recordHashOf = (fields: Readonly<Record<string, string>>): string => {
  const { ["$origin-bag"]: _bag, ...own } = fields;
  return `sha256-${sha256HexBytesSync(canonicalJsonBytes(own))}`;
};

export { pointerOf, type Pointer } from "./stream-entries.js";

/** The bare hash under a read's marks: `skinny:<h>`, `partial:#/a:<h>`, `partial:p2:<h>` all read `<h>`. */
export function bareHashOf(raw: string): string {
  let hash = raw.trim();
  if (hash.startsWith("skinny:")) hash = hash.slice("skinny:".length);
  const partial = /^partial:(?:#\/[^:]+|p[0-9]+):(.+)$/.exec(hash);
  return partial === null ? hash : partial[1]!;
}

interface PinTiddler {
  readonly fields: Readonly<Record<string, unknown>>;
  getFieldStrings?(): Record<string, string>;
}
/** What a pin check reads of a wiki: one record, and every record a recompose reaches. */
export interface PinWiki {
  getTiddler(title: string): PinTiddler | undefined;
}

/** A record's fields as strings: the engine's own `getFieldStrings` where the tiddler carries it. */
function fieldStringsOf(tiddler: PinTiddler): Record<string, string> {
  const raw = typeof tiddler.getFieldStrings === "function"
    ? tiddler.getFieldStrings()
    : Object.fromEntries(Object.entries(tiddler.fields).map(([k, v]) => [k, Array.isArray(v) ? v.map(String).join(" ") : String(v)]));
  const { [ORIGIN_BAG]: _stamp, ...fields } = raw;
  return fields;
}

/**
 * True where the pointer's title stands in `wiki` and, where it pins a hash, still hashes so: a `sha256:` hash reads the
 * family's recompose (the record's own text where no carrier recomposes), any other the record hash. A pointer naming no hash
 * holds while its title stands; a title that left reads false.
 */
export function pointerStands(wiki: PinWiki, pointer: Pointer): boolean {
  const tiddler = wiki.getTiddler(pointer.title);
  if (tiddler === undefined) return false;
  if (pointer.hash === null) return true;
  const hash = bareHashOf(pointer.hash);
  if (hash.startsWith("sha256:")) {
    const recomposed = expandMemeRefs((title) => wiki.getTiddler(title)?.fields as TiddlerFields | undefined, pointer.title);
    const text = recomposed ?? (typeof tiddler.fields["text"] === "string" ? tiddler.fields["text"] : "");
    return carrierHash(text) === hash;
  }
  return recordHashOf(fieldStringsOf(tiddler)) === hash;
}
