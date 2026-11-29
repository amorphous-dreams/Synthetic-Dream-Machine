/**
 * spirit-shrine/presence-lease — BUNREI: presence on the card's sibling record and the wake epoch lease.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import type { SideWrite } from "./crossings.js";
import { PRESENCE_CAP } from "./words.js";
import { leaseOf } from "./record.js";

/** One instance awake on a card: its tag (`<pet>#<instance>`), its full instance id, and when it last woke. */
export interface SpiritAwake { readonly tag: string; readonly instance: string; readonly at: string; readonly seq: number }
/** The `instances-awake` field read: one `<pet>#<instance> <iso> <seq>` per line, keyed on the full instance id (the iso annotates, the minted seq orders; no seq reads 0); a line that parses not drops. */
export function presenceOf(raw: string | undefined): SpiritAwake[] {
  return String(raw ?? "").split("\n").flatMap((line) => {
    const m = /^(\S+#([A-Za-z0-9_-]{1,128})) (\S+)(?: ([0-9]{1,15}))?$/.exec(line.trim());
    return m ? [{ tag: m[1]!, instance: m[2]!, at: m[3]!, seq: m[4] === undefined ? 0 : Number(m[4]) }] : [];
  });
}
/** Who stands awake on a sibling record: its `instances-awake`. */
export const presenceRead = (fields: Readonly<Record<string, string>>): SpiritAwake[] => presenceOf(fields["instances-awake"]);
/**
 * A waking instance joins the card's presence: it refreshes its own entry and keeps at most `PRESENCE_CAP`, the
 * highest minted seq (the door mints seq = max + 1 inside the CAS write; the stamp annotates and never orders or drops). Answers who stands awake, this instance first, and the write over the sibling's fields read.
 */
export function presenceJoin(fields: Readonly<Record<string, string>>, pet: string, instance: string, now: Date): { awake: SpiritAwake[]; write: SideWrite } {
  const was = presenceOf(fields["instances-awake"]);
  const me: SpiritAwake = { tag: `${pet}#${instance}`, instance, at: now.toISOString(), seq: was.reduce((m, a) => Math.max(m, a.seq), 0) + 1 };
  const others = was.filter((a) => a.instance !== instance).sort((x, y) => y.seq - x.seq);
  const awake = [me, ...others].slice(0, PRESENCE_CAP);
  const patch = { "instances-awake": awake.map((a) => `${a.tag} ${a.at} ${a.seq}`).join("\n") };
  return { awake, write: { patch } };
}
/** The presence line: how many instances wear the pet, this one first. */
export const presenceLine = (pet: string, awake: readonly SpiritAwake[]): string =>
  `${awake.length} ${awake.length === 1 ? "instance wears" : "instances wear"} ${pet}: ${awake.map((a, i) => (i === 0 ? `#${a.instance.slice(0, 8)} (you)` : `#${a.instance.slice(0, 8)} since ${a.at.slice(11, 16)}`)).join(", ")}`;
/** The presence line a wake naming no instance reads: who stands awake, null where none does. */
export const presenceSeenLine = (pet: string, awake: readonly SpiritAwake[]): string | null =>
  awake.length > 0 ? `${awake.length} ${awake.length === 1 ? "instance wears" : "instances wear"} ${pet}: ${awake.map((a) => `#${a.instance.slice(0, 8)} since ${a.at.slice(11, 16)}`).join(", ")}` : null;
/**
 * Stamp the card's wake epoch for an instance (an ordering stamp, never a fence): the instance that holds it keeps its epoch; another
 * instance raises it. Answers the epoch and the write over the sibling's fields read (null where the instance already holds it).
 */
export function leaseClaim(fields: Readonly<Record<string, string>>, instance: string, now: Date): { epoch: number; write: SideWrite } {
  const held = leaseOf(fields["lease"]);
  if (held !== null && held.instance === instance) return { epoch: held.epoch, write: null };
  const epoch = (held?.epoch ?? 0) + 1;
  return { epoch, write: { patch: { lease: `${instance} ${epoch} ${now.toISOString()}` } } };
}
