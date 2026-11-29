/**
 * spirit-shrine/ledger-slot — The ash ledger's address and lines, and a slot's body as a put on the slot reads it.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { MEMORY_PREFIX } from "./words.js";

/** The ash ledger of the month a burn lands in (`state/ashes-YYYY-MM`). */
export function ashLedgerOf(now: Date): string {
  return `${MEMORY_PREFIX}state/ashes-${now.toISOString().slice(0, 7)}`;
}
/** A slot's body as a put on the slot reads it: the slot text without its `<<~ ahu …>>` frame. */
export function slotBody(slotText: string): string {
  const lines = slotText.replace(/\s+$/, "").split("\n");
  if (/^<<~ ahu\b/.test(lines[0] ?? "")) lines.shift();
  if (/^<<~\/ahu>>$/.test(lines.at(-1) ?? "")) lines.pop();
  return lines.join("\n").replace(/^\n+/, "").replace(/\s+$/, "");
}
/** The line a fold burns to the month's ledger. */
export const foldAshLine = (now: Date, pet: string, uri: string, slot: string, line: string): string =>
  `* ${now.toISOString().slice(0, 10)} · hum ${pet} folded from ${uri}${slot}: ${line.trim()}`;
/** The description a month's ledger takes once an append opens it. */
export const ledgerDescription = (now: Date): string =>
  `The ash ledger of the ${now.toISOString().slice(0, 7)} o-takiage sittings: each burned stage item with what landed it and the date.`;
