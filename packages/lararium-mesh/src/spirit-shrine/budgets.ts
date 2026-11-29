/**
 * spirit-shrine/budgets — AH: the waking caps, the advisory weight and the strict guard on a slot write.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import type { SpiritBudgets, SpiritRecord, SpiritSlot } from "./record.js";
import { SpiritRefusal } from "./refusal.js";
import { RECORD_BUDGET_BYTES, WAKING_SLOT_BUDGETS } from "./words.js";
import { bytesOf, redactedText, secretCount } from "./digests.js";

/** A slot the record lacks. */
export const slotMissing = (rec: Pick<SpiritRecord, "uri" | "slots" | "pet">, slot: string): SpiritRefusal =>
  new SpiritRefusal("spirit-slot-missing", `spirit-slot-missing: ${rec.uri} holds no slot ${slot}; its slots: ${rec.slots.map((s) => s.slot).join(" ") || "(none)"} (\`lares spirit hum ${rec.pet}\` measures each)`, 3);
/** The cap a slot's body answers to: a waking slot's, else null (the slot never refuses). */
export const wakingCap = (budgets: SpiritBudgets | undefined, slot: string): number | null => {
  const base = WAKING_SLOT_BUDGETS[slot];
  return base === undefined ? null : budgets?.slot ?? base;
};
/** What a slot write would leave, measured against its cap: the refusal where a waking slot grows past it, else null. Every other slot and the record's total only advise (`advisoryLine`). */
export function budgetRefusal(rec: Pick<SpiritRecord, "pet" | "uri" | "slots"> & { budgets?: SpiritBudgets }, slot: string, oldBody: string, newBody: string, factor = 1): SpiritRefusal | null {
  const cap = wakingCap(rec.budgets, slot);
  if (cap === null) return null;
  const was = bytesOf(oldBody);
  const now = bytesOf(newBody);
  if (now <= was) return null;
  const fold = `\`lares spirit hum ${rec.pet} --fold '${slot}'\` lists its lines with their digests; \`--line <n> --expect <digest>\` moves one to the ash ledger`;
  if (now > cap * factor) return new SpiritRefusal("spirit-slot-over-budget", `spirit-slot-over-budget: ${slot} would hold ${now} bytes, past its ${cap * factor}-byte waking cap (om prints it into the wake; it holds ${was}); nothing landed. Fold first: ${fold}, then true it again`);
  return null;
}
/** Each waking slot against its cap (others carry none), and the record's total against its advisory weight. */
export function measure(rec: Pick<SpiritRecord, "slots"> & { budgets?: SpiritBudgets }): { slots: Array<SpiritSlot & { budget: number | null; over: boolean }>; total: number; budget: number; over: boolean } {
  const budgets = rec.budgets ?? { slot: null, record: RECORD_BUDGET_BYTES };
  const slots = rec.slots.map((s) => { const budget = wakingCap(budgets, s.slot); return { ...s, budget, over: budget !== null && s.bytes > budget }; });
  const total = rec.slots.reduce((n, s) => n + s.bytes, 0);
  return { slots, total, budget: budgets.record, over: total > budgets.record };
}
/** The advisory line for a record's weight: its total and its heaviest slots; null where the record stands under its advisory weight (unless `always`). */
export function advisoryLine(rec: Pick<SpiritRecord, "slots"> & { budgets?: SpiritBudgets }, always = false): string | null {
  const m = measure(rec);
  if (!always && !m.over) return null;
  const heavy = [...rec.slots].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((s) => `${s.slot} ${s.bytes}`);
  return `advisory: the record holds ${m.total} bytes${m.over ? `, past ${m.budget}` : ""}; heaviest ${heavy.join(", ")}`;
}
/** The guards every slot write passes: the secret-shape guard over the lines it brings, and (where `budget`) the waking cap. Throws the refusal. */
export function guardWords(rec: Pick<SpiritRecord, "pet" | "uri" | "slots" | "budgets">, slot: string, was: string, body: string, budget: boolean, factor = 1): void {
  // The guard reads the lines this write brings, never the ones already standing: a standing line answers to its own fold.
  const standing = new Set(was.split("\n"));
  const brought = body.split("\n").map((line, i) => ({ line, n: i + 1 })).filter(({ line }) => !standing.has(line));
  const shaped = brought.find(({ line }) => secretCount(line) > 0);
  if (shaped !== undefined) {
    throw new SpiritRefusal("spirit-secret-shaped", `spirit-secret-shaped: line ${shaped.n} of the words for ${rec.uri}${slot} holds a secret-shaped string (${redactedText(shaped.line).slice(0, 120)}), so nothing landed; clear it, then true the slot again: \`lares spirit ah ${rec.pet} --slot '${slot}' --file <scrubbed path>\``, 4);
  }
  if (!budget) return;
  const over = budgetRefusal(rec, slot, was, body, factor);
  if (over) throw over;
}
