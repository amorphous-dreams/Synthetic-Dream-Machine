/**
 * spirit-shrine/digests — The carry and residue titles, the house hashes, the strict secret reading and the digest of a base.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { sha256HexSync, utf8Bytes } from "../crypto.js";
import { redactSecretShapes } from "../secret-shapes.js";
import { STAGE_READ_ROOTS } from "../stage-roots.js";
import { COMPACTION_WORD, MEMORY_PREFIX } from "./words.js";

/** A carry's address: two segments under the stage, the spirit's key and the summary's hash. */
export const compactionTitle = (key: string, hash: string): string => `${MEMORY_PREFIX}${COMPACTION_WORD}/${key}-${hash.slice(0, 12)}`;
/** A handback's address. */
export const residueTitle = (key: string, hash: string): string => `${MEMORY_PREFIX}spirit/${key}-handback-${hash.slice(0, 12)}`;
/** One shell word, single-quoted: what every suggested command wraps a title or a line in. */
export const shq = (word: string): string => `'${word.replace(/'/g, `'\\''`)}'`;
/** The full sha256 hex of a text's UTF-8 bytes: a carry's and a handback's hash. */
export const spiritHash = (text: string): string => sha256HexSync(text);
/** A slot's digest: the first 16 hex of the sha256 of its body, the grain a whole-slot write names as `base=`. */
export const slotDigest = (body: string): string => sha256HexSync(body).slice(0, 16);
/** A text's UTF-8 byte length: the grain every budget measures in. */
export const bytesOf = (text: string): number => utf8Bytes(text).length;
const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The residue under any of a spirit's keys (its spirit-id, its pet name), by address alone: key `a` never reaches key `a-b`. */
export function residueOf(keys: string | readonly string[], titles: readonly string[]): string[] {
  const all = typeof keys === "string" ? [keys] : keys;
  // BOTH ROOTS read: the new root and the prior era's.
  const res = all.flatMap((key) => STAGE_READ_ROOTS.flatMap((root) => [
    new RegExp(`^${escapeRe(`${root}${COMPACTION_WORD}/${key}-`)}[0-9a-f]{12}$`),
    new RegExp(`^${escapeRe(`${root}spirit/${key}-handback-`)}[0-9a-f]{12}$`),
    // THE SPIRIT'S OWN TALK AND TRAIL: its stream entries (the instance form `<key>-00001-<hash>`), its ear-seen cursor, its lane stubs.
    new RegExp(`^${escapeRe(`${root}stream/${key}-`)}[0-9]+-.+$`),
    new RegExp(`^${escapeRe(`${root}state/ear-seen-${key}`)}$`),
    new RegExp(`^${escapeRe(`${root}lanes/${key}/`)}.+$`),
  ]));
  return [...new Set(titles.filter((t) => res.some((re) => re.test(t))))];
}
/** Does a title name a carry (and not a handback)? */
export const isCarry = (t: string): boolean => STAGE_READ_ROOTS.some((root) => t.startsWith(`${root}${COMPACTION_WORD}/`));
/** THE STRICT READING (as the alert door reads, `stay-home.ts`): no fixture stands, bare minted hex and every private-key block go. */
const STRICT = { allow: [], mintedHex: true, everyKeyBlock: true } as const;
/** How many secret shapes a text holds under the strict reading. */
export const secretCount = (text: string): number => redactSecretShapes(text, STRICT).redacted;
/** A text with every strict secret shape redacted: what a ledger line copies out of a record. */
export const redactedText = (text: string): string => redactSecretShapes(text, STRICT).text;
/** The digest a base names, whatever its grain prefix (`skinny:`, `partial:#/x:`). */
export const digestOf = (base: string): string => /sha256[:-][0-9a-f]{64}$/.exec(base)?.[0]?.replace("-", ":") ?? base;
