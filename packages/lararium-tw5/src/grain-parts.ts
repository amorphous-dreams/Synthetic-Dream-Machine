/**
 * grain-parts — WHAT EACH GRAIN OF THE APERTURE DIAL CONTAINS, as parts of one has-stack.
 *
 * A read answers at five grains (the seed's dial, `modules/aperture.ts`), and two roads draw them: the doors answer text
 * (`read-gradient.ts`), the page draws templates (templates/grain). Each draws in its own medium, and both name the same parts:
 * the page, and the slots of its has-stack (`has-line.ts`: `carrierSlots`, `allCarrierSlots`).
 *
 *   pulse     the page alone: its name and where it rests
 *   beat      the page and its first top-level slot: the card
 *   measure   the page and every top-level slot, each by its first line: the outline
 *   arc       the page and every slot at every depth: the whole
 *   theme     the arc's parts; its country (what links here, what it quotes) comes from the store, by the turn of the dial
 *
 * Platform-blind pure functions: no store, no engine.
 */
import { allCarrierSlots, carrierSlots, type CarrierSlot } from "./has-line.js";
import type { ApertureRank } from "./modules/aperture.js";

/** The slots a grain names, in the carrier's own order. */
export function grainSlots(rank: ApertureRank, text: string): CarrierSlot[] {
  if (rank === "pulse") return [];
  if (rank === "arc" || rank === "theme") return allCarrierSlots(text);
  const top = carrierSlots(text);
  return rank === "beat" ? top.slice(0, 1) : top;
}
