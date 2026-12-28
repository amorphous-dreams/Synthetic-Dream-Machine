/**
 * signature-read: ONE READER for the signature records that ride a signed act or a board entry.
 *
 * TWO GRAINS. `readSignatures` reads a signed act's list at its exact shape and refuses the whole list for one torn member, since
 * the list rides inside an act somebody verifies. `coerceSignature` reads one record off a board, where another hand's extra field
 * drops and the rest reads on. Neither verifies a signature.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/signature-read
 */
import type { QuorumSignature } from "./kapae-antigen.js";

export const HEX64 = /^[0-9a-f]{64}$/;
export const HEX128 = /^[0-9a-f]{128}$/;
/** A plain object, or null for a list and every other value. */
export const recordOf = (v: unknown): Record<string, unknown> | null =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? v as Record<string, unknown> : null;
/** Does `r` hold these keys and no other? */
export const exactKeys = (r: Record<string, unknown>, keys: readonly string[]): boolean =>
  Object.keys(r).length === keys.length && keys.every((k) => Object.hasOwn(r, k));

/** A signed act's signatures, each `{ signer, sig }` in bare hex and nothing beside; null for one torn member or a count outside the act's own bounds. */
export function readSignatures(v: unknown, count: { readonly least: number; readonly most: number }): QuorumSignature[] | null {
  if (!Array.isArray(v) || v.length < count.least || v.length > count.most) return null;
  const out: QuorumSignature[] = [];
  for (const one of v) {
    const r = recordOf(one);
    if (!r || !exactKeys(r, ["signer", "sig"]) || typeof r["signer"] !== "string" || !HEX64.test(r["signer"]) ||
        typeof r["sig"] !== "string" || !HEX128.test(r["sig"])) return null;
    out.push({ signer: r["signer"], sig: r["sig"] });
  }
  return out;
}

/** One signature record off a board, or null where a field lacks or holds another type (that signature drops whole). */
export function coerceSignature(raw: unknown): QuorumSignature | null {
  const r = recordOf(raw);
  return r && typeof r["signer"] === "string" && typeof r["sig"] === "string" ? { signer: r["signer"], sig: r["sig"] } : null;
}
