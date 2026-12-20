/**
 * spirit-shrine/record — A familiar's record: its slots, distill mark and budgets, shaped from what the doors answer.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { sha256HexSync } from "../crypto.js";
import { PET_NAME, RECORD_BUDGET_BYTES, TRUE_UP_EVERY } from "./words.js";
import { digestOf } from "./digests.js";

export interface SpiritSlot { readonly slot: string; readonly bytes: number; readonly first: string | null }
export interface SpiritBudgets { readonly slot: number | null; readonly record: number }
export interface SpiritRecord {
  readonly pet: string; readonly uri: string; readonly kind: string; readonly has: string; readonly base: string; readonly bytes: number;
  readonly slots: readonly SpiritSlot[]; readonly fields: Readonly<Record<string, string>>;
  readonly budgets: SpiritBudgets; readonly every: number;
  /** `distilled`: the distill mark, the shrine's own field (otakiage burns residue that landed before it), or null. */
  readonly id: string | null; readonly distilled: string | null;
}
/**
 * A field write over a record: what to patch and what to unset; null writes nothing. The shrine carries every field it keeps
 * (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle); no sibling record stands beside it, and git with the store's
 * CRDT keeps who wrote what.
 */
export type FieldWrite = { patch?: Record<string, string>; unset?: readonly string[] } | null;
/** A positive whole number a field names, else the default. */
export const countField = (raw: string | undefined, fallback: number): number => (raw !== undefined && /^[1-9][0-9]{0,6}$/.test(raw.trim()) ? Number(raw.trim()) : fallback);
/** A tiddler door's `tiddler-get` answer read as fields and the base word the answer hands out, which a put hands back as it came (a store that keeps no heads answers its hash, and the put lands with no base). */
export function fieldsAndHashOf(out: Record<string, unknown>): { fields: Record<string, string>; hash: string | null } {
  const t = out["tiddler"] as { fields?: Record<string, string>; hash?: string; base?: string } | null | undefined;
  const word = typeof t?.base === "string" ? t.base : t?.hash;
  return { fields: t?.fields ?? {}, hash: typeof word === "string" && !word.startsWith("card:") ? word : null };
}
/** The record a pet name resolves to, shaped from what the doors answered: the meme's card and the shrine root's fields. */
export function spiritRecordOf(hit: { pet: string; kind: string; uri: string; out: Record<string, unknown> }, fields: Record<string, string>): SpiritRecord {
  const meme = hit.out["meme"] as { canonicalHash?: string; bytes?: number; slots?: SpiritSlot[] };
  return {
    pet: hit.pet, uri: hit.uri, kind: hit.kind, has: String(hit.out["has"] ?? ""), base: String(meme.canonicalHash ?? ""), bytes: Number(meme.bytes ?? 0),
    slots: meme.slots ?? [], fields,
    budgets: { slot: fields["slot-budget"] === undefined ? null : countField(fields["slot-budget"], 0) || null, record: countField(fields["record-budget"], RECORD_BUDGET_BYTES) },
    every: countField(fields["true-up-every"], TRUE_UP_EVERY),
    id: PET_NAME.test(fields["spirit-id"] ?? "") ? fields["spirit-id"]! : null,
    distilled: fields["distilled"] || null,
  };
}
/** The record's stable key, minted once from its address and the base it first answered. */
export const spiritIdOf = (uri: string, base: string): string => sha256HexSync(`${uri}\n${digestOf(base)}`).slice(0, 12);
