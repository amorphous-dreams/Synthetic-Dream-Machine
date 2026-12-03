/**
 * dry-proof — a `dry=true` door proves no write happened (source over report).
 *
 * A dry answer reports "nothing moved"; this reads the store's heads before the door runs and after, and the report stands only where
 * the two match. A store that answers no heads (null, or no `headsNow`) proves nothing, so the answer says `proved: false` and names why,
 * never a bare "unchanged". Heads that moved refuse `dry-wrote`, naming both readings.
 *
 * Meme: lar:///ha.ka.ba/kahua/memory/work/source-over-report
 */
import { VerbRefusal } from "@lararium/mesh/verb-refusal";

/** What the proof read: the heads before and after, and whether they matched. */
export interface DryProof { readonly proved: boolean; readonly before: readonly string[] | null; readonly after: readonly string[] | null; readonly why?: string }

/** The heads a store reads now (an Automerge-backed store answers them; any other answers null). */
export type HeadsReader = () => readonly string[] | null | undefined;

const same = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && [...a].sort().every((h, i) => h === [...b].sort()[i]);

/** Run `work` between two head readings. Moved heads refuse `dry-wrote`; unread heads answer `proved: false` with the reason. */
export async function provingDry<T>(heads: HeadsReader, work: () => Promise<T>): Promise<{ answer: T; proof: DryProof }> {
  const before = heads() ?? null;
  const answer = await work();
  const after = heads() ?? null;
  if (before === null || after === null) return { answer, proof: { proved: false, before, after, why: "the store answered no heads, so no write could be ruled out by its history" } };
  if (!same(before, after)) {
    throw new VerbRefusal("dry-wrote", `dry-wrote: a dry run moved the store's heads (${before.join(",") || "none"} -> ${after.join(",") || "none"}); a dry door lands nothing, so this is a fault in the door. Read what moved before any retry.`);
  }
  return { answer, proof: { proved: true, before, after } };
}
