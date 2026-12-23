/**
 * spirit-shrine/carry-residue — The carry and residue shapes: the carry fields, the hash and the cut.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { sha256HexSync } from "../crypto.js";
import { COMPACTION_DISPLAY, RESIDUE_CAP_CHARS, carryInstanceOf } from "./words.js";
import type { SpiritTiddler } from "./om-card.js";
import { digestOf } from "./digests.js";
import { countField } from "./record.js";

/**
 * THE CARRY A MIND TAKES UP, off a chain newest first: its own instance's last; else the newest on its bearing, so another mind
 * resumes the bearing where the last one stopped (lar:///ha.ka.ba/memory/rulings/streams-on-one-intent). Two streams of one pet hold
 * two trains of thought, so a bearing with no carry reads none, never a sibling's. A mind naming no bearing takes the pet's newest.
 */
export const carryParent = (chain: readonly SpiritTiddler[], instance: string, bearing: string | null = null): SpiritTiddler | null =>
  (instance === "" ? undefined : chain.find((r) => carryInstanceOf(r.fields) === instance))
  ?? (bearing === null ? chain[0] : chain.find((r) => r.fields["bearing"] === bearing)) ?? null;
/** The fields a carry lands with: its lineage (`parent`, `record-base`, `depth`, `instance`, the `bearing` it served) beside its date and keys. */
export function carryFields(o: { pet: string; key: string; instance: string; base: string; parent: SpiritTiddler | null; now: Date; bearing?: string | null }): Record<string, string> {
  const day = o.now.toISOString().slice(0, 10);
  return {
    description: `a ${COMPACTION_DISPLAY} of ${o.pet}, ${day}: the summary one instance's context turned on`,
    landed: o.now.toISOString(), "spirit-id": o.key, pet: o.pet, parent: o.parent === null ? "" : o.parent.title.slice(-12),
    "record-base": digestOf(o.base), depth: String(carryDepth(o.parent)), instance: o.instance,
    ...(o.bearing == null ? {} : { bearing: o.bearing }),
  };
}
/** How deep a carry over this parent stands. */
export const carryDepth = (parent: SpiritTiddler | null): number => (parent === null ? 1 : countField(parent.fields["depth"], 1) + 1);
/** A return's hash: idempotent under its key (`<session:agent>`), so the same return lands once. */
export const residueHash = (text: string, salt: string | null): string => sha256HexSync(salt === null ? text : `${salt}\n${text}`);
/** The fields a return lands with. */
export const residueFields = (pet: string, now: Date): Record<string, string> =>
  ({ description: `a return of the spirit ${pet}, ${now.toISOString().slice(0, 10)}`, landed: now.toISOString(), pet });
/** A residue cut at the cap, after the guard read it whole. */
export const residueCut = (raw: string): { text: string; cut: boolean } =>
  (raw.length > RESIDUE_CAP_CHARS ? { text: raw.slice(0, RESIDUE_CAP_CHARS), cut: true } : { text: raw, cut: false });
