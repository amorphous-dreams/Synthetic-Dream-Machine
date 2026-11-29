/**
 * spirit-shrine/crossings — The crossing field: who crossed a slot's writer line, and the refusal and the write that follow.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import type { SpiritRecord } from "./record.js";
import { SpiritRefusal } from "./refusal.js";

/**
 * The `crossing` field read: one `<instance> <iso> <seq>` per line, keyed on the full instance id. The iso annotates; the door-minted `seq`
 * (max + 1 inside the CAS write) orders the marks, so a skewed stamp never moves one. A line without a seq reads seq 0 (the oldest);
 * a bare iso (a mark naming no instance) reads as no mark and drops.
 */
export function crossingsOf(raw: string | null | undefined): Array<{ who: string; at: string; seq: number }> {
  return String(raw ?? "").split("\n").flatMap((line) => {
    const m = /^([A-Za-z0-9_-]{1,128}) (\S+)(?: ([0-9]{1,15}))?$/.exec(line.trim());
    return m ? [{ who: m[1]!, at: m[2]!, seq: m[3] === undefined ? 0 : Number(m[3]) }] : [];
  });
}
/** At most this many crossing marks stand on a card; a mark drops only once this many later marks (by seq) have landed, never by age. */
export const CROSSING_CAP = 64;
/**
 * THE CROSSING RUNS PER INSTANCE, AND STAYS ADVISORY. Between an instance's PreCompact mark and its own next wake (the one event that lifts it; no timer does)
 * a write naming that instance refuses; a sibling, or a write naming no instance, writes freely. Answers the refusal, or null.
 */
export function crossingRefusal(rec: Pick<SpiritRecord, "crossing" | "uri" | "pet">, instance: string | null): SpiritRefusal | null {
  if (instance === null) return null;
  const mark = crossingsOf(rec.crossing).find((c) => c.who === instance);
  if (mark === undefined) return null;
  return new SpiritRefusal("spirit-crossing", `spirit-crossing: instance #${instance.slice(0, 8)} stands in the crossing of its own compaction on ${rec.uri}, marked at ${mark.at} (an annotation); nothing landed. The mark advises only and holds this instance alone (advisory); sibling instances write on. Only this instance's next wake or resume clears it, and no clock does; if this instance crashed after its PreCompact and never wakes, the hand clears it: \`lares spirit om ${rec.pet} --instance ${instance}\``, 4);
}
/** A field write over the sibling record: what to patch and what to unset; null writes nothing. */
export type SideWrite = { patch?: Record<string, string>; unset?: readonly string[] } | null;
/** Mark (or clear) the crossing one instance holds, keeping each mark a sibling holds (at most `CROSSING_CAP`, the highest seq; by the minted counter, never by clock): the write over the fields read. */
export function crossingWrite(fields: Readonly<Record<string, string>>, instance: string, now: Date, mark: boolean): SideWrite {
  const was = crossingsOf(fields["crossing"]);
  const kept = was.filter((c) => c.who !== instance);
  const seq = was.reduce((m, c) => Math.max(m, c.seq), 0) + 1;
  const next = (mark ? [...kept, { who: instance, at: now.toISOString(), seq }] : kept).sort((x, y) => x.seq - y.seq).slice(-CROSSING_CAP);
  if (!mark && next.length === was.length && (fields["crossing"] ?? "").split("\n").filter((l) => l.trim() !== "").length === was.length) return null;
  return next.length > 0 ? { patch: { crossing: next.map((c) => `${c.who} ${c.at} ${c.seq}`).join("\n") } } : { unset: ["crossing"] };
}
