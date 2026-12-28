/**
 * promote-act: one word on a face's promote board, its shape, and the exact bytes its signature covers.
 *
 * A device's atom prepares, flags, raises a brake and drops its own ledger's entry. A LOWER RELEASES A BRAKE, so only the face's root
 * signs one (`promote-board`). Whoever writes an act, signs it or reads it builds its bytes here.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/promote-act
 */
import { canonicalJsonBytes } from "./crypto.js";
import { PROMOTE_ACT_DOMAIN } from "./domains.js";

interface Base { readonly kind: typeof PROMOTE_ACT_DOMAIN; readonly group: string; readonly epoch: number; readonly wiki: string; readonly digest: string }
export interface PromotePrepareBody extends Base { readonly act: "prepare"; readonly title: string; readonly classes: readonly string[]; readonly why: string; readonly intent?: "promote" | "kapae" }
export interface PromoteKapaeBody extends Base { readonly act: "kapae"; readonly raised: boolean; readonly parents: readonly string[] }
/**
 * A bound entry that left its device's ledger: names the very (wiki, digest, seq) its ward signature covers, and the signer names the
 * ledger (the device atom the ward bytes bind as owner). No act lifts it; a fresh commit lands at a seq no drop of that edge names.
 */
export interface PromoteDropBody extends Base { readonly act: "drop"; readonly seq: number }
export type PromoteActBody = PromotePrepareBody | PromoteKapaeBody | PromoteDropBody;

const str = (x: unknown): x is string => typeof x === "string";
export const isPromoteDigest = (x: unknown): x is string => str(x) && /^[0-9a-f]{64}$/.test(x);
/** Whether a body holds one act's own shape, its kind aside (a reader names a foreign kind apart). */
export function promoteActShape(b: Record<string, unknown>): boolean {
  if (!str(b.group) || !Number.isSafeInteger(b.epoch) || (b.epoch as number) < 0 || !str(b.wiki) || !b.wiki.length || !isPromoteDigest(b.digest)) return false;
  if (b.act === "prepare") return (b.intent === undefined || b.intent === "promote" || b.intent === "kapae") && str(b.title) && b.title.length > 0 && str(b.why) && b.why.trim().length > 0 && Array.isArray(b.classes) && b.classes.every(str);
  if (b.act === "kapae") return typeof b.raised === "boolean" && Array.isArray(b.parents) && b.parents.every(isPromoteDigest) && new Set(b.parents).size === b.parents.length;
  if (b.act === "drop") return Number.isSafeInteger(b.seq) && (b.seq as number) >= 0;
  return false;
}
/** One act's body as its signer receives it, or null. */
export function readPromoteActBody(raw: unknown): PromoteActBody | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const body = raw as Record<string, unknown>;
  return body.kind === PROMOTE_ACT_DOMAIN && promoteActShape(body) ? (body as unknown as PromoteActBody) : null;
}
export const promoteActBytes = (body: PromoteActBody): Uint8Array => canonicalJsonBytes(body);
