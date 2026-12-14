/**
 * spirit-shrine/budgets — AH: the advisory weight and the secret guard on a slot write.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import type { SpiritBudgets, SpiritRecord, SpiritSlot } from "./record.js";
import { SpiritRefusal } from "./refusal.js";
import { RECORD_BUDGET_BYTES } from "./words.js";
import { redactedText, secretCount } from "./digests.js";

/** A slot the record lacks. */
export const slotMissing = (rec: Pick<SpiritRecord, "uri" | "slots" | "pet">, slot: string): SpiritRefusal =>
  new SpiritRefusal("spirit-slot-missing", `spirit-slot-missing: ${rec.uri} holds no slot ${slot}; its slots: ${rec.slots.map((s) => s.slot).join(" ") || "(none)"} (\`lares spirit hum ${rec.pet}\` measures each)`, 3);
/** Measure slots without imposing a cap; the record retains its advisory weight. */
export function measure(rec: Pick<SpiritRecord, "slots"> & { budgets?: SpiritBudgets }): { slots: Array<SpiritSlot & { budget: number | null; over: boolean }>; total: number; budget: number; over: boolean } {
  const slots = rec.slots.map((s) => ({ ...s, budget: null, over: false }));
  const total = rec.slots.reduce((n, s) => n + s.bytes, 0);
  const budget = rec.budgets?.record ?? RECORD_BUDGET_BYTES;
  return { slots, total, budget, over: total > budget };
}
/** The advisory line for a record's weight: its total and its heaviest slots; null where the record stands under its advisory weight (unless `always`). */
export function advisoryLine(rec: Pick<SpiritRecord, "slots"> & { budgets?: SpiritBudgets }, always = false): string | null {
  const m = measure(rec);
  if (!always && !m.over) return null;
  const heavy = [...rec.slots].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((s) => `${s.slot} ${s.bytes}`);
  return `advisory: the record holds ${m.total} bytes${m.over ? `, past ${m.budget}` : ""}; heaviest ${heavy.join(", ")}`;
}
/** The secret-shape guard reads the lines each slot write brings. Throws the refusal. */
export function guardWords(rec: Pick<SpiritRecord, "pet" | "uri" | "slots" | "budgets">, slot: string, was: string, body: string): void {
  // The guard reads the lines this write brings, never the ones already standing: a standing line answers to its own fold.
  const standing = new Set(was.split("\n"));
  const brought = body.split("\n").map((line, i) => ({ line, n: i + 1 })).filter(({ line }) => !standing.has(line));
  const shaped = brought.find(({ line }) => secretCount(line) > 0);
  if (shaped !== undefined) {
    throw new SpiritRefusal("spirit-secret-shaped", `spirit-secret-shaped: line ${shaped.n} of the words for ${rec.uri}${slot} holds a secret-shaped string (${redactedText(shaped.line).slice(0, 120)}), so nothing landed; clear it, then true the slot again: \`lares spirit ah ${rec.pet} slot='${slot}' file=<scrubbed path>\``, 4);
  }
}
