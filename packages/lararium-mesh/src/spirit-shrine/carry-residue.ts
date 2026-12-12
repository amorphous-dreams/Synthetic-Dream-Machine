/**
 * spirit-shrine/carry-residue — The carry and residue shapes: the instances line, the carry fields, the hash and the cut.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { sha256HexSync } from "../crypto.js";
import { COMPACTION_DISPLAY, RESIDUE_CAP_CHARS, carryInstanceOf } from "./words.js";
import type { SpiritTiddler } from "./om-card.js";
import { digestOf } from "./digests.js";
import { countField } from "./record.js";

/** The #/instances line a carry asks the next instance to file: the date, the carry's name and hash, the instance fragment, its address. */
export const instancesLine = (day: string, hash: string, pet: string, instance: string, title: string): string =>
  `* ''${day} (${COMPACTION_DISPLAY} ${hash.slice(0, 12)}) ${instance ? `${pet}:${instance.slice(0, 8)}` : pet}:'' ${title}`;
/** The carry's parent: the instance's own last carry in its chain, else the newest any instance landed; null for a first carry. */
export const carryParent = (chain: readonly SpiritTiddler[], instance: string): SpiritTiddler | null =>
  ((instance === "" ? undefined : chain.find((r) => carryInstanceOf(r.fields) === instance)) ?? chain[0]) ?? null;
/** The fields a carry lands with: its lineage (`parent`, `record-base`, `depth`, `instance`) beside its date and keys. */
export function carryFields(o: { pet: string; key: string; instance: string; base: string; parent: SpiritTiddler | null; now: Date }): Record<string, string> {
  const day = o.now.toISOString().slice(0, 10);
  return {
    description: `a ${COMPACTION_DISPLAY} of ${o.pet}, ${day}: the summary one instance's context turned on`,
    landed: o.now.toISOString(), "spirit-id": o.key, pet: o.pet, parent: o.parent === null ? "" : o.parent.title.slice(-12),
    "record-base": digestOf(o.base), depth: String(carryDepth(o.parent)), instance: o.instance,
  };
}
/** How deep a carry over this parent stands. */
export const carryDepth = (parent: SpiritTiddler | null): number => (parent === null ? 1 : countField(parent.fields["depth"], 1) + 1);
/** A handback's hash: idempotent under its key (`<session:agent>`), so the same handback lands once. */
export const residueHash = (text: string, salt: string | null): string => sha256HexSync(salt === null ? text : `${salt}\n${text}`);
/** The fields a handback lands with. */
export const residueFields = (pet: string, now: Date): Record<string, string> =>
  ({ description: `a handback of the spirit ${pet}, ${now.toISOString().slice(0, 10)}`, landed: now.toISOString(), pet });
/** A residue cut at the cap, after the guard read it whole. */
export const residueCut = (raw: string): { text: string; cut: boolean } =>
  (raw.length > RESIDUE_CAP_CHARS ? { text: raw.slice(0, RESIDUE_CAP_CHARS), cut: true } : { text: raw, cut: false });
