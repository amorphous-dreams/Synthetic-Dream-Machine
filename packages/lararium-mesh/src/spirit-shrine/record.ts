/**
 * spirit-shrine/record — A familiar's record: its slots, lease and budgets, shaped from what the doors answer.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { sha256HexSync } from "../crypto.js";
import { PET_NAME, RECORD_BUDGET_BYTES, TRUE_UP_EVERY, sideOf } from "./words.js";
import { digestOf } from "./digests.js";

export interface SpiritSlot { readonly slot: string; readonly bytes: number; readonly first: string | null }
export interface SpiritLease { readonly instance: string; readonly epoch: number }
export interface SpiritBudgets { readonly slot: number | null; readonly record: number }
export interface SpiritRecord {
  readonly pet: string; readonly uri: string; readonly kind: string; readonly has: string; readonly base: string; readonly bytes: number;
  readonly slots: readonly SpiritSlot[]; readonly fields: Readonly<Record<string, string>>;
  readonly budgets: SpiritBudgets; readonly every: number;
  readonly id: string | null; readonly lease: SpiritLease | null; readonly distilled: string | null; readonly crossing: string | null;
  /** The sibling record's address and fields (see `sideOf`). */
  readonly side: string; readonly sideFields: Readonly<Record<string, string>>;
}
/** A positive whole number a field names, else the default. */
export const countField = (raw: string | undefined, fallback: number): number => (raw !== undefined && /^[1-9][0-9]{0,6}$/.test(raw.trim()) ? Number(raw.trim()) : fallback);
/** The lease a record's `lease` field holds (`<instance> <epoch> <iso>`), or null. */
export function leaseOf(raw: string | undefined): SpiritLease | null {
  const m = /^(\S+) ([1-9][0-9]*)\b/.exec(raw?.trim() ?? "");
  return m ? { instance: m[1]!, epoch: Number(m[2]) } : null;
}
/** A tiddler door's `tiddler-get` answer read as fields and the live hash a put names as its base (a skinny hash names none). */
export function fieldsAndHashOf(out: Record<string, unknown>): { fields: Record<string, string>; hash: string | null } {
  const t = out["tiddler"] as { fields?: Record<string, string>; hash?: string } | null | undefined;
  return { fields: t?.fields ?? {}, hash: typeof t?.hash === "string" && !t.hash.startsWith("skinny:") ? t.hash : null };
}
/** The record a pet name resolves to, shaped from what the doors answered: the skinny meme read, the card's fields, its sibling's. */
export function spiritRecordOf(hit: { pet: string; kind: string; uri: string; out: Record<string, unknown> }, fields: Record<string, string>, sideFields: Record<string, string>): SpiritRecord {
  const meme = hit.out["meme"] as { canonicalHash?: string; bytes?: number; slots?: SpiritSlot[] };
  return {
    pet: hit.pet, uri: hit.uri, kind: hit.kind, has: String(hit.out["has"] ?? ""), base: String(meme.canonicalHash ?? ""), bytes: Number(meme.bytes ?? 0),
    slots: meme.slots ?? [], fields,
    budgets: { slot: fields["slot-budget"] === undefined ? null : countField(fields["slot-budget"], 0) || null, record: countField(fields["record-budget"], RECORD_BUDGET_BYTES) },
    every: countField(fields["true-up-every"], TRUE_UP_EVERY),
    id: PET_NAME.test(fields["spirit-id"] ?? "") ? fields["spirit-id"]! : null,
    lease: leaseOf(sideFields["lease"]), distilled: sideFields["distilled"] || fields["distilled"] || null, crossing: sideFields["crossing"] || null,
    side: sideOf(hit.pet), sideFields,
  };
}
/** The record's stable key, minted once from its address and the base it first answered. */
export const spiritIdOf = (uri: string, base: string): string => sha256HexSync(`${uri}\n${digestOf(base)}`).slice(0, 12);
/** The side field naming a slot's last writer (`#/open` -> `writer-open`). */
export const writerField = (slot: string): string => `writer-${slot.replace(/^#\//, "").replace(/[^A-Za-z0-9-]+/g, "-")}`;
